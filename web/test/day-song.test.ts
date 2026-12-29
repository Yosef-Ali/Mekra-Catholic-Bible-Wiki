import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import ordo from '../scripts/data/ordo-geez-2018-2019.json';
import { daySong, songForGospel } from '../services/daySong';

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
