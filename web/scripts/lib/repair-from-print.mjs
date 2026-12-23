/** The testable half of ../repair-from-print.mjs: plan, apply and undo, given a `sql` tag. */
const letters = (s) => (String(s ?? '').match(/[\u1200-\u135a\u1380-\u138f\u2d80-\u2ddf]/g) ?? []).join('');

export function versesOf(content) {
  const out = [];
  for (const s of content?.sections ?? []) for (const v of s.verses ?? []) out.push([v.verse_number, v.text ?? '']);
  return out;
}

// Consecutive heading lines above one verse are one heading, broken over lines in print.
const headingAt = (repair, n) => repair.headings.filter(([at]) => at === n).map(([, t]) => t).join(' ');

export function buildContent(repair, type = 'prose') {
  const sections = [];
  for (const [number, text] of repair.verses) {
    const heading = headingAt(repair, number);
    if (!sections.length || heading) {
      sections.push({ type, verses: [], subtitle_text: heading, subtitle_level: 'single' });
    }
    const { verses } = sections[sections.length - 1];
    verses.push({ text, indent: 0, verse_number: number, is_new_paragraph: verses.length === 0 });
  }
  return { sections };
}

/** Formatting for a chapter whose stored formatting describes another book. */
export function buildRules(repair) {
  const last = repair.verses[repair.verses.length - 1][0];
  const at = [...new Set(repair.headings.map(([n]) => n))];
  return {
    sections: [{ type: 'prose', verseRange: [1, last] }],
    hasPoetry: false, hasLists: false, hasFootnotes: false, primaryStyle: 'prose',
    subtitles: at.map((n) => ({ verse: n, text: headingAt(repair, n) })),
    paragraphBreaks: [...new Set([1, ...at])].sort((a, b) => a - b),
  };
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
    const now = versesOf(row.content);
    const want = new Map(repair.verses.map(([n, t]) => [String(n), letters(t)]));
    const have = new Map(now.map(([n, t]) => [String(n), letters(t)]));
    const same = [...want].filter(([n, t]) => have.get(n) === t).length;
    if (same === want.size && have.size === want.size) { steps.push({ repair, action: 'skip', why: 'already matches the print' }); continue; }
    steps.push({ repair, action: 'replace', row, now, same });
  }
  return steps;
}

/**
 * Write the planned replacements. Each update applies only if the chapter is
 * still exactly what plan() read, so an edit made in between is never lost.
 */
export async function apply(sql, steps) {
  const done = [], refused = [];
  for (const s of steps.filter((x) => x.action === 'replace')) {
    const content = buildContent(s.repair, s.row.content?.sections?.[0]?.type ?? 'prose');
    const rules = s.repair.kind === 'wrong-text' ? buildRules(s.repair) : s.row.formatting_rules;
    const r = await sql`
      UPDATE formatted_chapter_contents
      SET content = ${JSON.stringify(content)}::jsonb,
          formatting_rules = ${rules == null ? null : JSON.stringify(rules)}::jsonb,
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
