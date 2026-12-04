import { useId, type InputHTMLAttributes, type Ref } from 'react';
import styles from './fields.module.css';

interface BaseProps {
  label: string;
  error?: string;
  hint?: string;
  /** Visually hide the label (still read by screen readers). */
  hideLabel?: boolean;
  inputRef?: Ref<HTMLInputElement>;
}

type TextFieldProps = BaseProps & Omit<InputHTMLAttributes<HTMLInputElement>, 'id'>;

export function TextField({ label, error, hint, hideLabel, inputRef, className, ...input }: TextFieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className={`field ${className ?? ''}`}>
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : 'field-label'}>
        {label}
      </label>
      <input
        id={id}
        ref={inputRef}
        className="input"
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...input}
      />
      {error ? (
        <span id={`${id}-err`} className="field-error">
          {error}
        </span>
      ) : hint ? (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

type NumberFieldProps = BaseProps & {
  value: string;
  onValueChange: (value: string) => void;
  unit?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'value' | 'onChange' | 'type'>;

/**
 * Text input with inputmode="decimal": opens the numeric keypad on phones and, unlike
 * type="number", accepts a comma decimal separator and doesn't swallow invalid text.
 */
export function NumberField({ label, error, hint, hideLabel, inputRef, unit, value, onValueChange, className, ...input }: NumberFieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined;
  return (
    <div className={`field ${className ?? ''}`}>
      <label htmlFor={id} className={hideLabel ? 'visually-hidden' : 'field-label'}>
        {label}
      </label>
      <div className={styles.numberWrap}>
        <input
          id={id}
          ref={inputRef}
          className={`input num ${unit ? styles.withUnit : ''}`}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          enterKeyHint="next"
          value={value}
          onChange={(e) => onValueChange(e.target.value)}
          // Select a prefilled value so typing replaces it (editing goals/entries).
          onFocus={(e) => e.currentTarget.select()}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          {...input}
        />
        {unit && (
          <span className={styles.unit} aria-hidden="true">
            {unit}
          </span>
        )}
      </div>
      {error ? (
        <span id={`${id}-err`} className="field-error">
          {error}
        </span>
      ) : hint ? (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  hideLabel?: boolean;
  size?: 'sm' | 'md';
}

/** Radio group styled as a segmented control (arrow keys work natively). */
export function SegmentedControl<T extends string>({ label, options, value, onChange, hideLabel, size = 'md' }: SegmentedProps<T>) {
  const name = useId();
  return (
    <fieldset className={styles.segmentedFieldset}>
      <legend className={hideLabel ? 'visually-hidden' : 'field-label'}>{label}</legend>
      <div className={`${styles.segmented} ${size === 'sm' ? styles.segmentedSm : ''}`}>
        {options.map((opt) => (
          <label key={opt.value} className={styles.segment}>
            <input
              type="radio"
              name={name}
              value={opt.value}
              checked={opt.value === value}
              onChange={() => onChange(opt.value)}
            />
            <span>{opt.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

interface SwitchProps {
  label: string;
  description?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Switch({ label, description, checked, onChange }: SwitchProps) {
  const id = useId();
  return (
    <div className={styles.switchRow}>
      <label htmlFor={id} className={styles.switchText}>
        <span className={styles.switchLabel}>{label}</span>
        {description && <span className="field-hint">{description}</span>}
      </label>
      <input
        id={id}
        type="checkbox"
        role="switch"
        className={styles.switch}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
    </div>
  );
}

interface SelectProps<T extends string> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Native <select>: opens the OS picker wheel on phones. */
export function SelectField<T extends string>({ label, options, value, onChange }: SelectProps<T>) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className={styles.selectWrap}>
        <select id={id} className={`input ${styles.select}`} value={value} onChange={(e) => onChange(e.target.value as T)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
