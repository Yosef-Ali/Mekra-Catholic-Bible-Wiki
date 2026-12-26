/**
 * From a lectionary citation to the verses it names.
 *
 * The daily page prints each reading in full, so a citation has to be read
 * exactly: "Is 8:23-9:3" runs into the next chapter, "Ps 98:1, 2-3ab, 3-4"
 * is a list with half verses, "Jn 1:1-18 or 1:1-5, 9-14" offers a short form.
 * The text itself always comes from the Bible database.
 *
 * Copied from web/services/passage.ts, verseText.ts and headings.ts, where the tests are:
 * change it there first, then here.
 */
/** Joined verses are stored as "34-35": where they start and end, and what to print. */
export const firstVerse = (n: unknown): number => parseInt(String(n), 10) || 0;
export const lastVerse = (n: unknown): number => parseInt(String(n).split('-').pop() ?? '', 10) || firstVerse(n);
export const verseLabel = (v: { number: number; last?: number }): string => (v.last && v.last > v.number ? `${v.number}-${v.last}` : String(v.number));
export const coversVerse = (v: { number: number; last?: number }, n: number): boolean => n >= v.number && n <= (v.last ?? v.number);

export interface PlainVerse { number: number; last?: number; text: string }

// A leading Geʽez numeral is the verse number repeated inside the text; the
// readers render the number separately, so it is stripped here too.
const stripNumeral = (text: string) => (text || '').replace(/^[፩-፼]+/, '').trim();

export function extractVerses(content: unknown): PlainVerse[] {
  let raw: any = content;
  if (typeof raw === 'string') {
    try { raw = JSON.parse(raw); } catch { return []; }
  }
  if (!raw) return [];

  const rows: any[] = Array.isArray(raw)
    ? raw
    : Array.isArray(raw.sections)
      ? raw.sections.flatMap((s: any) => (Array.isArray(s?.verses) ? s.verses : []))
      : [];

  return rows
    .map((v) => {
      const stored = v?.verse_number ?? v?.number ?? 0;
      const number = firstVerse(stored), last = lastVerse(stored);
      return { number, ...(last > number ? { last } : {}), text: stripNumeral(String(v?.text ?? '')) };
    })
    .filter((v) => v.number > 0 && v.text.length > 0);
}

/** Verses `from`–`to` of one chapter. `to: null` runs to the chapter's end. */
export interface PassagePart { chapter: number; from: number; to: number | null }

const PSALM_OR_BOOK = /^\s*(?:[1-3]\s*)?[^\d]+/;
// A long passage is a few chapters at most; anything wider is a misreading.
const MAX_CHAPTERS = 4;

export function parsePassage(citation: string): PassagePart[] {
  const body = citation
    .replace(PSALM_OR_BOOK, '')
    .split(/\s+or\s+/i)[0]
    .replace(/[–—]/g, '-')
    // "6 and 8ab", "3 & 4bc": must go before the half-verse letters, or "and" is taken for letters
    .replace(/\s*(?:&|\band\b)\s*/gi, ', ')
    .replace(/(\d)\s*[a-z]+/gi, '$1')
    .trim();
  if (!body) return [];

  if (/^\d+$/.test(body)) return [{ chapter: Number(body), from: 1, to: null }];

  const parts: PassagePart[] = [];
  let chapter: number | null = null;
  for (const piece of body.split(/[,;]/)) {
    const m = /^\s*(?:(\d+)\s*[:.]\s*)?(\d+)\s*(?:-\s*(?:(\d+)\s*[:.]\s*)?(\d+))?\s*\.?\s*$/.exec(piece);
    if (!m) {
      if (piece.trim() === '') continue;
      return [];
    }
    if (m[1]) chapter = Number(m[1]);
    if (chapter === null) return [];
    const from = Number(m[2]);
    const endChapter: number = m[3] ? Number(m[3]) : chapter;
    const to = m[4] ? Number(m[4]) : from;
    if (endChapter === chapter) {
      if (to < from) return [];
      parts.push({ chapter, from, to });
      continue;
    }
    if (endChapter < chapter || endChapter - chapter >= MAX_CHAPTERS) return [];
    parts.push({ chapter, from, to: null });
    for (let c = chapter + 1; c < endChapter; c++) parts.push({ chapter: c, from: 1, to: null });
    parts.push({ chapter: endChapter, from: 1, to });
    chapter = endChapter;
  }
  return parts;
}

export interface PassageVerse extends PlainVerse {
  chapter: number;
  /** Verses were left out between this one and the one before it. */
  gap: boolean;
}

/**
 * The verses of a passage, in reading order, each printed once.
 * `complete` is false when the database lacks a verse the citation names:
 * the page says so rather than printing the rest as if it were everything.
 */
export function passageVerses(
  parts: PassagePart[],
  chapters: Map<number, unknown>,
): { verses: PassageVerse[]; complete: boolean } {
  const verses: PassageVerse[] = [];
  const seen = new Set<string>();
  let complete = parts.length > 0;

  for (const part of parts) {
    const all = extractVerses(chapters.get(part.chapter));
    const last = part.to ?? Math.max(0, ...all.map((v) => v.last ?? v.number));
    if (last < part.from) complete = false;
    for (let n = part.from; n <= last; n++) {
      const verse = all.find((v) => coversVerse(v, n));
      // Joined verses are one: print them once, whole, even if only one is named.
      const key = `${part.chapter}:${verse?.number ?? n}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!verse) { complete = false; continue; }
      const prev = verses[verses.length - 1];
      const gap = !!prev && prev.chapter === part.chapter && verse.number !== (prev.last ?? prev.number) + 1;
      verses.push({ ...verse, chapter: part.chapter, gap });
    }
  }
  return { verses, complete };
}

// ---------- dates and links ----------
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** A YYYY-MM-DD key moved by whole days. Done in UTC so no clock change can skip a day. */
export function shiftDateKey(key: string, days: number): string {
  return new Date(Date.parse(`${key}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}

/** "#daily" → { date: null } (today); "#daily/2026-12-25" → that day; anything else → null. */
export function parseDailyHash(hash: string): { date: string | null } | null {
  const m = /^#daily(?:\/(.+))?$/.exec(hash);
  if (!m) return null;
  const ok = m[1] && DATE_KEY.test(m[1]) && !Number.isNaN(Date.parse(`${m[1]}T00:00:00Z`));
  return { date: ok ? m[1] : null };
}
