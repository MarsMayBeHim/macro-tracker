import { useState, type FormEvent } from 'react';
import { NumberField, SegmentedControl } from '../../components/fields';
import { useToast } from '../../components/Toast';
import { updateSettings } from '../../db/settingsRepo';
import type { WaterUnit } from '../../domain/types';
import { fromMl, parseWaterAmount, WATER_UNIT_LABEL } from '../../domain/water';
import styles from './GoalsForm.module.css';

const UNIT_OPTIONS = [
  { value: 'ml', label: 'ml' },
  { value: 'oz', label: 'fl oz' },
] as const satisfies readonly { value: WaterUnit; label: string }[];

interface Props {
  goal: number;
  unit: WaterUnit;
}

/** Water goal and unit. The goal is stored in ml; the field shows it in the chosen unit. */
export function WaterSettings({ goal, unit }: Props) {
  const toast = useToast();
  const [value, setValue] = useState(() => String(fromMl(goal, unit)));
  const [error, setError] = useState<string>();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const res = parseWaterAmount(value, unit, { goal: true });
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError(undefined);
    await updateSettings({ waterGoal: res.ml });
    toast({ message: 'Water goal saved', duration: 2500 });
  };

  return (
    <form onSubmit={(e) => void submit(e)} noValidate className={styles.form}>
      <div className={styles.grid}>
        <NumberField
          label="Daily goal"
          unit={WATER_UNIT_LABEL[unit]}
          value={value}
          onValueChange={setValue}
          error={error}
          enterKeyHint="done"
        />
        <SegmentedControl
          label="Unit"
          options={UNIT_OPTIONS}
          value={unit}
          onChange={(waterUnit) => void updateSettings({ waterUnit })}
        />
      </div>
      <div className={styles.actions}>
        <button type="submit" className="btn btn-primary">
          Save water goal
        </button>
      </div>
    </form>
  );
}
