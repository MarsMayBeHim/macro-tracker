import { describe, expect, it } from 'vitest';
import {
  calculateGoals,
  cmToFeetInches,
  feetInchesToCm,
  kgToLb,
  lbToKg,
  mifflinStJeor,
  parseProfileForm,
  profileToForm,
  sanitizeProfile,
  switchFormUnits,
  type Profile,
  type ProfileForm,
} from './goalCalculator';

const man: Profile = {
  units: 'metric',
  sex: 'male',
  age: 30,
  heightCm: 180,
  weightKg: 80,
  activity: 'moderate',
  goal: 'maintain',
};

describe('mifflinStJeor', () => {
  it('matches the published formula', () => {
    expect(mifflinStJeor(man)).toBe(1780); // 800 + 1125 - 150 + 5
    expect(mifflinStJeor({ sex: 'female', age: 25, heightCm: 165, weightKg: 60 })).toBeCloseTo(1345.25);
  });
});

describe('calculateGoals', () => {
  it('computes maintenance calories and splits macros (protein by weight, 25% fat, carbs rest)', () => {
    expect(calculateGoals(man)).toEqual({
      bmr: 1780,
      tdee: 2759,
      goals: { calories: 2760, protein: 128, carbs: 389, fat: 77, fiber: 39, sugar: 124 },
      floored: false,
    });
  });

  it('applies a deficit to lose and caps protein at 35% of calories', () => {
    const res = calculateGoals({ ...man, sex: 'female', age: 25, heightCm: 165, weightKg: 60, activity: 'sedentary', goal: 'lose' });
    // TDEE 1614 × 0.8 = 1291 → 1290; protein 2 g/kg = 120 capped to 0.35 × 1290 / 4 = 113
    expect(res.goals).toEqual({ calories: 1290, protein: 113, carbs: 129, fat: 36, fiber: 18, sugar: 58 });
    expect(res.floored).toBe(false);
  });

  it('adds a surplus to gain', () => {
    expect(calculateGoals({ ...man, goal: 'gain' }).goals.calories).toBe(3030); // 2759 × 1.1
  });

  it('never goes below the calorie floor, nor above maintenance', () => {
    const small = calculateGoals({ ...man, sex: 'female', age: 70, heightCm: 150, weightKg: 45, activity: 'sedentary', goal: 'lose' });
    // BMR 876.5, TDEE ≈ 1052 (below the 1200 floor) → target is maintenance, flagged as floored
    expect(small.floored).toBe(true);
    expect(small.goals.calories).toBe(1050);
  });

  it('keeps macro calories consistent with the calorie target', () => {
    const { goals } = calculateGoals({ ...man, weightKg: 140, goal: 'lose' });
    const fromMacros = goals.protein * 4 + goals.carbs * 4 + goals.fat * 9;
    expect(Math.abs(fromMacros - goals.calories)).toBeLessThanOrEqual(10);
  });
});

describe('unit conversions', () => {
  it('round-trips feet/inches and pounds', () => {
    expect(feetInchesToCm(5, 11)).toBeCloseTo(180.34);
    expect(cmToFeetInches(180)).toEqual({ feet: 5, inches: 11 });
    expect(cmToFeetInches(182.88)).toEqual({ feet: 6, inches: 0 });
    expect(lbToKg(176)).toBeCloseTo(79.83, 2);
    expect(kgToLb(80)).toBeCloseTo(176.37, 2);
  });
});

const metricForm: ProfileForm = {
  units: 'metric',
  sex: 'male',
  age: '30',
  height: '180',
  heightIn: '',
  weight: '80',
  activity: 'moderate',
  goal: 'maintain',
};

describe('parseProfileForm', () => {
  it('parses metric input', () => {
    expect(parseProfileForm(metricForm)).toEqual({ ok: true, profile: man });
  });
  it('parses imperial input into metric, allowing comma decimals', () => {
    const res = parseProfileForm({ ...metricForm, units: 'imperial', height: '5', heightIn: '11', weight: '176,5' });
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.profile).toMatchObject({ units: 'imperial', heightCm: 180.3, weightKg: 80.1 });
  });
  it('reports missing and out-of-range values per field', () => {
    const res = parseProfileForm({ ...metricForm, age: '9', height: '', weight: '500' });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(Object.keys(res.errors).sort()).toEqual(['age', 'height', 'weight']);
    const badInches = parseProfileForm({ ...metricForm, units: 'imperial', height: '5', heightIn: '13', weight: '170' });
    expect(badInches).toMatchObject({ ok: false, errors: { height: expect.any(String) } });
  });
});

describe('profile form helpers', () => {
  it('fills the form from a saved profile in its own units', () => {
    expect(profileToForm({ ...man, units: 'imperial' })).toMatchObject({ height: '5', heightIn: '11', weight: '176' });
    expect(profileToForm(null)).toMatchObject({ age: '', height: '', units: 'metric' });
  });
  it('converts typed values when switching units', () => {
    const imperial = switchFormUnits(metricForm, 'imperial');
    expect(imperial).toMatchObject({ units: 'imperial', height: '5', heightIn: '11', weight: '176', age: '30' });
    expect(switchFormUnits(imperial, 'metric')).toMatchObject({ units: 'metric', height: '180', weight: '79.8' });
  });
});

describe('sanitizeProfile', () => {
  it('accepts valid profiles and rejects junk', () => {
    expect(sanitizeProfile(man)).toEqual(man);
    expect(sanitizeProfile({ ...man, age: 7 })).toBeNull();
    expect(sanitizeProfile({ ...man, activity: 'couch' })).toBeNull();
    expect(sanitizeProfile('nope')).toBeNull();
  });
});
