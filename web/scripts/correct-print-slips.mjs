#!/usr/bin/env node
/**
 * Correct words the printed Emmaus edition misspells (approved by Yosef on
 * 25 December 2026). The list, with the printed word kept beside the
 * correction, is data/print-slips-2026-12.json.
 *
 *   node scripts/correct-print-slips.mjs                      dry run
 *   node scripts/correct-print-slips.mjs --only "Tobit"       dry run, one book
 *   node scripts/correct-print-slips.mjs --apply              back up, then write
 *   node scripts/repair-from-print.mjs --undo <backup file>   put it back
 *
 * Run from web/; needs DATABASE_URL in web/.env.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { neon } from '@neondatabase/serverless';
import { correctChapter } from './lib/print-slips.mjs';

const args = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
let { slips } = JSON.parse(fs.readFileSync(path.join(here, 'data/print-slips-2026-12.json'), 'utf8'));
if (only) slips = slips.filter((s) => s.book === only);
if (!slips.length) { console.error(`Nothing listed for "${only}".`); process.exit(1); }
if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is not set (web/.env).'); process.exit(1); }
const sql = neon(process.env.DATABASE_URL);

const chapters = new Map();
for (const s of slips) {
  const name = `${s.book} ${s.chapter}`;
  chapters.set(name, [...(chapters.get(name) ?? []), s]);
}
const todo = [];
let words = 0, right = 0, left = 0;
for (const [name, list] of chapters) {
  const { book, chapter } = list[0];
  const rows = await sql`
    SELECT c.id, c.content, c.formatting_rules, md5(c.content::text) AS hash
    FROM formatted_chapter_contents c JOIN books b ON b.id = c.book_id
    WHERE b.name = ${book} AND c.chapter_number = ${chapter}`;
  if (rows.length !== 1) { console.log(`!  ${name}: expected 1 row, found ${rows.length}`); left += list.length; continue; }
  const { content, changed, already, differs } = correctChapter(rows[0].content, list);
  for (const s of differs) console.log(`!  ${name}:${s.verse}  left alone, the verse reads differently: ${s.print} → ${s.right}`);
  if (changed) {
    console.log(`*  ${name}  ${list.filter((s) => !differs.includes(s) && !already.includes(s)).map((s) => `${s.verse} ${s.print} → ${s.right}`).join('; ')}`);
    todo.push({ row: rows[0], book, chapter, content });
  }
  words += changed; right += already.length; left += differs.length;
}
console.log(`\n${words} word(s) to correct in ${todo.length} chapter(s). Already right: ${right}. Left alone: ${left}.`);
if (!args.includes('--apply')) { console.log('Dry run: nothing was changed. Add --apply to write.'); process.exit(0); }
if (!todo.length) process.exit(0);

fs.mkdirSync('backups', { recursive: true });
const file = path.join('backups', `before-print-slips-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(file, JSON.stringify({ rows: todo.map(({ row, book, chapter }) => ({ id: row.id, book, chapter, content: row.content, formatting_rules: row.formatting_rules })) }, null, 1));
if (JSON.parse(fs.readFileSync(file, 'utf8')).rows.length !== todo.length) { console.error('Backup check failed. Nothing was changed.'); process.exit(1); }
console.log(`Backup: ${file} (${todo.length} chapters)`);

const refused = [];
for (const { row, book, chapter, content } of todo) {
  const r = await sql`
    UPDATE formatted_chapter_contents SET content = ${JSON.stringify(content)}::jsonb, updated_at = NOW()
    WHERE id = ${row.id} AND md5(content::text) = ${row.hash} RETURNING id`;
  if (!r.length) refused.push(`${book} ${chapter}`);
}
console.log(`Changed ${todo.length - refused.length} chapter(s).`);
if (refused.length) console.log(`Not changed, because they were edited meanwhile: ${refused.join(', ')}. Run again.`);
console.log(`To put everything back: node scripts/repair-from-print.mjs --undo ${file}`);
