import { useState } from 'react';
import { Sheet } from '../components/Sheet';
import { useSettings } from '../db/SettingsContext';
import { updateSettings } from '../db/settingsRepo';
import type { Profile } from '../domain/goalCalculator';
import type { Goals } from '../domain/types';
import { GoalsForm } from '../features/settings/GoalsForm';
import { ProfileForm } from '../features/settings/ProfileForm';
import styles from './WelcomeDialog.module.css';

type Step = { name: 'profile'; draft?: Profile | null } | { name: 'goals'; profile: Profile | null; suggested: Goals | null };

/**
 * First-run flow: 1) body stats → suggested goals, 2) review/edit the goals and save.
 * Both steps can be skipped; shown until answered once.
 */
export function WelcomeDialog() {
  const settings = useSettings();
  const [step, setStep] = useState<Step>({ name: 'profile' });
  if (settings.onboarded) return null;

  const finish = (patch: Parameters<typeof updateSettings>[0] = {}) => void updateSettings({ ...patch, onboarded: true });

  return (
    <Sheet open title={step.name === 'profile' ? 'Welcome to Macro Tracker 👋' : 'Your daily goals'} onClose={() => finish()} hideClose>
      {step.name === 'profile' ? (
        <>
          <p className={styles.intro}>
            Tell me a bit about you and I'll suggest daily goals. They're saved to your account, so they follow you to any device.
          </p>
          <ProfileForm
            initial={step.draft ?? settings.profile}
            submitLabel="Next"
            onSubmit={(profile, calc) => setStep({ name: 'goals', profile, suggested: calc.goals })}
            secondary={
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setStep({ name: 'goals', profile: null, suggested: null })}
              >
                Skip, I'll enter goals
              </button>
            }
          />
        </>
      ) : (
        <>
          <p className={styles.intro}>
            {step.suggested
              ? "Here's a suggested starting point. Change any number you like, then save. You can recalculate or edit these any time in Settings."
              : 'Enter your own targets, or keep these defaults. You can change them any time in Settings.'}
          </p>
          <GoalsForm
            initial={step.suggested ?? settings.goals}
            proteinOnly={false}
            submitLabel="Save my goals"
            onSubmit={(goals) => finish({ goals, ...(step.profile ? { profile: step.profile } : {}) })}
            secondary={
              <button type="button" className="btn btn-ghost" onClick={() => setStep({ name: 'profile', draft: step.profile })}>
                Back
              </button>
            }
          />
        </>
      )}
    </Sheet>
  );
}
