/**
 * The song of the day (የዛሬ መዝሙር): a hymn that answers the day's Gospel, or the
 * feast. The hymns and the reasons are in day-songs.json. It names the hymn
 * only; the words of the hymns are not in the app.
 *
 * The website has the same file and the same list: change both together.
 */
import list from './day-songs.json';
import { parsePassage } from './passage';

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
