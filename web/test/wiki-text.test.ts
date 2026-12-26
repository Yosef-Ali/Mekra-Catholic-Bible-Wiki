import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// The wiki pages are read in the app. These checks keep out what was cleaned on
// 2026-12-26: words run together, characters broken by an old font, « » marks.

const ROOT = join(__dirname, '..', '..');
const pages = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? pages(join(dir, e.name)) : e.name.endsWith('.md') ? [join(dir, e.name)] : [],
  );
const found = (pattern: RegExp) =>
  pages(join(ROOT, 'wiki')).flatMap((file) =>
    [...readFileSync(file, 'utf8').matchAll(pattern)].map(
      (m) => `${file.slice(ROOT.length + 6)}: ${m[0]}`,
    ),
  );

describe('wiki text', () => {
  it('uses “ ” and not « »', () => {
    expect(found(/[«»]/g)).toEqual([]);
  });

  it('has no characters left over from the old font', () => {
    expect(found(/\S*(?:[$÷ðÐ©¯]|<\?|፡:|:፡)\S*/g)).toEqual([]);
  });

  it('has no emojis or hidden characters', () => {
    expect(found(/.{0,10}[\u{1F000}-\u{1FAFF}\u2600-\u27BF\u23E9-\u23FA\uFE0F\u0000-\u0008\u000B\u000C\u000E-\u001F\uE000-\uF8FF\uFFFD]/gu)).toEqual([]);
  });

  it('has a space after Ethiopic punctuation', () => {
    expect(found(/\S*(?:፡፡|[፣፤፥።])[\u1200-\u135a“]\S*/g)).toEqual([]);
  });
});

describe('Compendium questions', () => {
  const qa: Record<string, { question: string; answer: string[]; ccc: string }> = JSON.parse(
    readFileSync(join(ROOT, 'scripts', 'data', 'compendium-qa.json'), 'utf8'),
  );

  it('holds all 597 questions, each with an answer', () => {
    expect(Object.keys(qa)).toHaveLength(597);
    expect(Object.values(qa).every((q) => q.question && q.answer.join('').length > 20)).toBe(true);
  });

  it('closes every quotation mark it opens', () => {
    const open = Object.entries(qa).filter(([, q]) => {
      const text = `${q.question} ${q.answer.join(' ')}`;
      const count = (c: string) => text.split(c).length;
      return count('“') !== count('”') || count('‘') !== count('’');
    });
    expect(open.map(([n]) => n)).toEqual([]);
  });

  it('has no picture descriptions', () => {
    const text = Object.values(qa).map((q) => q.answer.join(' ')).join(' ');
    expect(text).not.toMatch(/በዚህ ሥዕል|ይህ ሥዕል|በዚህ ምስል|የቀረበው ስዕል/);
  });

  it('reads correctly at Q561 and Q562', () => {
    expect(qa['561'].answer[0]).toContain(
      '“መንፈስ ቅዱስ ሆይ ና!” እያልን እንድንጠራውና እንድንለምነው ቤተክርስቲያን ታበረታታለች፡፡',
    );
    expect(qa['562'].answer[0]).toContain('“ለማጉላት” እና ለመለመን ትፈልጋለች፡፡ ማርያም');
  });
});
