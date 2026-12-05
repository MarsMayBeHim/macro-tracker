import { describe, expect, it } from 'vitest';
import { groupByMeal, sumMacros, totalsByDate } from './totals';
import { computeProgress, hitsProteinGoal } from './progress';
import type { Entry } from './types';

let n = 0;
function entry(partial: Partial<Entry>): Entry {
  n += 1;
  return {
    id: `e${n}`,
    date: '2026-06-10',
    timestamp: n * 1000,
    meal: 'lunch',
    name: '',
    calories: 0,
    protein: 0,
    carbs: 0,
    fat: 0,
    ...partial,
  };
}

describe('sumMacros', () => {
  it('returns zeros for no entries', () => {
    expect(sumMacros([])).toEqual({ calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 });
  });
  it('adds up every macro and avoids float noise', () => {
    const total = sumMacros([
      entry({ calories: 300, protein: 0.1, carbs: 40, fat: 10 }),
      entry({ calories: 150.5, protein: 0.2, carbs: 0, fat: 2.5, fiber: 4.1, sugar: 0.2 }),
    ]);
    // The first entry has no fiber/sugar (logged before they existed): counts as 0.
    expect(total).toEqual({ calories: 450.5, protein: 0.3, carbs: 40, fat: 12.5, fiber: 4.1, sugar: 0.2 });
  });
});

describe('groupByMeal', () => {
  it('groups in meal order, sorts by time, skips empty meals, adds subtotals', () => {
    const groups = groupByMeal([
      entry({ meal: 'dinner', calories: 600, timestamp: 50 }),
      entry({ meal: 'breakfast', calories: 300, protein: 20, timestamp: 20 }),
      entry({ meal: 'breakfast', calories: 100, protein: 5, timestamp: 10 }),
    ]);
    expect(groups.map((g) => g.meal)).toEqual(['breakfast', 'dinner']);
    expect(groups[0]!.entries.map((e) => e.timestamp)).toEqual([10, 20]);
    expect(groups[0]!.subtotal).toMatchObject({ calories: 400, protein: 25 });
    expect(groups[1]!.subtotal.calories).toBe(600);
  });
});

describe('totalsByDate', () => {
  it('totals per day, newest first', () => {
    const days = totalsByDate([
      entry({ date: '2026-06-08', calories: 100 }),
      entry({ date: '2026-06-10', calories: 200, protein: 10 }),
      entry({ date: '2026-06-10', calories: 300, protein: 20 }),
    ]);
    expect(days).toEqual([
      { date: '2026-06-10', entryCount: 2, calories: 500, protein: 30, carbs: 0, fat: 0, fiber: 0, sugar: 0 },
      { date: '2026-06-08', entryCount: 1, calories: 100, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 },
    ]);
  });
});

describe('computeProgress', () => {
  it('computes ratio, fill and remaining for a limit goal', () => {
    expect(computeProgress(1100, 2200, 'limit')).toEqual({
      eaten: 1100,
      goal: 2200,
      ratio: 0.5,
      fill: 0.5,
      remaining: 1100,
      status: 'under',
    });
  });
  it('flags exceeding a limit and clamps the fill', () => {
    const p = computeProgress(2500, 2200, 'limit');
    expect(p.status).toBe('over');
    expect(p.fill).toBe(1);
    expect(p.remaining).toBe(-300);
  });
  it('exactly at a limit is not over', () => {
    expect(computeProgress(2200, 2200, 'limit').status).toBe('under');
  });
  it('marks a minimum goal hit at 100%', () => {
    expect(computeProgress(149.9, 150, 'minimum').status).toBe('under');
    expect(computeProgress(150, 150, 'minimum').status).toBe('hit');
    expect(hitsProteinGoal(180, 150)).toBe(true);
  });
  it('handles a zero goal without dividing by zero', () => {
    expect(computeProgress(0, 0, 'limit')).toMatchObject({ ratio: 0, fill: 0, status: 'under' });
    expect(computeProgress(20, 0, 'limit')).toMatchObject({ ratio: 0, fill: 1, status: 'over' });
  });
});
