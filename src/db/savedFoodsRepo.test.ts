import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MacroDB } from './db';
import { addSavedFood, deleteSavedFood, logSavedFood, restoreSavedFood, saveAsFood } from './savedFoodsRepo';

let database: MacroDB;
let counter = 0;
beforeEach(() => {
  counter += 1;
  database = new MacroDB(`test-saved-${counter}`);
});
afterEach(async () => {
  await database.delete();
});

const shake = { name: 'Protein shake', calories: 160, protein: 30, carbs: 5, fat: 3 };

describe('saved foods repo', () => {
  it('logs a scaled entry and bumps usage; undo reverts both', async () => {
    const food = await addSavedFood(shake, database);
    const { entry, undo } = await logSavedFood(food, { date: '2026-06-10', meal: 'snack', multiplier: 1.5 }, database);

    expect(entry).toMatchObject({ name: 'Protein shake ×1.5', calories: 240, protein: 45, meal: 'snack', date: '2026-06-10' });
    const bumped = await database.savedFoods.get(food.id);
    expect(bumped?.timesUsed).toBe(1);
    expect(bumped?.lastUsed).toBeTypeOf('number');

    await undo();
    expect(await database.entries.count()).toBe(0);
    expect(await database.savedFoods.get(food.id)).toMatchObject({ timesUsed: 0, lastUsed: null });
  });

  it('does not create duplicates when saving the same entry twice', async () => {
    const first = await saveAsFood(shake, database);
    const second = await saveAsFood({ ...shake, name: 'protein shake' }, database);
    expect(first.created).toBe(true);
    expect(second.created).toBe(false);
    expect(await database.savedFoods.count()).toBe(1);
  });

  it('deletes and restores', async () => {
    const food = await addSavedFood(shake, database);
    const removed = await deleteSavedFood(food.id, database);
    expect(await database.savedFoods.count()).toBe(0);
    await restoreSavedFood(removed!, database);
    expect(await database.savedFoods.get(food.id)).toEqual(food);
  });
});
