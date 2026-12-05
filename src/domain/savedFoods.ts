import { round1 } from './numbers';
import type { Macros, SavedFood } from './types';

export const PRESET_MULTIPLIERS = [0.5, 1, 1.5, 2] as const;
export const MAX_MULTIPLIER = 20;

/** Scales macros by a serving multiplier. Calories round to whole numbers, macros to 0.1 g. */
export function scaleMacros(m: Macros, multiplier: number): Macros {
  return {
    calories: Math.round(m.calories * multiplier),
    protein: round1(m.protein * multiplier),
    carbs: round1(m.carbs * multiplier),
    fat: round1(m.fat * multiplier),
    fiber: round1((m.fiber ?? 0) * multiplier),
    sugar: round1((m.sugar ?? 0) * multiplier),
  };
}

export type MultiplierResult = { ok: true; value: number } | { ok: false; error: string };

/** Parses a custom serving multiplier like "0.75", "1,25" or "3". */
export function parseMultiplier(raw: string): MultiplierResult {
  const text = raw.trim().replace(',', '.').replace(/[x×]$/i, '');
  if (text === '') return { ok: false, error: 'Enter a multiplier' };
  if (!/^(\d+\.?\d*|\.\d+)$/.test(text)) return { ok: false, error: 'Enter a number like 0.75' };
  const value = Number(text);
  if (value <= 0) return { ok: false, error: 'Must be more than 0' };
  if (value > MAX_MULTIPLIER) return { ok: false, error: `Max is ${MAX_MULTIPLIER}×` };
  return { ok: true, value: Math.round(value * 100) / 100 };
}

export function formatMultiplier(m: number): string {
  return `${m.toLocaleString(undefined, { maximumFractionDigits: 2 })}×`;
}

/** Entry name for a logged saved food, e.g. "Protein shake ×1.5". */
export function entryNameForServing(name: string, multiplier: number): string {
  return multiplier === 1 ? name : `${name} ×${multiplier.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

/** Most used first, then most recently used, then alphabetical. */
export function sortSavedFoods(foods: readonly SavedFood[]): SavedFood[] {
  return [...foods].sort(
    (a, b) =>
      b.timesUsed - a.timesUsed ||
      (b.lastUsed ?? 0) - (a.lastUsed ?? 0) ||
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
  );
}

/** Case/accent-insensitive search; every word in the query must appear in the name. */
export function filterSavedFoods(foods: readonly SavedFood[], query: string): SavedFood[] {
  const normalize = (s: string) =>
    s
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase();
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...foods];
  return foods.filter((f) => {
    const name = normalize(f.name);
    return words.every((w) => name.includes(w));
  });
}

/** True if a saved food with the same name (case-insensitive) and macros already exists. */
export function findDuplicate(foods: readonly SavedFood[], name: string, m: Macros): SavedFood | undefined {
  const key = name.trim().toLowerCase();
  return foods.find(
    (f) =>
      f.name.trim().toLowerCase() === key &&
      f.calories === m.calories &&
      f.protein === m.protein &&
      f.carbs === m.carbs &&
      f.fat === m.fat &&
      (f.fiber ?? 0) === (m.fiber ?? 0) &&
      (f.sugar ?? 0) === (m.sugar ?? 0),
  );
}
