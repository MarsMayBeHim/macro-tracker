import type { MacroKey } from './validation';

/**
 * 'minimum' goals are something to reach (protein); 'limit' goals are a budget
 * (calories, carbs, fat). This only changes the subtle color cue.
 */
export type GoalKind = 'minimum' | 'limit';

export const GOAL_KIND: Record<MacroKey, GoalKind> = {
  calories: 'limit',
  protein: 'minimum',
  carbs: 'limit',
  fat: 'limit',
  fiber: 'minimum',
  sugar: 'limit',
};

export type ProgressStatus = 'under' | 'hit' | 'over';

export interface Progress {
  eaten: number;
  goal: number;
  /** eaten / goal, unclamped (0 when there is no goal). */
  ratio: number;
  /** 0..1 for drawing a bar or ring. */
  fill: number;
  /** goal - eaten; negative when over. */
  remaining: number;
  status: ProgressStatus;
}

export function computeProgress(eaten: number, goal: number, kind: GoalKind): Progress {
  const safeGoal = Math.max(0, goal);
  const ratio = safeGoal > 0 ? eaten / safeGoal : 0;
  const fill = safeGoal > 0 ? Math.min(1, ratio) : eaten > 0 ? 1 : 0;
  const remaining = Math.round((safeGoal - eaten) * 10) / 10;

  let status: ProgressStatus;
  if (kind === 'minimum') {
    status = eaten >= safeGoal ? 'hit' : 'under';
  } else {
    status = eaten > safeGoal ? 'over' : 'under';
  }
  return { eaten, goal: safeGoal, ratio, fill, remaining, status };
}

/** Protein goal counts as hit at ≥100%. */
export function hitsProteinGoal(protein: number, goal: number): boolean {
  return computeProgress(protein, goal, 'minimum').status === 'hit';
}
