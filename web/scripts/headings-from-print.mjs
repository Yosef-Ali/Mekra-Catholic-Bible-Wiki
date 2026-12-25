#!/usr/bin/env node
/**
 * Set a book's section headings (and, where given, its paragraph and poetry
 * marks) to those of the printed Emmaus edition. The words of a verse never
 * change: the only thing touched beside them is their is_new_paragraph mark,
 * which the desktop reader and the phone app also use.
 *
 *   node scripts/headings-from-print.mjs data/print-headings-matthew-2026-12.json          dry run
 *   node scripts/headings-from-print.mjs data/print-headings-matthew-2026-12.json --apply  back up, then write
 *   node scripts/repair-from-print.mjs --undo <backup file>                                put it back
 *
 * A file that lists several books under "books" needs --book "<name>" as well.
 *
 * Run from web/; needs DATABASE_URL in web/.env.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { neon } from '@neondatabase/serverless';

const here = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(fs.readFileSync(path.join(here, process.argv[2]), 'utf8'));
const asked = process.argv.includes('--book') ? process.argv[process.argv.indexOf('--book') + 1] : data.book;
const { book, chapters } = data.books?.find((b) => b.book === asked) ?? (data.book === asked && data.chapters ? data : {});
if (!book) { console.error(`Give --book with one of: ${(data.books ?? [data]).map((b) => b.book).join(', ')}`); process.exit(1); }
if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is not set (web/.env).'); process.exit(1); }
const sql = neon(process.env.DATABASE_URL);

const rows = await sql`
  SELECT c.id, c.chapter_number AS chapter, c.content, c.formatting_rules,
         md5(c.content::text) AS text_hash, md5(c.formatting_rules::text) AS rules_hash
  FROM formatted_chapter_contents c JOIN books b ON b.id = c.book_id
  WHERE b.name = ${book} ORDER BY c.chapter_number`;

/** The chapter without its paragraph marks: must be the same before and after. */
const unmarked = (content) => JSON.stringify(content, (k, v) => (k === 'is_new_paragraph' ? undefined : v));

/** Joined verses are stored as "34-35"; their marks stand at the first number. */
const first = (n) => parseInt(n, 10);

const todo = [];
for (const want of chapters) {
  const found = rows.filter((r) => r.chapter === want.chapter);
  if (found.length !== 1 || !found[0].rules_hash) { console.error(`${book} ${want.chapter}: expected one row with rules, found ${found.length}`); process.exit(1); }
  const [row] = found;
  const numbers = new Set(row.content.sections.flatMap((s) => (s.verses ?? []).map((v) => first(v.verse_number))));
  const marks = [...want.subtitles.map(([v]) => v), ...(want.paragraphBreaks ?? []), ...(want.poetry ?? []).flat()];
  const lost = marks.filter((v) => !numbers.has(v));
  if (lost.length) { console.error(`${book} ${want.chapter}: no verse ${lost.join(', ')}`); process.exit(1); }

  const rules = { ...row.formatting_rules, subtitles: want.subtitles.map(([verse, text]) => ({ verse, text })) };
  const content = structuredClone(row.content);
  let flags = 0;
  if (want.paragraphBreaks) {
    rules.paragraphBreaks = want.paragraphBreaks;
    for (const v of content.sections.flatMap((s) => s.verses ?? [])) {
      const starts = want.paragraphBreaks.includes(first(v.verse_number));
      if (!!v.is_new_paragraph !== starts) { v.is_new_paragraph = starts; flags++; }
    }
  }
  if (unmarked(content) !== unmarked(row.content)) { console.error(`${book} ${want.chapter}: the text would change. Stopped.`); process.exit(1); }
  if (want.poetry) {
    rules.sections = want.poetry.map((verseRange) => ({ type: 'poetry', indent: 1, verseRange }));
    rules.hasPoetry = want.poetry.length > 0;
  }
  // A verse can have more than one heading, so compare the list at each verse.
  const at = (list) => (v) => list.filter(([w]) => w === v).map(([, t]) => t);
  const before = at((row.formatting_rules.subtitles ?? []).map((s) => [s.verse, s.text]));
  const after = at(want.subtitles);
  let changed = 0, added = 0, removed = 0;
  for (const v of numbers) {
    const lost = before(v).filter((t) => !after(v).includes(t)).length;
    const fresh = after(v).filter((t) => !before(v).includes(t)).length;
    const both = Math.min(lost, fresh);
    changed += both; added += fresh - both; removed += lost - both;
  }
  const headingsDiffer = JSON.stringify(rules.subtitles) !== JSON.stringify((row.formatting_rules.subtitles ?? []).map(({ verse, text }) => ({ verse, text })));
  const marksDiffer = ['paragraphBreaks', 'sections', 'hasPoetry'].some((k) => JSON.stringify(rules[k]) !== JSON.stringify(row.formatting_rules[k]));
  if (!headingsDiffer && !marksDiffer && !flags) { console.log(`-  ${book} ${want.chapter}  already done`); continue; }
  console.log(`*  ${book} ${want.chapter}  headings: ${changed} changed, ${added} added, ${removed} removed${marksDiffer ? '; paragraph/poetry marks reset' : ''}${flags ? `; ${flags} paragraph marks beside verses` : ''}`);
  todo.push({ row, rules, content });
}
console.log(`\n${todo.length} chapter(s) to change.`);
if (!process.argv.includes('--apply')) { console.log('Dry run: nothing was changed. Add --apply to write.'); process.exit(0); }
if (!todo.length) process.exit(0);

fs.mkdirSync('backups', { recursive: true });
const file = path.join('backups', `before-headings-${book.replace(/ /g, '-')}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
// The whole book is saved, changed or not, in the form repair-from-print.mjs --undo reads.
fs.writeFileSync(file, JSON.stringify({ rows: rows.map((r) => ({ id: r.id, book, chapter: r.chapter, content: r.content, formatting_rules: r.formatting_rules })) }, null, 1));
if (JSON.parse(fs.readFileSync(file, 'utf8')).rows.length !== rows.length) { console.error('Backup check failed. Nothing was changed.'); process.exit(1); }
console.log(`Backup: ${file} (${rows.length} chapters)`);

const refused = [];
for (const { row, rules, content } of todo) {
  const r = await sql`
    UPDATE formatted_chapter_contents SET content = ${JSON.stringify(content)}::jsonb, formatting_rules = ${JSON.stringify(rules)}::jsonb, updated_at = NOW()
    WHERE id = ${row.id} AND md5(content::text) = ${row.text_hash} AND md5(formatting_rules::text) = ${row.rules_hash} RETURNING id`;
  if (!r.length) refused.push(row.chapter);
}
const now = await sql`
  SELECT c.id, c.content FROM formatted_chapter_contents c JOIN books b ON b.id = c.book_id WHERE b.name = ${book}`;
const moved = now.filter((n) => unmarked(rows.find((r) => r.id === n.id)?.content) !== unmarked(n.content)).length;
console.log(`Changed ${todo.length - refused.length} chapter(s). Chapters whose verse text changed: ${moved}.`);
if (refused.length) console.log(`Not changed, because they were edited meanwhile: ${refused.join(', ')}. Run again.`);
console.log(`To put everything back: node scripts/repair-from-print.mjs --undo ${file}`);
