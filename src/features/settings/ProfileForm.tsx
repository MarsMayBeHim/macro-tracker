import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { NumberField, SegmentedControl, SelectField } from '../../components/fields';
import {
  ACTIVITY_FACTORS,
  ACTIVITY_LABELS,
  ADULT_AGE,
  GOAL_CALORIE_FACTOR,
  calculateGoals,
  parseProfileForm,
  profileToForm,
  switchFormUnits,
  type Activity,
  type Calculation,
  type Profile,
  type ProfileErrors,
  type ProfileForm as Form,
} from '../../domain/goalCalculator';
import styles from './ProfileForm.module.css';

const UNIT_OPTIONS = [
  { value: 'metric', label: 'cm / kg' },
  { value: 'imperial', label: 'ft / lb' },
] as const;
const SEX_OPTIONS = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
] as const;
const GOAL_OPTIONS = [
  { value: 'lose', label: 'Lose' },
  { value: 'maintain', label: 'Maintain' },
  { value: 'gain', label: 'Gain' },
] as const;
const ACTIVITY_FACTOR_TEXT: Record<Activity, string> = Object.fromEntries(
  (Object.keys(ACTIVITY_FACTORS) as Activity[]).map((a) => [a, String(ACTIVITY_FACTORS[a])]),
) as Record<Activity, string>;
const ACTIVITY_OPTIONS = (Object.keys(ACTIVITY_LABELS) as Activity[]).map((value) => ({
  value,
  label: ACTIVITY_LABELS[value],
}));

interface Props {
  initial: Profile | null;
  submitLabel: string;
  onSubmit: (profile: Profile, calc: Calculation) => void;
  /** When given, adds a button that saves the body stats (for maintenance) without touching the goals. */
  onSaveStatsOnly?: (profile: Profile) => void;
  secondary?: ReactNode;
}

/** "550 cal below maintenance (20%)", from the target actually set (floor and rounding included). */
function targetVsMaintenance(calc: Calculation): string {
  const diff = calc.goals.calories - calc.tdee;
  if (Math.abs(diff) < 10) return 'Target is your maintenance';
  const pct = Math.round((Math.abs(diff) / calc.tdee) * 100);
  return `Target is ${Math.abs(diff).toLocaleString()} cal ${diff < 0 ? 'below' : 'above'} maintenance (${pct}%)`;
}

/** Body stats → live goal suggestion. The caller decides what "use" means (fill the goals form, save, …). */
export function ProfileForm({ initial, submitLabel, onSubmit, onSaveStatsOnly, secondary }: Props) {
  const [form, setForm] = useState<Form>(() => profileToForm(initial));
  const [errors, setErrors] = useState<ProfileErrors>({});
  const set = <K extends keyof Form>(key: K, value: Form[K]) => setForm((f) => ({ ...f, [key]: value }));

  const parsed = useMemo(() => parseProfileForm(form), [form]);
  const calc = parsed.ok ? calculateGoals(parsed.profile) : null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    onSubmit(parsed.profile, calculateGoals(parsed.profile));
  };

  const saveStatsOnly = () => {
    if (!parsed.ok) {
      setErrors(parsed.errors);
      return;
    }
    setErrors({});
    onSaveStatsOnly?.(parsed.profile);
  };

  const imperial = form.units === 'imperial';

  return (
    <form onSubmit={handleSubmit} noValidate className={styles.form}>
      <SegmentedControl
        label="Units"
        size="sm"
        options={UNIT_OPTIONS}
        value={form.units}
        onChange={(u) => setForm((f) => switchFormUnits(f, u))}
      />
      <div className={styles.row}>
        <NumberField
          label="Height"
          unit={imperial ? 'ft' : 'cm'}
          value={form.height}
          onValueChange={(v) => set('height', v)}
          error={errors.height}
        />
        {imperial && (
          <NumberField
            label="Inches"
            hideLabel={false}
            unit="in"
            value={form.heightIn}
            onValueChange={(v) => set('heightIn', v)}
          />
        )}
        <NumberField
          label="Weight"
          unit={imperial ? 'lb' : 'kg'}
          value={form.weight}
          onValueChange={(v) => set('weight', v)}
          error={errors.weight}
        />
      </div>
      <div className={styles.row}>
        <NumberField
          label="Age"
          unit="yrs"
          inputMode="numeric"
          value={form.age}
          onValueChange={(v) => set('age', v)}
          error={errors.age}
        />
        <SegmentedControl
          label="Sex (for the formula)"
          options={SEX_OPTIONS}
          value={form.sex}
          onChange={(v) => set('sex', v)}
        />
      </div>
      <SelectField
        label="Activity level"
        options={ACTIVITY_OPTIONS}
        value={form.activity}
        onChange={(v) => set('activity', v)}
      />
      <SegmentedControl label="Goal" options={GOAL_OPTIONS} value={form.goal} onChange={(v) => set('goal', v)} />

      <div className={styles.preview} aria-live="polite">
        {calc && parsed.ok ? (
          <>
            <div className={styles.previewTitle}>Maintenance</div>
            <div className={`${styles.previewCal} num`}>≈ {calc.tdee.toLocaleString()} cal/day</div>
            <div className={`${styles.previewMeta} num`}>
              BMR {calc.bmr.toLocaleString()} × activity {ACTIVITY_FACTOR_TEXT[parsed.profile.activity]}
            </div>
            <div className={styles.previewDivider} />
            <div className={styles.previewTitle}>Suggested daily goals</div>
            <div className={`${styles.previewGoal} num`}>{calc.goals.calories.toLocaleString()} cal</div>
            <div className={`${styles.previewMacros} num`}>
              Protein {calc.goals.protein}g · Carbs {calc.goals.carbs}g · Fat {calc.goals.fat}g
            </div>
            <div className={`${styles.previewMeta} num`}>
              {targetVsMaintenance(calc)}
              {calc.floored &&
                `, held at a safe minimum instead of a ${Math.round((1 - GOAL_CALORIE_FACTOR[parsed.profile.goal]) * 100)}% cut`}
            </div>
          </>
        ) : (
          <div className={styles.previewMeta}>Enter your height, weight and age to see your maintenance and goals.</div>
        )}
      </div>
      <p className="field-hint">
        Maintenance is estimated with the Mifflin-St Jeor equation; for most people it's within about 10% of what they
        really burn. The activity level already counts exercise. Not medical advice: you can edit every goal afterwards.
        {parsed.ok &&
          parsed.profile.age < ADULT_AGE &&
          ' The formula was built for adults, so treat it as rough under 18.'}
      </p>

      <div className={styles.actions}>
        {secondary}
        {onSaveStatsOnly && (
          <button type="button" className="btn btn-outline" onClick={saveStatsOnly}>
            Save stats only
          </button>
        )}
        <button type="submit" className="btn btn-primary">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
