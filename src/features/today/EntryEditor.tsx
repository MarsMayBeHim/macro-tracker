import { useState, type FormEvent, type ReactNode } from 'react';
import { SegmentedControl, TextField } from '../../components/fields';
import { MacroInputs } from '../../components/MacroInputs';
import { Sheet } from '../../components/Sheet';
import { TrashIcon } from '../../components/icons';
import { MAX_NAME_LENGTH } from '../../domain/constants';
import type { Entry, Macros, Meal } from '../../domain/types';
import { macrosToForm, validateEntryForm, type MacroErrors, type MacroForm } from '../../domain/validation';
import { MEAL_OPTIONS } from './mealOptions';
import styles from './EntryEditor.module.css';

interface Props {
  entry: Entry | null;
  proteinOnly: boolean;
  onClose: () => void;
  onSave: (id: string, patch: { name: string; meal: Meal } & Macros) => void;
  onDelete: (entry: Entry) => void;
  /** Extra actions (e.g. "Save to Saved foods"), given the current valid values. */
  extraActions?: (current: { name: string } & Macros) => ReactNode;
}

export function EntryEditor({ entry, proteinOnly, onClose, onSave, onDelete, extraActions }: Props) {
  return (
    <Sheet open={entry !== null} title="Edit entry" onClose={onClose}>
      {entry && (
        <EditorForm
          key={entry.id}
          entry={entry}
          proteinOnly={proteinOnly}
          onSave={onSave}
          onDelete={onDelete}
          extraActions={extraActions}
        />
      )}
    </Sheet>
  );
}

function EditorForm({ entry, proteinOnly, onSave, onDelete, extraActions }: Omit<Props, 'entry' | 'onClose'> & { entry: Entry }) {
  const [name, setName] = useState(entry.name);
  const [meal, setMeal] = useState<Meal>(entry.meal);
  const [form, setForm] = useState<MacroForm>(() => macrosToForm(entry));
  const [errors, setErrors] = useState<MacroErrors>({});

  const validated = validateEntryForm(form);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!validated.ok) {
      setErrors(validated.errors);
      return;
    }
    onSave(entry.id, { name: name.trim(), meal, ...validated.macros });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className={styles.form}>
      <TextField
        label="Food name"
        placeholder="Optional"
        value={name}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        onChange={(e) => setName(e.target.value)}
      />
      <SegmentedControl label="Meal" options={MEAL_OPTIONS} value={meal} onChange={setMeal} />
      <MacroInputs
        form={form}
        errors={errors}
        proteinOnly={proteinOnly}
        onChange={(key, value) => setForm((f) => ({ ...f, [key]: value }))}
      />
      {extraActions && validated.ok && extraActions({ name: name.trim(), ...validated.macros })}
      <div className={styles.actions}>
        <button type="button" className="btn btn-danger" onClick={() => onDelete(entry)}>
          <TrashIcon size={18} /> Delete
        </button>
        <button type="submit" className="btn btn-primary">
          Save changes
        </button>
      </div>
    </form>
  );
}
