import { calculateGoals, type Profile } from './goalCalculator';

/**
 * Maintenance = the calories that keep weight steady: Mifflin-St Jeor BMR × the activity factor from
 * the saved profile. The activity factor already covers exercise, so logged workouts aren't added on top.
 * It's a population estimate (typically within ±10% for an individual), so the app always labels it "about".
 */
export function maintenanceCalories(profile: Profile | null): number | null {
  return profile ? calculateGoals(profile).tdee : null;
}

export type BalanceKind = 'deficit' | 'surplus' | 'even';

export interface EnergyBalance {
  kind: BalanceKind;
  /** Whole calories, never negative: how far below (deficit) or above (surplus) maintenance. */
  amount: number;
}

/** Deficit or surplus of `eaten` against `maintenance`, rounded to whole calories. */
export function energyBalance(eaten: number, maintenance: number): EnergyBalance {
  const diff = Math.round(maintenance - eaten);
  if (diff > 0) return { kind: 'deficit', amount: diff };
  if (diff < 0) return { kind: 'surplus', amount: -diff };
  return { kind: 'even', amount: 0 };
}

/** e.g. "1,240 cal deficit", "300 cal surplus", "At maintenance". */
export function balanceLabel(b: EnergyBalance): string {
  return b.kind === 'even' ? 'At maintenance' : `${b.amount.toLocaleString()} cal ${b.kind}`;
}
