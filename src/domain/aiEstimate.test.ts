import { describe, expect, it } from 'vitest';
import { estimateErrorMessage, parseEstimate } from './aiEstimate';

describe('parseEstimate', () => {
  it('reads a normal answer, rounding like typed values', () => {
    const res = parseEstimate({
      name: '  2 eggs +   toast ',
      calories: 287.6,
      protein: 15.44,
      carbs: 13.96,
      fat: 18,
      fiber: 2.04,
      sugar: 'n/a',
      items: [
        { food: 'large egg', amount: '2' },
        { food: 'slice whole-wheat toast', amount: '1' },
      ],
      note: 'Assumed eggs fried in a little butter.',
    });
    expect(res).toEqual({
      ok: true,
      estimate: {
        name: '2 eggs + toast',
        macros: { calories: 288, protein: 15.4, carbs: 14, fat: 18, fiber: 2, sugar: 0 },
        items: ['2 large egg', '1 slice whole-wheat toast'],
        note: 'Assumed eggs fried in a little butter.',
      },
    });
  });

  it('rejects missing, negative or non-numeric values', () => {
    expect(parseEstimate({ calories: 100, protein: 5, carbs: 'lots', fat: 1 }).ok).toBe(false);
    expect(parseEstimate({ calories: -5, protein: 0, carbs: 0, fat: 0 }).ok).toBe(false);
    expect(parseEstimate({ calories: Infinity, protein: 0, carbs: 0, fat: 0 }).ok).toBe(false);
    expect(parseEstimate(null).ok).toBe(false);
    expect(parseEstimate('{"calories":1}').ok).toBe(false);
  });

  it('caps values at the entry limits and tolerates junk in optional fields', () => {
    const res = parseEstimate({ calories: 99999, protein: 900, carbs: 2, fat: 1, items: 'eggs', name: 42, note: null });
    expect(res.ok && res.estimate).toEqual({
      name: '',
      macros: { calories: 5000, protein: 500, carbs: 2, fat: 1, fiber: 0, sugar: 0 },
      items: [],
      note: '',
    });
  });

  it('derives calories from macros if they came back as 0', () => {
    const res = parseEstimate({ calories: 0, protein: 10, carbs: 20, fat: 5 });
    expect(res.ok && res.estimate.macros.calories).toBe(165);
  });

  it('accepts plain-string items and limits their number', () => {
    const res = parseEstimate({ calories: 1, protein: 0, carbs: 0, fat: 0, items: Array(20).fill('apple') });
    expect(res.ok && res.estimate.items).toHaveLength(12);
  });
});

describe('estimateErrorMessage', () => {
  it('explains each server error', () => {
    expect(estimateErrorMessage('daily_limit', 50)).toBe("You've used today's 50 AI estimates. They reset tomorrow.");
    expect(estimateErrorMessage('not_food')).toMatch(/doesn't look like food/);
    expect(estimateErrorMessage('bad_image')).toMatch(/Couldn't use that photo/);
    expect(estimateErrorMessage(undefined)).toMatch(/enter the numbers yourself/);
  });
});
