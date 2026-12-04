import { computeProgress, GOAL_KIND } from '../../domain/progress';
import type { Goals, Macros } from '../../domain/types';
import { CalorieRing } from './CalorieRing';
import { MacroBar } from './MacroBar';
import styles from './Dashboard.module.css';

interface Props {
  totals: Macros;
  goals: Goals;
  proteinOnly: boolean;
}

export function Dashboard({ totals, goals, proteinOnly }: Props) {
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
          </>
        )}
      </div>
    </section>
  );
}
