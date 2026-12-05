import { useRef, useState, type FormEvent } from 'react';
import { SegmentedControl, TextField } from '../../components/fields';
import { MacroInputs } from '../../components/MacroInputs';
import { useToast } from '../../components/Toast';
import { addEntry } from '../../db/entriesRepo';
import { saveAsFood } from '../../db/savedFoodsRepo';
import { defaultMealFor } from '../../domain/meals';
import { MAX_NAME_LENGTH } from '../../domain/constants';
import type { Meal } from '../../domain/types';
import { EMPTY_MACRO_FORM, macrosToForm, validateEntryForm, type MacroErrors, type MacroForm } from '../../domain/validation';
import type { AiEstimate } from '../../domain/aiEstimate';
import { DescribeFood } from './DescribeFood';
import { MEAL_OPTIONS } from './mealOptions';
import styles from './AddEntryForm.module.css';

interface Props {
  date: string;
  /** Label for the button when logging to a day other than today, e.g. "Mon, Nov 30". */
  pastDayLabel?: string;
  proteinOnly: boolean;
  onOpenSaved: () => void;
}

export function AddEntryForm({ date, pastDayLabel, proteinOnly, onOpenSaved }: Props) {
  const toast = useToast();
  const [meal, setMeal] = useState<Meal>(() => defaultMealFor());
  const [name, setName] = useState('');
  const [form, setForm] = useState<MacroForm>(EMPTY_MACRO_FORM);
  const [errors, setErrors] = useState<MacroErrors>({});
  const [alsoSave, setAlsoSave] = useState(false);
  const [nameError, setNameError] = useState<string>();
  const caloriesRef = useRef<HTMLInputElement>(null);
  /** The AI estimate currently filled into the form, shown so its assumptions can be checked. */
  const [estimate, setEstimate] = useState<AiEstimate | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = validateEntryForm(form);
    const missingName = alsoSave && !name.trim();
    setNameError(missingName ? 'Name it to save it as a food' : undefined);
    if (!result.ok) {
      setErrors(result.errors);
      caloriesRef.current?.focus();
      return;
    }
    if (missingName) {
      setErrors({});
      return;
    }
    const snapshot = { name, form };
    // Clear + refocus synchronously, inside the tap handler: iOS only keeps the keyboard
    // up for focus() calls made during the user gesture (not after an await).
    setName('');
    setForm(EMPTY_MACRO_FORM);
    setErrors({});
    setAlsoSave(false);
    setEstimate(null);
    caloriesRef.current?.focus();

    addEntry({ date, meal, name: snapshot.name, ...result.macros })
      .then(async () => {
        if (!alsoSave) return;
        const { created } = await saveAsFood({ name: snapshot.name, ...result.macros });
        toast({ message: created ? `Added and saved “${snapshot.name.trim()}”` : 'Added (already in Saved foods)', duration: 3000 });
      })
      .catch((err: unknown) => {
      console.error(err);
      setName(snapshot.name);
      setForm(snapshot.form);
      toast({ message: "Couldn't save that entry. Please try again." });
    });
  };

  return (
    <section className={`card ${styles.card}`} aria-labelledby="add-entry-heading">
      <div className={styles.header}>
        <h2 id="add-entry-heading" className="section-title">
          Add entry
        </h2>
        <button type="button" className={`btn btn-ghost ${styles.savedLink}`} onClick={onOpenSaved}>
          From saved foods
        </button>
      </div>
      <DescribeFood
        onEstimate={(est) => {
          setEstimate(est);
          if (est.name) setName(est.name);
          setForm(macrosToForm(est.macros));
          setErrors({});
          setNameError(undefined);
        }}
      />
      <form onSubmit={handleSubmit} noValidate className={styles.form}>
        <SegmentedControl label="Meal" hideLabel size="sm" options={MEAL_OPTIONS} value={meal} onChange={setMeal} />
        <TextField
          label="Food name"
          hideLabel
          placeholder="Food name (optional)"
          value={name}
          maxLength={MAX_NAME_LENGTH}
          autoComplete="off"
          enterKeyHint="next"
          error={nameError}
          onChange={(e) => setName(e.target.value)}
        />
        {estimate && (
          <div className={styles.aiNote} role="status">
            <strong>AI estimate: check the numbers before adding.</strong>
            {estimate.items.length > 0 && <span>{estimate.items.join(' · ')}</span>}
            {estimate.note && <span className={styles.aiNoteMuted}>{estimate.note}</span>}
          </div>
        )}
        <MacroInputs
          layout="row"
          form={form}
          errors={errors}
          proteinOnly={proteinOnly}
          caloriesRef={caloriesRef}
          onChange={(key, value) => setForm((f) => ({ ...f, [key]: value }))}
        />
        <div className={styles.footer}>
          <label className={styles.check}>
            <input type="checkbox" checked={alsoSave} onChange={(e) => setAlsoSave(e.target.checked)} />
            Also save to Saved foods
          </label>
          <button type="submit" className={`btn btn-primary ${styles.addBtn}`}>
            {pastDayLabel ? `Add to ${pastDayLabel}` : 'Add'}
          </button>
        </div>
      </form>
    </section>
  );
}
