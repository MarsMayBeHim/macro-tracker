import { describe, expect, it } from 'vitest';
import {
  addDays,
  daysBetween,
  formatDayLabel,
  isValidDateKey,
  lastNDays,
  parseDateKey,
  timestampForDay,
  toDateKey,
} from './dates';

describe('toDateKey', () => {
  it('uses local calendar fields, not UTC', () => {
    // 23:30 local on Mar 5 must stay Mar 5 regardless of the UTC offset.
    expect(toDateKey(new Date(2026, 2, 5, 23, 30))).toBe('2026-03-05');
    expect(toDateKey(new Date(2026, 2, 5, 0, 5))).toBe('2026-03-05');
  });
  it('zero-pads month and day', () => {
    expect(toDateKey(new Date(2026, 0, 9))).toBe('2026-01-09');
  });
});

describe('isValidDateKey', () => {
  it('accepts real dates', () => {
    expect(isValidDateKey('2024-02-29')).toBe(true);
  });
  it('rejects impossible or malformed dates', () => {
    expect(isValidDateKey('2023-02-29')).toBe(false);
    expect(isValidDateKey('2026-13-01')).toBe(false);
    expect(isValidDateKey('2026-1-01')).toBe(false);
    expect(isValidDateKey('nope')).toBe(false);
  });
});

describe('addDays / daysBetween', () => {
  it('crosses month and year boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });
  it('counts whole days, even across DST changes', () => {
    expect(daysBetween('2026-03-01', '2026-04-01')).toBe(31);
    expect(daysBetween('2026-10-20', '2026-11-10')).toBe(21);
    expect(daysBetween('2026-01-05', '2026-01-01')).toBe(-4);
  });
});

describe('lastNDays', () => {
  it('returns N keys ending at the given day, oldest first', () => {
    expect(lastNDays('2026-01-02', 4)).toEqual(['2025-12-30', '2025-12-31', '2026-01-01', '2026-01-02']);
  });
});

describe('timestampForDay', () => {
  const now = new Date(2026, 5, 10, 21, 15, 30);
  it('returns now for today', () => {
    expect(timestampForDay('2026-06-10', now)).toBe(now.getTime());
  });
  it('uses the current clock time on a past day', () => {
    const ts = new Date(timestampForDay('2026-06-08', now));
    expect(toDateKey(ts)).toBe('2026-06-08');
    expect(ts.getHours()).toBe(21);
    expect(ts.getMinutes()).toBe(15);
  });
});

describe('formatDayLabel', () => {
  it('names nearby days', () => {
    expect(formatDayLabel('2026-06-10', '2026-06-10')).toBe('Today');
    expect(formatDayLabel('2026-06-09', '2026-06-10')).toBe('Yesterday');
  });
  it('parses to local noon', () => {
    expect(parseDateKey('2026-06-10').getHours()).toBe(12);
  });
});

describe('timezone sanity', () => {
  it('runs in a DST timezone (set in vite.config.ts)', () => {
    const jan = new Date(2026, 0, 1).getTimezoneOffset();
    const jul = new Date(2026, 6, 1).getTimezoneOffset();
    expect(jan).not.toBe(jul);
  });
  it('a late-night entry stays on its local day across the DST switch', () => {
    // US DST starts 2026-03-08 at 02:00.
    expect(toDateKey(new Date(2026, 2, 7, 23, 59))).toBe('2026-03-07');
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
  });
});
