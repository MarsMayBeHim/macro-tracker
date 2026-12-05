import type { CarryOverMode } from './carryOver';
import type { Profile } from './goalCalculator';

export const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'] as const;
export type Meal = (typeof MEALS)[number];

export interface Macros {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Grams, part of carbs. Optional: records from before fiber/sugar existed don't have it (counts as 0). */
  fiber?: number;
  /** Grams, part of carbs. Optional like fiber. */
  sugar?: number;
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

/** One drink. Logged individually (not a daily total) so two devices adding water never overwrite each other. */
export interface WaterLog {
  id: string;
  /** Local calendar day, 'YYYY-MM-DD'. */
  date: string;
  /** Always millilitres; shown as fl oz if the user prefers. */
  ml: number;
  /** Epoch ms. */
  timestamp: number;
}

export type WaterUnit = 'ml' | 'oz';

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
  /** Daily water goal in ml. */
  waterGoal: number;
  waterUnit: WaterUnit;
  /** Show fiber and sugar inputs, goals and bars (hidden in protein-only mode either way). */
  trackFiberSugar: boolean;
  /** Move yesterday's leftover / overage onto today's goals (switch on the Today card). */
  carryOver: boolean;
  /** Which direction carries (chosen in Settings). */
  carryOverMode: CarryOverMode;
}
