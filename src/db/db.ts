import Dexie, { type EntityTable } from 'dexie';
import { SCHEMA_VERSION } from '../domain/constants';
import type { Entry, SavedFood, Settings } from '../domain/types';

export class MacroDB extends Dexie {
  entries!: EntityTable<Entry, 'id'>;
  savedFoods!: EntityTable<SavedFood, 'id'>;
  settings!: EntityTable<Settings, 'id'>;

  constructor(name = 'macro-tracker') {
    super(name);
    // Only indexed fields are listed. Future changes: add db.version(2).stores(...).upgrade(...)
    this.version(SCHEMA_VERSION).stores({
      entries: 'id, date',
      savedFoods: 'id, timesUsed',
      settings: 'id',
    });
  }
}

export const db = new MacroDB();
