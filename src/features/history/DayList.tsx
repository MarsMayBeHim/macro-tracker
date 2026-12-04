import { useState } from 'react';
import { CheckIcon, ChevronRight } from '../../components/icons';
import { formatDayLabel } from '../../domain/dates';
import { fmt } from '../../domain/numbers';
import { computeProgress, GOAL_KIND } from '../../domain/progress';
import type { DayTotal } from '../../domain/totals';
import type { Goals } from '../../domain/types';
import styles from './History.module.css';

const PAGE = 30;

interface Props {
  days: DayTotal[];
  goals: Goals;
  today: string;
  onOpenDay: (date: string) => void;
}

/** Every logged day, newest first, with totals vs. current goals. Doubles as the charts' table view. */
export function DayList({ days, goals, today, onOpenDay }: Props) {
  const [limit, setLimit] = useState(PAGE);

  return (
    <section aria-labelledby="days-heading" className={styles.daysSection}>
      <h2 id="days-heading" className="section-title">
        Logged days
      </h2>
      <ul className={`card ${styles.days}`}>
        {days.slice(0, limit).map((day) => {
          const cal = computeProgress(day.calories, goals.calories, GOAL_KIND.calories);
          const protein = computeProgress(day.protein, goals.protein, GOAL_KIND.protein);
          return (
            <li key={day.date}>
              <button type="button" className={styles.day} onClick={() => onOpenDay(day.date)}>
                <span className={styles.dayDate}>
                  {formatDayLabel(day.date, today)}
                  <span className={styles.dayCount}>
                    {day.entryCount} {day.entryCount === 1 ? 'entry' : 'entries'}
                  </span>
                </span>
                <span className={`${styles.dayStat} num`} data-status={cal.status}>
                  <span className={styles.statusDot} aria-hidden="true" />
                  {Math.round(day.calories).toLocaleString()}
                  <span className={styles.dayUnit}> cal</span>
                  {cal.status === 'over' && <span className="visually-hidden"> (over goal)</span>}
                </span>
                <span className={`${styles.dayStat} num`} data-status={protein.status}>
                  {protein.status === 'hit' ? (
                    <CheckIcon size={14} strokeWidth={3} aria-label="Protein goal hit" />
                  ) : (
                    <span className={styles.statusDot} aria-hidden="true" />
                  )}
                  {fmt(day.protein)}
                  <span className={styles.dayUnit}>g P</span>
                </span>
                <ChevronRight size={18} className={styles.dayChevron} />
              </button>
            </li>
          );
        })}
      </ul>
      {days.length > limit && (
        <button type="button" className="btn btn-outline btn-block" onClick={() => setLimit((l) => l + PAGE)}>
          Show older days
        </button>
      )}
    </section>
  );
}
