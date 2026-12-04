import { useRef, useState } from 'react';
import { useToast } from '../../components/Toast';
import { applyImport, exportBackup } from '../../db/backupRepo';
import { updateSettings } from '../../db/settingsRepo';
import { useBackupStatus } from '../../db/useBackupStatus';
import { backupFilename, parseBackupText, type BackupFile } from '../../domain/backup';
import { ImportSheet } from './ImportSheet';
import { saveFile } from './fileTransfer';
import styles from './SettingsPage.module.css';

function describeLastBackup(daysSince: number | null): string {
  if (daysSince === null) return 'Never';
  if (daysSince === 0) return 'Today';
  if (daysSince === 1) return 'Yesterday';
  return `${daysSince} days ago`;
}

export function BackupSection() {
  const toast = useToast();
  const status = useBackupStatus();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ backup: BackupFile; fileName: string } | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);

  const handleExport = async () => {
    setBusy(true);
    try {
      const now = new Date();
      const backup = await exportBackup(undefined, now);
      const file = new File([JSON.stringify(backup, null, 2)], backupFilename(now), { type: 'application/json' });
      const result = await saveFile(file);
      if (result === 'saved') {
        await updateSettings({ lastBackupDate: now.toISOString() });
        toast({ message: 'Backup exported', duration: 3000 });
      }
    } catch (err) {
      console.error(err);
      toast({ message: "Export failed. Please try again." });
    } finally {
      setBusy(false);
    }
  };

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setImportErrors([]);
    const result = parseBackupText(await file.text());
    if (!result.ok) setImportErrors(result.errors);
    else setPending({ backup: result.backup, fileName: file.name });
  };

  return (
    <section className={`card ${styles.section}`} aria-labelledby="backup-heading">
      <h2 id="backup-heading" className="section-title">
        Backup
      </h2>
      <p className={styles.text}>
        Your data lives only on this device. Export a backup now and then (save it to Files, iCloud Drive or Google
        Drive) so you can restore it if you switch phones or clear your browser.
      </p>

      {status.due && (
        <div className={styles.reminder} role="note">
          {status.daysSince === null
            ? "You haven't exported a backup yet. It only takes a second."
            : `It's been ${status.daysSince} days since your last backup.`}
        </div>
      )}

      <dl className={styles.facts}>
        <div>
          <dt>Last backup</dt>
          <dd>{describeLastBackup(status.daysSince)}</dd>
        </div>
        <div>
          <dt>On this device</dt>
          <dd className="num">
            {status.entryCount.toLocaleString()} {status.entryCount === 1 ? 'entry' : 'entries'} ·{' '}
            {status.foodCount.toLocaleString()} saved {status.foodCount === 1 ? 'food' : 'foods'}
          </dd>
        </div>
      </dl>

      <div className={styles.buttonRow}>
        <button type="button" className="btn btn-primary" onClick={() => void handleExport()} disabled={busy}>
          Export backup
        </button>
        <button type="button" className="btn btn-outline" onClick={() => fileInput.current?.click()}>
          Import…
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="visually-hidden"
          tabIndex={-1}
          aria-hidden="true"
          onChange={(e) => {
            void handleFile(e.target.files?.[0]);
            e.target.value = ''; // allow picking the same file again
          }}
        />
      </div>

      {importErrors.length > 0 && (
        <div className={styles.errorBox} role="alert">
          <strong>That backup can't be imported:</strong>
          <ul>
            {importErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      <ImportSheet
        pending={pending}
        onClose={() => setPending(null)}
        onConfirm={async (mode) => {
          if (!pending) return;
          setPending(null);
          try {
            const plan = await applyImport(pending.backup, mode);
            toast({
              message:
                mode === 'replace'
                  ? `Restored ${plan.entriesToAdd.length} entries and ${plan.foodsToAdd.length} saved foods`
                  : `Added ${plan.entriesToAdd.length} entries and ${plan.foodsToAdd.length} saved foods`,
            });
          } catch (err) {
            console.error(err);
            toast({ message: 'Import failed. Nothing was changed.' });
          }
        }}
      />
    </section>
  );
}
