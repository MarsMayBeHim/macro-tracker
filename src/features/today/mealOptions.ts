import { MEAL_LABELS } from '../../domain/meals';
import { MEALS, type Meal } from '../../domain/types';

export const MEAL_OPTIONS: readonly { value: Meal; label: string }[] = MEALS.map((m) => ({
  value: m,
  label: MEAL_LABELS[m],
}));
