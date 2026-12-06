import type { Progress } from '../../domain/progress';
import styles from './Dashboard.module.css';

const SIZE = 124;
const STROKE = 11;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

/** Calories left (or over) in the middle; the arc shows how much of the goal is eaten. */
export function CalorieRing({ progress }: { progress: Progress }) {
  const over = progress.status === 'over';
  return (
    <div className={styles.ringWrap}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
        <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="var(--track)" strokeWidth={STROKE} />
        <circle
          className={styles.ringArc}
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          stroke={over ? 'var(--over)' : 'var(--cal)'}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={CIRC}
          strokeDashoffset={CIRC * (1 - progress.fill)}
          transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
        />
      </svg>
      <div className={styles.ringCenter}>
        <span className={`${styles.ringValue} num`} data-over={over || undefined}>
          {Math.round(Math.abs(progress.remaining)).toLocaleString()}
        </span>
        <span className={styles.ringLabel}>{over ? 'cal over' : 'cal left'}</span>
      </div>
    </div>
  );
}
