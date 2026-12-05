import { useLiveQuery } from 'dexie-react-hooks';
import { CARRY_LOOKBACK_DAYS, carryOverGoals, type CarryOverResult } from '../domain/carryOver';
import { addDays } from '../domain/dates';
import { totalsByDate } from '../domain/totals';
import type { Settings } from '../domain/types';
import { getEntriesInRange } from './entriesRepo';

/** Goals for `date` with carry-over applied; null when carry-over is off (or still loading). */
export function useCarryOver(date: string, settings: Settings): CarryOverResult | null {
  const { carryOver, carryOverMode, goals } = settings;
  return (
    useLiveQuery(async () => {
      if (!carryOver) return null;
      const entries = await getEntriesInRange(addDays(date, -CARRY_LOOKBACK_DAYS), addDays(date, -1));
      const totals = new Map(totalsByDate(entries).map((d) => [d.date, d]));
      return carryOverGoals(goals, totals, date, carryOverMode);
    }, [date, carryOver, carryOverMode, JSON.stringify(goals)]) ?? null
  );
}
