import { useMemo, useState } from 'react';
import { Switch } from '../../components/fields';
import { FlameIcon, TrendDownIcon, TrendUpIcon } from '../../components/icons';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { useSettings } from '../../db/SettingsContext';
import { updateSettings } from '../../db/settingsRepo';
import type { CarryOverMode, CarryOverResult } from '../../domain/carryOver';
import { balanceLabel, energyBalance, maintenanceCalories, type EnergyBalance } from '../../domain/energy';
import { fmt } from '../../domain/numbers';
import { MACRO_LABELS, MACRO_UNITS, visibleMacroKeys } from '../../domain/validation';
import { computeProgress, GOAL_KIND } from '../../domain/progress';
import type { Goals, Macros } from '../../domain/types';
import { ProfileForm } from '../settings/ProfileForm';
import { CalorieRing } from './CalorieRing';
import { MacroBar } from './MacroBar';
import styles from './Dashboard.module.css';

interface Props {
  totals: Macros;
  goals: Goals;
  proteinOnly: boolean;
  /** Carry-over result for this day; null when carry-over is off. */
  carry: CarryOverResult | null;
  /** Today is still in progress, so its deficit reads "so far". */
  isToday: boolean;
}

const COLORS = {
  protein: 'var(--protein)',
  carbs: 'var(--carbs)',
  fat: 'var(--fat)',
  fiber: 'var(--fiber)',
  sugar: 'var(--sugar)',
} as const;

const CARRY_HINT: Record<CarryOverMode, string> = {
  both: "Move yesterday's leftovers and overages onto today's goals",
  under: "Add yesterday's leftovers to today's goals",
  over: "Take yesterday's overage off today's goals",
};

/** e.g. "+400 cal · −12 g protein from yesterday". */
function carriedText(carry: CarryOverResult, keys: readonly (keyof CarryOverResult['carried'])[]): string {
  const parts = keys
    .filter((k) => carry.carried[k] !== 0)
    .map((k) => {
      const v = carry.carried[k];
      const sign = v > 0 ? '+' : '−';
      const amount = k === 'calories' ? Math.abs(v).toLocaleString() : fmt(Math.abs(v));
      return k === 'calories'
        ? `${sign}${amount} cal`
        : `${sign}${amount} ${MACRO_UNITS[k]} ${MACRO_LABELS[k].toLowerCase()}`;
    });
  if (parts.length === 0) return 'Nothing to carry from yesterday';
  const shown = parts.slice(0, 2).join(' · ');
  return parts.length > 2 ? `${shown} and ${parts.length - 2} more from yesterday` : `${shown} from yesterday`;
}

function BalanceLine({ balance, isToday }: { balance: EnergyBalance; isToday: boolean }) {
  const Icon = balance.kind === 'surplus' ? TrendUpIcon : balance.kind === 'deficit' ? TrendDownIcon : FlameIcon;
  return (
    <p className={styles.balance} data-kind={balance.kind}>
      <span className={styles.balanceIcon} aria-hidden="true">
        <Icon size={18} />
      </span>
      <span>
        <strong className="num">{balanceLabel(balance)}</strong>
        {isToday && balance.kind !== 'even' ? ' so far' : ''}
      </span>
    </p>
  );
}

export function Dashboard({ totals, goals: baseGoals, proteinOnly, carry, isToday }: Props) {
  const { trackFiberSugar, carryOver, carryOverMode, profile } = useSettings();
  const toast = useToast();
  const [setupOpen, setSetupOpen] = useState(false);
  const maintenance = useMemo(() => maintenanceCalories(profile), [profile]);

  const goals = carry?.goals ?? baseGoals;
  const keys = visibleMacroKeys({ proteinOnly, fiberSugar: trackFiberSugar });
  const macroKeys = keys.filter((k) => k !== 'calories');
  const cal = computeProgress(totals.calories, goals.calories, GOAL_KIND.calories);
  const balance = maintenance !== null ? energyBalance(totals.calories, maintenance) : null;

  return (
    <section className={`card ${styles.dashboard}`} aria-label="Daily summary">
      <div className={styles.top}>
        <CalorieRing progress={cal} />
        <dl className={styles.stats}>
          <div className={styles.stat}>
            <dt>Goal</dt>
            <dd className="num">{goals.calories.toLocaleString()}</dd>
          </div>
          <div className={styles.stat}>
            <dt>Eaten</dt>
            <dd className="num">{Math.round(totals.calories).toLocaleString()}</dd>
          </div>
          <div className={styles.stat}>
            <dt>Maintenance</dt>
            <dd className="num">
              {maintenance !== null ? (
                <span title="Estimated from your profile (Mifflin-St Jeor × activity)">
                  ≈ {maintenance.toLocaleString()}
                </span>
              ) : (
                <button type="button" className={styles.link} onClick={() => setSetupOpen(true)}>
                  Set up
                </button>
              )}
            </dd>
          </div>
        </dl>
      </div>

      {balance ? (
        <BalanceLine balance={balance} isToday={isToday} />
      ) : (
        <div className={styles.balance} data-kind="setup">
          <span className={styles.balanceIcon} aria-hidden="true">
            <FlameIcon size={18} />
          </span>
          <span className={styles.setupText}>Add your height, weight and activity to see your deficit.</span>
          <button type="button" className={`btn btn-outline ${styles.setupBtn}`} onClick={() => setSetupOpen(true)}>
            Set up
          </button>
        </div>
      )}

      {macroKeys.length > 0 && (
        <div className={styles.macros}>
          {macroKeys.map((k, i) => (
            <MacroBar
              key={k}
              label={MACRO_LABELS[k]}
              color={COLORS[k]}
              progress={computeProgress(totals[k] ?? 0, goals[k] ?? 0, GOAL_KIND[k])}
              // 6-column grid: one tile fills it, three share a row, the last two of five share the second row.
              span={macroKeys.length === 1 ? 6 : macroKeys.length === 5 && i >= 3 ? 3 : 2}
            />
          ))}
        </div>
      )}

      <div className={styles.carry}>
        <Switch
          label="Carry over"
          description={carryOver && carry ? carriedText(carry, keys) : CARRY_HINT[carryOverMode]}
          checked={carryOver}
          onChange={(on) => void updateSettings({ carryOver: on })}
        />
      </div>

      <Sheet open={setupOpen} title="Your maintenance" onClose={() => setSetupOpen(false)}>
        {setupOpen && (
          <ProfileForm
            initial={profile}
            submitLabel="Use these goals"
            onSaveStatsOnly={async (newProfile) => {
              setSetupOpen(false);
              await updateSettings({ profile: newProfile });
              toast({ message: 'Saved. Your goals are unchanged.', duration: 3000 });
            }}
            onSubmit={async (newProfile, calc) => {
              setSetupOpen(false);
              await updateSettings({ profile: newProfile, goals: calc.goals });
              toast({ message: 'Goals updated. Fine-tune them in Settings.', duration: 3500 });
            }}
          />
        )}
      </Sheet>
    </section>
  );
}
