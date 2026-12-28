import { describe, expect, it } from 'vitest';
import { CATHOLIC_BOOKS } from '../constants';
import { booksByName, linkLeadsSomewhere, linkTitle, pagesByTitle, wikiTarget } from '../services/wikiLinks';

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

const page = (page_type: string, slug: string, title_en: string | null, title_am: string | null) => ({ page_type, slug, title_en, title_am });

describe('linkTitle', () => {
  const pages = [
    page('comparative', 'baptism', 'Baptism: Catholic vs EOTC', 'ጥምቀት፦ ካቶሊክ እና ኦርቶዶክስ ተዋሕዶ'),
    page('teaching', 'baptism', 'Baptism', 'ጥምቀት'),
    page('figure', 'ኖህ', null, 'ኖህ — Noah the Patriarch'),
    page('apologetics', 'x', 'Only English', null),
  ];
  it('names the page the link opens', () => {
    expect(['teaching/baptism', 'comparative/baptism', 'figures/ኖህ', 'apologetics/x', 'concepts/gone'].map((l) => linkTitle(wikiTarget(l), pages)))
      .toEqual(['ጥምቀት', 'ጥምቀት፦ ካቶሊክ እና ኦርቶዶክስ ተዋሕዶ', 'ኖህ', 'Only English', 'gone']);
  });
  it('names a book of the Bible, in English until the list has come', () => {
    const books = [{ name: '1 Kings', amharicName: '1ኛ ነገሥት' }];
    expect([linkTitle(wikiTarget('bible/1Kings'), [], books), linkTitle(wikiTarget('bible/1Kings'), [])]).toEqual(['1ኛ ነገሥት', '1 Kings']);
  });
});

describe('pagesByTitle', () => {
  const pages = [page('apologetics', 'purgatory', 'Why Purgatory?', 'ካቶሊኮች በንስሐ ቦታ የሚያምኑት ለምንድነው?'), page('teaching', 'penance', 'Penance', 'ንስሐ')];
  it('finds any type of page, in either language, teachings first', () => {
    expect(pagesByTitle(pages, 'PURGATORY').map((p) => p.slug)).toEqual(['purgatory']);
    expect(pagesByTitle(pages, 'ንስሐ').map((p) => p.slug)).toEqual(['penance', 'purgatory']);
    expect(pagesByTitle(pages, 'zzz')).toEqual([]);
  });
});

describe('booksByName', () => {
  const find = (q: string) => booksByName(CATHOLIC_BOOKS, q).map((b) => b.name);
  it('finds a book in English or Amharic, whichever letter of one sound is typed', () => {
    expect([find('exod'), find('ዘፀአት'), find('ዘጸአት'), find('መሳፍንት')]).toEqual([['Exodus'], ['Exodus'], ['Exodus'], ['Judges']]);
    expect(find('ነገሥት')).toEqual(['1 Kings', '2 Kings']);
    expect(find(' ')).toEqual([]);
  });
});

describe('linkLeadsSomewhere', () => {
  const pages = [{ slug: 'baptism', page_type: 'teaching' }];
  it('hides only links whose page does not exist', () => {
    expect(['teaching/baptism', 'baptism', 'concepts/baptism', 'bible/Acts'].map((l) => linkLeadsSomewhere(wikiTarget(l), pages))).toEqual([true, true, false, true]);
    expect(linkLeadsSomewhere(wikiTarget('concepts/x'), [])).toBe(true);
  });
});
