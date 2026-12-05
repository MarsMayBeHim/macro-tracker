import { addDays } from './dates';
import { round1 } from './numbers';
import type { Goals, Macros } from './types';
import { MACRO_KEYS, type MacroKey } from './validation';

/**
 * Carry-over: what you didn't use (or went over) yesterday moves onto today's goals.
 *  - 'both':  under goal → added to tomorrow; over goal → taken off tomorrow
 *  - 'under': only what's left over is added
 *  - 'over':  only going over is taken off
 * "Under"/"over" are relative to each goal, so a missed protein target also carries forward.
 */
export type CarryOverMode = 'both' | 'under' | 'over';

/** How far back the chain is followed (a carry only builds while you log every day). */
export const CARRY_LOOKBACK_DAYS = 14;
/** A day's goal never moves by more than half the base goal, so one big day can't zero out tomorrow. */
export const MAX_CARRY_SHARE = 0.5;

export interface CarryOverResult {
  /** The goals for the day, after carry-over. */
  goals: Required<Goals>;
  /** What was carried onto the day, per nutrient (0 = nothing). */
  carried: Record<MacroKey, number>;
}

const zeros = (): Record<MacroKey, number> =>
  Object.fromEntries(MACRO_KEYS.map((k) => [k, 0])) as Record<MacroKey, number>;

const roundFor = (key: MacroKey, n: number) => (key === 'calories' ? Math.round(n) : round1(n));

/**
 * Goals for `date` with carry-over applied. `dayTotals` holds what was eaten on earlier days that have
 * entries; a day with no entries (not logged) carries nothing and starts the chain again.
 * Each day carries against its own adjusted goal, so eating exactly yesterday's raised goal carries nothing.
 */
export function carryOverGoals(
  base: Goals,
  dayTotals: ReadonlyMap<string, Macros>,
  date: string,
  mode: CarryOverMode,
): CarryOverResult {
  const baseOf = (k: MacroKey) => base[k] ?? 0;
  let carry = zeros();
  for (let back = CARRY_LOOKBACK_DAYS; back >= 1; back--) {
    const eaten = dayTotals.get(addDays(date, -back));
    if (!eaten) {
      carry = zeros();
      continue;
    }
    const next = zeros();
    for (const k of MACRO_KEYS) {
      const goal = baseOf(k) + carry[k];
      let diff = goal - (eaten[k] ?? 0);
      if (mode === 'under') diff = Math.max(diff, 0);
      if (mode === 'over') diff = Math.min(diff, 0);
      const cap = MAX_CARRY_SHARE * baseOf(k);
      next[k] = roundFor(k, Math.max(-cap, Math.min(cap, diff)));
    }
    carry = next;
  }
  const goals = {} as Required<Goals>;
  for (const k of MACRO_KEYS) goals[k] = Math.max(0, roundFor(k, baseOf(k) + carry[k]));
  return { goals, carried: carry };
}
