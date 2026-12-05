import { round1 } from './numbers';
import { MEALS, type Entry, type Macros, type Meal } from './types';

export const ZERO_MACROS: Required<Macros> = { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 };

export function sumMacros(items: readonly Macros[]): Required<Macros> {
  const total = items.reduce<Required<Macros>>(
    (acc, m) => ({
      calories: acc.calories + m.calories,
      protein: acc.protein + m.protein,
      carbs: acc.carbs + m.carbs,
      fat: acc.fat + m.fat,
      // ?? 0: records from before fiber/sugar existed.
      fiber: acc.fiber + (m.fiber ?? 0),
      sugar: acc.sugar + (m.sugar ?? 0),
    }),
    ZERO_MACROS,
  );
  // Avoid float noise like 0.1 + 0.2 = 0.30000000000000004 showing up in the UI.
  return {
    calories: round1(total.calories),
    protein: round1(total.protein),
    carbs: round1(total.carbs),
    fat: round1(total.fat),
    fiber: round1(total.fiber),
    sugar: round1(total.sugar),
  };
}

export interface MealGroup {
  meal: Meal;
  entries: Entry[];
  subtotal: Macros;
}

/** Groups a day's entries by meal (fixed meal order), each sorted by time. Empty meals are omitted. */
export function groupByMeal(entries: readonly Entry[]): MealGroup[] {
  return MEALS.map((meal) => {
    const items = entries.filter((e) => e.meal === meal).sort((a, b) => a.timestamp - b.timestamp);
    return { meal, entries: items, subtotal: sumMacros(items) };
  }).filter((g) => g.entries.length > 0);
}

export interface DayTotal extends Macros {
  date: string;
  entryCount: number;
}

/** Per-day totals for every date that has entries, newest day first. */
export function totalsByDate(entries: readonly Entry[]): DayTotal[] {
  const byDate = new Map<string, Entry[]>();
  for (const e of entries) {
    const list = byDate.get(e.date);
    if (list) list.push(e);
    else byDate.set(e.date, [e]);
  }
  return [...byDate.entries()]
    .map(([date, list]) => ({ date, entryCount: list.length, ...sumMacros(list) }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
