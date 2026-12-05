import { useId, useState } from 'react';
import styles from './Auth.module.css';

interface Props {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** current-password for sign-in, new-password for sign-up / reset (lets password managers suggest one). */
  autoComplete: 'current-password' | 'new-password';
  hint?: string;
  minLength?: number;
  autoFocus?: boolean;
}

export function PasswordField({ label, value, onChange, autoComplete, hint, minLength, autoFocus }: Props) {
  const id = useId();
  const [shown, setShown] = useState(false);
  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className={styles.passwordRow}>
        <input
          id={id}
          className="input"
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          minLength={minLength}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-describedby={hint ? `${id}-hint` : undefined}
          autoFocus={autoFocus}
        />
        <button
          type="button"
          className={styles.showToggle}
          onClick={() => setShown((s) => !s)}
          aria-pressed={shown}
          aria-label={shown ? 'Hide password' : 'Show password'}
        >
          {shown ? 'Hide' : 'Show'}
        </button>
      </div>
      {hint && (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      )}
    </div>
  );
}
