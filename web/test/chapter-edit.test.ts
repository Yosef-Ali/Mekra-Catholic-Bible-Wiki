import { describe, expect, it } from 'vitest';
import { findInContent, jsonLikePattern, parseEditedChapter, replaceInContent } from '../services/chapterEdit';
import { localDateKey } from '../services/apiClient';

const chapter = { sections: [{ type: 'prose', title: 'የሰላም ቃል', verses: [{ verse_number: 1, text: 'ሰላም ለሰላም (a.b)' }, { verse_number: 2, text: 'prose $1' }] }] };

describe('replaceInContent', () => {
  it('replaces every occurrence in the words, and returns a copy', () => {
    const { content, count } = replaceInContent(chapter, 'ሰላም', 'ፍቅር');
    expect(count).toBe(3);
    expect(content.sections[0].verses[0].text).toBe('ፍቅር ለፍቅር (a.b)');
    expect(chapter.sections[0].verses[0].text).toBe('ሰላም ለሰላም (a.b)');
  });
  it('never touches the structure', () => {
    const { content, count } = replaceInContent(chapter, 'prose', 'x');
    expect(count).toBe(1);
    expect(content.sections[0].type).toBe('prose');
    expect(replaceInContent(chapter, 'verse_number', 'x').count).toBe(0);
  });
  it('takes the text literally, not as a pattern', () => {
    expect(replaceInContent(chapter, 'a.b', '$&').content.sections[0].verses[0].text).toBe('ሰላም ለሰላም ($&)');
    expect(replaceInContent(chapter, '.', 'x').count).toBe(1);
  });
  it('handles plain strings, arrays and empty searches', () => {
    expect(replaceInContent('ሀ ሀ', 'ሀ', 'ለ').content).toBe('ለ ለ');
    expect(replaceInContent([{ text: 'ሀ' }], 'ሀ', 'ለ').content).toEqual([{ text: 'ለ' }]);
    expect(replaceInContent(chapter, '', 'x').count).toBe(0);
  });
});

it('findInContent counts and quotes the first match', () => {
  expect(findInContent(chapter, 'ለሰላም')).toEqual({ count: 1, excerpt: 'ሰላም ለሰላም (a.b)' });
  expect(findInContent(chapter, 'sections').count).toBe(0);
});

it('jsonLikePattern escapes JSON first, then LIKE', () => {
  expect(jsonLikePattern('5%_')).toBe('%5\\%\\_%');
  expect(jsonLikePattern('"')).toBe('%\\\\"%');
});

describe('parseEditedChapter', () => {
  const original = JSON.stringify(chapter, null, 2);
  it('accepts valid JSON', () => expect(parseEditedChapter(original, original)).toEqual({ ok: true, content: chapter }));
  it('refuses broken JSON instead of saving it as one block of text', () => expect(parseEditedChapter(original.slice(0, -2), original).ok).toBe(false));
  it('refuses plain text over a structured chapter', () => expect(parseEditedChapter('[1] በመጀመሪያ', original).ok).toBe(false));
  it('refuses to save nothing', () => expect(parseEditedChapter('  ', original).ok).toBe(false));
  it('allows plain text over plain text', () => expect(parseEditedChapter('[1] በመጀመሪያ ቃል', '[1] በመጀመሪያ')).toEqual({ ok: true, content: '[1] በመጀመሪያ ቃል' }));
});

it('localDateKey is the reader\'s date, not UTC', () => {
  expect(localDateKey(new Date(2026, 11, 3, 23, 30))).toBe('2026-12-03');
  expect(localDateKey(new Date(2026, 0, 9, 0, 5))).toBe('2026-01-09');
});
