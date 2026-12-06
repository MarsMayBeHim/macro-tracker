import type { Goals } from './types';

/**
 * Estimates daily goals from body stats.
 * Calories: Mifflin-St Jeor BMR × activity factor, adjusted for the goal.
 * Macros: protein by bodyweight, fat as a share of calories, carbs fill the rest.
 * These are population estimates, not medical advice. Goals stay fully editable.
 */

export type Sex = 'male' | 'female';
export type Units = 'metric' | 'imperial';
export type Activity = 'sedentary' | 'light' | 'moderate' | 'active' | 'very';
export type WeightGoal = 'lose' | 'maintain' | 'gain';

export interface Profile {
  units: Units;
  sex: Sex;
  age: number;
  /** Always stored metric; converted for display when units = 'imperial'. */
  heightCm: number;
  weightKg: number;
  activity: Activity;
  goal: WeightGoal;
}

export const ACTIVITY_FACTORS: Record<Activity, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very: 1.9,
};

export const ACTIVITY_LABELS: Record<Activity, string> = {
  sedentary: 'Sedentary: desk job, little exercise',
  light: 'Light: exercise 1–3 days/week',
  moderate: 'Moderate: exercise 3–5 days/week',
  active: 'Active: hard exercise 6–7 days/week',
  very: 'Very active: physical job + training',
};

/** Calorie multiplier per goal: a ~20% deficit to lose, ~10% surplus to gain. */
export const GOAL_CALORIE_FACTOR: Record<WeightGoal, number> = { lose: 0.8, maintain: 1, gain: 1.1 };

/** Protein in g per kg of bodyweight: higher in a deficit to help keep muscle. */
export const PROTEIN_PER_KG: Record<WeightGoal, number> = { lose: 2.0, maintain: 1.6, gain: 1.8 };

const FAT_SHARE = 0.25;
/** Protein is capped at this share of calories, so very heavy bodyweights don't produce extreme targets. */
const MAX_PROTEIN_SHARE = 0.35;
/** Common minimums for unsupervised calorie targets. */
export const CALORIE_FLOOR: Record<Sex, number> = { female: 1200, male: 1500 };
export const FIBER_PER_1000_CAL = 14;
export const TOTAL_SUGAR_PER_2000_CAL = 90;
/** Mifflin-St Jeor was fitted on adults (19–78); younger users still get a result, with a note. */
export const ADULT_AGE = 18;

export const PROFILE_LIMITS = {
  age: { min: 15, max: 100 },
  heightCm: { min: 120, max: 230 },
  weightKg: { min: 30, max: 300 },
} as const;

export interface Calculation {
  /** Basal metabolic rate (Mifflin-St Jeor), cal/day. */
  bmr: number;
  /** Maintenance: BMR × activity factor, cal/day. The activity factor already includes exercise. */
  tdee: number;
  goals: Goals;
  /** True if the calorie target was raised to the safety floor. */
  floored: boolean;
}

export function mifflinStJeor(p: Pick<Profile, 'sex' | 'age' | 'heightCm' | 'weightKg'>): number {
  return 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age + (p.sex === 'male' ? 5 : -161);
}

export function calculateGoals(p: Profile): Calculation {
  const bmr = mifflinStJeor(p);
  const tdee = bmr * ACTIVITY_FACTORS[p.activity];
  const raw = tdee * GOAL_CALORIE_FACTOR[p.goal];
  // Never push the target below the floor, but never above maintenance either.
  const floor = Math.min(CALORIE_FLOOR[p.sex], tdee);
  const floored = raw < floor;
  const calories = Math.round(Math.max(raw, floor) / 10) * 10;

  const protein = Math.round(Math.min(PROTEIN_PER_KG[p.goal] * p.weightKg, (MAX_PROTEIN_SHARE * calories) / 4));
  const fat = Math.round((FAT_SHARE * calories) / 9);
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4));

  // Fiber: 14 g per 1,000 cal (Dietary Guidelines for Americans / IOM adequate intake).
  const fiber = Math.round((FIBER_PER_1000_CAL * calories) / 1000);
  // Sugar: food labels and estimates count *total* sugar (fruit and milk included), so the limit uses the
  // reference intake for total sugars (90 g per 2,000 cal, EU Regulation 1169/2011), scaled to the calorie
  // target. WHO's "10% of calories" applies to added (free) sugars only, which labels don't separate.
  const sugar = Math.round((TOTAL_SUGAR_PER_2000_CAL * calories) / 2000);

  return { bmr: Math.round(bmr), tdee: Math.round(tdee), goals: { calories, protein, carbs, fat, fiber, sugar }, floored };
}

// ---- Units ----

const CM_PER_IN = 2.54;
const KG_PER_LB = 0.45359237;

export function feetInchesToCm(feet: number, inches: number): number {
  return (feet * 12 + inches) * CM_PER_IN;
}

export function cmToFeetInches(cm: number): { feet: number; inches: number } {
  const totalIn = Math.round(cm / CM_PER_IN);
  return { feet: Math.floor(totalIn / 12), inches: totalIn % 12 };
}

export const lbToKg = (lb: number) => lb * KG_PER_LB;
export const kgToLb = (kg: number) => kg / KG_PER_LB;

// ---- Form parsing ----

/** Raw text fields. Imperial height uses `height` for feet and `heightIn` for inches. */
export interface ProfileForm {
  units: Units;
  sex: Sex;
  age: string;
  height: string;
  heightIn: string;
  weight: string;
  activity: Activity;
  goal: WeightGoal;
}

export type ProfileErrors = Partial<Record<'age' | 'height' | 'weight', string>>;

export type ProfileResult = { ok: true; profile: Profile } | { ok: false; errors: ProfileErrors };

function num(raw: string): number | null {
  const t = raw.trim().replace(',', '.');
  if (t === '' || !/^(\d+\.?\d*|\.\d+)$/.test(t)) return null;
  return Number(t);
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function parseProfileForm(f: ProfileForm): ProfileResult {
  const errors: ProfileErrors = {};

  const age = num(f.age);
  if (age === null || !Number.isInteger(age)) errors.age = 'Enter your age in whole years';
  else if (age < PROFILE_LIMITS.age.min || age > PROFILE_LIMITS.age.max) {
    errors.age = `Age must be ${PROFILE_LIMITS.age.min}–${PROFILE_LIMITS.age.max}`;
  }

  let heightCm: number | null;
  if (f.units === 'metric') {
    heightCm = num(f.height);
  } else {
    const feet = num(f.height);
    const inches = f.heightIn.trim() === '' ? 0 : num(f.heightIn);
    heightCm = feet === null || inches === null || inches >= 12 ? null : feetInchesToCm(feet, inches);
  }
  const { min: hMin, max: hMax } = PROFILE_LIMITS.heightCm;
  if (heightCm === null) errors.height = 'Enter your height';
  else if (heightCm < hMin || heightCm > hMax) {
    errors.height = f.units === 'metric' ? `Height must be ${hMin}–${hMax} cm` : 'Height must be 4′0″–7′6″';
  }

  const weightRaw = num(f.weight);
  const weightKg = weightRaw === null ? null : f.units === 'metric' ? weightRaw : lbToKg(weightRaw);
  const { min: wMin, max: wMax } = PROFILE_LIMITS.weightKg;
  if (weightKg === null) errors.weight = 'Enter your weight';
  else if (weightKg < wMin || weightKg > wMax) {
    errors.weight = f.units === 'metric' ? `Weight must be ${wMin}–${wMax} kg` : 'Weight must be 66–660 lb';
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    profile: {
      units: f.units,
      sex: f.sex,
      age: age!,
      heightCm: round1(heightCm!),
      weightKg: round1(weightKg!),
      activity: f.activity,
      goal: f.goal,
    },
  };
}

export function profileToForm(p: Profile | null, units: Units = 'metric'): ProfileForm {
  const u = p?.units ?? units;
  const base: ProfileForm = {
    units: u,
    sex: p?.sex ?? 'male',
    age: p ? String(p.age) : '',
    height: '',
    heightIn: '',
    weight: '',
    activity: p?.activity ?? 'moderate',
    goal: p?.goal ?? 'maintain',
  };
  if (!p) return base;
  if (u === 'metric') return { ...base, height: String(Math.round(p.heightCm)), weight: String(round1(p.weightKg)) };
  const { feet, inches } = cmToFeetInches(p.heightCm);
  return { ...base, height: String(feet), heightIn: String(inches), weight: String(Math.round(kgToLb(p.weightKg))) };
}

/** Converts the typed height/weight when the user flips the unit toggle (keeps the other fields). */
export function switchFormUnits(f: ProfileForm, to: Units): ProfileForm {
  if (f.units === to) return f;
  const parsedHeight =
    f.units === 'metric'
      ? num(f.height)
      : (() => {
          const feet = num(f.height);
          const inches = f.heightIn.trim() === '' ? 0 : num(f.heightIn);
          return feet === null || inches === null ? null : feetInchesToCm(feet, inches);
        })();
  const w = num(f.weight);
  const next: ProfileForm = { ...f, units: to, height: '', heightIn: '', weight: '' };
  if (parsedHeight !== null) {
    if (to === 'metric') next.height = String(Math.round(parsedHeight));
    else {
      const { feet, inches } = cmToFeetInches(parsedHeight);
      next.height = String(feet);
      next.heightIn = String(inches);
    }
  }
  if (w !== null) next.weight = to === 'metric' ? String(round1(lbToKg(w))) : String(Math.round(kgToLb(w)));
  return next;
}

const SEXES: readonly Sex[] = ['male', 'female'];
const UNITS: readonly Units[] = ['metric', 'imperial'];
const ACTIVITIES = Object.keys(ACTIVITY_FACTORS) as Activity[];
const GOALS = Object.keys(GOAL_CALORIE_FACTOR) as WeightGoal[];

/** Structural check for stored/imported profiles; returns null for anything invalid. */
export function sanitizeProfile(raw: unknown): Profile | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Record<string, unknown>;
  const inRange = (v: unknown, lim: { min: number; max: number }) =>
    typeof v === 'number' && Number.isFinite(v) && v >= lim.min && v <= lim.max;
  if (
    !UNITS.includes(r.units as Units) ||
    !SEXES.includes(r.sex as Sex) ||
    !ACTIVITIES.includes(r.activity as Activity) ||
    !GOALS.includes(r.goal as WeightGoal) ||
    !inRange(r.age, PROFILE_LIMITS.age) ||
    !inRange(r.heightCm, PROFILE_LIMITS.heightCm) ||
    !inRange(r.weightKg, PROFILE_LIMITS.weightKg)
  ) {
    return null;
  }
  return {
    units: r.units as Units,
    sex: r.sex as Sex,
    age: r.age as number,
    heightCm: r.heightCm as number,
    weightKg: r.weightKg as number,
    activity: r.activity as Activity,
    goal: r.goal as WeightGoal,
  };
}
