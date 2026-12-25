#!/usr/bin/env node
/**
 * Bring the Bible text back to the printed Emmaus edition.
 *
 *   node scripts/repair-from-print.mjs                     step 1, dry run
 *   node scripts/repair-from-print.mjs --apply             step 1: back up, then write
 *   node scripts/repair-from-print.mjs --step 2 [--apply]  step 2
 *   node scripts/repair-from-print.mjs --show "Malachi 1"  read the new text of a chapter
 *   node scripts/repair-from-print.mjs --undo <file>       put a backup back
 *
 * Step 1: text that is wrong, missing, cut off or repeated. No other verse is
 *         touched. (data/print-repairs-2026-12.json)
 * Step 2: verses whose wording or numbering differs from the print. Run it only
 *         when that has been decided. (data/print-wording-2026-12.json)
 * Step 3: words broken by a space; no letter changes. (data/print-spacing-2026-12.json)
 *
 * A verse that was edited since the check is reported and left alone.
 * Add --only "Genesis" to limit a run to one book. Run from web/; needs
 * DATABASE_URL in web/.env. See docs/SCRIPTURE-AUDIT-2026-12.md.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { neon } from '@neondatabase/serverless';
import { plan, apply, undo } from './lib/repair-from-print.mjs';

const args = process.argv.slice(2);
const value = (flag) => { const i = args.indexOf(flag); return i === -1 ? null : args[i + 1]; };
const here = path.dirname(fileURLToPath(import.meta.url));
const step = value('--step') ?? '1';
const FILES = { 1: 'data/print-repairs-2026-12.json', 2: 'data/print-wording-2026-12.json', 3: 'data/print-spacing-2026-12.json' };
if (!FILES[step]) { console.error('--step must be 1, 2 or 3'); process.exit(1); }
let { chapters } = JSON.parse(fs.readFileSync(path.join(here, FILES[step]), 'utf8'));

if (args.includes('--show')) {
  const want = value('--show');
  const c = chapters.find((x) => `${x.book} ${x.chapter}` === want);
  if (!c) { console.error(`Step ${step} does not change "${want}".`); process.exit(1); }
  console.log(`${want}: ${c.problem}\n`);
  for (const [n, t, to] of c.verses) {
    for (const [, h] of c.headings.filter(([at]) => at === n)) console.log(`   [${h}]`);
    console.log(`${to ? `${n}-${to}` : n}  ${t}`);
  }
  process.exit(0);
}

if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is not set (web/.env).'); process.exit(1); }
const sql = neon(process.env.DATABASE_URL);

if (args.includes('--undo')) {
  const { rows } = JSON.parse(fs.readFileSync(value('--undo'), 'utf8'));
  console.log(`Restored ${await undo(sql, rows)} chapters.`);
  process.exit(0);
}

const only = value('--only');
if (only) chapters = chapters.filter((c) => c.book === only);
if (!chapters.length) { console.error(`Nothing to do for "${only}".`); process.exit(1); }
const steps = await plan(sql, chapters);
for (const s of steps) {
  const name = `${s.repair.book} ${s.repair.chapter}`;
  if (s.action === 'write') console.log(`*  ${name}  ${s.repair.problem}`);
  else console.log(`${s.conflict ? '!' : '-'}  ${name}  ${s.why}`);
}
const todo = steps.filter((s) => s.action === 'write');
const conflicts = steps.filter((s) => s.conflict).length;
console.log(`\nStep ${step}: ${todo.length} chapter(s) to change, ${steps.length - todo.length - conflicts} already done, ${conflicts} left alone because of an edit.`);
if (!args.includes('--apply')) { console.log('Dry run: nothing was changed. Add --apply to write.'); process.exit(0); }
if (!todo.length) process.exit(0);

fs.mkdirSync('backups', { recursive: true });
const file = path.join('backups', `before-print-repair-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
const rows = todo.map((s) => ({ id: s.row.id, book: s.repair.book, chapter: s.repair.chapter, content: s.row.content, formatting_rules: s.row.formatting_rules }));
fs.writeFileSync(file, JSON.stringify({ rows }, null, 1));
if (JSON.parse(fs.readFileSync(file, 'utf8')).rows.length !== todo.length) { console.error('Backup check failed. Nothing was changed.'); process.exit(1); }
console.log(`Backup: ${file}`);

const { done, refused } = await apply(sql, steps);
console.log(`Changed ${done.length} chapter(s).`);
if (refused.length) console.log(`Not changed, because they changed meanwhile: ${refused.join(', ')}. Run again.`);
console.log(`To put everything back: node scripts/repair-from-print.mjs --undo ${file}`);
