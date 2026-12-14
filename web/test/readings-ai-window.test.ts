// @vitest-environment node
import { describe, it, expect } from 'vitest';

// readings.ts imports the database module, which needs a connection string at
// import time; nothing here touches the database.
process.env.DATABASE_URL ||= 'postgres://u:p@localhost/db';
const { aiLookupAllowed } = await import('../server/api/readings');

const now = new Date('2026-12-14T09:00:00Z');

describe('aiLookupAllowed — the public readings GET may only spend the key near today', () => {
  it('allows today and the near past/future', () => {
    expect(aiLookupAllowed('2026-12-14', now)).toBe(true);
    expect(aiLookupAllowed('2026-12-11', now)).toBe(true);   // 3 days back
    expect(aiLookupAllowed('2026-12-28', now)).toBe(true);   // 14 days ahead
  });

  it('refuses dates outside the window', () => {
    expect(aiLookupAllowed('2026-12-10', now)).toBe(false);
    expect(aiLookupAllowed('2026-12-29', now)).toBe(false);
    expect(aiLookupAllowed('1850-01-01', now)).toBe(false);
    expect(aiLookupAllowed('2099-06-01', now)).toBe(false);
  });

  it('refuses anything that is not a date', () => {
    expect(aiLookupAllowed('not-a-date', now)).toBe(false);
    expect(aiLookupAllowed('', now)).toBe(false);
  });
});
