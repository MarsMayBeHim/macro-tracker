import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../domain/constants';
import { MacroDB } from './db';
import { ensureSettings, updateSettings } from './settingsRepo';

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
});
