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

  it('ends ጾመ ነቢያት on the day before', () => {
    for (const y of [2027, 2028, 2029]) {
      expect(day(`${y}-01-06`).fasting).toBe('ጾመ ነቢያት');
      expect(day(`${y}-01-07`).fasting).not.toBe('ጾመ ነቢያት');
    }
  });
});
