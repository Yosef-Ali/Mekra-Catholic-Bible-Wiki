import { describe, expect, it } from 'vitest';
import two from '../scripts/data/print-headings-two-at-one-verse-2026-12.json';
import meaning from '../scripts/data/print-headings-step2-meaning-2026-12.json';
import { headingsByVerse } from '../services/headings';

describe('headingsByVerse', () => {
  it('keeps every heading at a verse, in printed order', () => {
    const map = headingsByVerse([{ verse: 9, text: 'ሀ' }, { verse: 23, text: 'ለ' }, { verse: 23, text: 'ሐ' }]);
    expect(map.get(9)).toEqual(['ሀ']);
    expect(map.get(23)).toEqual(['ለ', 'ሐ']);
  });
  it('accepts a chapter without headings', () => {
    expect(headingsByVerse(undefined).size).toBe(0);
    expect(headingsByVerse(null).size).toBe(0);
  });
});

describe('heading lists', () => {
  it('put exactly the printed headings at each changed verse', () => {
    for (const list of [two, meaning]) for (const b of list.books) for (const c of b.chapters) {
      const map = headingsByVerse((c.subtitles as [number, string][]).map(([verse, text]) => ({ verse, text })));
      for (const { verse, print } of c.changes) expect(map.get(verse) ?? [], `${b.book} ${c.chapter}:${verse}`).toEqual([print].flat());
      const verses = c.subtitles.map(([v]) => Number(v));
      expect(verses, `${b.book} ${c.chapter}`).toEqual([...verses].sort((x, y) => x - y));
    }
  });
});
