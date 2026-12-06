import { useState, type FormEvent } from 'react';
import { NumberField } from '../../components/fields';
import { useSettings } from '../../db/SettingsContext';
import type { Goals } from '../../domain/types';
import {
  visibleMacroKeys,
  MACRO_LABELS,
  MACRO_UNITS,
  macrosToForm,
  validateGoalsForm,
  type MacroErrors,
  type MacroForm,
} from '../../domain/validation';
import styles from './GoalsForm.module.css';

interface Props {
  initial: Goals;
  proteinOnly: boolean;
  submitLabel: string;
  onSubmit: (goals: Goals) => void | Promise<void>;
  /** Extra buttons rendered next to submit. */
  secondary?: React.ReactNode;
}

export function GoalsForm({ initial, proteinOnly, submitLabel, onSubmit, secondary }: Props) {
  const [form, setForm] = useState<MacroForm>(() => macrosToForm(initial));
  const [errors, setErrors] = useState<MacroErrors>({});

  const { trackFiberSugar } = useSettings();
  const visible = visibleMacroKeys({ proteinOnly, fiberSugar: trackFiberSugar });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    // Hidden fields (protein-only mode) keep their stored values.
    const result = validateGoalsForm(form);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    void onSubmit(result.macros);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className={styles.form}>
      <div className={styles.grid}>
        {visible.map((key) => (
          <NumberField
            key={key}
            label={key === 'sugar' ? 'Sugar limit' : `${MACRO_LABELS[key]} goal`}
            hint={key === 'sugar' ? 'Total sugar, as labels list it' : undefined}
            unit={MACRO_UNITS[key]}
            value={form[key]}
            onValueChange={(v) => setForm((f) => ({ ...f, [key]: v }))}
            error={errors[key]}
          />
        ))}
      </div>
      <div className={styles.actions}>
        {secondary}
        <button type="submit" className="btn btn-primary">
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
