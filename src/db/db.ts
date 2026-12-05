import Dexie, { type EntityTable } from 'dexie';
import type { Entry, SavedFood, Settings, WaterLog } from '../domain/types';
import { outboxMiddleware, type OutboxItem } from './outbox';

/** Which account this device's data belongs to, and how far sync has got. */
export interface SyncState {
  id: 'state';
  userId: string;
  email: string;
  /** False until the first sync after sign-in has merged this device's data with the account. */
  linked: boolean;
  /** Server `updated_at` of the newest record pulled so far (raw string, keeps microseconds). */
  cursor: string | null;
  /** ISO time of the last fully successful sync. */
  lastSyncedAt: string | null;
}

export class MacroDB extends Dexie {
  entries!: EntityTable<Entry, 'id'>;
  savedFoods!: EntityTable<SavedFood, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  water!: EntityTable<WaterLog, 'id'>;
  outbox!: EntityTable<OutboxItem, 'key'>;
  syncState!: EntityTable<SyncState, 'id'>;

  constructor(name = 'macro-tracker') {
    super(name);
    // Only indexed fields are listed. The IndexedDB version is separate from the backup
    // file format (SCHEMA_VERSION), which didn't change: outbox/syncState are never exported.
    this.version(1).stores({
      entries: 'id, date',
      savedFoods: 'id, timesUsed',
      settings: 'id',
    });
    // v2: accounts + sync.
    this.version(2).stores({
      entries: 'id, date',
      savedFoods: 'id, timesUsed',
      settings: 'id',
      outbox: 'key',
      syncState: 'id',
    });
    // v3: water intake.
    this.version(3).stores({
      entries: 'id, date',
      savedFoods: 'id, timesUsed',
      settings: 'id',
      water: 'id, date',
      outbox: 'key',
      syncState: 'id',
    });
    this.use(outboxMiddleware);
  }
}

export const db = new MacroDB();
