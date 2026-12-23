#!/usr/bin/env node
/**
 * Replace chapters whose stored text is wrong with the printed Emmaus text.
 *
 *   node scripts/repair-from-print.mjs                     dry run: what would change
 *   node scripts/repair-from-print.mjs --show "Malachi 1"  print one repaired chapter
 *   node scripts/repair-from-print.mjs --apply             back up, then write
 *   node scripts/repair-from-print.mjs --undo <file>       put a backup back
 *
 * Add --only wrong-text (or mixed, missing-verses) to limit it to one kind.
 *
 * Run from web/. Needs DATABASE_URL in web/.env. The repairs are in
 * scripts/data/print-repairs-2026-12.json; see docs/SCRIPTURE-AUDIT-2026-12.md.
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
let { chapters } = JSON.parse(fs.readFileSync(path.join(here, 'data/print-repairs-2026-12.json'), 'utf8'));

if (args.includes('--show')) {
  const want = value('--show');
  const c = chapters.find((x) => `${x.book} ${x.chapter}` === want);
  if (!c) { console.error(`No repair for "${want}". Available: ${chapters.map((x) => `${x.book} ${x.chapter}`).join(', ')}`); process.exit(1); }
  console.log(`${want}: ${c.problem}\n`);
  for (const [n, t] of c.verses) {
    for (const [, h] of c.headings.filter(([at]) => at === n)) console.log(`   [${h}]`);
    console.log(`${n}  ${t}`);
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
if (only) chapters = chapters.filter((c) => c.kind === only);
const steps = await plan(sql, chapters);
for (const s of steps) {
  const name = `${s.repair.book} ${s.repair.chapter}`;
  if (s.action === 'skip') { console.log(`-  ${name}: ${s.why}`); continue; }
  console.log(`\n*  ${name}: ${s.repair.problem}`);
  console.log(`     now    ${s.now.length} verses: ${String(s.now[0]?.[1] ?? '').replace(/\s+/g, ' ').slice(0, 70)}`);
  console.log(`     print  ${s.repair.verses.length} verses: ${s.repair.verses[0][1].slice(0, 70)}`);
  if (s.same) console.log(`     ${s.same} verses already match`);
}
const todo = steps.filter((s) => s.action === 'replace');
console.log(`\n${todo.length} chapter(s) to replace.`);
if (!args.includes('--apply')) { console.log('Dry run: nothing was changed. Add --apply to write.'); process.exit(0); }
if (!todo.length) process.exit(0);

fs.mkdirSync('backups', { recursive: true });
const file = path.join('backups', `before-print-repair-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
const rows = todo.map((s) => ({ id: s.row.id, book: s.repair.book, chapter: s.repair.chapter, content: s.row.content, formatting_rules: s.row.formatting_rules }));
fs.writeFileSync(file, JSON.stringify({ rows }, null, 1));
if (JSON.parse(fs.readFileSync(file, 'utf8')).rows.length !== todo.length) { console.error('Backup check failed. Nothing was changed.'); process.exit(1); }
console.log(`Backup: ${file}`);

const { done, refused } = await apply(sql, steps);
console.log(`Replaced ${done.length}: ${done.join(', ')}`);
if (refused.length) console.log(`Not replaced, because they changed meanwhile: ${refused.join(', ')}. Run again.`);
console.log(`To put everything back: node scripts/repair-from-print.mjs --undo ${file}`);
