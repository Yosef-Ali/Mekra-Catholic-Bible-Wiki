/**
 * Emmaus API client — talks to the web app's Express backend.
 *
 * The backend runs at the Vite dev server (same origin in dev),
 * or a deployed URL in production.
 *
 * For native (Expo Go on phone), we use expo-constants to
 * auto-detect the LAN IP the phone is already talking to.
 */

import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { firstVerse, lastVerse } from './passage';

function getDevHost(): string {
  if (Platform.OS === 'web') return 'localhost';

  // Expo Go sets hostUri to "192.168.x.x:8085" — grab the IP part.
  const hostUri = Constants.expoConfig?.hostUri ?? Constants.manifest2?.extra?.expoGo?.debuggerHost;
  if (hostUri) {
    const ip = hostUri.split(':')[0];
    if (ip) return ip;
  }

  // Fallback to LAN IP
  return '192.168.1.3';
}

const DEV_HOST = getDevHost();

export const API_BASE = __DEV__
  ? `http://${DEV_HOST}:5173/api`
  : 'https://fana-catholic-bible.vercel.app/api';

// Log the resolved API base so we can debug connection issues
if (__DEV__) {
  console.log(`[Emmaus API] base = ${API_BASE} (platform: ${Platform.OS})`);
}

export interface WikiPage {
  page_type: string;
  slug: string;
  title_en: string;
  title_am: string | null;
  compendium_q: string | null;
  sources: string | null;
  bible_ref_count: number;
  wiki_updated_at: string | null;
  // full page only:
  frontmatter?: Record<string, string>;
  body_md?: string;
  links?: string[];
  bible_refs?: BibleRef[];
  preview?: string;
}

/** A scripture reference attached to a wiki page. */
export interface BibleRef {
  book: string;
  chapter: number;
  verses: string;
}

/** A single rendered line in the Bible reader. */
export interface DisplayVerse {
  type: 'verse' | 'header' | 'subtitle';
  number: number;
  /** Set when the print joins verses: 34 with last 35. */
  last?: number;
  text: string;
  isNewParagraph?: boolean;
}

export interface ChapterContent {
  content: unknown;
  formattingRules: any | null;
}

export interface BookIntroduction {
  display_title: string | null;   // e.g. የጌታችን የኢየሱስ ክርስቶስ ወንጌል · ቅዱስ ሉቃስ እንደ ጻፈው
  introduction: string;           // መግቢያ prose from the printed Emmaus edition
  outline_heading: string | null; // usually አጠቃላይ የመጽሐፉ ይዘት
  outline: string[];              // outline entries with verse ranges
  source_page: number | null;
}

export interface BibleBook {
  id: number;
  name: string;
  amharicName: string;
  chapters: number;
  section: 'OT' | 'NT' | 'Apocrypha';
  introduction?: BookIntroduction | null;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  count?: number;
  error?: string;
}

/**
 * The request did not produce an answer: no connection, a timeout, or a
 * server error. Distinct from "the server answered and there is nothing
 * there", which apiFetch reports as null.
 */
export class ApiError extends Error {
  constructor(message: string, public readonly status?: number) {
    super(message);
    this.name = 'ApiError';
  }
}

const REQUEST_TIMEOUT_MS = 20000;

/**
 * GET an API path.
 *
 *   - resolves with the data on success
 *   - resolves with null when the server says it does not exist (404, or
 *     success:false) — a real answer, e.g. a wiki slug with no page
 *   - throws ApiError when there was no usable answer at all
 *
 * It used to return null for every failure, so screens could not tell
 * "offline" from "empty": with no connection the reader said "This chapter
 * isn't available yet" and the teaching list simply showed nothing.
 */
async function apiFetch<T>(path: string): Promise<T | null> {
  const url = `${API_BASE}${path}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  let res: Response;
  try {
    if (__DEV__) console.log(`[Emmaus API] GET ${url}`);
    res = await fetch(url, { signal: controller.signal });
  } catch (e: unknown) {
    if (__DEV__) console.warn(`[Emmaus API] FAILED ${url}`, e instanceof Error ? e.message : e);
    throw new ApiError('No connection');
  } finally {
    clearTimeout(timer);
  }

  if (res.status === 404) return null;
  if (!res.ok) {
    if (__DEV__) console.warn(`[Emmaus API] ${res.status} from ${url}`);
    throw new ApiError(`Server error (${res.status})`, res.status);
  }

  let json: ApiResponse<T>;
  try {
    json = await res.json();
  } catch {
    throw new ApiError('Unreadable response', res.status);
  }
  if (__DEV__) console.log(`[Emmaus API] OK ${path} — ${json.count ?? '?'} items`);
  return json.success ? json.data : null;
}

/** Fetch all teaching articles (slim list) */
export async function fetchTeachings(): Promise<WikiPage[]> {
  return (await apiFetch<WikiPage[]>('/wiki?type=teaching')) ?? [];
}

/**
 * Fetch a single wiki page by slug.
 *
 * `type` is an optional hint. Related-page links carry the *folder* name
 * (plural: `concepts`, `figures`, `places`, `themes`) while the DB stores the
 * singular `page_type` (`concept`, `figure`, ...), so a typed lookup can miss.
 * We try the typed lookup first (disambiguates slug collisions like
 * teaching/baptism vs comparative/baptism), then fall back to slug-only —
 * mirroring the web DesktopArticle, which fetches slug-only on purpose.
 * Slug is URI-encoded so Amharic-script slugs resolve.
 */
export async function fetchWikiPage(slug: string, type?: string): Promise<WikiPage | null> {
  const s = encodeURIComponent(slug);
  if (type) {
    const singular = type.replace(/s$/, '');
    const typed = await apiFetch<WikiPage>(`/wiki?slug=${s}&type=${encodeURIComponent(singular)}`);
    if (typed) return typed;
  }
  return apiFetch<WikiPage>(`/wiki?slug=${s}`);
}

let wikiIndex: Promise<WikiPage[]> | null = null;

/**
 * Slim list of every wiki page, for looking up titles. Kept for as long as
 * the app is open; a failed request is not kept, so the next call tries again.
 */
export function fetchWikiIndex(): Promise<WikiPage[]> {
  if (!wikiIndex) {
    wikiIndex = apiFetch<WikiPage[]>('/wiki').then((pages) => pages ?? []);
    wikiIndex.catch(() => { wikiIndex = null; });
  }
  return wikiIndex;
}

/** Search wiki pages */
export async function searchWiki(query: string): Promise<WikiPage[]> {
  if (!query || query.length < 1) return [];
  return (await apiFetch<WikiPage[]>(`/wiki?search=${encodeURIComponent(query)}`)) ?? [];
}

/** Fetch all Bible books */
export async function fetchBooks(): Promise<BibleBook[]> {
  return (await apiFetch<BibleBook[]>('/books')) ?? [];
}

// ---------- Daily Mass readings (both rites) ----------
export interface DailyReading {
  type: string; label: string; labelAm: string; citation: string;
  book?: string; chapter?: number; verses?: string;
  /** Ge'ez rite: the first words of the ምስባክ, the anaphora of the day, the Sunday hymn. */
  geez?: string; anaphora?: string; hymn?: string;
}
export interface RiteDaily {
  liturgical: any;
  celebration?: string | null;
  readings: DailyReading[] | null;
  source?: string;
  verified?: boolean;
}
export interface DailyReadingsData { date: string; roman: RiteDaily; geez: RiteDaily }

/**
 * Today on the reader's own clock. The server's "today" is the UTC date: in
 * Dallas that is already tomorrow by early evening, and in Addis Ababa it is
 * still yesterday until 3 in the morning.
 */
export function localDateKey(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export async function fetchDailyReadings(date: string = localDateKey()): Promise<DailyReadingsData | null> {
  return await apiFetch<DailyReadingsData>(`/readings/${date}`);
}

/** Fetch Bible books by section */
export async function fetchBooksBySection(section: 'OT' | 'NT' | 'Apocrypha'): Promise<BibleBook[]> {
  return (await apiFetch<BibleBook[]>(`/books/section/${section}`)) ?? [];
}

/** Fetch concept pages (glossary) */
export async function fetchConcepts(): Promise<WikiPage[]> {
  // DB page_type is singular ('concept'); the 'concepts' folder name won't match.
  return (await apiFetch<WikiPage[]>('/wiki?type=concept')) ?? [];
}

/**
 * Fetch comparative pages (Catholic vs other traditions).
 *
 * These live in a deliberately separate, opt-in section so the main teaching
 * layer stays purely Catholic. Returns [] on any failure so the Home screen
 * can degrade gracefully when the section is empty or the backend is offline.
 */
export async function fetchComparatives(): Promise<WikiPage[]> {
  return (await apiFetch<WikiPage[]>('/wiki?type=comparative')) ?? [];
}

/** Fetch a single chapter's verse content from the database. */
export async function fetchChapterContent(
  bookId: number,
  chapter: number,
): Promise<ChapterContent | null> {
  const data = await apiFetch<{ content: unknown; formattingRules?: any }>(
    `/chapters/${bookId}/${chapter}`,
  );
  if (!data) return null;
  return { content: data.content, formattingRules: data.formattingRules ?? null };
}

/**
 * Parse raw chapter content into displayable verses.
 *
 * Handles the three shapes the backend can return:
 *   1. { sections: [{ title?, type?, verses: [{ verse_number, text, ... }] }] }
 *   2. an array of verse objects
 *   3. a plain string
 *
 * Strips any leading Ge'ez numeral prefix from verse text (the verse number
 * is rendered separately), matching the web reader.
 */
export function parseVerses(raw: unknown, rules: any | null): DisplayVerse[] {
  if (!raw) return [];
  const strip = (t: string) => (t || '').replace(/^[፩-፼]+/, '').trim();

  // Shape 1: structured sections
  if (typeof raw === 'object' && raw !== null && Array.isArray((raw as any).sections)) {
    const out: DisplayVerse[] = [];
    const paragraphBreaks: number[] = rules?.paragraphBreaks ?? [];
    // The print sometimes sets two or three headings above one verse: keep all, in order.
    const headings = new Map<number, string[]>();
    for (const { verse, text } of rules?.subtitles ?? []) {
      headings.set(verse, [...(headings.get(verse) ?? []), text]);
    }
    for (const section of (raw as any).sections) {
      if (section.title) {
        out.push({ type: 'header', number: 0, text: section.title });
      }
      if (Array.isArray(section.verses)) {
        for (const v of section.verses) {
          const num = firstVerse(v.verse_number || v.number);
          for (const text of headings.get(num) ?? []) {
            out.push({ type: 'subtitle', number: num, text });
          }
          out.push({
            type: 'verse',
            number: num,
            last: lastVerse(v.verse_number || v.number),
            text: strip(v.text),
            isNewParagraph: paragraphBreaks.includes(num) || !!v.is_new_paragraph,
          });
        }
      }
    }
    return out;
  }

  // Shape 2: flat verse array
  if (Array.isArray(raw)) {
    return raw.map((v: any) => ({
      type: 'verse' as const,
      number: v.verse_number || v.number || 0,
      text: strip(v.text),
    }));
  }

  // Shape 3: plain string
  if (typeof raw === 'string') {
    return [{ type: 'verse', number: 1, text: raw }];
  }
  return [];
}

/**
 * Expand a verse-range string ("3", "3-12", "3,5,9") into a set of verse
 * numbers, used to highlight the verses a scripture link points at.
 */
export function parseVerseRange(verses?: string): Set<number> {
  const set = new Set<number>();
  if (!verses) return set;
  for (const part of verses.split(/[,;]/)) {
    const range = part.trim().match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if (range) {
      const start = parseInt(range[1], 10);
      const end = parseInt(range[2], 10);
      for (let n = start; n <= end; n++) set.add(n);
    } else {
      const single = parseInt(part.trim(), 10);
      if (!Number.isNaN(single)) set.add(single);
    }
  }
  return set;
}

/**
 * Resolve a scripture-link book name (English or Amharic) to a loaded
 * BibleBook, mirroring the web reader's tolerant matching.
 */
export function matchBook(books: BibleBook[], name: string): BibleBook | undefined {
  const n = name.trim();
  return books.find(
    (b) =>
      b.name === n ||
      b.amharicName === n ||
      b.amharicName?.includes(n) ||
      b.name.toLowerCase() === n.toLowerCase(),
  );
}
