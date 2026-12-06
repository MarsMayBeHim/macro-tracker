import { describe, expect, it } from 'vitest';
import { balanceLabel, energyBalance, maintenanceCalories } from './energy';
import type { Profile } from './goalCalculator';

const man: Profile = {
  units: 'metric',
  sex: 'male',
  age: 30,
  heightCm: 180,
  weightKg: 80,
  activity: 'moderate',
  goal: 'lose',
};

describe('maintenanceCalories', () => {
  it('is BMR × activity factor, whatever the weight goal', () => {
    // (10×80 + 6.25×180 − 5×30 + 5) × 1.55 = 1780 × 1.55 = 2759
    expect(maintenanceCalories(man)).toBe(2759);
    expect(maintenanceCalories({ ...man, goal: 'gain' })).toBe(2759);
  });
  it('uses −161 for women and the chosen activity factor', () => {
    // (10×60 + 6.25×165 − 5×25 − 161) × 1.2 = 1345.25 × 1.2 = 1614.3
    expect(
      maintenanceCalories({ ...man, sex: 'female', age: 25, heightCm: 165, weightKg: 60, activity: 'sedentary' }),
    ).toBe(1614);
  });
  it('is null without a profile', () => {
    expect(maintenanceCalories(null)).toBeNull();
  });
});

describe('energyBalance', () => {
  it('reports a deficit below maintenance and a surplus above it', () => {
    expect(energyBalance(1500, 2759)).toEqual({ kind: 'deficit', amount: 1259 });
    expect(energyBalance(3000, 2759)).toEqual({ kind: 'surplus', amount: 241 });
    expect(energyBalance(2759.4, 2759)).toEqual({ kind: 'even', amount: 0 });
  });
  it('labels it', () => {
    expect(balanceLabel({ kind: 'deficit', amount: 1259 })).toBe('1,259 cal deficit');
    expect(balanceLabel({ kind: 'even', amount: 0 })).toBe('At maintenance');
  });
});
