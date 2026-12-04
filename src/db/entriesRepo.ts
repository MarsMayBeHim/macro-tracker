import { createId } from '../domain/id';
import type { Entry, Macros, Meal } from '../domain/types';
import { timestampForDay } from '../domain/dates';
import { db, type MacroDB } from './db';

export interface NewEntry extends Macros {
  date: string;
  meal: Meal;
  name: string;
}

export async function addEntry(input: NewEntry, database: MacroDB = db, now = new Date()): Promise<Entry> {
  const entry: Entry = {
    id: createId(),
    timestamp: timestampForDay(input.date, now),
    ...input,
    name: input.name.trim(),
  };
  await database.entries.add(entry);
  return entry;
}

export async function updateEntry(
  id: string,
  patch: Partial<Omit<Entry, 'id'>>,
  database: MacroDB = db,
): Promise<void> {
  await database.entries.update(id, patch.name !== undefined ? { ...patch, name: patch.name.trim() } : patch);
}

/** Deletes an entry and returns it so the caller can offer undo. */
export async function deleteEntry(id: string, database: MacroDB = db): Promise<Entry | undefined> {
  return database.transaction('rw', database.entries, async () => {
    const existing = await database.entries.get(id);
    if (existing) await database.entries.delete(id);
    return existing;
  });
}

/** Puts a deleted entry back exactly as it was (same id and timestamp). */
export async function restoreEntry(entry: Entry, database: MacroDB = db): Promise<void> {
  await database.entries.put(entry);
}

export function getEntriesForDate(date: string, database: MacroDB = db): Promise<Entry[]> {
  return database.entries.where('date').equals(date).toArray();
}

/** Entries in an inclusive date range (keys compare correctly as strings). */
export function getEntriesInRange(from: string, to: string, database: MacroDB = db): Promise<Entry[]> {
  return database.entries.where('date').between(from, to, true, true).toArray();
}
