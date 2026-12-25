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
