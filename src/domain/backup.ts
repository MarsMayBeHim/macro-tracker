import { BACKUP_REMINDER_DAYS, DEFAULT_SETTINGS, ENTRY_LIMITS, GOAL_LIMITS, SCHEMA_VERSION, WATER_LIMITS } from './constants';
import { isValidDateKey, toDateKey } from './dates';
import type { CarryOverMode } from './carryOver';
import { sanitizeProfile } from './goalCalculator';
import { MEALS, type Entry, type Meal, type SavedFood, type Settings, type ThemePref, type WaterLog, type WaterUnit } from './types';

export const BACKUP_APP_ID = 'macro-tracker';

export interface BackupFile {
  app: typeof BACKUP_APP_ID;
  schemaVersion: number;
  exportedAt: string;
  settings: Omit<Settings, 'id'>;
  entries: Entry[];
  savedFoods: SavedFood[];
  /** Added after format 1 existed; older backups don't have it (read as empty). */
  water: WaterLog[];
}

export function createBackup(
  data: { settings: Settings; entries: Entry[]; savedFoods: SavedFood[]; water: WaterLog[] },
  now: Date = new Date(),
): BackupFile {
  const { id: _id, ...settings } = data.settings;
  return {
    app: BACKUP_APP_ID,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    settings,
    entries: data.entries,
    savedFoods: data.savedFoods,
    water: data.water,
  };
}

/** e.g. macro-tracker-backup-2026-12-04.json (local date). */
export function backupFilename(now: Date = new Date()): string {
  return `macro-tracker-backup-${toDateKey(now)}.json`;
}

// ---------------------------------------------------------------------------
// Validation. Backups are user-supplied files, so every field is checked and
// unknown fields are dropped. Errors carry a path like "entries[3].calories".
// ---------------------------------------------------------------------------

export type ValidationResult = { ok: true; backup: BackupFile } | { ok: false; errors: string[] };

const MAX_ERRORS = 8;
const LENIENT_NAME_MAX = 200; // older/edited files: be lenient on length, but not unbounded

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isFiniteNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

class Collector {
  errors: string[] = [];
  add(path: string, msg: string) {
    if (this.errors.length < MAX_ERRORS) this.errors.push(`${path}: ${msg}`);
    else if (this.errors.length === MAX_ERRORS) this.errors.push('…and more problems');
  }
  get full() {
    return this.errors.length > MAX_ERRORS;
  }
}

function amount(c: Collector, o: Obj, key: string, path: string, max: number): number {
  const v = o[key];
  if (!isFiniteNum(v) || v < 0) {
    c.add(`${path}.${key}`, 'must be a number ≥ 0');
    return 0;
  }
  if (v > max) c.add(`${path}.${key}`, `must be at most ${max}`);
  return v;
}

function str(c: Collector, o: Obj, key: string, path: string, opts: { required?: boolean; max: number }): string {
  const v = o[key];
  if (typeof v !== 'string') {
    c.add(`${path}.${key}`, 'must be text');
    return '';
  }
  if (opts.required && v.trim() === '') c.add(`${path}.${key}`, 'must not be empty');
  if (v.length > opts.max) c.add(`${path}.${key}`, `must be at most ${opts.max} characters`);
  return v;
}

function validateEntry(c: Collector, raw: unknown, path: string): Entry | null {
  if (!isObj(raw)) {
    c.add(path, 'must be an object');
    return null;
  }
  const id = str(c, raw, 'id', path, { required: true, max: 100 });
  const date = typeof raw.date === 'string' && isValidDateKey(raw.date) ? raw.date : null;
  if (!date) c.add(`${path}.date`, 'must be a date like 2026-01-31');
  if (!isFiniteNum(raw.timestamp)) c.add(`${path}.timestamp`, 'must be a number');
  if (!MEALS.includes(raw.meal as Meal)) c.add(`${path}.meal`, `must be one of ${MEALS.join(', ')}`);
  return {
    id,
    date: date ?? '',
    timestamp: isFiniteNum(raw.timestamp) ? raw.timestamp : 0,
    meal: raw.meal as Meal,
    name: str(c, raw, 'name', path, { max: LENIENT_NAME_MAX }),
    calories: amount(c, raw, 'calories', path, ENTRY_LIMITS.calories),
    protein: amount(c, raw, 'protein', path, ENTRY_LIMITS.protein),
    carbs: amount(c, raw, 'carbs', path, ENTRY_LIMITS.carbs),
    fat: amount(c, raw, 'fat', path, ENTRY_LIMITS.fat),
    ...fiberSugar(c, raw, path),
  };
}

/** Fiber and sugar were added later: absent is fine (counts as 0), present must be valid. */
function fiberSugar(c: Collector, raw: Obj, path: string): { fiber?: number; sugar?: number } {
  const out: { fiber?: number; sugar?: number } = {};
  for (const key of ['fiber', 'sugar'] as const) {
    if (raw[key] !== undefined) out[key] = amount(c, raw, key, path, ENTRY_LIMITS[key]);
  }
  return out;
}

function validateSavedFood(c: Collector, raw: unknown, path: string): SavedFood | null {
  if (!isObj(raw)) {
    c.add(path, 'must be an object');
    return null;
  }
  const timesUsed = raw.timesUsed ?? 0;
  if (!isFiniteNum(timesUsed) || timesUsed < 0 || !Number.isInteger(timesUsed)) {
    c.add(`${path}.timesUsed`, 'must be a whole number ≥ 0');
  }
  const lastUsed = raw.lastUsed ?? null;
  if (lastUsed !== null && !isFiniteNum(lastUsed)) c.add(`${path}.lastUsed`, 'must be a number or null');
  const createdAt = raw.createdAt ?? 0;
  if (!isFiniteNum(createdAt)) c.add(`${path}.createdAt`, 'must be a number');
  return {
    id: str(c, raw, 'id', path, { required: true, max: 100 }),
    name: str(c, raw, 'name', path, { required: true, max: LENIENT_NAME_MAX }),
    calories: amount(c, raw, 'calories', path, ENTRY_LIMITS.calories),
    protein: amount(c, raw, 'protein', path, ENTRY_LIMITS.protein),
    carbs: amount(c, raw, 'carbs', path, ENTRY_LIMITS.carbs),
    fat: amount(c, raw, 'fat', path, ENTRY_LIMITS.fat),
    ...fiberSugar(c, raw, path),
    timesUsed: isFiniteNum(timesUsed) ? timesUsed : 0,
    lastUsed: isFiniteNum(lastUsed) ? lastUsed : null,
    createdAt: isFiniteNum(createdAt) ? createdAt : 0,
  };
}

function validateWater(c: Collector, raw: unknown, path: string): WaterLog | null {
  if (!isObj(raw)) {
    c.add(path, 'must be an object');
    return null;
  }
  const date = typeof raw.date === 'string' && isValidDateKey(raw.date) ? raw.date : null;
  if (!date) c.add(`${path}.date`, 'must be a date like 2026-01-31');
  if (!isFiniteNum(raw.timestamp)) c.add(`${path}.timestamp`, 'must be a number');
  const ml = amount(c, raw, 'ml', path, WATER_LIMITS.log);
  if (ml === 0) c.add(`${path}.ml`, 'must be more than 0');
  return {
    id: str(c, raw, 'id', path, { required: true, max: 100 }),
    date: date ?? '',
    ml,
    timestamp: isFiniteNum(raw.timestamp) ? raw.timestamp : 0,
  };
}

const THEMES: readonly ThemePref[] = ['system', 'light', 'dark'];
const WATER_UNITS: readonly WaterUnit[] = ['ml', 'oz'];
const CARRY_MODES: readonly CarryOverMode[] = ['both', 'under', 'over'];

function validateSettings(c: Collector, raw: unknown): Omit<Settings, 'id'> {
  const base = DEFAULT_SETTINGS;
  if (!isObj(raw)) {
    c.add('settings', 'must be an object');
    return { ...base };
  }
  const goalsRaw = raw.goals;
  let goals = base.goals;
  if (!isObj(goalsRaw)) {
    c.add('settings.goals', 'must be an object');
  } else {
    goals = { ...base.goals };
    for (const key of ['calories', 'protein', 'carbs', 'fat', 'fiber', 'sugar'] as const) {
      // Fiber and sugar goals were added later: absent means the default.
      if ((key === 'fiber' || key === 'sugar') && goalsRaw[key] === undefined) continue;
      const v = goalsRaw[key];
      const { min, max } = GOAL_LIMITS[key];
      if (!isFiniteNum(v) || v < min || v > max) c.add(`settings.goals.${key}`, `must be a number from ${min} to ${max}`);
      else goals[key] = v;
    }
  }
  const proteinOnlyMode = raw.proteinOnlyMode ?? false;
  if (typeof proteinOnlyMode !== 'boolean') c.add('settings.proteinOnlyMode', 'must be true or false');
  const theme = raw.theme ?? 'system';
  if (!THEMES.includes(theme as ThemePref)) c.add('settings.theme', `must be one of ${THEMES.join(', ')}`);
  const lastBackupDate = raw.lastBackupDate ?? null;
  if (lastBackupDate !== null && (typeof lastBackupDate !== 'string' || Number.isNaN(Date.parse(lastBackupDate)))) {
    c.add('settings.lastBackupDate', 'must be a date or null');
  }
  // Optional (added after v1 backups existed): absent or null is fine.
  const profile = raw.profile == null ? null : sanitizeProfile(raw.profile);
  if (raw.profile != null && !profile) c.add('settings.profile', 'has invalid body stats');
  const waterGoal = raw.waterGoal ?? base.waterGoal;
  if (!isFiniteNum(waterGoal) || waterGoal < WATER_LIMITS.goalMin || waterGoal > WATER_LIMITS.goalMax) {
    c.add('settings.waterGoal', `must be a number from ${WATER_LIMITS.goalMin} to ${WATER_LIMITS.goalMax}`);
  }
  const trackFiberSugar = raw.trackFiberSugar ?? base.trackFiberSugar;
  if (typeof trackFiberSugar !== 'boolean') c.add('settings.trackFiberSugar', 'must be true or false');
  const carryOver = raw.carryOver ?? base.carryOver;
  if (typeof carryOver !== 'boolean') c.add('settings.carryOver', 'must be true or false');
  const carryOverMode = raw.carryOverMode ?? base.carryOverMode;
  if (!CARRY_MODES.includes(carryOverMode as CarryOverMode)) {
    c.add('settings.carryOverMode', `must be one of ${CARRY_MODES.join(', ')}`);
  }
  const waterUnit = raw.waterUnit ?? base.waterUnit;
  if (!WATER_UNITS.includes(waterUnit as WaterUnit)) c.add('settings.waterUnit', `must be one of ${WATER_UNITS.join(', ')}`);
  return {
    goals,
    profile,
    proteinOnlyMode: proteinOnlyMode === true,
    theme: THEMES.includes(theme as ThemePref) ? (theme as ThemePref) : 'system',
    lastBackupDate: typeof lastBackupDate === 'string' ? lastBackupDate : null,
    waterGoal: isFiniteNum(waterGoal) ? waterGoal : base.waterGoal,
    waterUnit: WATER_UNITS.includes(waterUnit as WaterUnit) ? (waterUnit as WaterUnit) : base.waterUnit,
    trackFiberSugar: trackFiberSugar !== false,
    carryOver: carryOver === true,
    carryOverMode: CARRY_MODES.includes(carryOverMode as CarryOverMode) ? (carryOverMode as CarryOverMode) : base.carryOverMode,
    // A restored backup comes from someone who already set up the app.
    onboarded: true,
  };
}

function validateList<T extends { id: string }>(
  c: Collector,
  raw: unknown,
  key: string,
  validateItem: (c: Collector, item: unknown, path: string) => T | null,
): T[] {
  if (!Array.isArray(raw)) {
    c.add(key, 'must be a list');
    return [];
  }
  const out: T[] = [];
  const seen = new Set<string>();
  raw.forEach((item, i) => {
    if (c.full) return;
    const v = validateItem(c, item, `${key}[${i}]`);
    if (!v) return;
    if (seen.has(v.id)) c.add(`${key}[${i}].id`, `duplicate id "${v.id}"`);
    seen.add(v.id);
    out.push(v);
  });
  return out;
}

export function validateBackup(json: unknown): ValidationResult {
  const c = new Collector();
  if (!isObj(json)) return { ok: false, errors: ["This file isn't a Macro Tracker backup."] };
  if (json.app !== BACKUP_APP_ID) {
    return { ok: false, errors: ["This file isn't a Macro Tracker backup (missing app marker)."] };
  }
  const version = json.schemaVersion;
  if (!isFiniteNum(version) || !Number.isInteger(version) || version < 1) {
    return { ok: false, errors: ['The backup has no valid schemaVersion.'] };
  }
  if (version > SCHEMA_VERSION) {
    return {
      ok: false,
      errors: [`This backup was made by a newer version of the app (format ${version}). Update the app first.`],
    };
  }
  const exportedAt = typeof json.exportedAt === 'string' ? json.exportedAt : '';

  const settings = validateSettings(c, json.settings);
  const entries = validateList(c, json.entries, 'entries', validateEntry);
  const savedFoods = validateList(c, json.savedFoods, 'savedFoods', validateSavedFood);
  const water = json.water === undefined ? [] : validateList(c, json.water, 'water', validateWater);

  if (c.errors.length > 0) return { ok: false, errors: c.errors };
  // Future: migrate older schemaVersions here before returning.
  return {
    ok: true,
    backup: { app: BACKUP_APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt, settings, entries, savedFoods, water },
  };
}

/** Parses file text then validates; turns JSON syntax errors into a friendly message. */
export function parseBackupText(text: string): ValidationResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["The file isn't valid JSON. Is it the right file?"] };
  }
  return validateBackup(json);
}

// ---------------------------------------------------------------------------
// Import planning (pure; used for the confirmation summary and by the importer)
// ---------------------------------------------------------------------------

export type ImportMode = 'merge' | 'replace';

export interface ImportPlan {
  mode: ImportMode;
  entriesToAdd: Entry[];
  foodsToAdd: SavedFood[];
  waterToAdd: WaterLog[];
  /** Merge: records already on this device (local copy is kept). */
  entriesSkipped: number;
  foodsSkipped: number;
  /** Replace: records currently on the device that will be deleted. */
  entriesRemoved: number;
  foodsRemoved: number;
  replaceSettings: boolean;
}

/**
 * Merge only ADDS records whose id isn't on the device yet: local data is never overwritten,
 * so merging an old backup can't roll anything back. Replace swaps everything, settings included.
 */
export function planImport(
  current: { entryIds: readonly string[]; foodIds: readonly string[]; waterIds?: readonly string[] },
  backup: BackupFile,
  mode: ImportMode,
): ImportPlan {
  if (mode === 'replace') {
    return {
      mode,
      entriesToAdd: backup.entries,
      foodsToAdd: backup.savedFoods,
      waterToAdd: backup.water,
      entriesSkipped: 0,
      foodsSkipped: 0,
      entriesRemoved: current.entryIds.length,
      foodsRemoved: current.foodIds.length,
      replaceSettings: true,
    };
  }
  const entryIds = new Set(current.entryIds);
  const foodIds = new Set(current.foodIds);
  const entriesToAdd = backup.entries.filter((e) => !entryIds.has(e.id));
  const foodsToAdd = backup.savedFoods.filter((f) => !foodIds.has(f.id));
  const waterIds = new Set(current.waterIds ?? []);
  const waterToAdd = backup.water.filter((w) => !waterIds.has(w.id));
  return {
    mode,
    entriesToAdd,
    foodsToAdd,
    waterToAdd,
    entriesSkipped: backup.entries.length - entriesToAdd.length,
    foodsSkipped: backup.savedFoods.length - foodsToAdd.length,
    entriesRemoved: 0,
    foodsRemoved: 0,
    replaceSettings: false,
  };
}

// ---------------------------------------------------------------------------
// Reminder
// ---------------------------------------------------------------------------

export interface BackupStatus {
  /** Whole days since the last export, or null if never exported. */
  daysSince: number | null;
  /** Show the gentle reminder? Only when there's data worth backing up. */
  due: boolean;
}

export function backupStatus(lastBackupDate: string | null, hasData: boolean, now: Date = new Date()): BackupStatus {
  const last = lastBackupDate ? Date.parse(lastBackupDate) : NaN;
  const daysSince = Number.isNaN(last) ? null : Math.max(0, Math.floor((now.getTime() - last) / 86_400_000));
  const due = hasData && (daysSince === null || daysSince > BACKUP_REMINDER_DAYS);
  return { daysSince, due };
}


// ---------------------------------------------------------------------------
// Sync: records pulled from the account go through the same checks as backups.
// ---------------------------------------------------------------------------

export type RecordKind = 'entry' | 'savedFood' | 'settings' | 'water';

/** Validates one synced record's data; returns the cleaned row, or null if it's unusable. */
export function sanitizeRecord(kind: 'entry', id: string, data: unknown): Entry | null;
export function sanitizeRecord(kind: 'savedFood', id: string, data: unknown): SavedFood | null;
export function sanitizeRecord(kind: 'settings', id: string, data: unknown): Settings | null;
export function sanitizeRecord(kind: 'water', id: string, data: unknown): WaterLog | null;
export function sanitizeRecord(kind: RecordKind, id: string, data: unknown): Entry | SavedFood | Settings | WaterLog | null;
export function sanitizeRecord(kind: RecordKind, id: string, data: unknown): Entry | SavedFood | Settings | WaterLog | null {
  const c = new Collector();
  if (kind === 'settings') {
    if (id !== 'settings') return null;
    const s = validateSettings(c, data);
    if (c.errors.length > 0) return null;
    // Unlike a backup, synced settings may be the defaults after "Erase all data": keep its first-run flag.
    const onboarded = isObj(data) && data.onboarded === false ? false : true;
    return { ...s, onboarded, id: 'settings' };
  }
  const row =
    kind === 'entry'
      ? validateEntry(c, data, kind)
      : kind === 'water'
        ? validateWater(c, data, kind)
        : validateSavedFood(c, data, kind);
  if (!row || c.errors.length > 0 || row.id !== id) return null;
  return row;
}
