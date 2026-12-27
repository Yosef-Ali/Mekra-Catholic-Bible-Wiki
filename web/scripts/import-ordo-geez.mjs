#!/usr/bin/env node
/**
 * Put the Ge'ez-rite readings of the Ethiopian Catholic Ordo (2018 and 2019
 * E.C.: 7 September 2025 – 18 September 2027) into daily_readings.
 * The list is data/ordo-geez-2018-2019.json. It holds citations only: the text
 * of every reading still comes from the Bible in the database.
 *
 *   node scripts/import-ordo-geez.mjs                      dry run
 *   node scripts/import-ordo-geez.mjs --apply              back up, then write
 *   node scripts/import-ordo-geez.mjs --undo <backup file> put it back
 *
 * Only rows of the Ge'ez rite are touched. Run from web/; needs DATABASE_URL.
 */
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { neon } from '@neondatabase/serverless';

const args = process.argv.slice(2);
const here = path.dirname(fileURLToPath(import.meta.url));
const { days } = JSON.parse(fs.readFileSync(path.join(here, 'data/ordo-geez-2018-2019.json'), 'utf8'));
if (!process.env.DATABASE_URL) { console.error('DATABASE_URL is not set (web/.env).'); process.exit(1); }
const sql = neon(process.env.DATABASE_URL);
const dates = Object.keys(days).sort();

const put = (date, row) => sql`
  INSERT INTO daily_readings (date, rite, celebration, readings, source, verified)
  VALUES (${date}, 'geez', ${row.celebration}, ${JSON.stringify(row.readings)}::jsonb, ${row.source}, ${row.verified})
  ON CONFLICT (date, rite) DO UPDATE SET celebration = EXCLUDED.celebration,
    readings = EXCLUDED.readings, source = EXCLUDED.source, verified = EXCLUDED.verified`;

if (args.includes('--undo')) {
  const file = args[args.indexOf('--undo') + 1];
  const { rows, first, last } = JSON.parse(fs.readFileSync(file, 'utf8'));
  await sql`DELETE FROM daily_readings WHERE rite = 'geez' AND source = 'ordo' AND date BETWEEN ${first} AND ${last}`;
  for (const r of rows) await put(r.date, r);
  console.log(`Put back: ${rows.length} row(s) from ${file}.`);
  process.exit(0);
}

const old = await sql`
  SELECT to_char(date, 'YYYY-MM-DD') AS date, celebration, readings, source, verified FROM daily_readings
  WHERE rite = 'geez' AND date BETWEEN ${dates[0]} AND ${dates.at(-1)}`;
const count = old.reduce((n, r) => ({ ...n, [r.source]: (n[r.source] ?? 0) + 1 }), {});
console.log(`${dates.length} days in the Ordo list, ${dates[0]} to ${dates.at(-1)}.`);
console.log(`Ge'ez rows there now: ${old.length}`, count);
// A row a person entered is a decision: name it, never overwrite it silently.
const manual = new Set(old.filter((r) => r.source === 'manual').map((r) => r.date));
if (manual.size) console.log(`Left alone, entered by hand: ${[...manual].join(', ')}`);
const todo = dates.filter((d) => !manual.has(d));
if (!args.includes('--apply')) { console.log(`Dry run: ${todo.length} rows would be written. Add --apply to write.`); process.exit(0); }

fs.mkdirSync('backups', { recursive: true });
const file = path.join('backups', `before-ordo-geez-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
fs.writeFileSync(file, JSON.stringify({ first: dates[0], last: dates.at(-1), rows: old }, null, 1));
if (JSON.parse(fs.readFileSync(file, 'utf8')).rows.length !== old.length) { console.error('Backup check failed. Nothing was changed.'); process.exit(1); }
console.log(`Backup: ${file} (${old.length} rows)`);

for (const date of todo) {
  const { celebration, anaphora, hymn, readings } = days[date];
  // The anaphora belongs to the Gospel in the Ordo's line; the Sunday hymn to the day.
  const withExtras = readings.map((r) => (r.type === 'gospel' && anaphora ? { ...r, anaphora } : r));
  if (hymn && withExtras.length) withExtras[0] = { ...withExtras[0], hymn };
  await put(date, { celebration, readings: withExtras, source: 'ordo', verified: true });
}
const [{ n }] = await sql`SELECT count(*)::int AS n FROM daily_readings WHERE rite = 'geez' AND source = 'ordo' AND date BETWEEN ${dates[0]} AND ${dates.at(-1)}`;
console.log(`Written: ${todo.length}. In the table now from the Ordo: ${n}.`);
console.log(`To put everything back: node scripts/import-ordo-geez.mjs --undo ${file}`);
