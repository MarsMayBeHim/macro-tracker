import { useState, type ReactNode } from 'react';
import { supabase } from '../sync/supabase';
import { useAccount } from './AccountContext';
import { AuthScreen, Brand } from './AuthScreen';
import styles from './Auth.module.css';

/**
 * Account required: the app shows only once this device is signed in. Right after signing in,
 * it waits for the first sync so the account's goals and log are there (no first-run prompt flash).
 */
export function AuthGate({ children }: { children: ReactNode }) {
  const { account } = useAccount();
  const [skipFirstSync, setSkipFirstSync] = useState(false);
  if (!supabase) return <SetupScreen />;
  if (!account) return <AuthScreen />;
  if (!account.linked && !skipFirstSync) return <FirstSyncScreen onSkip={() => setSkipFirstSync(true)} />;
  return children;
}

function FirstSyncScreen({ onSkip }: { onSkip: () => void }) {
  const { status, syncNow, signOut } = useAccount();
  const failed = status.phase === 'offline' || status.phase === 'error' || status.phase === 'signedOut';
  return (
    <main className={styles.screen}>
      <div className={`${styles.panel} ${styles.center}`}>
        <Brand />
        {!failed ? (
          <>
            <div className={styles.spinner} role="progressbar" aria-label="Syncing" />
            <p className={styles.subtitle}>Getting your data…</p>
          </>
        ) : (
          <div className={`card ${styles.card}`}>
            <p>
              {status.phase === 'offline'
                ? "You're offline, so your data couldn't be loaded yet."
                : status.phase === 'signedOut'
                  ? 'Your sign-in could not be confirmed.'
                  : `Couldn't sync: ${status.error ?? 'unknown error'}`}
            </p>
            <div className={styles.buttons}>
              <button type="button" className="btn btn-primary btn-block" onClick={() => void syncNow()}>
                Try again
              </button>
              {status.phase === 'signedOut' ? (
                <button type="button" className="btn btn-ghost btn-block" onClick={() => void signOut()}>
                  Back to sign in
                </button>
              ) : (
                <button type="button" className="btn btn-ghost btn-block" onClick={onSkip}>
                  Continue offline
                </button>
              )}
            </div>
            {status.phase !== 'signedOut' && (
              <p className={styles.muted}>If you continue, anything you log syncs once you're back online.</p>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

/** Shown by a build without Supabase settings (VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY). */
function SetupScreen() {
  return (
    <main className={styles.screen}>
      <div className={styles.panel}>
        <Brand subtitle="Accounts aren't set up for this build" />
        <div className={`card ${styles.card}`}>
          <p>This copy of the app was built without its Supabase settings, so it can't sign anyone in.</p>
          <p className={styles.muted}>
            For the developer: follow SUPABASE.md, then put these in <code>.env.local</code> (local) or the GitHub
            repository variables (deployed) and rebuild.
          </p>
          <div className={styles.code}>
            {'VITE_SUPABASE_URL=https://….supabase.co\nVITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_…'}
          </div>
        </div>
      </div>
    </main>
  );
}
