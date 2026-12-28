/**
 * Where a [[wiki link]] leads. Links name the vault folder ("concepts/ጸጋ"),
 * the database stores the page type ("concept"), and pages about a book of the
 * Bible are not in the database: those links open the Bible itself.
 */
const PAGE_TYPE: Record<string, string> = {
  teaching: 'teaching', apologetics: 'apologetics', comparative: 'comparative', concepts: 'concept',
  figures: 'figure', places: 'place', themes: 'theme', qa: 'qa', glossary: 'glossary', liturgical: 'liturgical',
};

export interface WikiTarget { label: string; slug?: string; type?: string; book?: string }

/** "concepts/ጸጋ" or "figures/አባ-ሰላማ|the Ethiopian Church" → its page or book. */
export function wikiTarget(link: string): WikiTarget {
  const [path, text] = link.split('|').map((s) => s.trim());
  const parts = path.split('#')[0].split('/');
  const slug = parts[parts.length - 1];
  if (parts[0] === 'bible') {
    // The vault's file names have no spaces: "1Corinthians", "SongOfSongs"
    const book = slug.replace(/^(\d)(?=[A-Z])/, '$1 ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(' Of ', ' of ');
    return { label: text || book, book };
  }
  const type = parts.length > 1 ? PAGE_TYPE[parts[0]] ?? parts[0] : undefined;
  return { label: text || slug, slug, type };
}

interface Titled { slug: string; page_type: string; title_en: string | null; title_am: string | null }

/**
 * The name to show for a link: the Amharic title of the page or book it opens,
 * else the English title, else the link's own words. Some titles carry an
 * English gloss after a dash ("ኖህ — Noah the Patriarch"), which is left out.
 */
export function linkTitle(target: WikiTarget, pages: Titled[], books: { name: string; amharicName: string }[] = []): string {
  if (target.book) return books.find((b) => b.name === target.book)?.amharicName ?? target.label;
  const page = pages.find((p) => p.slug === target.slug && (!target.type || p.page_type === target.type));
  return page?.title_am?.replace(/ — [A-Za-z].*$/, '') || page?.title_en || target.label;
}

/** Pages whose title or address matches, teachings and concepts first. */
export function pagesByTitle<T extends Titled>(pages: T[], query: string): T[] {
  const q = query.toLowerCase().trim();
  const rank = (p: T) => (p.page_type === 'teaching' ? 0 : p.page_type === 'concept' ? 1 : 2);
  return pages
    .filter((p) => !q || [p.title_en, p.title_am, p.slug].some((s) => s?.toLowerCase().includes(q)))
    .sort((a, b) => rank(a) - rank(b));
}

/** Letters with one sound written the same way, so that ዘጸአት finds ዘፀአት. */
const sameSound = (s: string) => s.toLowerCase().replace(/[ሐ-ሖኀ-ኆሠ-ሦዐ-ዖፀ-ፆ]/g, (c) => {
  const code = c.charCodeAt(0);
  const row = { 0x1210: 0x1200, 0x1280: 0x1200, 0x1220: 0x1230, 0x12d0: 0x12a0, 0x1340: 0x1338 }[code & ~7]!;
  return String.fromCharCode(row + (code & 7));
});

/** Books of the Bible whose English or Amharic name holds the words. */
export function booksByName<T extends { name: string; amharicName: string }>(books: T[], query: string): T[] {
  const q = sameSound(query.trim());
  return q ? books.filter((b) => sameSound(b.name).includes(q) || sameSound(b.amharicName).includes(q)) : [];
}

/** False when the wiki has no such page. With no list to check against, assume it does. */
export function linkLeadsSomewhere(target: WikiTarget, pages: { slug: string; page_type: string }[]): boolean {
  if (target.book || pages.length === 0) return true;
  return pages.some((p) => p.slug === target.slug && (!target.type || p.page_type === target.type));
}
