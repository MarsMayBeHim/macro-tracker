import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { MacroDB } from './db';
import { addEntry, deleteEntry, getEntriesForDate, getEntriesInRange, restoreEntry, updateEntry } from './entriesRepo';

let database: MacroDB;
let counter = 0;
beforeEach(() => {
  counter += 1;
  database = new MacroDB(`test-entries-${counter}`);
});
afterEach(async () => {
  await database.delete();
});

const base = { meal: 'lunch' as const, name: ' Chicken wrap ', calories: 450, protein: 35, carbs: 40, fat: 15 };

describe('entries repo', () => {
  it('adds an entry on the given day with a trimmed name', async () => {
    const e = await addEntry({ ...base, date: '2026-06-10' }, database, new Date(2026, 5, 10, 13, 0));
    expect(e.name).toBe('Chicken wrap');
    expect(await getEntriesForDate('2026-06-10', database)).toEqual([e]);
    expect(await getEntriesForDate('2026-06-09', database)).toEqual([]);
  });

  it('updates, deletes and restores (undo)', async () => {
    const e = await addEntry({ ...base, date: '2026-06-10' }, database);
    await updateEntry(e.id, { calories: 500, meal: 'dinner' }, database);
    const [updated] = await getEntriesForDate('2026-06-10', database);
    expect(updated).toMatchObject({ calories: 500, meal: 'dinner' });

    const deleted = await deleteEntry(e.id, database);
    expect(await getEntriesForDate('2026-06-10', database)).toEqual([]);
    await restoreEntry(deleted!, database);
    expect(await getEntriesForDate('2026-06-10', database)).toEqual([updated]);
  });

  it('queries an inclusive date range', async () => {
    for (const date of ['2026-06-01', '2026-06-05', '2026-06-07', '2026-06-08']) {
      await addEntry({ ...base, date }, database);
    }
    const rows = await getEntriesInRange('2026-06-05', '2026-06-07', database);
    expect(rows.map((r) => r.date).sort()).toEqual(['2026-06-05', '2026-06-07']);
  });
});
