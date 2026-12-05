import type { Ref } from 'react';
import { NumberField } from './fields';
import { useSettings } from '../db/SettingsContext';
import {
  visibleMacroKeys,
  MACRO_LABELS,
  MACRO_UNITS,
  type MacroErrors,
  type MacroForm,
  type MacroKey,
} from '../domain/validation';
import styles from './MacroInputs.module.css';

interface Props {
  form: MacroForm;
  errors: MacroErrors;
  onChange: (key: MacroKey, value: string) => void;
  proteinOnly: boolean;
  caloriesRef?: Ref<HTMLInputElement>;
  /** 'row' = all fields in one row (compact add form), 'grid' = 2 columns. */
  layout?: 'row' | 'grid';
}

/** Calories / protein / carbs / fat (+ fiber / sugar) inputs. Only calories and protein show in protein-only mode. */
export function MacroInputs({ form, errors, onChange, proteinOnly, caloriesRef, layout = 'grid' }: Props) {
  const { trackFiberSugar } = useSettings();
  const keys = visibleMacroKeys({ proteinOnly, fiberSugar: trackFiberSugar });
  // Row layout: all in one row, or two even rows of three when fiber and sugar show.
  const cols = layout === 'row' ? (keys.length > 4 ? 3 : keys.length) : 2;
  return (
    <div className={styles.grid} style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
      {keys.map((key, i) => (
        <NumberField
          key={key}
          label={MACRO_LABELS[key]}
          unit={layout === 'grid' ? MACRO_UNITS[key] : undefined}
          placeholder={layout === 'row' ? (key === 'calories' ? 'cal' : 'g') : '0'}
          value={form[key]}
          onValueChange={(v) => onChange(key, v)}
          error={errors[key]}
          required={key === 'calories'}
          inputRef={key === 'calories' ? caloriesRef : undefined}
          enterKeyHint={i === keys.length - 1 ? 'done' : 'next'}
        />
      ))}
    </div>
  );
}
