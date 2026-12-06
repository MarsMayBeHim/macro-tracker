import { balanceLabel } from '../../domain/energy';
import { fmt } from '../../domain/numbers';
import type { RangeStats } from '../../domain/history';
import styles from './History.module.css';

interface Props {
  stats: RangeStats;
  /** Maintenance from the profile; null shows a prompt in the deficit tile. */
  maintenance: number | null;
  onSetUpMaintenance: () => void;
}

export function StatTiles({ stats, maintenance, onSetUpMaintenance }: Props) {
  const none = stats.loggedDays === 0;
  const b = stats.avgBalance;
  return (
    <dl className={styles.tiles}>
      <div className={`card ${styles.tile}`}>
        <dt>Avg calories</dt>
        <dd className="num">{none ? '–' : stats.avgCalories.toLocaleString()}</dd>
      </div>
      <div className={`card ${styles.tile}`}>
        <dt>{b?.kind === 'surplus' ? 'Avg surplus' : 'Avg deficit'}</dt>
        <dd className="num" data-kind={b?.kind}>
          {maintenance === null ? (
            <button type="button" className={styles.tileLink} onClick={onSetUpMaintenance}>
              Set up
            </button>
          ) : b ? (
            b.kind === 'even' ? (
              '0'
            ) : (
              <>
                {b.amount.toLocaleString()}
                <span className={styles.tileOf}> cal/day</span>
              </>
            )
          ) : (
            '–'
          )}
        </dd>
        {b && <span className="visually-hidden">{balanceLabel(b)} a day on average</span>}
        <span className={`${styles.tileNote} num`}>
          {maintenance === null ? 'Needs your profile' : `vs ≈ ${maintenance.toLocaleString()} maintenance`}
        </span>
      </div>
      <div className={`card ${styles.tile}`}>
        <dt>Avg protein</dt>
        <dd className="num">{none ? '–' : `${fmt(stats.avgProtein)}g`}</dd>
      </div>
      <div className={`card ${styles.tile}`}>
        <dt>Protein goal hit</dt>
        <dd className="num">
          {stats.proteinGoalDays}
          <span className={styles.tileOf}> of {stats.loggedDays} days</span>
        </dd>
      </div>
    </dl>
  );
}
