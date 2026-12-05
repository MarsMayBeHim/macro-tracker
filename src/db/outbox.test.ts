import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { MacroDB } from './db';
import { addEntry, deleteEntry, updateEntry } from './entriesRepo';
import { addSavedFood, logSavedFood } from './savedFoodsRepo';
import { eraseAllData, ensureSettings, updateSettings } from './settingsRepo';
import { silently } from './outbox';

let database: MacroDB;
afterEach(async () => {
  await database.delete();
});

const food = { name: 'Oats', calories: 150, protein: 5, carbs: 27, fat: 3 };
const lunch = { date: '2026-06-10', meal: 'lunch' as const, name: 'Soup', calories: 200, protein: 8, carbs: 20, fat: 6 };

const keys = async () => (await database.outbox.toArray()).map((o) => o.key).sort();

describe('outbox change tracking', () => {
  it('queues each changed row once, with an increasing stamp', async () => {
    database = new MacroDB('test-outbox-1');
    const e = await addEntry(lunch, database);
    const first = (await database.outbox.get(`entries:${e.id}`))!.at;
    await updateEntry(e.id, { calories: 250 }, database);
    const second = (await database.outbox.get(`entries:${e.id}`))!.at;
    expect(await keys()).toEqual([`entries:${e.id}`]);
    expect(second).toBeGreaterThan(first);

    await deleteEntry(e.id, database);
    expect(await keys()).toEqual([`entries:${e.id}`]); // still queued: the push sends a delete
  });

  it('tracks writes inside multi-table transactions and settings', async () => {
    database = new MacroDB('test-outbox-2');
    await ensureSettings(database);
    const f = await addSavedFood(food, database);
    const { entry } = await logSavedFood(f, { date: '2026-06-10', meal: 'breakfast', multiplier: 1 }, database);
    await updateSettings({ theme: 'dark' }, database);
    expect(await keys()).toEqual([`entries:${entry.id}`, `savedFoods:${f.id}`, 'settings:settings'].sort());
  });

  it('queues every row removed by a clear()', async () => {
    database = new MacroDB('test-outbox-3');
    const a = await addEntry(lunch, database);
    const b = await addEntry(lunch, database);
    const f = await addSavedFood(food, database);
    await database.outbox.clear();
    await eraseAllData(database);
    expect(await keys()).toEqual([`entries:${a.id}`, `entries:${b.id}`, `savedFoods:${f.id}`, 'settings:settings'].sort());
  });

  it('does not queue writes made silently (data from the server)', async () => {
    database = new MacroDB('test-outbox-4');
    await silently(database, ['entries', 'outbox'], async () => {
      await database.entries.put({ ...lunch, id: 'remote-1', timestamp: 1 });
    });
    expect(await database.entries.count()).toBe(1);
    expect(await keys()).toEqual([]);
    // ...but a normal write afterwards is tracked again.
    await updateEntry('remote-1', { calories: 1 }, database);
    expect(await keys()).toEqual(['entries:remote-1']);
  });

  it('rolls the queue back with the transaction', async () => {
    database = new MacroDB('test-outbox-5');
    await expect(
      database.transaction('rw', database.entries, async () => {
        await database.entries.put({ ...lunch, id: 'x', timestamp: 1 });
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');
    expect(await database.entries.count()).toBe(0);
    expect(await keys()).toEqual([]);
  });
});
