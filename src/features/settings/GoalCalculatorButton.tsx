import { useState } from 'react';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { updateSettings } from '../../db/settingsRepo';
import type { Profile } from '../../domain/goalCalculator';
import { ProfileForm } from './ProfileForm';
import styles from './SettingsPage.module.css';

function summary(p: Profile): string {
  if (p.units === 'metric') return `${Math.round(p.heightCm)} cm · ${p.weightKg} kg`;
  const totalIn = Math.round(p.heightCm / 2.54);
  return `${Math.floor(totalIn / 12)}′${totalIn % 12}″ · ${Math.round(p.weightKg / 0.45359237)} lb`;
}

/** Opens the calculator; applying it overwrites the goals, which stay editable in the goals form. */
export function GoalCalculatorButton({ profile }: { profile: Profile | null }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className={styles.calcRow}>
        <div>
          <div className={styles.calcTitle}>{profile ? 'Your profile' : 'Not sure what to aim for?'}</div>
          <div className="field-hint">
            {profile ? `${summary(profile)}. Recalculate when your weight changes.` : 'Estimate goals from your height and weight.'}
          </div>
        </div>
        <button type="button" className="btn btn-outline" onClick={() => setOpen(true)}>
          {profile ? 'Recalculate' : 'Calculate'}
        </button>
      </div>

      <Sheet open={open} title="Calculate my goals" onClose={() => setOpen(false)}>
        <ProfileForm
          initial={profile}
          submitLabel="Use these goals"
          onSubmit={async (newProfile, calc) => {
            setOpen(false);
            await updateSettings({ profile: newProfile, goals: calc.goals });
            toast({ message: 'Goals updated. Edit any value and tap Save to fine-tune.', duration: 4000 });
          }}
        />
      </Sheet>
    </>
  );
}
