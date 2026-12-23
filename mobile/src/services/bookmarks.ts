/**
 * Bookmarks — saved verses and articles, kept on the device (AsyncStorage).
 *
 * The Library tab used to show three hardcoded sample items as if they were
 * the user's own. This is the real store behind it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

const KEY = '@emmaus/bookmarks';
const MAX_ITEMS = 500;

export type Bookmark =
  | {
      kind: 'verse';
      id: string;          // verse:<book>:<chapter>:<verse>
      book: string;        // English name, as in the books table — used to reopen
      amharicName: string;
      chapter: number;
      verse: number;
      text: string;
      savedAt: number;
    }
  | {
      kind: 'article';
      id: string;          // article:<slug>
      slug: string;
      pageType?: string;
      titleAm: string | null;
      titleEn: string | null;
      savedAt: number;
    };

export const verseBookmarkId = (book: string, chapter: number, verse: number) =>
  `verse:${book}:${chapter}:${verse}`;
export const articleBookmarkId = (slug: string) => `article:${slug}`;

function isBookmark(value: any): value is Bookmark {
  if (!value || typeof value.id !== 'string' || typeof value.savedAt !== 'number') return false;
  if (value.kind === 'verse') return typeof value.book === 'string' && Number.isInteger(value.chapter) && Number.isInteger(value.verse);
  if (value.kind === 'article') return typeof value.slug === 'string';
  return false;
}

/** All bookmarks, newest first. Unreadable storage yields an empty list. */
export async function getBookmarks(): Promise<Bookmark[]> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isBookmark) : [];
  } catch {
    return [];
  }
}

async function write(items: Bookmark[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
}

// Changes run one after another. Each one reads the list, edits it and writes
// it back, so two quick taps running together would lose the first.
let queue: Promise<unknown> = Promise.resolve();
function inTurn<T>(change: () => Promise<T>): Promise<T> {
  const run = queue.then(change, change);
  queue = run.catch(() => {});
  return run;
}

/**
 * Add the bookmark if absent, remove it if present.
 * Resolves to true when it is now saved, false when it was removed.
 */
export function toggleBookmark(item: Bookmark): Promise<boolean> {
  return inTurn(async () => {
    const items = await getBookmarks();
    if (items.some((b) => b.id === item.id)) {
      await write(items.filter((b) => b.id !== item.id));
      return false;
    }
    await write([item, ...items]);
    return true;
  });
}

export function removeBookmark(id: string): Promise<void> {
  return inTurn(async () => {
    const items = await getBookmarks();
    await write(items.filter((b) => b.id !== id));
  });
}

/** The ids currently saved, for marking items in a list. */
export async function getBookmarkIds(): Promise<Set<string>> {
  return new Set((await getBookmarks()).map((b) => b.id));
}

/** "Today", "Yesterday", or a short date — for the list. */
export function savedLabel(savedAt: number, now: number = Date.now()): string {
  const day = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
  const diff = Math.round((day(now) - day(savedAt)) / 86_400_000);
  if (diff <= 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return `${diff} days ago`;
  return new Date(savedAt).toLocaleDateString('en', { day: 'numeric', month: 'short' });
}
