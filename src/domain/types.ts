import type { Profile } from './goalCalculator';

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type Meal = (typeof MEALS)[number];

export interface Macros {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export type Goals = Macros;

export interface Entry extends Macros {
  id: string;
  /** Local calendar day, 'YYYY-MM-DD'. */
  date: string;
  /** Epoch ms — when the entry was logged (shown as its time). */
  timestamp: number;
  meal: Meal;
  /** May be empty: only calories are required. */
  name: string;
}

export interface SavedFood extends Macros {
  id: string;
  name: string;
  timesUsed: number;
  lastUsed: number | null;
  createdAt: number;
}

export type ThemePref = 'system' | 'light' | 'dark';

export interface Settings {
  id: 'settings';
  goals: Goals;
  proteinOnlyMode: boolean;
  theme: ThemePref;
  /** ISO timestamp of the last successful export. */
  lastBackupDate: string | null;
  /** False until the first-run prompt has been answered. */
  onboarded: boolean;
  /** Body stats for the goal calculator; null until entered. Goals stay the source of truth. */
  profile: Profile | null;
}
