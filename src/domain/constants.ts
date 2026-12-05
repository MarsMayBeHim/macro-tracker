import type { Goals, Settings } from './types';

/** Bump when the stored shape changes; used by Dexie and the backup format. */
export const SCHEMA_VERSION = 1;

// Fiber ≈ 14 g per 1,000 cal; sugar ≤ 10% of calories (dietary-guideline rules of thumb).
export const DEFAULT_GOALS: Goals = { calories: 2200, protein: 150, carbs: 220, fat: 70, fiber: 30, sugar: 55 };

export const DEFAULT_SETTINGS: Settings = {
  id: 'settings',
  goals: DEFAULT_GOALS,
  proteinOnlyMode: false,
  theme: 'system',
  lastBackupDate: null,
  onboarded: false,
  profile: null,
  waterGoal: 2000,
  waterUnit: 'ml',
  trackFiberSugar: true,
  carryOver: false,
  carryOverMode: 'both',
};

/** Fills in fields added after a settings row was stored (shallow defaults plus the goals object). */
export function withSettingsDefaults(s: Partial<Settings> | undefined): Settings {
  return { ...DEFAULT_SETTINGS, ...s, goals: { ...DEFAULT_GOALS, ...s?.goals }, id: 'settings' };
}

/** Water, in ml: one drink at most 3 L (catches typos), daily goal 0.5–10 L. */
export const WATER_LIMITS = { log: 3000, goalMin: 500, goalMax: 10000 } as const;

/** Per-entry maximums: generous, but catch typos like 25000 instead of 250. */
export const ENTRY_LIMITS = { calories: 5000, protein: 500, carbs: 1000, fat: 500, fiber: 200, sugar: 500 } as const;

export const GOAL_LIMITS = {
  calories: { min: 500, max: 10000 },
  protein: { min: 0, max: 1000 },
  carbs: { min: 0, max: 2000 },
  fat: { min: 0, max: 1000 },
  fiber: { min: 0, max: 200 },
  sugar: { min: 0, max: 1000 },
} as const;

export const MAX_NAME_LENGTH = 80;

export const BACKUP_REMINDER_DAYS = 7;
