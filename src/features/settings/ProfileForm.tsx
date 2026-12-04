import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { NumberField, SegmentedControl, SelectField } from '../../components/fields';
import {
  ACTIVITY_LABELS,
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
const ACTIVITY_OPTIONS = (Object.keys(ACTIVITY_LABELS) as Activity[]).map((value) => ({
  value,
  label: ACTIVITY_LABELS[value],
}));

interface Props {
  initial: Profile | null;
  submitLabel: string;
  onSubmit: (profile: Profile, calc: Calculation) => void;
  secondary?: ReactNode;
}

/** Body stats → live goal suggestion. The caller decides what "use" means (fill the goals form, save, …). */
export function ProfileForm({ initial, submitLabel, onSubmit, secondary }: Props) {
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
          <NumberField label="Inches" hideLabel={false} unit="in" value={form.heightIn} onValueChange={(v) => set('heightIn', v)} />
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
        <NumberField label="Age" unit="yrs" inputMode="numeric" value={form.age} onValueChange={(v) => set('age', v)} error={errors.age} />
        <SegmentedControl label="Sex (for the formula)" options={SEX_OPTIONS} value={form.sex} onChange={(v) => set('sex', v)} />
      </div>
      <SelectField label="Activity level" options={ACTIVITY_OPTIONS} value={form.activity} onChange={(v) => set('activity', v)} />
      <SegmentedControl label="Goal" options={GOAL_OPTIONS} value={form.goal} onChange={(v) => set('goal', v)} />

      <div className={styles.preview} aria-live="polite">
        {calc ? (
          <>
            <div className={styles.previewTitle}>Suggested daily goals</div>
            <div className={`${styles.previewCal} num`}>{calc.goals.calories.toLocaleString()} cal</div>
            <div className={`${styles.previewMacros} num`}>
              Protein {calc.goals.protein}g · Carbs {calc.goals.carbs}g · Fat {calc.goals.fat}g
            </div>
            <div className={`${styles.previewMeta} num`}>
              BMR {calc.bmr.toLocaleString()} · maintenance ≈ {calc.tdee.toLocaleString()} cal
              {calc.floored && ' · raised to a safe minimum'}
            </div>
          </>
        ) : (
          <div className={styles.previewMeta}>Enter your height, weight and age to see suggested goals.</div>
        )}
      </div>
      <p className="field-hint">
        Estimates from the Mifflin-St Jeor equation, not medical advice. You can edit every goal afterwards.
      </p>

      <div className={styles.actions}>
        {secondary}
        <button type="submit" className="btn btn-primary">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
