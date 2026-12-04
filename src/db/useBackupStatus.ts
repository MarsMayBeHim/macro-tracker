import { useLiveQuery } from 'dexie-react-hooks';
import { backupStatus, type BackupStatus } from '../domain/backup';
import { db } from './db';
import { useSettings } from './SettingsContext';

export function useBackupStatus(): BackupStatus & { entryCount: number; foodCount: number } {
  const settings = useSettings();
  const counts = useLiveQuery(async () => ({ entries: await db.entries.count(), foods: await db.savedFoods.count() }), []);
  const entryCount = counts?.entries ?? 0;
  const foodCount = counts?.foods ?? 0;
  return { ...backupStatus(settings.lastBackupDate, entryCount + foodCount > 0), entryCount, foodCount };
}
