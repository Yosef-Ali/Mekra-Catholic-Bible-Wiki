/**
 * Section headings by the verse they stand above, in printed order. The print
 * sometimes sets two or three above one verse (a part title, then the section
 * heading), and all of them are shown.
 */
export function headingsByVerse(subtitles?: Array<{ verse: number; text: string }> | null): Map<number, string[]> {
  const map = new Map<number, string[]>();
  for (const { verse, text } of subtitles ?? []) map.set(verse, [...(map.get(verse) ?? []), text]);
  return map;
}

/** The number a verse starts at: the print joins some verses, stored as "34-35". */
export const firstVerse = (n: number | string | null | undefined): number => parseInt(String(n), 10) || 0;

/** The number a verse ends at: "34-35" → 35, 34 → 34. */
export const lastVerse = (n: number | string | null | undefined): number => parseInt(String(n).split('-').pop() ?? '', 10) || firstVerse(n);

/** The number to print beside a verse: "34-35" for joined verses. */
export const verseLabel = (v: { number: number; last?: number }): string => (v.last && v.last > v.number ? `${v.number}-${v.last}` : String(v.number));

/** Is verse `n` this one, or one of the verses joined in it? */
export const coversVerse = (v: { number: number; last?: number }, n: number): boolean => n >= v.number && n <= (v.last ?? v.number);
