/**
 * Find and replace inside a stored chapter, and safe parsing of edited text.
 *
 * A chapter is JSON: { sections: [{ title, type, verses: [{ verse_number,
 * text }] }] }, or in a few old rows an array or a plain string. Find and
 * replace must touch only the words a reader sees, never the structure
 * ("prose", key names, verse numbers), and must treat what the editor typed
 * as literal text, not as a regular expression.
 */

/** Object keys whose string values are printed on the page. */
const READER_TEXT_KEYS = new Set(['text', 'title', 'subtitle', 'subtitle_text', 'heading']);

function mapReaderText(node: unknown, fn: (s: string) => string, readable: boolean): unknown {
  if (typeof node === 'string') return readable ? fn(node) : node;
  if (Array.isArray(node)) return node.map((n) => mapReaderText(n, fn, readable && typeof n === 'string'));
  if (node && typeof node === 'object') {
    return Object.fromEntries(
      Object.entries(node).map(([k, v]) => [k, mapReaderText(v, fn, READER_TEXT_KEYS.has(k))]),
    );
  }
  return node;
}

/** Replace every literal occurrence in the chapter's readable text. */
export function replaceInContent<T>(content: T, find: string, replacement: string): { content: T; count: number } {
  if (!find) return { content, count: 0 };
  let count = 0;
  const next = mapReaderText(content, (s) => {
    const parts = s.split(find);
    count += parts.length - 1;
    return parts.join(replacement);
  }, true) as T;
  return { content: next, count };
}

/** Count literal occurrences and return the first one with some context. */
export function findInContent(content: unknown, find: string): { count: number; excerpt: string } {
  let count = 0;
  let excerpt = '';
  if (find) {
    mapReaderText(content, (s) => {
      const n = s.split(find).length - 1;
      if (n > 0 && !excerpt) {
        const at = s.indexOf(find);
        const from = Math.max(0, at - 30);
        const to = Math.min(s.length, at + find.length + 30);
        excerpt = `${from > 0 ? '…' : ''}${s.slice(from, to)}${to < s.length ? '…' : ''}`;
      }
      count += n;
      return s;
    }, true);
  }
  return { count, excerpt };
}

/**
 * A LIKE pattern matching literal text inside a jsonb column cast to text:
 * escaped the way JSON writes it, then with LIKE's own wildcards escaped.
 */
export function jsonLikePattern(find: string): string {
  const asJson = JSON.stringify(find).slice(1, -1);
  return `%${asJson.replace(/[\\%_]/g, '\\$&')}%`;
}

export type ParsedEdit = { ok: true; content: unknown } | { ok: false; error: string };

/**
 * Turn the editor's text back into chapter content.
 *
 * `original` is the text as it was loaded. If that was JSON the edit must be
 * valid JSON too: saving it as a bare string, as the editor once did, would
 * replace a structured chapter with one unreadable block.
 */
export function parseEditedChapter(edited: string, original: string): ParsedEdit {
  const looksJson = (s: string) => /^\s*[{[]\s*["{[\]}]/.test(s);
  if (!edited.trim()) return { ok: false, error: 'The chapter is empty. Nothing was saved.' };
  if (looksJson(original) || looksJson(edited)) {
    try {
      const content = JSON.parse(edited);
      if (content && typeof content === 'object') return { ok: true, content };
    } catch { /* reported below */ }
    return { ok: false, error: 'This is not valid JSON, so nothing was saved. Check for a missing quote, comma or bracket.' };
  }
  return { ok: true, content: edited };
}
