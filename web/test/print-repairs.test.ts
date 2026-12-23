import { describe, expect, it } from 'vitest';
import data from '../scripts/data/print-repairs-2026-12.json';

describe('print repair data', () => {
  it.each(data.chapters.map((c) => [`${c.book} ${c.chapter}`, c] as const))('%s is complete and clean', (_name, c) => {
    const verses = c.verses as [number, string][];
    expect(verses[0][0]).toBe(1);
    for (let i = 1; i < verses.length; i++) {
      expect(verses[i][0]).toBeGreaterThan(verses[i - 1][0]);
      // Only Sirach skips verse numbers in the printed edition.
      if (c.book !== 'Sirach') expect(verses[i][0]).toBe(verses[i - 1][0] + 1);
    }
    for (const [, text] of verses) {
      expect(text.length).toBeGreaterThan(5);
      expect(text).not.toMatch(/[\d\u00ad\u200b\u2060]/);
    }
    expect(verses[verses.length - 1][1]).toMatch(/[።!?»”’)፤፥፦]$/);
  });
});
