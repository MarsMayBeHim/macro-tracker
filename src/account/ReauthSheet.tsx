import { useState, type FormEvent } from 'react';
import { Sheet } from '../components/Sheet';
import { useToast } from '../components/Toast';
import { authRedirectUrl, supabase } from '../sync/supabase';
import { useAccount } from './AccountContext';
import { authErrorMessage } from './authErrors';
import { PasswordField } from './PasswordField';
import styles from './Auth.module.css';

/**
 * When the server no longer accepts this device's session (e.g. the password was reset elsewhere),
 * nothing is signed out or deleted: the app keeps working, and this asks for the password once to
 * resume syncing. It's locked to the same account so data never mixes.
 */
export function ReauthSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { account } = useAccount();
  const toast = useToast();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const email = account?.email ?? '';

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || busy) return;
    setBusy(true);
    setError(null);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (err) {
      setError(authErrorMessage(err));
      return;
    }
    setPassword('');
    onClose();
    toast({ message: 'Signed in. Syncing…', duration: 2500 });
  }

  async function forgot() {
    if (!supabase) return;
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: authRedirectUrl() });
    setError(err ? authErrorMessage(err) : null);
    if (!err) toast({ message: `Reset link sent to ${email}`, duration: 4000 });
  }

  return (
    <Sheet open={open} title="Sign in again to sync" onClose={onClose}>
      <form className={styles.form} onSubmit={submit}>
        <p className={styles.muted} style={{ textAlign: 'left' }}>
          Your data is safe on this device. Enter the password for <strong>{email}</strong> to resume syncing.
        </p>
        {/* Hidden username field so password managers know which account this is. */}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <PasswordField label="Password" value={password} onChange={setPassword} autoComplete="current-password" autoFocus />
        {error && (
          <div className={styles.error} role="alert">
            {error}
          </div>
        )}
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
        <button type="button" className={styles.link} onClick={() => void forgot()}>
          Forgot password?
        </button>
      </form>
    </Sheet>
  );
}
