import { describe, expect, it } from 'vitest';
import { parseAmount, validateEntryForm, validateGoalsForm, visibleMacroKeys } from './validation';
import { defaultMealFor } from './meals';

describe('parseAmount', () => {
  const rules = { max: 5000, unit: 'cal' };
  it('parses integers and decimals, rounding to 1 dp', () => {
    expect(parseAmount('250', rules)).toEqual({ ok: true, value: 250 });
    expect(parseAmount(' 12.34 ', rules)).toEqual({ ok: true, value: 12.3 });
    expect(parseAmount('.5', rules)).toEqual({ ok: true, value: 0.5 });
  });
  it('accepts a comma decimal separator (iOS keypads in many locales)', () => {
    expect(parseAmount('12,5', rules)).toEqual({ ok: true, value: 12.5 });
  });
  it('treats empty as 0 unless required', () => {
    expect(parseAmount('', rules)).toEqual({ ok: true, value: 0 });
    expect(parseAmount('', { ...rules, required: true })).toEqual({ ok: false, error: 'Required' });
  });
  it('rejects negatives, junk, and out-of-range values', () => {
    expect(parseAmount('-5', rules)).toMatchObject({ ok: false, error: "Can't be negative" });
    expect(parseAmount('12abc', rules)).toMatchObject({ ok: false, error: 'Enter a number' });
    expect(parseAmount('1e3', rules)).toMatchObject({ ok: false });
    expect(parseAmount('5001', rules)).toMatchObject({ ok: false });
    expect(parseAmount('400', { ...rules, min: 500 })).toMatchObject({ ok: false });
  });
});

describe('validateEntryForm', () => {
  it('only requires calories', () => {
    expect(validateEntryForm({ calories: '300', protein: '', carbs: '', fat: '', fiber: '', sugar: '' })).toEqual({
      ok: true,
      macros: { calories: 300, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 },
    });
  });
  it('collects errors per field', () => {
    const res = validateEntryForm({ calories: '', protein: '-1', carbs: '10', fat: '9999', fiber: '3', sugar: '600' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(Object.keys(res.errors).sort()).toEqual(['calories', 'fat', 'protein', 'sugar']);
  });
});

describe('validateGoalsForm', () => {
  it('requires every goal and enforces a calorie floor', () => {
    expect(validateGoalsForm({ calories: '2200', protein: '150', carbs: '220', fat: '70', fiber: '30', sugar: '55' }).ok).toBe(true);
    const res = validateGoalsForm({ calories: '100', protein: '', carbs: '0', fat: '0', fiber: '0', sugar: '0' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(Object.keys(res.errors).sort()).toEqual(['calories', 'protein']);
  });
});

describe('defaultMealFor', () => {
  const at = (h: number) => new Date(2026, 0, 1, h, 30);
  it('maps time of day to a meal', () => {
    expect(defaultMealFor(at(7))).toBe('breakfast');
    expect(defaultMealFor(at(12))).toBe('lunch');
    expect(defaultMealFor(at(18))).toBe('dinner');
    expect(defaultMealFor(at(22))).toBe('snack');
    expect(defaultMealFor(at(2))).toBe('snack');
  });
});

describe('visibleMacroKeys', () => {
  it('shows fiber and sugar unless turned off or in protein-only mode', () => {
    expect(visibleMacroKeys({ proteinOnly: false, fiberSugar: true })).toEqual(['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar']);
    expect(visibleMacroKeys({ proteinOnly: false, fiberSugar: false })).toEqual(['calories', 'protein', 'carbs', 'fat']);
    expect(visibleMacroKeys({ proteinOnly: true, fiberSugar: true })).toEqual(['calories', 'protein']);
  });
});
