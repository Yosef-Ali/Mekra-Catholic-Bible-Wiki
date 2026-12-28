import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import ordo from '../scripts/data/ordo-geez-2018-2019.json';
import { dayPsalm, daySong, psalmText, singable, songForGospel } from '../services/daySong';

type Day = { celebration: string; readings: Array<{ type: string; citation: string; book: string }> };
const days = ordo.days as unknown as Record<string, Day>;
const songOf = (date: string) => daySong(days[date].celebration, days[date].readings.find((r) => r.type === 'gospel'));

describe('the song of the day', () => {
  it("has a song and a reason for every day of the Ge'ez Ordo", () => {
    for (const date of Object.keys(days)) {
      const s = songOf(date);
      expect(s?.song, `${date} ${days[date].celebration}`).toBeTruthy();
      expect(s?.why, date).toBeTruthy();
    }
  });

  it('answers the Gospel', () => {
    expect(songForGospel({ book: 'Luke', citation: 'Luke 24:13-32' })?.why).toContain('በኤማሁስ መንገድ');
    expect(songForGospel({ book: 'John', citation: 'John 10:1-21' })?.song).toBe('በድንቅ አጠራርህ');
    expect(songForGospel({ book: 'Matthew', citation: 'Matthew 25:14-30' })?.song).toBe('በመክሊቴ');
    expect(songForGospel({ book: 'Mark', citation: 'Mk 8:34-9:1' })?.song).toBe('አይዞህ በለኝ');
    expect(songForGospel({ book: 'Genesis', citation: 'Genesis 1:1-5' })).toBeNull();
    expect(songForGospel(undefined)).toBeNull();
  });

  it('puts the great feasts first', () => {
    expect(songOf('2027-01-07')?.song).toBe('መድኃኒታችን ተወልዷል');
    expect(songOf('2027-04-25')?.song).toBe('ሆሳዕና ለዳዊት ልጅ ምስጋና');
    expect(songOf('2027-05-02')?.song).toBe('ኦ ድል');
    // Good Friday has no Mass, but it has a song
    expect(songOf('2027-04-30')?.song).toBe('አሳስበኝ');
  });

  it('is the same list on the website and in the phone app', () => {
    const read = (p: string) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
    expect(read('../../mobile/src/services/day-songs.json')).toBe(read('../services/day-songs.json'));
  });
});

describe('the psalm of the day', () => {
  const psalm = (n: number) => Array.from({ length: n }, (_, i) => ({ chapter: 1, number: i + 1, text: `v${i + 1}`, gap: false })) as Parameters<typeof singable>[0];

  it("gives every day of the Ge'ez Ordo a psalm", () => {
    for (const date of Object.keys(days)) expect(dayPsalm(days[date].celebration, days[date].readings), date).toBeTruthy();
    expect(dayPsalm(days['2027-01-03'].celebration, days['2027-01-03'].readings)?.chapter).toBeGreaterThan(0);
    expect(dayPsalm('ዓርበ ስቅለት', [])?.chapter).toBe(22);
    expect(dayPsalm('x', [])).toBeNull();
  });

  it('shows the whole psalm, and of Psalm 119 the stanza of the day', () => {
    expect(singable(psalm(72), { chapter: 78, from: 30, to: 31 })).toMatchObject({ whole: true, verses: { length: 72 } });
    const stanza = singable(psalm(176), { chapter: 119, from: 46, to: 48 });
    expect([stanza.whole, stanza.verses[0].number, stanza.verses.at(-1)?.number]).toEqual([false, 41, 48]);
  });

  it('is copied with its title, its source and the address of the day', () => {
    expect(psalmText('መዝሙረ ዳዊት 43', psalm(2), 'https://x/#daily/2026-12-27')).toBe('መዝሙረ ዳዊት 43\n\n1 v1\n2 v2\n\nኤማሁስ የካቶሊክ መጽሐፍ ቅዱስ\nhttps://x/#daily/2026-12-27');
  });
});
