import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { validateBackup } from '../domain/backup';
import { MacroDB } from './db';
import { applyImport, exportBackup } from './backupRepo';
import { addEntry } from './entriesRepo';
import { addSavedFood } from './savedFoodsRepo';
import { ensureSettings, updateSettings } from './settingsRepo';

let a: MacroDB;
let b: MacroDB;
let n = 0;
beforeEach(() => {
  n += 1;
  a = new MacroDB(`test-backup-a-${n}`);
  b = new MacroDB(`test-backup-b-${n}`);
});
afterEach(async () => {
  await a.delete();
  await b.delete();
});

const wrap = { meal: 'lunch' as const, name: 'Wrap', calories: 450, protein: 35, carbs: 40, fat: 15 };

describe('backup round trip', () => {
  it('export → JSON → validate → replace import reproduces the data', async () => {
    await ensureSettings(a);
    await updateSettings({ goals: { calories: 1900, protein: 170, carbs: 150, fat: 60 }, proteinOnlyMode: true }, a);
    await addEntry({ ...wrap, date: '2026-06-10' }, a);
    await addSavedFood({ name: 'Shake', calories: 160, protein: 30, carbs: 5, fat: 3 }, a);

    const file = JSON.parse(JSON.stringify(await exportBackup(a)));
    const res = validateBackup(file);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    await ensureSettings(b);
    await addEntry({ ...wrap, date: '2026-01-01', name: 'Old local entry' }, b);
    const plan = await applyImport(res.backup, 'replace', b);

    expect(plan.entriesRemoved).toBe(1);
    expect(await b.entries.toArray()).toEqual(await a.entries.toArray());
    expect(await b.savedFoods.toArray()).toEqual(await a.savedFoods.toArray());
    const settings = await b.settings.get('settings');
    expect(settings).toMatchObject({ proteinOnlyMode: true, goals: { calories: 1900 }, onboarded: true });
  });

  it('merge keeps local data and adds only new records', async () => {
    const shared = await addEntry({ ...wrap, date: '2026-06-10' }, a);
    await addEntry({ ...wrap, date: '2026-06-11', name: 'Only in backup' }, a);
    await b.entries.put({ ...shared, calories: 999 }); // edited locally since the backup
    await addEntry({ ...wrap, date: '2026-06-12', name: 'Only local' }, b);
    await ensureSettings(b);
    await updateSettings({ theme: 'dark' }, b);

    const res = validateBackup(JSON.parse(JSON.stringify(await exportBackup(a))));
    if (!res.ok) throw new Error('invalid');
    const plan = await applyImport(res.backup, 'merge', b);

    expect(plan).toMatchObject({ entriesSkipped: 1, entriesRemoved: 0 });
    const names = (await b.entries.toArray()).map((e) => e.name).sort();
    expect(names).toEqual(['Only in backup', 'Only local', 'Wrap']);
    expect((await b.entries.get(shared.id))?.calories).toBe(999);
    expect((await b.settings.get('settings'))?.theme).toBe('dark');
  });
});
