import { describe, expect, it } from 'vitest';
import { linkLeadsSomewhere, wikiTarget } from '../services/wikiLinks';

describe('wikiTarget', () => {
  it('turns the vault folder into the page type', () => {
    expect(wikiTarget('concepts/ጸጋ')).toEqual({ label: 'ጸጋ', slug: 'ጸጋ', type: 'concept' });
    expect(wikiTarget('liturgical/prayers/stations-of-the-cross')).toMatchObject({ slug: 'stations-of-the-cross', type: 'liturgical' });
    expect(wikiTarget('concept/ጸጋ').type).toBe('concept');
    expect(wikiTarget('baptism')).toEqual({ label: 'baptism', slug: 'baptism', type: undefined });
  });
  it('uses the words given after a bar', () => {
    expect(wikiTarget('figures/አባ-ሰላማ|the Ethiopian Church')).toEqual({ label: 'the Ethiopian Church', slug: 'አባ-ሰላማ', type: 'figure' });
  });
  it('opens the Bible for a link to one of its books', () => {
    expect(['bible/Acts', 'bible/1Corinthians', 'bible/SongOfSongs'].map((l) => wikiTarget(l).book)).toEqual(['Acts', '1 Corinthians', 'Song of Songs']);
  });
});

describe('linkLeadsSomewhere', () => {
  const pages = [{ slug: 'baptism', page_type: 'teaching' }];
  it('hides only links whose page does not exist', () => {
    expect(['teaching/baptism', 'baptism', 'concepts/baptism', 'bible/Acts'].map((l) => linkLeadsSomewhere(wikiTarget(l), pages))).toEqual([true, true, false, true]);
    expect(linkLeadsSomewhere(wikiTarget('concepts/x'), [])).toBe(true);
  });
});
