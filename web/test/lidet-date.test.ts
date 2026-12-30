import { describe, expect, it } from 'vitest';
import { geezDay } from '../server/liturgical';

const day = (ymd: string) => geezDay(new Date(`${ymd}T00:00:00Z`));
const LIDET = 'በዓለ ልደት (ገና)';

describe('the date of ልደት', () => {
  it('is 7 January every year, and only then', () => {
    for (let y = 2020; y <= 2040; y++) {
      expect(day(`${y}-01-06`).feasts, `${y}-01-06`).not.toContain(LIDET);
      expect(day(`${y}-01-07`).feasts, `${y}-01-07`).toContain(LIDET);
      expect(day(`${y}-01-08`).feasts, `${y}-01-08`).not.toContain(LIDET);
    }
  });

  it('is ታኅሣሥ 28 in a John year and ታኅሣሥ 29 in the others', () => {
    expect(day('2024-01-07').eth).toMatchObject({ year: 2016, month: 4, day: 28 });
    expect(day('2027-01-07').eth).toMatchObject({ year: 2019, month: 4, day: 29 });
    expect(day('2028-01-07').eth).toMatchObject({ year: 2020, month: 4, day: 28 });
  });

  it('has ጾመ ገሃድ on the eve of ልደት and ጥምቀት, and no fast on the feasts', () => {
    expect(day('2027-01-05').fasting).toBe('ጾመ ነቢያት');
    expect(day('2027-01-06').fasting).toBe('ጾመ ገሃድ');
    expect(day('2027-01-07').fasting).toBeNull();
    expect(day('2027-01-18').fasting).toBe('ጾመ ገሃድ');
    expect(day('2027-01-19').fasting).toBeNull();
    expect(day('2028-01-06').fasting).toBe('ጾመ ገሃድ');
    expect(day('2028-01-07').fasting).toBeNull(); // a Friday
  });

  it('keeps that in every year, whatever the weekday', () => {
    for (let y = 2020; y <= 2040; y++) {
      const january = Array.from({ length: 31 }, (_, i) => day(`${y}-01-${String(i + 1).padStart(2, '0')}`));
      const gehad = january.filter((d) => d.fasting === 'ጾመ ገሃድ');
      expect(gehad.map((d) => `${d.eth.month}-${d.eth.day}`), `${y}`)
        .toEqual([y % 4 === 0 ? '4-27' : '4-28', '5-10']);
      const timqet = january.find((d) => d.eth.month === 5 && d.eth.day === 11);
      expect(timqet?.fasting, `${y}`).toBeNull();
      expect(january[6].fasting, `${y}`).toBeNull();
    }
  });
});
