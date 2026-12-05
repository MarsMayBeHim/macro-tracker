import { Switch } from '../../components/fields';
import { useSettings } from '../../db/SettingsContext';
import { updateSettings } from '../../db/settingsRepo';
import type { CarryOverMode, CarryOverResult } from '../../domain/carryOver';
import { fmt } from '../../domain/numbers';
import { MACRO_LABELS, MACRO_UNITS, visibleMacroKeys } from '../../domain/validation';
import { computeProgress, GOAL_KIND } from '../../domain/progress';
import type { Goals, Macros } from '../../domain/types';
import { CalorieRing } from './CalorieRing';
import { MacroBar } from './MacroBar';
import styles from './Dashboard.module.css';

interface Props {
  totals: Macros;
  goals: Goals;
  proteinOnly: boolean;
  /** Carry-over result for this day; null when carry-over is off. */
  carry: CarryOverResult | null;
}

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
      return k === 'calories' ? `${sign}${amount} cal` : `${sign}${amount} ${MACRO_UNITS[k]} ${MACRO_LABELS[k].toLowerCase()}`;
    });
  return parts.length > 0 ? `${parts.join(' · ')} from yesterday` : 'Nothing to carry from yesterday';
}

export function Dashboard({ totals, goals: baseGoals, proteinOnly, carry }: Props) {
  const { trackFiberSugar, carryOver, carryOverMode } = useSettings();
  const goals = carry?.goals ?? baseGoals;
  const keys = visibleMacroKeys({ proteinOnly, fiberSugar: trackFiberSugar });
  const cal = computeProgress(totals.calories, goals.calories, GOAL_KIND.calories);
  const over = cal.status === 'over';
  const remaining = Math.round(Math.abs(cal.remaining)).toLocaleString();

  return (
    <section className={`card ${styles.dashboard}`} aria-label="Daily summary">
      <div className={styles.top}>
        <CalorieRing progress={cal} />
        <div className={styles.summary}>
          <span className={styles.summaryLabel}>{over ? 'Over goal by' : 'Remaining'}</span>
          <span className={`${styles.remaining} num`} data-over={over || undefined}>
            {remaining}
            <span className={styles.unit}> cal</span>
          </span>
          <span className={`${styles.summaryMeta} num`}>
            {Math.round(cal.eaten).toLocaleString()} eaten · {goals.calories.toLocaleString()} goal
          </span>
        </div>
      </div>
      <div className={styles.macros}>
        <MacroBar label="Protein" color="var(--protein)" progress={computeProgress(totals.protein, goals.protein, GOAL_KIND.protein)} />
        {!proteinOnly && (
          <>
            <MacroBar label="Carbs" color="var(--carbs)" progress={computeProgress(totals.carbs, goals.carbs, GOAL_KIND.carbs)} />
            <MacroBar label="Fat" color="var(--fat)" progress={computeProgress(totals.fat, goals.fat, GOAL_KIND.fat)} />
            {trackFiberSugar && (
              <>
                <MacroBar
                  label="Fiber"
                  color="var(--fiber)"
                  progress={computeProgress(totals.fiber ?? 0, goals.fiber ?? 0, GOAL_KIND.fiber)}
                />
                <MacroBar
                  label="Sugar"
                  color="var(--sugar)"
                  progress={computeProgress(totals.sugar ?? 0, goals.sugar ?? 0, GOAL_KIND.sugar)}
                />
              </>
            )}
          </>
        )}
      </div>
      <div className={styles.carry}>
        <Switch
          label="Carry over"
          description={carryOver && carry ? carriedText(carry, keys) : CARRY_HINT[carryOverMode]}
          checked={carryOver}
          onChange={(on) => void updateSettings({ carryOver: on })}
        />
      </div>
    </section>
  );
}
