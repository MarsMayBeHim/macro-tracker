import { useState } from 'react';
import { NumberField, SegmentedControl } from '../../components/fields';
import { Sheet } from '../../components/Sheet';
import { formatDayLabel } from '../../domain/dates';
import { defaultMealFor } from '../../domain/meals';
import { fmt } from '../../domain/numbers';
import { formatMultiplier, parseMultiplier, PRESET_MULTIPLIERS, scaleMacros } from '../../domain/savedFoods';
import type { Meal, SavedFood } from '../../domain/types';
import { MEAL_OPTIONS } from '../today/mealOptions';
import styles from './Saved.module.css';

interface Props {
  food: SavedFood | null;
  date: string;
  today: string;
  proteinOnly: boolean;
  onClose: () => void;
  onLog: (food: SavedFood, meal: Meal, multiplier: number) => void;
}

export function LogFoodSheet({ food, ...rest }: Props) {
  return (
    <Sheet open={food !== null} title={food?.name ?? ''} onClose={rest.onClose}>
      {food && <LogForm key={food.id} food={food} {...rest} />}
    </Sheet>
  );
}

type ServingChoice = (typeof PRESET_MULTIPLIERS)[number] | 'custom';

function LogForm({ food, date, today, proteinOnly, onLog }: Omit<Props, 'food' | 'onClose'> & { food: SavedFood }) {
  const [meal, setMeal] = useState<Meal>(() => defaultMealFor());
  const [choice, setChoice] = useState<ServingChoice>(1);
  const [custom, setCustom] = useState('');

  const parsedCustom = parseMultiplier(custom);
  const multiplier = choice === 'custom' ? (parsedCustom.ok ? parsedCustom.value : null) : choice;
  const scaled = multiplier !== null ? scaleMacros(food, multiplier) : null;
  const dayLabel = formatDayLabel(date, today);

  return (
    <form
      className={styles.sheetForm}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (multiplier !== null) onLog(food, meal, multiplier);
      }}
    >
      <SegmentedControl label="Meal" options={MEAL_OPTIONS} value={meal} onChange={setMeal} />

      <fieldset className={styles.servings}>
        <legend className="field-label">Servings</legend>
        <div className={styles.chips}>
          {[...PRESET_MULTIPLIERS, 'custom' as const].map((opt) => (
            <label key={opt} className={styles.chip}>
              <input
                type="radio"
                name="serving"
                checked={choice === opt}
                onChange={() => setChoice(opt)}
              />
              <span>{opt === 'custom' ? 'Custom' : formatMultiplier(opt)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {choice === 'custom' && (
        <NumberField
          label="Custom multiplier"
          placeholder="e.g. 0.75"
          unit="×"
          value={custom}
          onValueChange={setCustom}
          error={custom.trim() !== '' && !parsedCustom.ok ? parsedCustom.error : undefined}
          autoFocus
        />
      )}

      <div className={styles.preview} aria-live="polite">
        {scaled ? (
          <>
            <span className={`${styles.previewCal} num`}>{scaled.calories.toLocaleString()} cal</span>
            <span className={`${styles.previewMacros} num`}>
              P {fmt(scaled.protein)}g
              {!proteinOnly && ` · C ${fmt(scaled.carbs)}g · F ${fmt(scaled.fat)}g`}
            </span>
          </>
        ) : (
          <span className={styles.previewMacros}>Enter a multiplier to see totals</span>
        )}
      </div>

      <button type="submit" className="btn btn-primary btn-block" disabled={multiplier === null}>
        Log to {dayLabel === 'Today' || dayLabel === 'Yesterday' ? dayLabel.toLowerCase() : dayLabel}
      </button>
    </form>
  );
}
