/**
 * Spelling slips in the printed edition, corrected one word at a time.
 *
 * Only the listed word changes. The rest of the verse, its punctuation, its
 * quotation marks and every other verse stay exactly as they are.
 */
const ETHIOPIC = '\\u1200-\\u135a\\u1380-\\u138f\\u2d80-\\u2ddf';
const whole = (word) => new RegExp(`(?<![${ETHIOPIC}])${word}(?![${ETHIOPIC}])`, 'g');
const count = (text, word) => (text.match(whole(word)) ?? []).length;

/** Verses printed together are stored as "20-21". */
const covers = (label, n) => {
  const [from, to] = (String(label).match(/\d+/g) ?? []).map(Number);
  return from !== undefined && n >= from && n <= (to ?? from);
};

/**
 * slips: [{ verse, print, right, times?, app? }] for one chapter. app is the
 * misspelled word as the app has it, where that is not the word in print.
 * Returns the new content, how many words changed, the slips the chapter
 * already has right, and the ones where the verse reads differently: those
 * are left alone and reported.
 */
export function correctChapter(content, slips) {
  const next = structuredClone(content);
  const verses = (next.sections ?? []).flatMap((s) => s.verses ?? []);
  const already = [], differs = [];
  let changed = 0;
  for (const slip of slips) {
    const hits = verses.filter((v) => covers(v.verse_number, slip.verse));
    const times = slip.times ?? 1;
    const wrong = slip.app ?? slip.print;
    const found = hits.reduce((n, v) => n + count(v.text ?? '', wrong), 0);
    if (found === times) {
      for (const v of hits) v.text = (v.text ?? '').replace(whole(wrong), slip.right);
      changed += times;
    } else if (!found && hits.some((v) => count(v.text ?? '', slip.right))) already.push(slip);
    else differs.push(slip);
  }
  return { content: next, changed, already, differs };
}
