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

/** False when the wiki has no such page. With no list to check against, assume it does. */
export function linkLeadsSomewhere(target: WikiTarget, pages: { slug: string; page_type: string }[]): boolean {
  if (target.book || pages.length === 0) return true;
  return pages.some((p) => p.slug === target.slug && (!target.type || p.page_type === target.type));
}
