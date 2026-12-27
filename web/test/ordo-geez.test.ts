import { describe, expect, it } from 'vitest';
import ordo from '../scripts/data/ordo-geez-2018-2019.json';
import { parsePassage } from '../services/passage';
import { geezDay } from '../server/liturgical';

type Day = { celebration: string; anaphora?: string; readings: Array<{ type: string; citation: string; book: string }> };
const days = ordo.days as unknown as Record<string, Day>;
const dates = Object.keys(days).sort();

describe("the Ge'ez readings of the Ordo, 2018 and 2019 E.C.", () => {
  it('has every day from the first to the last, once', () => {
    expect(dates).toHaveLength(742);
    expect((Date.parse(dates[741]) - Date.parse(dates[0])) / 86_400_000).toBe(741);
  });

  it('has only citations the daily page can read', () => {
    for (const date of dates) for (const r of days[date].readings) expect(parsePassage(r.citation), `${date} ${r.citation}`).not.toHaveLength(0);
  });

  it('has a name for every day and a Gospel on every day with a Mass', () => {
    const without = dates.filter((d) => !days[d].readings.some((r) => r.type === 'gospel'));
    // Monday, Tuesday, Wednesday and Friday of Holy Week, in both years
    expect(without).toEqual(['2026-04-06', '2026-04-07', '2026-04-08', '2026-04-10', '2027-04-26', '2027-04-27', '2027-04-28', '2027-04-30']);
    for (const date of dates) expect(days[date].celebration, date).toBeTruthy();
  });

  it('agrees with the calendar the app computes', () => {
    for (const [date, name] of [['2026-04-12', 'ትንሣኤ'], ['2027-05-02', 'ትንሣኤ'], ['2027-04-25', 'ሆሳዕና'], ['2027-01-07', 'ልደቱ']]) expect(days[date].celebration).toContain(name);
    expect(geezDay(new Date('2027-05-02T00:00:00Z')).feasts).toContain('ትንሣኤ (ፋሲካ)');
    expect(geezDay(new Date('2027-01-02T00:00:00Z')).monthly).toBe('ተክለ ሃይማኖት');
  });
});
