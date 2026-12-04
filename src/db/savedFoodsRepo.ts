import { createId } from '../domain/id';
import { entryNameForServing, findDuplicate, scaleMacros } from '../domain/savedFoods';
import type { Entry, Macros, Meal, SavedFood } from '../domain/types';
import { db, type MacroDB } from './db';
import { addEntry } from './entriesRepo';

export interface SavedFoodInput extends Macros {
  name: string;
}

export async function addSavedFood(input: SavedFoodInput, database: MacroDB = db): Promise<SavedFood> {
  const food: SavedFood = {
    id: createId(),
    ...input,
    name: input.name.trim(),
    timesUsed: 0,
    lastUsed: null,
    createdAt: Date.now(),
  };
  await database.savedFoods.add(food);
  return food;
}

/** Saves an entry's values as a food, unless an identical one already exists. */
export async function saveAsFood(
  input: SavedFoodInput,
  database: MacroDB = db,
): Promise<{ food: SavedFood; created: boolean }> {
  const existing = findDuplicate(await database.savedFoods.toArray(), input.name, input);
  if (existing) return { food: existing, created: false };
  return { food: await addSavedFood(input, database), created: true };
}

export async function updateSavedFood(id: string, patch: Partial<Omit<SavedFood, 'id'>>, database: MacroDB = db) {
  await database.savedFoods.update(id, patch.name !== undefined ? { ...patch, name: patch.name.trim() } : patch);
}

export async function deleteSavedFood(id: string, database: MacroDB = db): Promise<SavedFood | undefined> {
  return database.transaction('rw', database.savedFoods, async () => {
    const existing = await database.savedFoods.get(id);
    if (existing) await database.savedFoods.delete(id);
    return existing;
  });
}

export async function restoreSavedFood(food: SavedFood, database: MacroDB = db): Promise<void> {
  await database.savedFoods.put(food);
}

export interface LogResult {
  entry: Entry;
  /** Call to undo: removes the entry and restores the usage stats. */
  undo: () => Promise<void>;
}

/** Logs a saved food (× multiplier) to a day and bumps its usage stats, atomically. */
export async function logSavedFood(
  food: SavedFood,
  opts: { date: string; meal: Meal; multiplier: number },
  database: MacroDB = db,
): Promise<LogResult> {
  const previous = { timesUsed: food.timesUsed, lastUsed: food.lastUsed };
  const entry = await database.transaction('rw', database.entries, database.savedFoods, async () => {
    const created = await addEntry(
      {
        date: opts.date,
        meal: opts.meal,
        name: entryNameForServing(food.name, opts.multiplier),
        ...scaleMacros(food, opts.multiplier),
      },
      database,
    );
    const current = await database.savedFoods.get(food.id);
    await database.savedFoods.update(food.id, {
      timesUsed: (current?.timesUsed ?? food.timesUsed) + 1,
      lastUsed: Date.now(),
    });
    return created;
  });

  return {
    entry,
    undo: async () => {
      await database.transaction('rw', database.entries, database.savedFoods, async () => {
        await database.entries.delete(entry.id);
        await database.savedFoods.update(food.id, previous);
      });
    },
  };
}
