import { describe, expect, it } from 'vitest';
import two from '../scripts/data/print-headings-two-at-one-verse-2026-12.json';
import meaning from '../scripts/data/print-headings-step2-meaning-2026-12.json';
import slips from '../scripts/data/print-headings-slips-2026-12.json';
import law from '../scripts/data/print-headings-step3-1-law-2026-12.json';
import history from '../scripts/data/print-headings-step3-2-history-2026-12.json';
import wisdom from '../scripts/data/print-headings-step3-3-wisdom-2026-12.json';
import prophets from '../scripts/data/print-headings-step3-4-prophets-2026-12.json';
import newTestament from '../scripts/data/print-headings-step3-5-new-testament-2026-12.json';
import { coversVerse, firstVerse, headingsByVerse, lastVerse, verseLabel } from '../services/headings';

describe('headingsByVerse', () => {
  it('keeps every heading at a verse, in printed order', () => {
    const map = headingsByVerse([{ verse: 9, text: 'ሀ' }, { verse: 23, text: 'ለ' }, { verse: 23, text: 'ሐ' }]);
    expect(map.get(9)).toEqual(['ሀ']);
    expect(map.get(23)).toEqual(['ለ', 'ሐ']);
  });
  it('finds the first number of joined verses', () => {
    expect([firstVerse(3), firstVerse('34-35'), firstVerse(undefined)]).toEqual([3, 34, 0]);
  });
  it('prints both numbers of joined verses, and finds either', () => {
    expect([lastVerse(3), lastVerse('34-35'), lastVerse(undefined)]).toEqual([3, 35, 0]);
    expect([verseLabel({ number: 3, last: 3 }), verseLabel({ number: 3 }), verseLabel({ number: 34, last: 35 })]).toEqual(['3', '3', '34-35']);
    expect([33, 34, 35, 36].map((n) => coversVerse({ number: 34, last: 35 }, n))).toEqual([false, true, true, false]);
  });
  it('accepts a chapter without headings', () => {
    expect(headingsByVerse(undefined).size).toBe(0);
    expect(headingsByVerse(null).size).toBe(0);
  });
});

describe('heading lists', () => {
  it('put the printed heading, with misprints put right, at each changed verse', () => {
    type List = { books: { book: string; chapters: { chapter: number; subtitles: unknown[][]; changes?: unknown[] }[] }[] };
    const whole: List[] = [two, meaning];
    for (const list of [...whole, slips, law, history, wisdom, prophets, newTestament] as List[]) for (const b of list.books) for (const c of b.chapters) {
      const map = headingsByVerse((c.subtitles as [number, string][]).map(([verse, text]) => ({ verse, text })));
      for (const change of (c.changes ?? []) as { verse: number; print: string | string[]; heading?: string | string[] }[]) {
        const wanted = [change.heading ?? change.print].flat(), shown = map.get(change.verse) ?? [];
        // Later lists name only the heading they change, not its neighbours at the verse.
        expect(shown, `${b.book} ${c.chapter}:${change.verse}`).toEqual(whole.includes(list) ? wanted : expect.arrayContaining(wanted));
      }
      const verses = c.subtitles.map(([v]) => Number(v));
      expect(verses, `${b.book} ${c.chapter}`).toEqual([...verses].sort((x, y) => x - y));
    }
  });
});
