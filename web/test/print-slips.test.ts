import { describe, expect, it } from 'vitest';
import list from '../scripts/data/print-slips-2026-12.json';
import { correctChapter } from '../scripts/lib/print-slips.mjs';

const chapter = (...verses: [string | number, string][]) => ({
  sections: [{ type: 'prose', verses: verses.map(([verse_number, text]) => ({ verse_number, text, is_new_paragraph: false })) }],
});
const texts = (c: any) => c.sections[0].verses.map((v: any) => v.text);

describe('correctChapter', () => {
  it('changes only the listed word in the listed verse', () => {
    const before = chapter([1, '«አግዚአብሔር» አለ፤'], [2, 'አግዚአብሔር።']);
    const r = correctChapter(before, [{ verse: 1, print: 'አግዚአብሔር', right: 'እግዚአብሔር' }]);
    expect(texts(r.content)).toEqual(['«እግዚአብሔር» አለ፤', 'አግዚአብሔር።']);
    expect(r.changed).toBe(1);
    expect(texts(before)[0]).toContain('አግዚአብሔር');
  });
  it('never touches part of a longer word', () => {
    const r = correctChapter(chapter([1, 'መቃብር መቃብ']), [{ verse: 1, print: 'መቃብ', right: 'መቃብር' }]);
    expect(texts(r.content)).toEqual(['መቃብር መቃብር']);
  });
  it('finds a verse printed together with its neighbour', () => {
    expect(correctChapter(chapter(['20-21', 'ግነ']), [{ verse: 21, print: 'ግነ', right: 'ግን' }]).changed).toBe(1);
  });
  it('finds the word as the app has it where that differs from the print', () => {
    const r = correctChapter(chapter([4, 'ከፍልስ\u00adጥአማውያን ጋር']), [{ verse: 4, print: 'ከፍልስጥአማውያን', app: 'ከፍልስ\u00adጥአማውያን', right: 'ከፍልስጥኤማውያን' }]);
    expect(texts(r.content)).toEqual(['ከፍልስጥኤማውያን ጋር']);
  });
  it('leaves a verse alone when it is already right or reads differently', () => {
    const r = correctChapter(chapter([1, 'ግን'], [2, 'ሌላ'], [3, 'ግነ ግነ']), [1, 2, 3, 9].map((verse) => ({ verse, print: 'ግነ', right: 'ግን' })));
    expect(r.changed).toBe(0);
    expect(r.already.map((s: any) => s.verse)).toEqual([1]);
    expect(r.differs.map((s: any) => s.verse)).toEqual([2, 3, 9]);
    expect(texts(r.content)).toEqual(['ግን', 'ሌላ', 'ግነ ግነ']);
  });
});

describe('the list of slips', () => {
  it('names each place once and really changes the word', () => {
    const seen = new Set<string>();
    for (const s of list.slips) {
      const key = `${s.book} ${s.chapter}:${s.verse} ${s.print}`;
      expect(seen.has(key), key).toBe(false);
      seen.add(key);
      expect(s.print, key).not.toBe(s.right);
      expect(`${s.print}${s.right}`, key).toMatch(/^[\u1200-\u135a ]+$/);
    }
    expect(seen.size).toBeGreaterThan(400);
  });
});
