import { db } from '../../services/db.js';
import { chapterContents, books } from '../../services/schema.js';
import { eq, and, sql } from 'drizzle-orm';
import { findInContent, jsonLikePattern } from '../../services/chapterEdit.js';

/**
 * Server action: Get chapter content from database
 */
export async function getChapterContent(bookId: number, chapterNumber: number) {
  try {
    const result = await db.select()
      .from(chapterContents)
      .where(and(
        eq(chapterContents.bookId, bookId),
        eq(chapterContents.chapterNumber, chapterNumber)
      ))
      .limit(1);

    if (result.length === 0) {
      return {
        success: false,
        status: 404,
        error: 'Chapter not found in database',
        fallbackToAI: true
      };
    }

    const chapter = result[0];

    return {
      success: true,
      data: {
        id: chapter.id,
        bookId: chapter.bookId,
        chapterNumber: chapter.chapterNumber,
        content: chapter.content,
        verified: chapter.verified,
        formattingRules: chapter.formattingRules
      }
    };

  } catch (error) {
    console.error('Error fetching chapter:', error);
    return {
      success: false,
      error: 'Failed to fetch chapter content'
    };
  }
}

/**
 * Server action: Update chapter content
 */
export async function updateChapterContent(bookId: number, chapterNumber: number, content: string, formattingRules?: any) {
  try {
    const updates: any = { content, updatedAt: new Date() };
    if (formattingRules !== undefined) updates.formattingRules = formattingRules;
    const result = await db.update(chapterContents)
      .set(updates)
      .where(and(
        eq(chapterContents.bookId, bookId),
        eq(chapterContents.chapterNumber, chapterNumber)
      ))
      .returning();

    if (result.length === 0) {
      return {
        success: false,
        status: 404,
        error: 'Chapter not found'
      };
    }

    return {
      success: true,
      data: result[0]
    };

  } catch (error) {
    console.error('Error updating chapter:', error);
    return {
      success: false,
      error: 'Failed to update chapter'
    };
  }
}

/**
 * Server action: Search chapters for pattern (bulk edit)
 */
export async function searchChapters(pattern: string) {
  try {
    // content is jsonb, which has no LIKE operator: compare its text form.
    // That narrows the rows; findInContent then confirms the match is in the
    // words a reader sees and not in the JSON structure around them.
    const results = await db.select({
      id: chapterContents.id,
      bookId: chapterContents.bookId,
      chapterNumber: chapterContents.chapterNumber,
      content: chapterContents.content
    })
      .from(chapterContents)
      .where(sql`${chapterContents.content}::text LIKE ${jsonLikePattern(pattern)}`)
      .orderBy(chapterContents.bookId, chapterContents.chapterNumber);

    // Get book names for display
    const bookList = await db.select().from(books);
    // `books` has no englishName column; the English name lives in `name`.
    const bookMap = new Map(bookList.map(b => [b.id, b.amharicName || b.name]));

    const matches = results.flatMap(chapter => {
      const found = findInContent(chapter.content, pattern);
      if (found.count === 0) return [];
      return [{
        bookId: chapter.bookId,
        bookName: bookMap.get(chapter.bookId) || `Book ${chapter.bookId}`,
        chapterNumber: chapter.chapterNumber,
        matchedText: found.excerpt,
        count: found.count
      }];
    });

    return {
      success: true,
      matches
    };

  } catch (error) {
    console.error('Error searching chapters:', error);
    return {
      success: false,
      error: 'Search failed',
      matches: []
    };
  }
}


/**
 * Server action: Get all available chapters for a book
 */
export async function getAvailableChapters(bookId: number) {
  try {
    const chapters = await db.select({
      chapterNumber: chapterContents.chapterNumber,
      verified: chapterContents.verified
    })
      .from(chapterContents)
      .where(eq(chapterContents.bookId, bookId))
      .orderBy(chapterContents.chapterNumber);

    return {
      success: true,
      data: chapters
    };

  } catch (error) {
    console.error('Error fetching book chapters:', error);
    return {
      success: false,
      error: 'Failed to fetch book chapters'
    };
  }
}
