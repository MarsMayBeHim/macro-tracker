import { useEffect, useState } from 'react';
import { SegmentedControl } from '../../components/fields';
import { Sheet } from '../../components/Sheet';
import { previewImport } from '../../db/backupRepo';
import type { BackupFile, ImportMode, ImportPlan } from '../../domain/backup';
import styles from './SettingsPage.module.css';

interface Props {
  pending: { backup: BackupFile; fileName: string } | null;
  onClose: () => void;
  onConfirm: (mode: ImportMode) => void;
}

const MODE_OPTIONS = [
  { value: 'merge', label: 'Merge' },
  { value: 'replace', label: 'Replace' },
] as const;

const plural = (n: number, one: string, many = `${one}s`) => `${n.toLocaleString()} ${n === 1 ? one : many}`;

export function ImportSheet({ pending, onClose, onConfirm }: Props) {
  return (
    <Sheet open={pending !== null} title="Import backup" onClose={onClose}>
      {pending && <ImportBody key={pending.fileName + pending.backup.exportedAt} {...pending} onConfirm={onConfirm} onClose={onClose} />}
    </Sheet>
  );
}

function ImportBody({ backup, fileName, onConfirm, onClose }: { backup: BackupFile; fileName: string } & Omit<Props, 'pending'>) {
  const [mode, setMode] = useState<ImportMode>('merge');
  const [plan, setPlan] = useState<ImportPlan | null>(null);

  useEffect(() => {
    let alive = true;
    void previewImport(backup, mode).then((p) => alive && setPlan(p));
    return () => {
      alive = false;
    };
  }, [backup, mode]);

  const exported = backup.exportedAt ? new Date(backup.exportedAt) : null;

  return (
    <div className={styles.importBody}>
      <p className={styles.text}>
        <strong>{fileName}</strong>
        <br />
        {exported && !Number.isNaN(exported.getTime()) && <>Exported {exported.toLocaleString()} · </>}
        {plural(backup.entries.length, 'entry', 'entries')}, {plural(backup.savedFoods.length, 'saved food')}
      </p>

      <SegmentedControl label="How should it be imported?" options={MODE_OPTIONS} value={mode} onChange={setMode} />

      {plan && (
        <div className={mode === 'replace' ? styles.warnBox : styles.infoBox} aria-live="polite">
          {mode === 'merge' ? (
            <>
              Adds <strong>{plural(plan.entriesToAdd.length, 'entry', 'entries')}</strong> and{' '}
              <strong>{plural(plan.foodsToAdd.length, 'saved food')}</strong> that aren't on this device yet.
              {(plan.entriesSkipped > 0 || plan.foodsSkipped > 0) &&
                ` ${plan.entriesSkipped + plan.foodsSkipped} already here will be kept as they are.`}{' '}
              Your goals and settings stay the same.
            </>
          ) : (
            <>
              <strong>Deletes everything on this device</strong> ({plural(plan.entriesRemoved, 'entry', 'entries')},{' '}
              {plural(plan.foodsRemoved, 'saved food')}) and replaces it with the backup, including goals and settings.
              This can't be undone.
            </>
          )}
        </div>
      )}

      <div className={styles.buttonRow}>
        <button type="button" className="btn btn-ghost" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className={`btn ${mode === 'replace' ? 'btn-danger' : 'btn-primary'}`}
          disabled={!plan}
          onClick={() => onConfirm(mode)}
        >
          {mode === 'replace' ? 'Replace all data' : 'Merge backup'}
        </button>
      </div>
    </div>
  );
}
