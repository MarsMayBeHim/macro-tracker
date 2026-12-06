import { describe, expect, it } from 'vitest';
import { buildSeries, computeStats, niceTicks } from './history';
import type { DayTotal } from './totals';

const goals = { calories: 2000, protein: 150, carbs: 200, fat: 70 };

function day(date: string, calories: number, protein: number): DayTotal {
  return { date, calories, protein, carbs: 0, fat: 0, entryCount: 1 };
}

describe('buildSeries', () => {
  it('has one point per day with nulls for unlogged days', () => {
    const series = buildSeries(
      [day('2026-06-10', 1800, 160), day('2026-06-08', 2100, 120), day('2026-05-01', 1, 1)],
      '2026-06-10',
      3,
    );
    expect(series).toEqual([
      { date: '2026-06-08', calories: 2100, protein: 120 },
      { date: '2026-06-09', calories: null, protein: null },
      { date: '2026-06-10', calories: 1800, protein: 160 },
    ]);
  });
});

describe('computeStats', () => {
  const opts = { today: '2026-06-11', maintenance: null };

  it('averages over logged days only and counts protein goal days', () => {
    const series = buildSeries(
      [day('2026-06-10', 1800, 160), day('2026-06-09', 2200, 150), day('2026-06-07', 2000, 100)],
      '2026-06-10',
      7,
    );
    expect(computeStats(series, goals, opts)).toEqual({
      loggedDays: 3,
      totalDays: 7,
      todayPending: false,
      avgCalories: 2000,
      avgProtein: 136.7,
      proteinGoalDays: 2,
      avgBalance: null,
    });
  });

  it('leaves today out until it is over', () => {
    const series = buildSeries([day('2026-06-11', 400, 30), day('2026-06-10', 2000, 150)], '2026-06-11', 7);
    const stats = computeStats(series, goals, opts);
    expect(stats.loggedDays).toBe(1);
    expect(stats.avgCalories).toBe(2000);
    expect(stats.todayPending).toBe(true);
  });

  it('averages the deficit against maintenance from the exact mean', () => {
    const series = buildSeries([day('2026-06-10', 1801, 150), day('2026-06-09', 1800, 150)], '2026-06-10', 7);
    // mean 1800.5 → 2500 − 1800.5 = 699.5 → 700
    expect(computeStats(series, goals, { ...opts, maintenance: 2500 }).avgBalance).toEqual({
      kind: 'deficit',
      amount: 700,
    });
    expect(computeStats(series, goals, { ...opts, maintenance: 1500 }).avgBalance).toEqual({
      kind: 'surplus',
      amount: 300,
    });
  });

  it('returns zeros when nothing is logged', () => {
    expect(computeStats(buildSeries([], '2026-06-10', 7), goals, { ...opts, maintenance: 2500 })).toEqual({
      loggedDays: 0,
      totalDays: 7,
      todayPending: false,
      avgCalories: 0,
      avgProtein: 0,
      proteinGoalDays: 0,
      avgBalance: null,
    });
  });
});

describe('niceTicks', () => {
  it('produces round steps that cover the max with headroom', () => {
    expect(niceTicks(2491)).toEqual([0, 1000, 2000, 3000]);
    expect(niceTicks(1600)).toEqual([0, 500, 1000, 1500, 2000]);
    expect(niceTicks(165)).toEqual([0, 50, 100, 150, 200]);
    expect(niceTicks(0)).toEqual([0, 1]);
  });
});
