import { ENTRY_LIMITS, GOAL_LIMITS } from './constants';
import { round1 } from './numbers';
import type { Macros } from './types';

export const MACRO_KEYS = ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar'] as const satisfies readonly (keyof Macros)[];
export type MacroKey = (typeof MACRO_KEYS)[number];

export type MacroForm = Record<MacroKey, string>;
export type MacroErrors = Partial<Record<MacroKey, string>>;

export const MACRO_LABELS: Record<MacroKey, string> = {
  calories: 'Calories',
  protein: 'Protein',
  carbs: 'Carbs',
  fat: 'Fat',
  fiber: 'Fiber',
  sugar: 'Sugar',
};

/** Which nutrient fields show: protein-only mode hides carbs, fat, fiber and sugar; fiber/sugar can be turned off. */
export function visibleMacroKeys(opts: { proteinOnly: boolean; fiberSugar: boolean }): MacroKey[] {
  return MACRO_KEYS.filter((k) =>
    opts.proteinOnly ? k === 'calories' || k === 'protein' : opts.fiberSugar || (k !== 'fiber' && k !== 'sugar'),
  );
}

export const MACRO_UNITS: Record<MacroKey, string> = { calories: 'cal', protein: 'g', carbs: 'g', fat: 'g', fiber: 'g', sugar: 'g' };

interface AmountRules {
  required?: boolean;
  min?: number;
  max: number;
  unit: string;
}

export type AmountResult = { ok: true; value: number } | { ok: false; error: string };

/**
 * Parses a numeric text field. Accepts a comma decimal separator, because iOS shows ','
 * on the decimal keypad in many locales.
 */
export function parseAmount(raw: string, rules: AmountRules): AmountResult {
  const text = raw.trim().replace(',', '.');
  if (text === '') {
    return rules.required ? { ok: false, error: 'Required' } : { ok: true, value: 0 };
  }
  if (!/^-?(\d+\.?\d*|\.\d+)$/.test(text)) return { ok: false, error: 'Enter a number' };
  const value = Number(text);
  if (value < 0) return { ok: false, error: "Can't be negative" };
  const min = rules.min ?? 0;
  if (value < min) return { ok: false, error: `At least ${min} ${rules.unit}` };
  if (value > rules.max) return { ok: false, error: `Max is ${rules.max.toLocaleString()} ${rules.unit}` };
  return { ok: true, value: round1(value) };
}

export type FormResult = { ok: true; macros: Macros } | { ok: false; errors: MacroErrors };

function validateMacros(form: MacroForm, rulesFor: (key: MacroKey) => AmountRules): FormResult {
  const macros: Partial<Macros> = {};
  const errors: MacroErrors = {};
  for (const key of MACRO_KEYS) {
    const res = parseAmount(form[key], rulesFor(key));
    if (res.ok) macros[key] = res.value;
    else errors[key] = res.error;
  }
  return Object.keys(errors).length > 0 ? { ok: false, errors } : { ok: true, macros: macros as Macros };
}

/** Entry / saved-food form: only calories required, macros default to 0. */
export function validateEntryForm(form: MacroForm): FormResult {
  return validateMacros(form, (key) => ({
    required: key === 'calories',
    max: ENTRY_LIMITS[key],
    unit: MACRO_UNITS[key],
  }));
}

/** Goals form: all fields required. */
export function validateGoalsForm(form: MacroForm): FormResult {
  return validateMacros(form, (key) => ({
    required: true,
    min: GOAL_LIMITS[key].min,
    max: GOAL_LIMITS[key].max,
    unit: MACRO_UNITS[key],
  }));
}

export function macrosToForm(m: Macros): MacroForm {
  return {
    calories: String(m.calories),
    protein: String(m.protein),
    carbs: String(m.carbs),
    fat: String(m.fat),
    fiber: String(m.fiber ?? 0),
    sugar: String(m.sugar ?? 0),
  };
}

export const EMPTY_MACRO_FORM: MacroForm = { calories: '', protein: '', carbs: '', fat: '', fiber: '', sugar: '' };
