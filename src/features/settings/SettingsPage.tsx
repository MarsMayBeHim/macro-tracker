import { SegmentedControl, Switch } from '../../components/fields';
import { useToast } from '../../components/Toast';
import { useSettings } from '../../db/SettingsContext';
import { updateSettings } from '../../db/settingsRepo';
import type { CarryOverMode } from '../../domain/carryOver';
import type { ThemePref } from '../../domain/types';
import { AccountSection } from './AccountSection';
import { BackupSection } from './BackupSection';
import { GoalCalculatorButton } from './GoalCalculatorButton';
import { GoalsForm } from './GoalsForm';
import { EraseDataSection } from './EraseDataSection';
import { StorageSection } from './StorageSection';
import { WaterSettings } from './WaterSettings';
import styles from './SettingsPage.module.css';

const THEME_OPTIONS = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: ThemePref; label: string }[];

const CARRY_OPTIONS = [
  { value: 'both', label: 'Both ways' },
  { value: 'under', label: 'Leftovers' },
  { value: 'over', label: 'Overage' },
] as const satisfies readonly { value: CarryOverMode; label: string }[];

const CARRY_EXPLAIN: Record<CarryOverMode, string> = {
  both: 'Under a goal, the rest is added to the next day; over it, the extra comes off the next day.',
  under: "Only what you don't use is added to the next day. Going over doesn't lower the next day.",
  over: "Only going over moves: the extra comes off the next day. Leftovers aren't added.",
};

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
      </section>

      <section className={`card ${styles.section}`} aria-labelledby="water-heading">
        <h2 id="water-heading" className="section-title">
          Water
        </h2>
        <WaterSettings
          // Re-mount when the stored goal or unit changes, so the field shows it in the right unit.
          key={`${settings.waterGoal}-${settings.waterUnit}`}
          goal={settings.waterGoal}
          unit={settings.waterUnit}
        />
      </section>

      <section className={`card ${styles.section}`} aria-labelledby="tracking-heading">
        <h2 id="tracking-heading" className="section-title">
          Tracking
        </h2>
        <div className={styles.list}>
          <Switch
            label="Protein-only mode"
            description="Track just calories and protein; hides everything else."
            checked={settings.proteinOnlyMode}
            onChange={(proteinOnlyMode) => void updateSettings({ proteinOnlyMode })}
          />
          <Switch
            label="Track fiber and sugar"
            description="Adds fiber and sugar to entries, goals and the daily summary."
            checked={settings.trackFiberSugar}
            onChange={(trackFiberSugar) => void updateSettings({ trackFiberSugar })}
          />
          <div className={styles.carryMode}>
            <SegmentedControl
              label="Carry over to the next day"
              options={CARRY_OPTIONS}
              value={settings.carryOverMode}
              onChange={(carryOverMode) => void updateSettings({ carryOverMode })}
            />
            <p className="field-hint">
              {CARRY_EXPLAIN[settings.carryOverMode]} Turn it on or off with the Carry over switch on Today
              {settings.carryOver ? ' (on now).' : ' (off now).'}
            </p>
          </div>
        </div>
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
