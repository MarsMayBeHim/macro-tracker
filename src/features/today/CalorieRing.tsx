import type { Progress } from '../../domain/progress';
import styles from './Dashboard.module.css';

const SIZE = 132;
const STROKE = 12;
const R = (SIZE - STROKE) / 2;
const CIRC = 2 * Math.PI * R;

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
        <span className={`${styles.ringValue} num`}>{Math.round(progress.eaten).toLocaleString()}</span>
        <span className={styles.ringLabel}>of {Math.round(progress.goal).toLocaleString()}</span>
      </div>
    </div>
  );
}
