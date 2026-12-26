import { describe, expect, it } from 'vitest';
import { parseDailyHash, parsePassage, passageVerses, shiftDateKey } from '../services/passage';
import { romanDay } from '../server/liturgical';

const chapter = (n: number) => Array.from({ length: n }, (_, i) => ({ number: i + 1, text: `v${i + 1}` }));
const numbers = (citation: string, chapters: Record<number, unknown>) => {
  const r = passageVerses(parsePassage(citation), new Map(Object.entries(chapters).map(([k, v]) => [Number(k), v])));
  return { list: r.verses.map((v) => `${v.gap ? '…' : ''}${v.chapter}:${v.number}`), complete: r.complete };
};

describe('parsePassage', () => {
  it('reads the usual forms', () => {
    expect(parsePassage('Isaiah 52:7-10')).toEqual([{ chapter: 52, from: 7, to: 10 }]);
    expect(parsePassage('1 John 1:5–2:2')).toEqual([{ chapter: 1, from: 5, to: null }, { chapter: 2, from: 1, to: 2 }]);
    expect(parsePassage('Psalm 98')).toEqual([{ chapter: 98, from: 1, to: null }]);
    expect(parsePassage('Song of Songs 2:8-14')).toEqual([{ chapter: 2, from: 8, to: 14 }]);
  });
  it('reads half verses, lists and changes of chapter', () => {
    expect(parsePassage('Ps 98:1, 2-3ab, 3cd-4')).toEqual([
      { chapter: 98, from: 1, to: 1 }, { chapter: 98, from: 2, to: 3 }, { chapter: 98, from: 3, to: 4 }]);
    expect(parsePassage('2 Samuel 7:1-5; 8:12')).toEqual([{ chapter: 7, from: 1, to: 5 }, { chapter: 8, from: 12, to: 12 }]);
  });
  it('reads "and" and "&", also beside half verses', () => {
    const verses = (c: string) => parsePassage(c).map((p) => `${p.chapter}:${p.from}-${p.to}`);
    expect(verses('Psalm 31:3cd-4, 6 and 8ab, 16bc and 17')).toEqual(['31:3-4', '31:6-6', '31:8-8', '31:16-16', '31:17-17']);
    expect(verses('Psalm 97:1 and 2b, 6 and 7c, 9')).toEqual(['97:1-1', '97:2-2', '97:6-6', '97:7-7', '97:9-9']);
    expect(verses('Psalm 78:3 & 4bc, 6c-7, 8')).toEqual(['78:3-3', '78:4-4', '78:6-7', '78:8-8']);
  });
  it('takes the long form when a short one is offered', () => {
    expect(parsePassage('John 1:1-18 or 1:1-5, 9-14')).toEqual([{ chapter: 1, from: 1, to: 18 }]);
  });
  it('returns nothing rather than guess', () => {
    for (const bad of ['', 'John', 'John 1:18-1', 'John 1:1-18 (long)', 'John 9:1-3:4', 'John 1:1-20:3']) expect(parsePassage(bad)).toEqual([]);
  });
});

describe('passageVerses', () => {
  it('prints each verse once and marks what was left out', () => {
    expect(numbers('Ps 98:1, 2-3ab, 3cd-4, 7', { 98: chapter(9) })).toEqual({ list: ['98:1', '98:2', '98:3', '98:4', '…98:7'], complete: true });
  });
  it('runs across a chapter', () => {
    expect(numbers('Is 8:22-9:2', { 8: chapter(23), 9: chapter(20) }).list).toEqual(['8:22', '8:23', '9:1', '9:2']);
  });
  it('says so when a verse is not in the database', () => {
    expect(numbers('John 1:2-4', { 1: chapter(3) })).toEqual({ list: ['1:2', '1:3'], complete: false });
    expect(numbers('John 1:2-4', { 1: '' })).toEqual({ list: [], complete: false });
    expect(numbers('Psalm 98', { 98: '' })).toEqual({ list: [], complete: false });
  });
});

describe('dates and links', () => {
  it('moves by whole days', () => {
    expect(shiftDateKey('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftDateKey('2028-03-01', -1)).toBe('2028-02-29');
  });
  it('reads the page address', () => {
    expect(parseDailyHash('#daily')).toEqual({ date: null });
    expect(parseDailyHash('#daily/2026-12-25')).toEqual({ date: '2026-12-25' });
    expect(parseDailyHash('#daily/2026-99-99')).toEqual({ date: null });
    expect(parseDailyHash('#dailyish')).toBeNull();
    expect(parseDailyHash('')).toBeNull();
  });
});

describe('weeks of Ordinary Time before Lent', () => {
  it.each([
    ['2026-01-12', 1], ['2026-01-18', 2], ['2026-02-17', 6], ['2027-01-11', 1], ['2027-01-20', 2],
  ])('%s is in week %i', (iso, week) => {
    expect(romanDay(new Date(`${iso}T00:00:00Z`)).week).toBe(week);
  });
});

describe('verses the print joins', () => {
  const acts10 = [{ number: 33, text: 'a' }, { number: '34-35', text: 'b' }, { number: 36, text: 'c' }, { number: 37, text: 'd' }];
  const read = (citation: string) => passageVerses(parsePassage(citation), new Map([[10, acts10]]));
  it('prints them once and does not call the reading incomplete', () => {
    const r = read('Acts 10:34-37');
    expect(r.verses.map((v) => [v.number, v.last, v.gap])).toEqual([[34, 35, false], [36, undefined, false], [37, undefined, false]]);
    expect(r.complete).toBe(true);
  });
  it('prints them whole when only one is named', () => {
    const r = read('Acts 10:34a, 37');
    expect(r.verses.map((v) => [v.text, v.gap])).toEqual([['b', false], ['d', true]]);
    expect(read('Acts 10:35-36').verses.map((v) => v.text)).toEqual(['b', 'c']);
  });
});
