import { EmptyState } from '../../components/EmptyState';
import { TodayIcon, TrashIcon } from '../../components/icons';
import { formatTime } from '../../domain/dates';
import { MEAL_LABELS } from '../../domain/meals';
import { fmt } from '../../domain/numbers';
import type { Entry } from '../../domain/types';
import { groupByMeal } from '../../domain/totals';
import styles from './EntryList.module.css';

interface Props {
  entries: Entry[];
  proteinOnly: boolean;
  isToday: boolean;
  onEdit: (entry: Entry) => void;
  onDelete: (entry: Entry) => void;
}

export function macroSummary(m: { protein: number; carbs: number; fat: number }, proteinOnly: boolean): string {
  return proteinOnly ? `P ${fmt(m.protein)}g` : `P ${fmt(m.protein)} · C ${fmt(m.carbs)} · F ${fmt(m.fat)}`;
}

export function EntryList({ entries, proteinOnly, isToday, onEdit, onDelete }: Props) {
  if (entries.length === 0) {
    return (
      <EmptyState icon={<TodayIcon size={28} />} title={isToday ? 'Nothing logged yet today' : 'Nothing logged this day'}>
        {isToday ? 'Add your first entry above. Only calories are required.' : 'You can still add entries to this day above.'}
      </EmptyState>
    );
  }

  return (
    <div className={styles.groups}>
      {groupByMeal(entries).map((group) => (
        <section key={group.meal} className={`card ${styles.group}`} aria-label={MEAL_LABELS[group.meal]}>
          <header className={styles.groupHeader}>
            <h3 className="section-title">{MEAL_LABELS[group.meal]}</h3>
            <span className={`${styles.subtotal} num`}>
              <strong>{Math.round(group.subtotal.calories).toLocaleString()}</strong> cal · {fmt(group.subtotal.protein)}g protein
            </span>
          </header>
          <ul className={styles.list}>
            {group.entries.map((entry) => (
              <li key={entry.id} className={styles.row}>
                <button
                  type="button"
                  className={styles.main}
                  onClick={() => onEdit(entry)}
                  aria-label={`Edit ${entry.name || 'entry'}, ${Math.round(entry.calories)} calories`}
                >
                  <span className={styles.line1}>
                    <span className={styles.name} data-empty={!entry.name || undefined}>
                      {entry.name || 'Quick entry'}
                    </span>
                    <span className={`${styles.cal} num`}>{Math.round(entry.calories).toLocaleString()} cal</span>
                  </span>
                  <span className={`${styles.line2} num`}>
                    {formatTime(entry.timestamp)} · {macroSummary(entry, proteinOnly)}
                  </span>
                </button>
                <button
                  type="button"
                  className={`btn btn-ghost btn-icon ${styles.delete}`}
                  aria-label={`Delete ${entry.name || 'entry'}`}
                  onClick={() => onDelete(entry)}
                >
                  <TrashIcon size={20} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
