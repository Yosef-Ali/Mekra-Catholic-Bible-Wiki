import { describe, expect, it } from 'vitest';
import step1 from '../scripts/data/print-repairs-2026-12.json';
import step2 from '../scripts/data/print-wording-2026-12.json';
import { mark, patchContent, plan, versesOf } from '../scripts/lib/repair-from-print.mjs';

type Repair = { book: string; chapter: number; mode: string; verses: [number, string, number?][] };
const all = [...step1.chapters, ...step2.chapters] as unknown as Repair[];

describe('repair data', () => {
  it('has clean, ordered verses', () => {
    for (const r of all) {
      r.verses.forEach(([n, text], i) => {
        const at = `${r.book} ${r.chapter}:${n}`;
        if (i) expect(n, at).toBeGreaterThan(r.verses[i - 1][0]);
        expect(text.length, at).toBeGreaterThan(3);
        expect(text, at).not.toMatch(/[\u00ad\u200b\u2060]|\s{2}|\s[።፤፥፣፦]/);
      });
    }
  });
  it('has no words broken into letters (Matthew 7:1 once read “እን ዳ ይ ፈረድባችሁ”)', () => {
    // One-letter words that exist, and letters that stand before a figure or an abbreviation.
    const real = /^[ናኑያከበሺሆየሁኛኪሜዓህ]$/;
    for (const r of step1.chapters as unknown as Repair[]) for (const [n, text] of r.verses) {
      if (r.book === 'Lamentations') continue; // its verses open with Hebrew letter names (ፌ, ሄ)
      const alone = text.split(/[\s“”‘’«»።፤፥፣፦!?().,]+/).filter((w) => /^[\u1200-\u135a]$/.test(w) && !real.test(w));
      expect(alone, `${r.book} ${r.chapter}:${n}`).toEqual([]);
    }
  });
  it('replaces whole chapters from verse 1', () => {
    for (const r of all.filter((x) => x.mode === 'replace')) expect(r.verses[0][0], `${r.book} ${r.chapter}`).toBe(1);
  });
});

describe('patchContent', () => {
  const v = (verse_number: number | string, text: string) => ({ verse_number, text, indent: 0, is_new_paragraph: false });
  const chapter = () => ({ sections: [{ type: 'prose', verses: [v(1, 'አንድ'), v('3-4', 'ሦስት ያረጀ')] }, { type: 'poetry', verses: [v(3, 'ሦስት'), v(4, 'አራት'), v(6, 'ስድስት')] }] });

  it('changes only the listed verses, in order, and removes repeats', () => {
    const repair = { verses: [[2, 'ሁለት'], [3, 'ሦስት አራት', 4], [7, 'ሰባት']], was: { 3: [mark('ሦስት ያረጀ'), mark('ሦስት'), mark('አራት')] } };
    const { content } = patchContent(chapter(), repair);
    expect(versesOf(content)).toEqual([[1, 'አንድ'], [2, 'ሁለት'], ['3-4', 'ሦስት አራት'], [6, 'ስድስት'], [7, 'ሰባት']]);
    expect(patchContent(content, repair).changed).toBe(0); // running it twice is safe
  });
  it('removes a verse that belongs to another chapter', () => {
    expect(versesOf(patchContent(chapter(), { verses: [], drop: { 6: [mark('ስድስት')] } }).content).length).toBe(4);
  });
  it('refuses when a verse was edited since the check, or already exists', () => {
    expect(patchContent(chapter(), { verses: [[1, 'አዲስ']], was: { 1: [mark('ሌላ')] } }).conflict).toBe(1);
    expect(patchContent(chapter(), { verses: [[1, 'አዲስ']] }).conflict).toBe(1);
    expect(patchContent(chapter(), { verses: [], drop: { 6: [mark('ሌላ')] } }).conflict).toBe('6');
  });
  it('refuses an emptied chapter', () => {
    expect(patchContent({ sections: [] }, { verses: [[1, 'ሀ']] }).conflict).toBe(1);
  });
  it('keeps the quotation style of the chapter', () => {
    const c = { sections: [{ type: 'prose', verses: [v(1, '«ሀ»'), v(2, 'ለ')] }] };
    expect(versesOf(patchContent(c, { verses: [[2, '“ሐ”']], was: { 2: [mark('ለ')] } }).content)[1][1]).toBe('«ሐ»');
  });
});

it('notices a spacing-only difference in a whole chapter', async () => {
  const repair = { book: 'X', chapter: 1, mode: 'replace', kind: 'wrong-text', headings: [], verses: [[1, 'አትፍረዱ።']] };
  const sql = async () => [{ id: 1, content: { sections: [{ verses: [{ verse_number: 1, text: 'አት ፍ ረዱ።' }] }] }, formatting_rules: null, hash: 'h' }];
  expect((await plan(sql, [repair]))[0].action).toBe('write');
});
