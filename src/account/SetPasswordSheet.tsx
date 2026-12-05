import { useState, type FormEvent } from 'react';
import { Sheet } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { supabase } from '../sync/supabase';
import { useAccount } from './AccountContext';
import { authErrorMessage, MIN_PASSWORD } from './authErrors';
import { PasswordField } from './PasswordField';
import styles from './Auth.module.css';

/** Opens after following a password-reset link (Supabase's PASSWORD_RECOVERY event). */
export function SetPasswordSheet() {
  const { recovering, endRecovery } = useAccount();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (err) {
      setError(authErrorMessage(err));
      return;
    }
    setPassword('');
    endRecovery();
    toast({ message: 'Password updated', duration: 3000 });
  }

  return (
    <Sheet open={recovering} title="Choose a new password" onClose={endRecovery}>
      <form className={styles.form} onSubmit={submit}>
        <PasswordField
          label="New password"
          value={password}
          onChange={setPassword}
          autoComplete="new-password"
          minLength={MIN_PASSWORD}
          hint={`At least ${MIN_PASSWORD} characters`}
          autoFocus
        />
        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Saving…' : 'Save password'}
        </button>
      </form>
    </Sheet>
  );
}
