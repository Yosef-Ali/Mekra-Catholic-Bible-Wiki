#!/usr/bin/env node
/**
 * Give the verses the quotation marks of the print (data/quote-marks-*.json)
 * and correct the misprints in the book introductions (data/intro-slips-2026-12.json).
 * Approved by Yosef on 26 December 2026.
 *
 *   node scripts/apply-quotes-intros.mjs                    dry run
 *   node scripts/apply-quotes-intros.mjs --apply            back up, then write
 *   ... --list data/held-verses-2026-12.json              only the verses of that list
 *   node scripts/repair-from-print.mjs --undo <verses backup>     put the verses back
 *   node scripts/apply-quotes-intros.mjs --undo-intros <backup>   put the introductions back
 *
 * A verse or introduction that no longer reads as listed is reported and left alone.
 * Run from web/; needs DATABASE_URL in web/.env.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { neon } from '@neondatabase/serverless';

const args = process.argv.slice(2);
const data = path.join(path.dirname(fileURLToPath(import.meta.url)), 'data');
const read = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is not set (web/.env).'); process.exit(1); }
const sql = neon(process.env.DATABASE_URL);

if (args.includes('--undo-intros')) {
  const { books } = read(args[args.indexOf('--undo-intros') + 1]);
  for (const b of books) await sql`UPDATE books SET introduction = ${JSON.stringify(b.introduction)}::jsonb WHERE id = ${b.id}`;
  console.log(`Restored ${books.length} introductions.`);
  process.exit(0);
}

const list = args.includes('--list') ? path.basename(args[args.indexOf('--list') + 1]) : null;
const problems = [];

// Verses
const chapters = new Map();
for (const f of fs.readdirSync(data).filter((f) => (list ? f === list : /^quote-marks-.*\.json$/.test(f))))
  for (const v of read(path.join(data, f)).verses) {
    const key = `${v.book} ${v.chapter}`;
    chapters.set(key, [...(chapters.get(key) ?? []), v]);
  }
const wanted = [...new Set([...chapters.values()].map((l) => l[0].book))];
const rows = (await Promise.all(wanted.map((book) => sql`
  SELECT c.id, b.name AS book, c.chapter_number AS chapter, c.content, c.formatting_rules, md5(c.content::text) AS hash
  FROM formatted_chapter_contents c JOIN books b ON b.id = c.book_id WHERE b.name = ${book}`))).flat();
const todo = [];
let changed = 0, already = 0;
for (const [key, list] of chapters) {
  const found = rows.filter((r) => `${r.book} ${r.chapter}` === key);
  if (found.length !== 1) { problems.push(`${key}: ${found.length} rows`); continue; }
  const content = structuredClone(found[0].content);
  const verses = (content.sections ?? []).flatMap((s) => s.verses ?? []);
  let n = 0;
  for (const v of list) {
    const hits = verses.filter((x) => String(x.verse_number) === v.verse);
    if (hits.length === 1 && hits[0].text === v.new) already++;
    else if (hits.length === 1 && hits[0].text === v.now) { hits[0].text = v.new; n++; }
    else problems.push(`${key}:${v.verse} reads differently`);
  }
  if (n) todo.push({ row: found[0], content });
  changed += n;
}
console.log(`Verses: ${changed} to change in ${todo.length} chapters. Already right: ${already}.`);

// Introductions
const intro = read(path.join(data, 'intro-slips-2026-12.json'));
const E = '\\u1200-\\u135a\\u1380-\\u138f\\u2d80-\\u2ddf';
const whole = (w) => new RegExp(`(?<![${E}])${w}(?![${E}])`, 'g');
const books = list ? [] : await sql`SELECT id, name, introduction, md5(introduction::text) AS hash FROM books WHERE introduction IS NOT NULL ORDER BY id`;
const introTodo = [];
let words = 0;
for (const b of books) {
  const next = structuredClone(b.introduction);
  const outline = intro.outlinesWithVerseText[b.name];
  if (outline && next.outline.length > outline.keepFirst) {
    if (JSON.stringify(next.outline) === JSON.stringify([...outline.keep, ...outline.remove])) next.outline = outline.keep;
    else problems.push(`${b.name}: the outline reads differently`);
  }
  for (const s of intro.slips.filter((s) => s.book === b.name && s.apply)) {
    let n = 0;
    const fix = (t) => t && t.replace(whole(s.print), () => { n++; return s.right; });
    const done = { display_title: fix(next.display_title), introduction: fix(next.introduction), outline: next.outline.map(fix) };
    if (n === s.times) { Object.assign(next, done); words += n; }
    else if (n) problems.push(`${b.name} introduction: ${s.print} found ${n} times, not ${s.times}`);
    else if (!whole(s.right).test([next.display_title, next.introduction, ...next.outline].join('\n'))) problems.push(`${b.name} introduction: ${s.print} not found`);
  }
  if (JSON.stringify(next) !== JSON.stringify(b.introduction)) introTodo.push({ b, next });
}
console.log(`Introductions: ${words} words to correct, ${introTodo.length} books to change.`);
for (const p of problems) console.log(`!  ${p}`);
if (!args.includes('--apply')) { console.log('Dry run: nothing was changed. Add --apply to write.'); process.exit(0); }
if (!todo.length && !introTodo.length) process.exit(0);

// The backups hold every introduction, and every chapter that will change.
fs.mkdirSync('backups', { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const save = (name, value, count) => {
  const file = path.join('backups', `${name}-${stamp}.json`);
  fs.writeFileSync(file, JSON.stringify(value, null, 1));
  if (Object.values(read(file))[0].length !== count) { console.error('Backup check failed. Nothing was changed.'); process.exit(1); }
  console.log(`Backup: ${file} (${count})`);
};
if (todo.length) save('before-quote-marks', { rows: todo.map(({ row }) => ({ id: row.id, book: row.book, chapter: row.chapter, content: row.content, formatting_rules: row.formatting_rules })) }, todo.length);
if (introTodo.length) save('before-intros', { books: books.map(({ id, name, introduction }) => ({ id, name, introduction })) }, books.length);

const refused = [];
for (let i = 0; i < todo.length; i += 8)
  await Promise.all(todo.slice(i, i + 8).map(async ({ row, content }) => {
    const r = await sql`UPDATE formatted_chapter_contents SET content = ${JSON.stringify(content)}::jsonb, updated_at = NOW()
      WHERE id = ${row.id} AND md5(content::text) = ${row.hash} RETURNING id`;
    if (!r.length) refused.push(`${row.book} ${row.chapter}`);
  }));
for (const { b, next } of introTodo) {
  const r = await sql`UPDATE books SET introduction = ${JSON.stringify(next)}::jsonb
    WHERE id = ${b.id} AND md5(introduction::text) = ${b.hash} RETURNING id`;
  if (!r.length) refused.push(`${b.name} introduction`);
}
console.log(`Written: ${todo.length + introTodo.length - refused.length} rows.${refused.length ? ` Not written, edited meanwhile: ${refused.join(', ')}. Run again.` : ''}`);
