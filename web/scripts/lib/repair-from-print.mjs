/** The testable half of ../repair-from-print.mjs: plan, apply and undo, given a `sql` tag. */
import { createHash } from 'node:crypto';

const letters = (s) => (String(s ?? '').match(/[\u1200-\u135a\u1380-\u138f\u2d80-\u2ddf]/g) ?? []).join('');
/** Fingerprint of a verse's letters: tells whether it still reads as it did when it was checked. */
export const mark = (s) => createHash('sha1').update(letters(s)).digest('hex').slice(0, 8);
const firstNumber = (n) => Number(/\d+/.exec(String(n))?.[0] ?? 0);
const same = (a, b) => String(a ?? '').replace(/\s+/g, ' ').trim() === String(b ?? '').replace(/\s+/g, ' ').trim();

export function versesOf(content) {
  const out = [];
  for (const s of content?.sections ?? []) for (const v of s.verses ?? []) out.push([v.verse_number, v.text ?? '']);
  return out;
}

// Consecutive heading lines above one verse are one heading, broken over lines in print.
const headingAt = (repair, n) => repair.headings.filter(([at]) => at === n).map(([, t]) => t).join(' ');
/** Verses printed together ("19-20") keep both numbers. */
const label = (n, to) => (to ? `${n}-${to}` : n);

export function buildContent(repair, type = 'prose') {
  const sections = [];
  for (const [number, text, to] of repair.verses) {
    const heading = headingAt(repair, number);
    if (!sections.length || heading) {
      sections.push({ type, verses: [], subtitle_text: heading, subtitle_level: 'single' });
    }
    const { verses } = sections[sections.length - 1];
    verses.push({ text, indent: 0, verse_number: label(number, to), is_new_paragraph: verses.length === 0 });
  }
  return { sections };
}

/** Formatting for a chapter whose stored formatting describes another text or numbering. */
export function buildRules(repair, old = null) {
  const last = repair.verses[repair.verses.length - 1];
  const at = [...new Set(repair.headings.map(([n]) => n))];
  const poetry = !!old?.hasPoetry && old.primaryStyle === 'poetry';
  const type = poetry ? 'poetry' : 'prose';
  return {
    sections: [{ type, verseRange: [1, last[2] ?? last[0]] }],
    hasPoetry: poetry, hasLists: false, hasFootnotes: false, primaryStyle: type,
    subtitles: at.map((n) => ({ verse: n, text: headingAt(repair, n) })),
    paragraphBreaks: [...new Set([1, ...at])].sort((a, b) => a - b),
  };
}

/** Many chapters are stored with « » where the print has “ ”. Keep a chapter's own style. */
function quoteStyle(sections) {
  const all = sections.flatMap((s) => s.verses.map((v) => v.text ?? '')).join('');
  return all.includes('«') && !all.includes('“') ? (t) => t.replace(/“/g, '«').replace(/”/g, '»') : (t) => t;
}

/**
 * Change only the listed verses of a chapter and leave every other one alone.
 *   repair.verses  [number, printed text, last number if printed together]
 *   repair.was     { number: [marks of what is stored now] }, absent = no such verse
 *   repair.drop    { number: [marks] } verses that do not belong to the chapter
 * Returns { content } or { conflict } when a verse no longer reads as checked.
 */
export function patchContent(content, repair) {
  const next = structuredClone(content);
  const sections = next.sections ?? [];
  const at = (n, to = n) => sections.flatMap((s, si) => s.verses.map((v, vi) => ({ s, si, v, vi })))
    .filter(({ v }) => { const f = firstNumber(v.verse_number); return f >= n && f <= to; });
  const remove = (hits) => { for (const { s, v } of hits) s.verses.splice(s.verses.indexOf(v), 1); };
  const differs = (hits, marks = []) =>
    hits.map(({ v }) => mark(v.text)).sort().join() !== [...marks].sort().join();
  if (!sections.length) return { conflict: repair.verses[0]?.[0] ?? Object.keys(repair.drop ?? {})[0] };
  const styled = quoteStyle(sections);
  let changed = 0;

  for (const [number, printed, to] of repair.verses) {
    const text = styled(printed);
    const hits = at(number, to ?? number);
    if (hits.length === 1 && same(hits[0].v.text, text)) continue; // already done
    if (differs(hits, repair.was?.[number])) return { conflict: number };
    changed++;
    if (hits.length) {
      hits[0].v.text = text;
      hits[0].v.verse_number = label(number, to);
      remove(hits.slice(1));
    }
    const verse = hits[0]?.v ?? { text, indent: 0, verse_number: label(number, to), is_new_paragraph: false };
    if (hits.length) remove([hits[0]]);
    // Put it in number order, beside the verse before it.
    let where = null;
    for (const s of sections) s.verses.forEach((v, i) => { if (firstNumber(v.verse_number) < number) where = { s, i: i + 1 }; });
    if (where) where.s.verses.splice(where.i, 0, verse);
    else sections[0].verses.unshift(verse);
  }
  for (const [number, marks] of Object.entries(repair.drop ?? {})) {
    const hits = at(Number(number));
    if (!hits.length) continue;
    if (differs(hits, marks)) return { conflict: number };
    remove(hits);
    changed++;
  }
  next.sections = sections.filter((s) => s.verses.length);
  return { content: next, changed };
}

/** Compare each repair with what the database holds now. Changes nothing. */
export async function plan(sql, repairs) {
  const steps = [];
  for (const repair of repairs) {
    const rows = await sql`
      SELECT c.id, c.content, c.formatting_rules, md5(c.content::text) AS hash
      FROM formatted_chapter_contents c JOIN books b ON b.id = c.book_id
      WHERE b.name = ${repair.book} AND c.chapter_number = ${repair.chapter}`;
    if (rows.length !== 1) { steps.push({ repair, action: 'skip', why: `expected 1 row, found ${rows.length}` }); continue; }
    const row = rows[0];
    if (repair.mode === 'patch') {
      const { content, conflict, changed } = patchContent(row.content, repair);
      if (conflict !== undefined) steps.push({ repair, action: 'skip', conflict: true, why: `verse ${conflict} was edited since the check: look at it by hand` });
      else if (!changed) steps.push({ repair, action: 'skip', why: 'already done' });
      else steps.push({ repair, action: 'write', row, content, rules: row.formatting_rules, changed });
      continue;
    }
    // Whole chapter.
    const now = versesOf(row.content);
    const want = repair.verses;
    if (now.length === want.length && want.every(([n, t, to], i) => String(label(n, to)) === String(now[i][0]) && same(now[i][1], t))) {
      steps.push({ repair, action: 'skip', why: 'already done' });
      continue;
    }
    const content = buildContent(repair, row.content?.sections?.[0]?.type ?? 'prose');
    const rules = buildRules(repair, repair.kind === 'wrong-text' ? null : row.formatting_rules);
    steps.push({ repair, action: 'write', row, content, rules, changed: want.length });
  }
  return steps;
}

/**
 * Write the planned changes. Each update applies only if the chapter is still
 * exactly what plan() read, so an edit made in between is never lost.
 */
export async function apply(sql, steps) {
  const done = [], refused = [];
  for (const s of steps.filter((x) => x.action === 'write')) {
    const r = await sql`
      UPDATE formatted_chapter_contents
      SET content = ${JSON.stringify(s.content)}::jsonb,
          formatting_rules = ${s.rules == null ? null : JSON.stringify(s.rules)}::jsonb,
          updated_at = NOW()
      WHERE id = ${s.row.id} AND md5(content::text) = ${s.row.hash}
      RETURNING id`;
    (r.length ? done : refused).push(`${s.repair.book} ${s.repair.chapter}`);
  }
  return { done, refused };
}

/** Put back the rows saved in a backup file written by this tool. */
export async function undo(sql, rows) {
  for (const r of rows) {
    await sql`
      UPDATE formatted_chapter_contents
      SET content = ${JSON.stringify(r.content)}::jsonb,
          formatting_rules = ${r.formatting_rules == null ? null : JSON.stringify(r.formatting_rules)}::jsonb,
          updated_at = NOW()
      WHERE id = ${r.id}`;
  }
  return rows.length;
}
