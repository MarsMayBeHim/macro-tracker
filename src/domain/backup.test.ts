import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, SCHEMA_VERSION } from './constants';
import {
  backupFilename,
  backupStatus,
  createBackup,
  parseBackupText,
  planImport,
  validateBackup,
  type BackupFile,
} from './backup';
import type { Entry, SavedFood, WaterLog } from './types';

const entry: Entry = {
  id: 'e1',
  date: '2026-06-10',
  timestamp: 1_781_000_000_000,
  meal: 'lunch',
  name: 'Wrap',
  calories: 450,
  protein: 35,
  carbs: 40,
  fat: 15,
};
const food: SavedFood = {
  id: 'f1',
  name: 'Protein shake',
  calories: 160,
  protein: 30,
  carbs: 5,
  fat: 3,
  timesUsed: 4,
  lastUsed: 1_781_000_000_000,
  createdAt: 1_780_000_000_000,
};

const water: WaterLog = { id: 'w1', date: '2026-06-10', ml: 250, timestamp: 1_781_000_000_000 };

function validBackup(): BackupFile {
  return createBackup(
    { settings: { ...DEFAULT_SETTINGS, onboarded: true }, entries: [entry], savedFoods: [food], water: [water] },
    new Date(2026, 5, 10, 9),
  );
}

/** Round-trip through JSON like a real file, and allow tampering. */
function tamper(mutate: (raw: any) => void): unknown {
  const raw = JSON.parse(JSON.stringify(validBackup()));
  mutate(raw);
  return raw;
}

describe('createBackup / backupFilename', () => {
  it('includes app id, schema version and drops the settings row id', () => {
    const b = validBackup();
    expect(b.app).toBe('macro-tracker');
    expect(b.schemaVersion).toBe(SCHEMA_VERSION);
    expect(b.settings).not.toHaveProperty('id');
  });
  it('uses the local date in the filename', () => {
    expect(backupFilename(new Date(2026, 11, 4, 23, 50))).toBe('macro-tracker-backup-2026-12-04.json');
  });
});

describe('validateBackup', () => {
  it('accepts a round-tripped export unchanged', () => {
    const res = validateBackup(JSON.parse(JSON.stringify(validBackup())));
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.backup.entries).toEqual([entry]);
      expect(res.backup.savedFoods).toEqual([food]);
      expect(res.backup.settings.goals).toEqual(DEFAULT_SETTINGS.goals);
    }
  });

  it('rejects non-backups and bad JSON with friendly messages', () => {
    expect(validateBackup(null).ok).toBe(false);
    expect(validateBackup([1, 2]).ok).toBe(false);
    expect(validateBackup({ hello: 'world' })).toMatchObject({ ok: false, errors: [expect.stringContaining('app marker')] });
    expect(parseBackupText('{nope')).toMatchObject({ ok: false, errors: [expect.stringContaining('valid JSON')] });
  });

  it('rejects backups from a newer schema version', () => {
    const res = validateBackup(tamper((r) => (r.schemaVersion = SCHEMA_VERSION + 1)));
    expect(res).toMatchObject({ ok: false, errors: [expect.stringContaining('newer version')] });
  });

  it('reports field-level problems with paths', () => {
    const res = validateBackup(
      tamper((r) => {
        r.entries[0].calories = -5;
        r.entries[0].date = '2026-02-30';
        r.entries[0].meal = 'brunch';
        r.savedFoods[0].name = '';
        r.settings.goals.calories = 'lots';
      }),
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.errors).toEqual(
        expect.arrayContaining([
          'entries[0].calories: must be a number ≥ 0',
          'entries[0].date: must be a date like 2026-01-31',
          expect.stringContaining('entries[0].meal'),
          'savedFoods[0].name: must not be empty',
          expect.stringContaining('settings.goals.calories'),
        ]),
      );
    }
  });

  it('rejects out-of-range values, duplicate ids and missing lists', () => {
    expect(validateBackup(tamper((r) => (r.entries[0].calories = 99999))).ok).toBe(false);
    expect(validateBackup(tamper((r) => r.entries.push({ ...r.entries[0] }))).ok).toBe(false);
    expect(validateBackup(tamper((r) => delete r.entries)).ok).toBe(false);
  });

  it('caps the number of reported errors', () => {
    const res = validateBackup(tamper((r) => (r.entries = Array.from({ length: 50 }, (_, i) => ({ id: `x${i}` })))));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.errors.length).toBeLessThanOrEqual(9);
  });

  it('accepts an optional profile, and older backups without one', () => {
    const profile = { units: 'metric', sex: 'female', age: 28, heightCm: 168, weightKg: 62, activity: 'light', goal: 'lose' };
    const withProfile = validateBackup(tamper((r) => (r.settings.profile = profile)));
    expect(withProfile.ok && withProfile.backup.settings.profile).toEqual(profile);
    const without = validateBackup(tamper((r) => delete r.settings.profile));
    expect(without.ok && without.backup.settings.profile).toBeNull();
    expect(validateBackup(tamper((r) => (r.settings.profile = { ...profile, age: 3 }))).ok).toBe(false);
  });

  it('drops unknown fields and fills optional ones', () => {
    const res = validateBackup(
      tamper((r) => {
        r.entries[0].extra = 'ignored';
        delete r.savedFoods[0].lastUsed;
        delete r.settings.theme;
      }),
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.backup.entries[0]).not.toHaveProperty('extra');
      expect(res.backup.savedFoods[0]!.lastUsed).toBeNull();
      expect(res.backup.settings.theme).toBe('system');
      expect(res.backup.settings.onboarded).toBe(true);
    }
  });
});

describe('planImport', () => {
  const backup = createBackup({
    settings: DEFAULT_SETTINGS,
    entries: [entry, { ...entry, id: 'e2' }],
    savedFoods: [food],
    water: [],
  });

  it('merge adds only records not already on the device', () => {
    const plan = planImport({ entryIds: ['e1', 'local'], foodIds: [] }, backup, 'merge');
    expect(plan.entriesToAdd.map((e) => e.id)).toEqual(['e2']);
    expect(plan).toMatchObject({ entriesSkipped: 1, foodsSkipped: 0, entriesRemoved: 0, replaceSettings: false });
    expect(plan.foodsToAdd).toHaveLength(1);
  });

  it('replace removes everything on the device and adds everything from the file', () => {
    const plan = planImport({ entryIds: ['a', 'b', 'c'], foodIds: ['f9'] }, backup, 'replace');
    expect(plan).toMatchObject({ entriesRemoved: 3, foodsRemoved: 1, replaceSettings: true });
    expect(plan.entriesToAdd).toHaveLength(2);
  });
});

describe('backupStatus', () => {
  const now = new Date('2026-06-20T12:00:00Z');
  it('is due when never backed up and there is data', () => {
    expect(backupStatus(null, true, now)).toEqual({ daysSince: null, due: true });
    expect(backupStatus(null, false, now)).toEqual({ daysSince: null, due: false });
  });
  it('is due only after more than 7 days', () => {
    expect(backupStatus('2026-06-13T12:00:00Z', true, now)).toEqual({ daysSince: 7, due: false });
    expect(backupStatus('2026-06-12T11:00:00Z', true, now)).toEqual({ daysSince: 8, due: true });
  });
});

describe('water in backups', () => {
  it('round-trips water logs and the water settings', () => {
    const res = validateBackup(tamper((raw) => {
      raw.settings.waterGoal = 3000;
      raw.settings.waterUnit = 'oz';
    }));
    expect(res.ok && res.backup.water).toEqual([water]);
    expect(res.ok && [res.backup.settings.waterGoal, res.backup.settings.waterUnit]).toEqual([3000, 'oz']);
  });

  it('reads older backups without water as no water and default settings', () => {
    const res = validateBackup(tamper((raw) => {
      delete raw.water;
      delete raw.settings.waterGoal;
      delete raw.settings.waterUnit;
    }));
    expect(res.ok && res.backup.water).toEqual([]);
    expect(res.ok && res.backup.settings.waterGoal).toBe(DEFAULT_SETTINGS.waterGoal);
  });

  it('rejects bad water logs', () => {
    const res = validateBackup(tamper((raw) => {
      raw.water[0].ml = 0;
      raw.settings.waterUnit = 'gallons';
    }));
    expect(res.ok).toBe(false);
    expect(!res.ok && res.errors.join(' ')).toContain('water[0].ml');
    expect(!res.ok && res.errors.join(' ')).toMatch(/waterUnit/);
  });

  it('merge adds only water logs that are not on the device', () => {
    const plan = planImport({ entryIds: [], foodIds: [], waterIds: ['w1'] }, validBackup(), 'merge');
    expect(plan.waterToAdd).toEqual([]);
  });
});
