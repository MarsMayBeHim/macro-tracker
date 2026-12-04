import { fmt } from '../../domain/numbers';
import type { RangeStats } from '../../domain/history';
import styles from './History.module.css';

export function StatTiles({ stats }: { stats: RangeStats }) {
  return (
    <dl className={styles.tiles}>
      <div className={`card ${styles.tile}`}>
        <dt>Avg calories</dt>
        <dd className="num">{stats.loggedDays ? stats.avgCalories.toLocaleString() : '–'}</dd>
      </div>
      <div className={`card ${styles.tile}`}>
        <dt>Avg protein</dt>
        <dd className="num">{stats.loggedDays ? `${fmt(stats.avgProtein)}g` : '–'}</dd>
      </div>
      <div className={`card ${styles.tile}`}>
        <dt>Protein goal</dt>
        <dd className="num">
          {stats.proteinGoalDays}
          <span className={styles.tileOf}>/{stats.loggedDays} days</span>
        </dd>
      </div>
    </dl>
  );
}
