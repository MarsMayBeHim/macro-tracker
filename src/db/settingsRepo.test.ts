import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../domain/constants';
import { MacroDB } from './db';
import { eraseAllData, ensureSettings, updateSettings } from './settingsRepo';
import { addEntry } from './entriesRepo';
import { addSavedFood } from './savedFoodsRepo';

let database: MacroDB;
afterEach(async () => {
  await database.delete();
});

describe('settings repo', () => {
  it('creates defaults on first launch and keeps them after', async () => {
    database = new MacroDB('test-settings-1');
    expect(await ensureSettings(database)).toEqual(DEFAULT_SETTINGS);
    await updateSettings({ proteinOnlyMode: true, onboarded: true }, database);
    const again = await ensureSettings(database);
    expect(again.proteinOnlyMode).toBe(true);
    expect(again.onboarded).toBe(true);
    expect(again.goals).toEqual(DEFAULT_SETTINGS.goals);
  });

  it('erases everything and resets settings', async () => {
    database = new MacroDB('test-settings-2');
    await updateSettings({ onboarded: true, theme: 'dark' }, database);
    await addEntry({ date: '2026-06-10', meal: 'lunch', name: 'x', calories: 100, protein: 0, carbs: 0, fat: 0 }, database);
    await addSavedFood({ name: 'y', calories: 50, protein: 0, carbs: 0, fat: 0 }, database);
    await eraseAllData(database);
    expect(await database.entries.count()).toBe(0);
    expect(await database.savedFoods.count()).toBe(0);
    expect(await database.settings.get('settings')).toEqual(DEFAULT_SETTINGS);
  });
});
