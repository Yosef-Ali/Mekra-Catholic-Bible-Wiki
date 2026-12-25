import { describe, expect, it } from 'vitest';
import two from '../scripts/data/print-headings-two-at-one-verse-2026-12.json';
import meaning from '../scripts/data/print-headings-step2-meaning-2026-12.json';
import slips from '../scripts/data/print-headings-slips-2026-12.json';
import { firstVerse, headingsByVerse } from '../services/headings';

describe('headingsByVerse', () => {
  it('keeps every heading at a verse, in printed order', () => {
    const map = headingsByVerse([{ verse: 9, text: 'ሀ' }, { verse: 23, text: 'ለ' }, { verse: 23, text: 'ሐ' }]);
    expect(map.get(9)).toEqual(['ሀ']);
    expect(map.get(23)).toEqual(['ለ', 'ሐ']);
  });
  it('finds the first number of joined verses', () => {
    expect([firstVerse(3), firstVerse('34-35'), firstVerse(undefined)]).toEqual([3, 34, 0]);
  });
  it('accepts a chapter without headings', () => {
    expect(headingsByVerse(undefined).size).toBe(0);
    expect(headingsByVerse(null).size).toBe(0);
  });
});

describe('heading lists', () => {
  it('put the printed heading, with misprints put right, at each changed verse', () => {
    for (const list of [two, meaning, slips]) for (const b of list.books) for (const c of b.chapters) {
      const map = headingsByVerse((c.subtitles as [number, string][]).map(([verse, text]) => ({ verse, text })));
      for (const change of c.changes as { verse: number; print: string | string[]; heading?: string | string[] }[]) {
        const wanted = [change.heading ?? change.print].flat(), shown = map.get(change.verse) ?? [];
        // The slips list names only the heading it corrects, not its neighbours at the verse.
        if (list === slips) expect(shown, `${b.book} ${c.chapter}:${change.verse}`).toEqual(expect.arrayContaining(wanted));
        else expect(shown, `${b.book} ${c.chapter}:${change.verse}`).toEqual(wanted);
      }
      const verses = c.subtitles.map(([v]) => Number(v));
      expect(verses, `${b.book} ${c.chapter}`).toEqual([...verses].sort((x, y) => x - y));
    }
  });
});
