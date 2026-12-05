import { useEffect, useState, type FormEvent } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { TextField } from '../components/fields';
import { db } from '../db/db';
import { authRedirectUrl, supabase } from '../sync/supabase';
import { authErrorMessage, isEmailNotConfirmed, MIN_PASSWORD } from './authErrors';
import { PasswordField } from './PasswordField';
import styles from './Auth.module.css';

type Mode = 'signIn' | 'signUp' | 'forgot';
type Sent = { kind: 'confirm' | 'reset'; email: string } | null;

/** Reads an error an email link brought back (e.g. an expired link), then tidies the URL. */
function takeLinkError(): string | null {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const description = params.get('error_description');
  if (!description) return null;
  history.replaceState(null, '', window.location.pathname + window.location.search);
  return params.get('error_code') === 'otp_expired'
    ? 'That link has expired or was already used. Request a new one below.'
    : description.replace(/\+/g, ' ');
}

export function AuthScreen() {
  const [mode, setMode] = useState<Mode>('signIn');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [sent, setSent] = useState<Sent>(null);
  const localEntries = useLiveQuery(() => db.entries.count(), [], 0);

  useEffect(() => {
    const linkError = takeLinkError();
    if (linkError) setError(linkError);
  }, []);

  const switchMode = (next: Mode) => {
    setMode(next);
    setError(null);
    setUnconfirmed(false);
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!supabase || busy) return;
    const cleanEmail = email.trim();
    setBusy(true);
    setError(null);
    setUnconfirmed(false);
    try {
      if (mode === 'signIn') {
        const { error: err } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
        if (err) {
          setUnconfirmed(isEmailNotConfirmed(err));
          throw err;
        }
        // AccountProvider picks up the new session and moves on from this screen.
        return;
      }
      if (mode === 'signUp') {
        const { data, error: err } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: { emailRedirectTo: authRedirectUrl() },
        });
        if (err) throw err;
        // With "Confirm email" off, sign-up signs in straight away.
        if (!data.session) setSent({ kind: 'confirm', email: cleanEmail });
        return;
      }
      const { error: err } = await supabase.auth.resetPasswordForEmail(cleanEmail, { redirectTo: authRedirectUrl() });
      if (err) throw err;
      setSent({ kind: 'reset', email: cleanEmail });
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function resendConfirmation(to: string) {
    if (!supabase) return;
    setBusy(true);
    const { error: err } = await supabase.auth.resend({
      type: 'signup',
      email: to,
      options: { emailRedirectTo: authRedirectUrl() },
    });
    setBusy(false);
    if (err) setError(authErrorMessage(err));
    else setSent({ kind: 'confirm', email: to });
  }

  if (sent) {
    return (
      <main className={styles.screen}>
        <div className={styles.panel}>
          <Brand subtitle="Check your email" />
          <div className={`card ${styles.card}`}>
            <p>
              {sent.kind === 'confirm'
                ? 'We sent a confirmation link to '
                : 'If there is an account for this email, we sent a password reset link to '}
              <strong>{sent.email}</strong>.
            </p>
            <p className={styles.muted}>
              {sent.kind === 'confirm'
                ? 'Open it to confirm your account, then come back here and sign in.'
                : 'Open it on this device to choose a new password.'}{' '}
              It can take a minute; check spam too.
            </p>
            {error && <div className={styles.error}>{error}</div>}
            <button
              type="button"
              className="btn btn-primary btn-block"
              onClick={() => {
                setSent(null);
                setError(null);
                setPassword('');
                setMode('signIn');
              }}
            >
              Back to sign in
            </button>
          </div>
        </div>
      </main>
    );
  }

  const titles: Record<Mode, string> = {
    signIn: 'Sign in to your account',
    signUp: 'Create your account',
    forgot: 'Reset your password',
  };
  const submitLabel: Record<Mode, string> = {
    signIn: busy ? 'Signing in…' : 'Sign in',
    signUp: busy ? 'Creating account…' : 'Create account',
    forgot: busy ? 'Sending…' : 'Send reset link',
  };

  return (
    <main className={styles.screen}>
      <div className={styles.panel}>
        <Brand subtitle={titles[mode]} />
        <div className={`card ${styles.card}`}>
          {localEntries > 0 && mode !== 'forgot' && (
            <div className={styles.info}>
              The {localEntries.toLocaleString()} {localEntries === 1 ? 'entry' : 'entries'} already on this device will
              be added to your account.
            </div>
          )}
          {mode === 'forgot' && (
            <p className={styles.muted}>Enter your account email and we'll send you a link to choose a new password.</p>
          )}
          <form className={styles.form} onSubmit={submit}>
            <TextField
              label="Email"
              type="email"
              inputMode="email"
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {mode !== 'forgot' && (
              <PasswordField
                label="Password"
                value={password}
                onChange={setPassword}
                autoComplete={mode === 'signUp' ? 'new-password' : 'current-password'}
                minLength={mode === 'signUp' ? MIN_PASSWORD : undefined}
                hint={mode === 'signUp' ? `At least ${MIN_PASSWORD} characters` : undefined}
              />
            )}
            {error && (
              <div className={styles.error} role="alert">
                {error}
                {unconfirmed && (
                  <>
                    {' '}
                    <button type="button" className={styles.link} onClick={() => void resendConfirmation(email.trim())}>
                      Resend link
                    </button>
                  </>
                )}
              </div>
            )}
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {submitLabel[mode]}
            </button>
          </form>
          <div className={styles.links}>
            {mode === 'signIn' && (
              <>
                <button type="button" className={styles.link} onClick={() => switchMode('forgot')}>
                  Forgot password?
                </button>
                <button type="button" className={styles.link} onClick={() => switchMode('signUp')}>
                  New here? Create an account
                </button>
              </>
            )}
            {mode !== 'signIn' && (
              <button type="button" className={styles.link} onClick={() => switchMode('signIn')}>
                {mode === 'signUp' ? 'Already have an account? Sign in' : 'Back to sign in'}
              </button>
            )}
          </div>
        </div>
        <p className={styles.muted}>Your log syncs across your devices and works offline. You stay signed in.</p>
      </div>
    </main>
  );
}

export function Brand({ subtitle }: { subtitle?: string }) {
  return (
    <div className={styles.brand}>
      <img className={styles.logo} src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" width={64} height={64} />
      <h1 className={styles.title}>Macro Tracker</h1>
      {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
    </div>
  );
}
