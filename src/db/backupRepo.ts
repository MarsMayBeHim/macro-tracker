import { DEFAULT_SETTINGS } from '../domain/constants';
import { createBackup, planImport, type BackupFile, type ImportMode, type ImportPlan } from '../domain/backup';
import { db, type MacroDB } from './db';

export async function exportBackup(database: MacroDB = db, now = new Date()): Promise<BackupFile> {
  return database.transaction('r', database.entries, database.savedFoods, database.settings, async () => {
    const [entries, savedFoods, settings] = await Promise.all([
      database.entries.toArray(),
      database.savedFoods.toArray(),
      database.settings.get('settings'),
    ]);
    return createBackup({ settings: { ...DEFAULT_SETTINGS, ...settings }, entries, savedFoods }, now);
  });
}

export async function previewImport(backup: BackupFile, mode: ImportMode, database: MacroDB = db): Promise<ImportPlan> {
  const [entryIds, foodIds] = await Promise.all([
    database.entries.toCollection().primaryKeys(),
    database.savedFoods.toCollection().primaryKeys(),
  ]);
  return planImport({ entryIds, foodIds }, backup, mode);
}

/** Applies an import atomically: either everything is written or nothing is. */
export async function applyImport(backup: BackupFile, mode: ImportMode, database: MacroDB = db): Promise<ImportPlan> {
  return database.transaction('rw', database.entries, database.savedFoods, database.settings, async () => {
    // Re-plan inside the transaction so it reflects the DB at write time.
    const plan = await previewImport(backup, mode, database);
    if (mode === 'replace') {
      await database.entries.clear();
      await database.savedFoods.clear();
      const current = await database.settings.get('settings');
      await database.settings.put({
        ...backup.settings,
        id: 'settings',
        // Keep this device's backup date: it describes this device's exports.
        lastBackupDate: current?.lastBackupDate ?? backup.settings.lastBackupDate,
      });
    }
    await database.entries.bulkAdd(plan.entriesToAdd);
    await database.savedFoods.bulkAdd(plan.foodsToAdd);
    return plan;
  });
}
