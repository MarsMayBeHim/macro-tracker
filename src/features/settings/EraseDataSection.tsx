import { useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { eraseAllData } from '../../db/settingsRepo';
import { useBackupStatus } from '../../db/useBackupStatus';
import styles from './SettingsPage.module.css';

const plural = (n: number, one: string, many: string) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export function EraseDataSection() {
  const toast = useToast();
  const { entryCount, foodCount } = useBackupStatus();
  const [confirming, setConfirming] = useState(false);

  return (
    <section className={`card ${styles.section}`} aria-labelledby="erase-heading">
      <h2 id="erase-heading" className="section-title">
        Danger zone
      </h2>
      <p className={styles.text}>Remove all entries, saved foods and settings from your account, on every device.</p>
      <button type="button" className="btn btn-danger" onClick={() => setConfirming(true)}>
        Erase all data…
      </button>

      <Sheet open={confirming} title="Erase all data?" onClose={() => setConfirming(false)}>
        <div className={styles.importBody}>
          <div className={styles.warnBox}>
            This permanently deletes <strong>{plural(entryCount, 'entry', 'entries')}</strong> and{' '}
            <strong>{plural(foodCount, 'saved food', 'saved foods')}</strong>, and resets your goals and settings, in your account and on all your
            devices. It can't be undone. Export a backup first if you might want this data again.
          </div>
          <div className={styles.buttonRow}>
            <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)}>
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={async () => {
                setConfirming(false);
                await eraseAllData();
                toast({ message: 'All data erased', duration: 3000 });
              }}
            >
              Erase everything
            </button>
          </div>
        </div>
      </Sheet>
    </section>
  );
}
