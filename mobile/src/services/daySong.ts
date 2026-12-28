/**
 * The song of the day (የዛሬ መዝሙር): a hymn that answers the day's Gospel, or the
 * feast. The hymns and the reasons are in day-songs.json. It names the hymn
 * only; the words of the hymns are not in the app. Beside it stands the psalm
 * the Mass sings that day, in full, from the Bible database.
 *
 * The website has the same file and the same list: change both together.
 */
import list from './day-songs.json';
import { parsePassage, PassageVerse } from './passage';

export interface DaySong { song: string; why: string }

const FEASTS = (list.feasts as [string, number, string][]).map(([words, song, why]) => ({ words: new RegExp(words), song, why }));
const GOSPELS = list.gospels as [string, number, number, number, number, string][];
const name = (n: number) => (list.songs as Record<string, string>)[n];

/** The hymn whose passage shares the most verses with the Gospel of the day. */
export function songForGospel(gospel: { book?: string; citation: string } | undefined): DaySong | null {
  if (!gospel?.book) return null;
  let best: { shared: number; song: number; why: string } | null = null;
  const parts = parsePassage(gospel.citation);
  for (const [book, chapter, from, to, song, why] of GOSPELS) {
    if (book !== gospel.book) continue;
    let shared = 0;
    for (const p of parts) {
      if (p.chapter === chapter) shared += Math.max(0, Math.min(p.to ?? to, to) - Math.max(p.from, from) + 1);
    }
    if (shared > 0 && (!best || shared > best.shared)) best = { shared, song, why };
  }
  return best && { song: name(best.song), why: best.why };
}

/** A great feast, a feast of Our Lady or of the Cross comes before the Gospel. */
export function daySong(dayName: string | null | undefined, gospel: { book?: string; citation: string } | undefined): DaySong | null {
  const feast = dayName ? FEASTS.find((f) => f.words.test(dayName)) : undefined;
  return feast ? { song: name(feast.song), why: feast.why } : songForGospel(gospel);
}

// ---------- the psalm of the day, to read, sing, copy and share ----------

/** Holy Week days without a Mass: the psalm Christ prayed on the cross, and the psalm of repentance. */
const HOLY_WEEK: [RegExp, DayPsalm][] = [
  [/ስቅለት/, { chapter: 22, from: 2, to: 2 }],
  [/ሕማማት/, { chapter: 51, from: 3, to: 3 }],
];

export interface DayPsalm { chapter: number; from: number; to: number }

/** The psalm the day's Mass sings (ምስባክ), and the verses it takes from it. */
export function dayPsalm(dayName: string | null | undefined, readings: { type: string; book?: string; citation: string }[]): DayPsalm | null {
  const parts = parsePassage(readings.find((r) => r.type === 'psalm' && r.book === 'Psalms')?.citation ?? '');
  if (parts.length) {
    const same = parts.filter((p) => p.chapter === parts[0].chapter);
    return { chapter: parts[0].chapter, from: parts[0].from, to: same[same.length - 1].to ?? parts[0].from };
  }
  const holy = readings.length === 0 && dayName ? HOLY_WEEK.find(([words]) => words.test(dayName)) : undefined;
  return holy?.[1] ?? null;
}

/** The whole psalm; of Psalm 119, with its 176 verses, the stanza of eight that holds the day's verses. */
export function singable(verses: PassageVerse[], psalm: DayPsalm): { verses: PassageVerse[]; whole: boolean } {
  if (psalm.chapter !== 119) return { verses, whole: true };
  const first = Math.floor((psalm.from - 1) / 8) * 8 + 1;
  const last = Math.max(first + 7, psalm.to);
  return { verses: verses.filter((v) => (v.last ?? v.number) >= first && v.number <= last), whole: false };
}

/** What is copied or shared. */
export function psalmText(title: string, verses: PassageVerse[], url?: string): string {
  const lines = verses.map((v) => `${v.last ? `${v.number}-${v.last}` : v.number} ${v.text}`);
  return [title, '', ...lines, '', 'ኤማሁስ የካቶሊክ መጽሐፍ ቅዱስ', ...(url ? [url] : [])].join('\n');
}
