import { useRef, useState, type FormEvent } from 'react';
import { SegmentedControl, TextField } from '../../components/fields';
import { MacroInputs } from '../../components/MacroInputs';
import { useToast } from '../../components/Toast';
import { addEntry } from '../../db/entriesRepo';
import { defaultMealFor } from '../../domain/meals';
import { MAX_NAME_LENGTH } from '../../domain/constants';
import type { Meal } from '../../domain/types';
import { EMPTY_MACRO_FORM, validateEntryForm, type MacroErrors, type MacroForm } from '../../domain/validation';
import { MEAL_OPTIONS } from './mealOptions';
import styles from './AddEntryForm.module.css';

interface Props {
  date: string;
  proteinOnly: boolean;
  onOpenSaved: () => void;
}

export function AddEntryForm({ date, proteinOnly, onOpenSaved }: Props) {
  const toast = useToast();
  const [meal, setMeal] = useState<Meal>(() => defaultMealFor());
  const [name, setName] = useState('');
  const [form, setForm] = useState<MacroForm>(EMPTY_MACRO_FORM);
  const [errors, setErrors] = useState<MacroErrors>({});
  const caloriesRef = useRef<HTMLInputElement>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = validateEntryForm(form);
    if (!result.ok) {
      setErrors(result.errors);
      caloriesRef.current?.focus();
      return;
    }
    const snapshot = { name, form };
    // Clear + refocus synchronously, inside the tap handler: iOS only keeps the keyboard
    // up for focus() calls made during the user gesture (not after an await).
    setName('');
    setForm(EMPTY_MACRO_FORM);
    setErrors({});
    caloriesRef.current?.focus();

    addEntry({ date, meal, name: snapshot.name, ...result.macros }).catch((err: unknown) => {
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
          onChange={(e) => setName(e.target.value)}
        />
        <MacroInputs
          layout="row"
          form={form}
          errors={errors}
          proteinOnly={proteinOnly}
          caloriesRef={caloriesRef}
          onChange={(key, value) => setForm((f) => ({ ...f, [key]: value }))}
        />
        <button type="submit" className="btn btn-primary btn-block">
          Add
        </button>
      </form>
    </section>
  );
}
