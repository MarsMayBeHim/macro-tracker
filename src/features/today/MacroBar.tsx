import { CheckIcon } from '../../components/icons';
import { fmt } from '../../domain/numbers';
import type { Progress } from '../../domain/progress';
import styles from './Dashboard.module.css';

interface Props {
  label: string;
  color: string;
  progress: Progress;
  /** Grid columns (of 6) this tile spans. */
  span: number;
}

/** One nutrient in the summary grid: label, eaten / goal and a thin bar. */
export function MacroBar({ label, color, progress, span }: Props) {
  const { status } = progress;
  const barColor = status === 'over' ? 'var(--over)' : status === 'hit' ? 'var(--success)' : color;
  const pct = Math.round(progress.ratio * 100);
  return (
    <div className={styles.macro} style={{ gridColumn: `span ${span}` }}>
      <span className={styles.macroLabel}>
        <span className={styles.dot} style={{ background: color }} aria-hidden="true" />
        {label}
        {status === 'hit' && (
          <span className={styles.hit} title="Goal hit">
            <CheckIcon size={12} strokeWidth={3.5} />
            <span className="visually-hidden">Goal hit</span>
          </span>
        )}
      </span>
      <span className={`${styles.macroValue} num`} data-status={status}>
        {fmt(progress.eaten)}
        <span className={styles.macroGoal}> / {fmt(progress.goal)} g</span>
      </span>
      <div
        className={styles.track}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(pct, 100)}
        aria-valuetext={`${fmt(progress.eaten)} of ${fmt(progress.goal)} grams${status === 'over' ? ', over goal' : ''}`}
      >
        <div className={styles.fill} style={{ transform: `scaleX(${progress.fill})`, background: barColor }} />
      </div>
    </div>
  );
}
