import { WATER_LIMITS } from './constants';
import type { WaterLog, WaterUnit } from './types';

export const ML_PER_OZ = 29.5735;

export const WATER_UNIT_LABEL: Record<WaterUnit, string> = { ml: 'ml', oz: 'fl oz' };

/** Quick-add buttons: a glass and a bottle, in round numbers of the user's unit. */
export function quickAmounts(unit: WaterUnit): number[] {
  return unit === 'ml' ? [250, 500] : [8, 16].map((oz) => toMl(oz, 'oz'));
}

/** A value typed in the user's unit → ml (one decimal place, enough for exact fl oz round trips). */
export function toMl(value: number, unit: WaterUnit): number {
  return unit === 'ml' ? Math.round(value) : Math.round(value * ML_PER_OZ * 10) / 10;
}

/** ml → a whole number in the user's unit. */
export function fromMl(ml: number, unit: WaterUnit): number {
  return Math.round(unit === 'ml' ? ml : ml / ML_PER_OZ);
}

/** e.g. "1,250 ml", "42 fl oz". */
export function formatWater(ml: number, unit: WaterUnit): string {
  return `${fromMl(ml, unit).toLocaleString()} ${WATER_UNIT_LABEL[unit]}`;
}

export function totalWater(logs: readonly WaterLog[]): number {
  return Math.round(logs.reduce((sum, l) => sum + l.ml, 0) * 10) / 10;
}

export type AmountResult = { ok: true; ml: number } | { ok: false; error: string };

/** Validates a typed amount (a drink, or the goal when `goal` is set) in the user's unit. */
export function parseWaterAmount(raw: string, unit: WaterUnit, { goal = false } = {}): AmountResult {
  const value = Number(raw.trim().replace(',', '.'));
  const label = WATER_UNIT_LABEL[unit];
  const [min, max] = goal ? [WATER_LIMITS.goalMin, WATER_LIMITS.goalMax] : [0.5, WATER_LIMITS.log];
  const range = goal
    ? `${fromMl(min, unit).toLocaleString()}–${fromMl(max, unit).toLocaleString()} ${label}`
    : `up to ${fromMl(max, unit).toLocaleString()} ${label}`;
  if (raw.trim() === '' || !Number.isFinite(value) || value <= 0) return { ok: false, error: `Enter an amount (${range})` };
  const ml = toMl(value, unit);
  if (ml < min || ml > max) return { ok: false, error: `Must be ${range}` };
  return { ok: true, ml };
}
