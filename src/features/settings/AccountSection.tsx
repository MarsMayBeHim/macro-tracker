import { useEffect, useState } from 'react';
import { useAccount } from '../../account/AccountContext';
import { ReauthSheet } from '../../account/ReauthSheet';
import { Sheet } from '../../components/Sheet';
import type { SyncStatus } from '../../sync/syncController';
import styles from './SettingsPage.module.css';

function timeAgo(iso: string | null, now: number): string {
  if (!iso) return 'Not yet';
  const sec = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (sec < 45) return 'Just now';
  const min = Math.round(sec / 60);
  if (min < 60) return `${min} min ago`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const changes = (n: number) => `${n.toLocaleString()} ${n === 1 ? 'change' : 'changes'}`;

function statusLine(s: SyncStatus): { text: string; tone: 'ok' | 'muted' | 'warn' } {
  switch (s.phase) {
    case 'syncing':
      return { text: 'Syncing…', tone: 'muted' };
    case 'offline':
      return {
        text: s.pending ? `Offline · ${changes(s.pending)} will sync when you're back online` : 'Offline',
        tone: 'muted',
      };
    case 'error':
      return { text: `Couldn't sync: ${s.error ?? 'unknown error'}. Retrying automatically.`, tone: 'warn' };
    case 'signedOut':
      return { text: 'Sign in again to resume syncing. Your data is safe on this device.', tone: 'warn' };
    default:
      return s.pending ? { text: `${changes(s.pending)} waiting to sync`, tone: 'muted' } : { text: 'Up to date ✓', tone: 'ok' };
  }
}

export function AccountSection() {
  const { account, status, syncNow, signOut } = useAccount();
  const [confirming, setConfirming] = useState(false);
  const [reauth, setReauth] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  // Keep "x min ago" fresh while Settings is open.
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(t);
  }, []);
  useEffect(() => setNow(Date.now()), [status.lastSyncedAt]);

  if (!account) return null;
  const line = statusLine(status);

  return (
    <section className={`card ${styles.section}`} aria-labelledby="account-heading">
      <h2 id="account-heading" className="section-title">
        Account
      </h2>
      <dl className={styles.facts}>
        <div>
          <dt>Signed in as</dt>
          <dd className={styles.email}>{account.email || 'Unknown email'}</dd>
        </div>
        <div>
          <dt>Last synced</dt>
          <dd>{timeAgo(status.lastSyncedAt ?? account.lastSyncedAt, now)}</dd>
        </div>
      </dl>
      <p className={styles.syncLine} data-tone={line.tone} role="status">
        {line.text}
      </p>
      <div className={styles.buttonRow}>
        {status.phase === 'signedOut' ? (
          <button type="button" className="btn btn-primary" onClick={() => setReauth(true)}>
            Sign in again
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-outline"
            disabled={status.phase === 'syncing'}
            onClick={() => void syncNow()}
          >
            Sync now
          </button>
        )}
        <button type="button" className="btn btn-ghost" onClick={() => setConfirming(true)}>
          Sign out…
        </button>
      </div>

      <ReauthSheet open={reauth} onClose={() => setReauth(false)} />

      <Sheet open={confirming} title="Sign out?" onClose={() => setConfirming(false)}>
        <div className={styles.importBody}>
          {status.pending > 0 ? (
            <div className={styles.warnBox}>
              <strong>{changes(status.pending)} haven't synced yet</strong> and will be lost if you sign out now.
              {status.phase === 'signedOut'
                ? ' Sign in again first to save them.'
                : status.phase === 'offline'
                  ? ' Connect to the internet and sync first to save them.'
                  : ' Tap Sync now first to save them.'}
            </div>
          ) : (
            <p className={styles.text}>
              Your data stays in your account. This device's copy is removed; sign in again any time to get it back.
            </p>
          )}
          <div className={styles.buttonRow}>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)}>
              Cancel
            </button>
            <button
              type="button"
              className={status.pending > 0 ? 'btn btn-danger' : 'btn btn-primary'}
              disabled={signingOut}
              onClick={async () => {
                setSigningOut(true);
                try {
                  await signOut();
                } finally {
                  setSigningOut(false);
                }
              }}
            >
              {signingOut ? 'Signing out…' : status.pending > 0 ? 'Sign out anyway' : 'Sign out'}
            </button>
          </div>
        </div>
      </Sheet>
    </section>
  );
}
