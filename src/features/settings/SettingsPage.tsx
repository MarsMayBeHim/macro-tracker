import { SegmentedControl, Switch } from '../../components/fields';
import { useToast } from '../../components/Toast';
import { useSettings } from '../../db/SettingsContext';
import { updateSettings } from '../../db/settingsRepo';
import type { ThemePref } from '../../domain/types';
import { AccountSection } from './AccountSection';
import { BackupSection } from './BackupSection';
import { GoalCalculatorButton } from './GoalCalculatorButton';
import { GoalsForm } from './GoalsForm';
import { EraseDataSection } from './EraseDataSection';
import { StorageSection } from './StorageSection';
import styles from './SettingsPage.module.css';

const THEME_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: ThemePref; label: string }[];

export default function SettingsPage() {
  const settings = useSettings();
  const toast = useToast();

  return (
    <div className={styles.page}>
      <h1 className={styles.heading}>Settings</h1>

      <AccountSection />

      <section className={`card ${styles.section}`} aria-labelledby="goals-heading">
        <h2 id="goals-heading" className="section-title">
          Daily goals
        </h2>
        <GoalCalculatorButton profile={settings.profile} />
        <GoalsForm
          // Re-mount when stored goals change elsewhere (e.g. backup import).
          key={JSON.stringify(settings.goals)}
          initial={settings.goals}
          proteinOnly={settings.proteinOnlyMode}
          submitLabel="Save goals"
          onSubmit={async (goals) => {
            await updateSettings({ goals });
            toast({ message: 'Goals saved', duration: 2500 });
          }}
        />
        <Switch
          label="Protein-only mode"
          description="Track just calories and protein; hides carbs and fat."
          checked={settings.proteinOnlyMode}
          onChange={(proteinOnlyMode) => void updateSettings({ proteinOnlyMode })}
        />
      </section>

      <section className={`card ${styles.section}`} aria-labelledby="appearance-heading">
        <h2 id="appearance-heading" className="section-title">
          Appearance
        </h2>
        <SegmentedControl
          label="Theme"
          options={THEME_OPTIONS}
          value={settings.theme}
          onChange={(theme) => void updateSettings({ theme })}
        />
      </section>

      <BackupSection />
      <StorageSection />
      <EraseDataSection />

      <p className={styles.about}>
        Macro Tracker v{__APP_VERSION__} · Works offline · Synced to your account · No ads, no tracking.
      </p>
    </div>
  );
}
