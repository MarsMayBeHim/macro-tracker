import { describe, expect, it } from 'vitest';
import { carryOverGoals } from './carryOver';
import type { Goals, Macros } from './types';

const base: Goals = { calories: 2000, protein: 150, carbs: 200, fat: 70, fiber: 30, sugar: 50 };
const ate = (m: Partial<Macros>): Macros => ({ calories: 0, protein: 0, carbs: 0, fat: 0, ...m });
const day = (entries: Record<string, Partial<Macros>>) => new Map(Object.entries(entries).map(([d, m]) => [d, ate(m)]));

describe('carryOverGoals', () => {
  const full = { calories: 2000, protein: 150, carbs: 200, fat: 70, fiber: 30, sugar: 50 };

  it('adds leftovers and takes off overeating in "both" mode', () => {
    const under = carryOverGoals(base, day({ '2026-06-09': { ...full, calories: 1600, protein: 130 } }), '2026-06-10', 'both');
    expect(under.goals.calories).toBe(2400);
    expect(under.goals.protein).toBe(170);
    expect(under.carried.carbs).toBe(0);

    const over = carryOverGoals(base, day({ '2026-06-09': { ...full, calories: 2300 } }), '2026-06-10', 'both');
    expect(over.goals.calories).toBe(1700);
    expect(over.carried.calories).toBe(-300);
  });

  it('only moves the chosen direction in "under" and "over" modes', () => {
    const totals = day({ '2026-06-09': { ...full, calories: 1600, sugar: 70 } });
    expect(carryOverGoals(base, totals, '2026-06-10', 'under').goals).toMatchObject({ calories: 2400, sugar: 50 });
    expect(carryOverGoals(base, totals, '2026-06-10', 'over').goals).toMatchObject({ calories: 2000, sugar: 30 });
  });

  it('carries nothing after a day with no entries', () => {
    const res = carryOverGoals(base, day({ '2026-06-08': { calories: 500 } }), '2026-06-10', 'both');
    expect(res.goals).toEqual(base);
  });

  it("carries against each day's adjusted goal, so eating it exactly carries nothing", () => {
    const totals = day({
      '2026-06-08': { ...full, calories: 1600 }, // 400 left → 9th's goal is 2400
      '2026-06-09': { ...full, calories: 2400 }, // ate exactly that
    });
    expect(carryOverGoals(base, totals, '2026-06-10', 'both').goals.calories).toBe(2000);
  });

  it('never moves a goal by more than half', () => {
    const fasted = carryOverGoals(base, day({ '2026-06-09': { calories: 1 } }), '2026-06-10', 'both');
    expect(fasted.goals.calories).toBe(3000);
    const feast = carryOverGoals(base, day({ '2026-06-09': { calories: 9000 } }), '2026-06-10', 'both');
    expect(feast.goals.calories).toBe(1000);
  });
});
