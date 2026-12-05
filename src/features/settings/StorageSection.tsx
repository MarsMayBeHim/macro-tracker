import { useEffect, useState } from 'react';
import { getPersistState, getStorageUsage, requestPersistence, type PersistState } from '../../db/storage';
import styles from './SettingsPage.module.css';

const LABELS: Record<PersistState, string> = {
  granted: 'Persistent ✓',
  denied: 'Not persistent yet',
  unsupported: 'Not supported here',
};

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export function StorageSection() {
  const [state, setState] = useState<PersistState | null>(null);
  const [usage, setUsage] = useState<number | null>(null);

  useEffect(() => {
    void getPersistState().then(setState);
    void getStorageUsage().then(setUsage);
  }, []);

  return (
    <section className={`card ${styles.section}`} aria-labelledby="storage-heading">
      <h2 id="storage-heading" className="section-title">
        Storage
      </h2>
      <dl className={styles.facts}>
        <div>
          <dt>Storage</dt>
          <dd data-state={state ?? undefined} className={styles.persist}>
            {state ? LABELS[state] : '…'}
          </dd>
        </div>
        {usage !== null && (
          <div>
            <dt>Used</dt>
            <dd className="num">{formatBytes(usage)}</dd>
          </div>
        )}
      </dl>
      {state === 'denied' && (
        <>
          <p className={styles.text}>
            When the device runs low on space, the browser may clear this device's copy of your data. Installing the
            app to your Home Screen usually prevents this. Synced data is safe in your account either way.
          </p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => void requestPersistence().then(setState)}
          >
            Ask again for persistent storage
          </button>
        </>
      )}
      {state === 'granted' && (
        <p className={styles.text}>The browser won't clear this device's copy of your data, including changes that haven't synced yet.</p>
      )}
    </section>
  );
}
