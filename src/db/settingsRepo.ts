import { DEFAULT_SETTINGS, withSettingsDefaults } from '../domain/constants';
import type { Settings } from '../domain/types';
import { db, type MacroDB } from './db';

/** Creates the settings row with defaults on first launch; returns current settings. */
export async function ensureSettings(database: MacroDB = db): Promise<Settings> {
  return database.transaction('rw', database.settings, async () => {
    const existing = await database.settings.get('settings');
    if (existing) return withSettingsDefaults(existing);
    await database.settings.put(DEFAULT_SETTINGS);
    return DEFAULT_SETTINGS;
  });
}

export async function updateSettings(
  patch: Partial<Omit<Settings, 'id'>>,
  database: MacroDB = db,
): Promise<void> {
  await database.transaction('rw', database.settings, async () => {
    const current = withSettingsDefaults(await database.settings.get('settings'));
    await database.settings.put({ ...current, ...patch, id: 'settings' });
  });
}

/** Deletes every entry, saved food and water log and resets settings (the first-run prompt shows again). */
export async function eraseAllData(database: MacroDB = db): Promise<void> {
  await database.transaction('rw', [database.entries, database.savedFoods, database.settings, database.water], async () => {
    await database.entries.clear();
    await database.savedFoods.clear();
    await database.water.clear();
    await database.settings.put(DEFAULT_SETTINGS);
  });
}
