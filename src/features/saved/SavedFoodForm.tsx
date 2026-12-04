import { useState, type FormEvent } from 'react';
import { TextField } from '../../components/fields';
import { MacroInputs } from '../../components/MacroInputs';
import { TrashIcon } from '../../components/icons';
import { MAX_NAME_LENGTH } from '../../domain/constants';
import type { Macros, SavedFood } from '../../domain/types';
import {
  EMPTY_MACRO_FORM,
  macrosToForm,
  validateEntryForm,
  type MacroErrors,
  type MacroForm,
} from '../../domain/validation';
import styles from './Saved.module.css';

interface Props {
  food?: SavedFood;
  proteinOnly: boolean;
  onSubmit: (values: { name: string } & Macros) => void;
  onDelete?: (food: SavedFood) => void;
}

export function SavedFoodForm({ food, proteinOnly, onSubmit, onDelete }: Props) {
  const [name, setName] = useState(food?.name ?? '');
  const [nameError, setNameError] = useState<string>();
  const [form, setForm] = useState<MacroForm>(() => (food ? macrosToForm(food) : EMPTY_MACRO_FORM));
  const [errors, setErrors] = useState<MacroErrors>({});

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = validateEntryForm(form);
    const trimmed = name.trim();
    setNameError(trimmed ? undefined : 'Give it a name');
    setErrors(result.ok ? {} : result.errors);
    if (!result.ok || !trimmed) return;
    onSubmit({ name: trimmed, ...result.macros });
  };

  return (
    <form onSubmit={handleSubmit} noValidate className={styles.sheetForm}>
      <TextField
        label="Name"
        placeholder="e.g. Protein shake"
        value={name}
        maxLength={MAX_NAME_LENGTH}
        autoComplete="off"
        error={nameError}
        onChange={(e) => setName(e.target.value)}
      />
      <MacroInputs
        form={form}
        errors={errors}
        proteinOnly={proteinOnly}
        onChange={(key, value) => setForm((f) => ({ ...f, [key]: value }))}
      />
      <p className="field-hint">Values for one serving. You can log 0.5×, 2× and so on later.</p>
      <div className={styles.sheetActions}>
        {food && onDelete ? (
          <button type="button" className="btn btn-danger" onClick={() => onDelete(food)}>
            <TrashIcon size={18} /> Delete
          </button>
        ) : (
          <span />
        )}
        <button type="submit" className="btn btn-primary">
          {food ? 'Save changes' : 'Create food'}
        </button>
      </div>
    </form>
  );
}
