import { describe, expect, it } from 'vitest';
import {
  entryNameForServing,
  filterSavedFoods,
  findDuplicate,
  parseMultiplier,
  scaleMacros,
  sortSavedFoods,
} from './savedFoods';
import type { SavedFood } from './types';

const shake = { calories: 160, protein: 30, carbs: 5, fat: 3, fiber: 1, sugar: 2 };

describe('scaleMacros (serving multiplier)', () => {
  it('is identity at 1×', () => {
    expect(scaleMacros(shake, 1)).toEqual(shake);
  });
  it('scales every macro', () => {
    expect(scaleMacros(shake, 0.5)).toEqual({ calories: 80, protein: 15, carbs: 2.5, fat: 1.5, fiber: 0.5, sugar: 1 });
    expect(scaleMacros(shake, 1.5)).toEqual({ calories: 240, protein: 45, carbs: 7.5, fat: 4.5, fiber: 1.5, sugar: 3 });
    expect(scaleMacros(shake, 2)).toEqual({ calories: 320, protein: 60, carbs: 10, fat: 6, fiber: 2, sugar: 4 });
  });
  it('rounds calories to whole numbers and macros to 0.1 g', () => {
    expect(scaleMacros({ calories: 155, protein: 7.3, carbs: 0.1, fat: 1 }, 0.33)).toEqual({
      calories: 51,
      protein: 2.4,
      carbs: 0,
      fat: 0.3,
      fiber: 0,
      sugar: 0,
    });
  });
});

describe('parseMultiplier', () => {
  it('accepts decimals, commas and a trailing ×', () => {
    expect(parseMultiplier('0.75')).toEqual({ ok: true, value: 0.75 });
    expect(parseMultiplier('1,25')).toEqual({ ok: true, value: 1.25 });
    expect(parseMultiplier('3x')).toEqual({ ok: true, value: 3 });
    expect(parseMultiplier('.5')).toEqual({ ok: true, value: 0.5 });
  });
  it('rejects empty, zero, negative, junk and huge values', () => {
    for (const bad of ['', '0', '-1', 'abc', '21']) expect(parseMultiplier(bad).ok).toBe(false);
  });
});

describe('entryNameForServing', () => {
  it('only annotates non-1× servings', () => {
    expect(entryNameForServing('Protein shake', 1)).toBe('Protein shake');
    expect(entryNameForServing('Protein shake', 1.5)).toBe('Protein shake ×1.5');
  });
});

function food(name: string, timesUsed: number, lastUsed: number | null): SavedFood {
  return { id: name, name, ...shake, timesUsed, lastUsed, createdAt: 0 };
}

describe('sortSavedFoods', () => {
  it('sorts by most used, then most recent, then name', () => {
    const sorted = sortSavedFoods([
      food('banana', 2, 100),
      food('Apple', 2, 100),
      food('Eggs', 5, 50),
      food('Yogurt', 2, 300),
      food('Rice', 0, null),
    ]);
    expect(sorted.map((f) => f.name)).toEqual(['Eggs', 'Yogurt', 'Apple', 'banana', 'Rice']);
  });
});

describe('filterSavedFoods', () => {
  const foods = [food('Greek yogurt', 0, null), food('Crème brûlée', 0, null), food('Protein shake', 0, null)];
  it('matches case- and accent-insensitively, all words in any order', () => {
    expect(filterSavedFoods(foods, 'YOG').map((f) => f.name)).toEqual(['Greek yogurt']);
    expect(filterSavedFoods(foods, 'creme').map((f) => f.name)).toEqual(['Crème brûlée']);
    expect(filterSavedFoods(foods, 'shake prot').map((f) => f.name)).toEqual(['Protein shake']);
    expect(filterSavedFoods(foods, '  ')).toHaveLength(3);
    expect(filterSavedFoods(foods, 'pizza')).toHaveLength(0);
  });
});

describe('findDuplicate', () => {
  it('matches same name (case-insensitive) and same macros only', () => {
    const foods = [food('Protein shake', 0, null)];
    expect(findDuplicate(foods, ' protein SHAKE ', shake)).toBe(foods[0]);
    expect(findDuplicate(foods, 'Protein shake', { ...shake, protein: 31 })).toBeUndefined();
  });
});
