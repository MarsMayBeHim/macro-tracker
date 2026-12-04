import type { Goals, Settings } from './types';

/** Bump when the stored shape changes; used by Dexie and the backup format. */
export const SCHEMA_VERSION = 1;

export const DEFAULT_GOALS: Goals = { calories: 2200, protein: 150, carbs: 220, fat: 70 };

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  goals: DEFAULT_GOALS,
  proteinOnlyMode: false,
  theme: 'system',
  lastBackupDate: null,
  onboarded: false,
  profile: null,
};

/** Per-entry maximums: generous, but catch typos like 25000 instead of 250. */
export const ENTRY_LIMITS = { calories: 5000, protein: 500, carbs: 1000, fat: 500 } as const;

export const GOAL_LIMITS = {
  calories: { min: 500, max: 10000 },
  protein: { min: 0, max: 1000 },
  carbs: { min: 0, max: 2000 },
  fat: { min: 0, max: 1000 },
} as const;

export const MAX_NAME_LENGTH = 80;

export const BACKUP_REMINDER_DAYS = 7;
