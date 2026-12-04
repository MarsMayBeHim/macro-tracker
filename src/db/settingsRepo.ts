import { DEFAULT_SETTINGS } from '../domain/constants';
import type { Settings } from '../domain/types';
import { db, type MacroDB } from './db';

/** Creates the settings row with defaults on first launch; returns current settings. */
export async function ensureSettings(database: MacroDB = db): Promise<Settings> {
  return database.transaction('rw', database.settings, async () => {
    const existing = await database.settings.get('settings');
    if (existing) return { ...DEFAULT_SETTINGS, ...existing };
    await database.settings.put(DEFAULT_SETTINGS);
    return DEFAULT_SETTINGS;
  });
}

export async function updateSettings(
  patch: Partial<Omit<Settings, 'id'>>,
  database: MacroDB = db,
): Promise<void> {
  await database.transaction('rw', database.settings, async () => {
    const current = (await database.settings.get('settings')) ?? DEFAULT_SETTINGS;
    await database.settings.put({ ...current, ...patch, id: 'settings' });
  });
}

/** Deletes every entry and saved food and resets settings (the first-run prompt shows again). */
export async function eraseAllData(database: MacroDB = db): Promise<void> {
  await database.transaction('rw', database.entries, database.savedFoods, database.settings, async () => {
    await database.entries.clear();
    await database.savedFoods.clear();
    await database.settings.put(DEFAULT_SETTINGS);
  });
}
