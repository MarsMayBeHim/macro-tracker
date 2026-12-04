import { Sheet } from '../components/Sheet';
import { useSettings } from '../db/SettingsContext';
import { updateSettings } from '../db/settingsRepo';
import { GoalsForm } from '../features/settings/GoalsForm';
import styles from './WelcomeDialog.module.css';

/** First-run prompt: pick goals or keep the defaults. Shown until answered once. */
export function WelcomeDialog() {
  const settings = useSettings();
  if (settings.onboarded) return null;

  return (
    <Sheet open title="Welcome to Macro Tracker 👋" onClose={() => void updateSettings({ onboarded: true })} hideClose>
      <p className={styles.intro}>
        Set your daily targets to get started. Everything stays on this device; no account needed. You can change
        these any time in Settings.
      </p>
      <GoalsForm
        initial={settings.goals}
        proteinOnly={false}
        submitLabel="Save my goals"
        onSubmit={(goals) => updateSettings({ goals, onboarded: true })}
        secondary={
          <button type="button" className="btn btn-ghost" onClick={() => void updateSettings({ onboarded: true })}>
            Use defaults
          </button>
        }
      />
    </Sheet>
  );
}
