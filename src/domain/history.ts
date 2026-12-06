import { lastNDays } from './dates';
import { energyBalance, type EnergyBalance } from './energy';
import { hitsProteinGoal } from './progress';
import { round1 } from './numbers';
import type { DayTotal } from './totals';
import type { Goals } from './types';

export interface SeriesPoint {
  date: string;
  /** null = nothing logged that day (drawn as a gap, not a zero). */
  calories: number | null;
  protein: number | null;
}

/** One point per calendar day in the range ending at `end`, oldest first. */
export function buildSeries(days: readonly DayTotal[], end: string, count: number): SeriesPoint[] {
  const byDate = new Map(days.map((d) => [d.date, d]));
  return lastNDays(end, count).map((date) => {
    const d = byDate.get(date);
    return { date, calories: d ? d.calories : null, protein: d ? d.protein : null };
  });
}

export interface RangeStats {
  /** Finished days in the range (today excluded) that have at least one entry. */
  loggedDays: number;
  totalDays: number;
  /** True when today is in the range and has entries: it's left out of the stats until it's over. */
  todayPending: boolean;
  avgCalories: number;
  avgProtein: number;
  proteinGoalDays: number;
  /** Average daily deficit/surplus against maintenance; null without a profile or logged days. */
  avgBalance: EnergyBalance | null;
}

interface StatsOptions {
  /** Today's date key: today is still in progress, so it isn't averaged in. */
  today: string;
  /** Maintenance calories from the profile, or null when there isn't one. */
  maintenance: number | null;
}

/**
 * Averages are over *finished, logged* days only. A day with no entries is missing data, not a
 * 0-calorie day, and today is only partly logged; counting either would make intake look lower
 * (and a deficit bigger) than it really is.
 */
export function computeStats(
  series: readonly SeriesPoint[],
  goals: Goals,
  { today, maintenance }: StatsOptions,
): RangeStats {
  const logged = series.filter((p) => p.calories !== null && p.date !== today);
  const n = logged.length;
  const sum = (key: 'calories' | 'protein') => logged.reduce((acc, p) => acc + (p[key] ?? 0), 0);
  const avgCalories = n ? Math.round(sum('calories') / n) : 0;
  return {
    loggedDays: n,
    totalDays: series.length,
    todayPending: series.some((p) => p.date === today && p.calories !== null),
    avgCalories,
    avgProtein: n ? round1(sum('protein') / n) : 0,
    proteinGoalDays: logged.filter((p) => hitsProteinGoal(p.protein ?? 0, goals.protein)).length,
    // From the unrounded mean, so the average deficit is exact, not off by the rounding of avgCalories.
    avgBalance: n && maintenance !== null ? energyBalance(sum('calories') / n, maintenance) : null,
  };
}

/**
 * Round axis ticks (0, 500, 1000, …) covering `max` with headroom, using steps of
 * 1/2/2.5/5 × 10^k and about `target` intervals.
 */
export function niceTicks(max: number, target = 4): number[] {
  if (max <= 0) return [0, 1];
  const raw = (max * 1.08) / target;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw) ?? 10 * pow;
  const top = Math.ceil((max * 1.08) / step) * step;
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}
