import { useState, type FormEvent } from 'react';
import { NumberField } from '../../components/fields';
import { CheckIcon, DropIcon, MinusIcon, PlusIcon } from '../../components/icons';
import { Sheet } from '../../components/Sheet';
import { useToast } from '../../components/Toast';
import { addWater, removeLastWater, restoreWater, useDayWater } from '../../db/waterRepo';
import type { WaterUnit } from '../../domain/types';
import { formatWater, fromMl, parseWaterAmount, quickAmounts, totalWater, WATER_UNIT_LABEL } from '../../domain/water';
import styles from './WaterCard.module.css';

interface Props {
  date: string;
  goal: number;
  unit: WaterUnit;
}

/** Water for the selected day: progress toward the goal, quick-add buttons, a custom amount and undo. */
export function WaterCard({ date, goal, unit }: Props) {
  const logs = useDayWater(date);
  const toast = useToast();
  const [customOpen, setCustomOpen] = useState(false);
  const total = totalWater(logs ?? []);
  const ratio = goal > 0 ? total / goal : 0;
  const hit = ratio >= 1;

  async function removeLast() {
    const removed = await removeLastWater(date);
    if (!removed) return;
    toast({
      message: `Removed ${formatWater(removed.ml, unit)}`,
      actionLabel: 'Undo',
      onAction: () => void restoreWater(removed),
    });
  }

  return (
    <section className={`card ${styles.card}`} aria-labelledby="water-card-heading">
      <div className={styles.head}>
        <h2 id="water-card-heading" className={`section-title ${styles.title}`}>
          <DropIcon size={18} className={styles.drop} />
          Water
          {hit && (
            <span className={styles.hit}>
              <CheckIcon size={14} strokeWidth={3} /> Goal hit
            </span>
          )}
        </h2>
        <span className={`${styles.value} num`}>
          {fromMl(total, unit).toLocaleString()}
          <span className={styles.goal}> / {formatWater(goal, unit)}</span>
        </span>
      </div>
      <div
        className={styles.track}
        role="progressbar"
        aria-label="Water"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(Math.round(ratio * 100), 100)}
        aria-valuetext={`${formatWater(total, unit)} of ${formatWater(goal, unit)}`}
      >
        <div
          className={styles.fill}
          style={{ transform: `scaleX(${Math.min(ratio, 1)})`, background: hit ? 'var(--success)' : 'var(--water)' }}
        />
      </div>
      <div className={styles.actions}>
        {quickAmounts(unit).map((ml) => (
          <button key={ml} type="button" className={`btn btn-outline ${styles.add}`} onClick={() => void addWater(date, ml)}>
            <PlusIcon size={16} />
            {formatWater(ml, unit)}
          </button>
        ))}
        <button type="button" className={`btn btn-ghost ${styles.other}`} onClick={() => setCustomOpen(true)}>
          Other
        </button>
        <button
          type="button"
          className={`btn btn-ghost ${styles.remove}`}
          aria-label="Remove last drink"
          title="Remove last drink"
          disabled={!logs || logs.length === 0}
          onClick={() => void removeLast()}
        >
          <MinusIcon size={18} />
        </button>
      </div>
      <Sheet open={customOpen} title="Add water" onClose={() => setCustomOpen(false)}>
        {customOpen && (
          <CustomAmountForm
            unit={unit}
            onAdd={(ml) => {
              setCustomOpen(false);
              void addWater(date, ml);
            }}
          />
        )}
      </Sheet>
    </section>
  );
}

function CustomAmountForm({ unit, onAdd }: { unit: WaterUnit; onAdd: (ml: number) => void }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState<string>();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const res = parseWaterAmount(value, unit);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onAdd(res.ml);
  };

  return (
    <form onSubmit={submit} noValidate className={styles.customForm}>
      <NumberField
        label="Amount"
        unit={WATER_UNIT_LABEL[unit]}
        value={value}
        onValueChange={setValue}
        error={error}
        autoFocus
        enterKeyHint="done"
      />
      <button type="submit" className="btn btn-primary">
        Add water
      </button>
    </form>
  );
}
