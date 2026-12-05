import { describe, expect, it } from 'vitest';
import { formatWater, fromMl, parseWaterAmount, quickAmounts, toMl, totalWater } from './water';

describe('water units', () => {
  it('converts fl oz both ways without drifting', () => {
    expect(toMl(8, 'oz')).toBe(236.6);
    expect(fromMl(toMl(8, 'oz'), 'oz')).toBe(8);
    expect(fromMl(2000, 'oz')).toBe(68);
    expect(toMl(250.4, 'ml')).toBe(250);
  });

  it('offers a glass and a bottle in round numbers of the unit', () => {
    expect(quickAmounts('ml')).toEqual([250, 500]);
    expect(quickAmounts('oz').map((ml) => fromMl(ml, 'oz'))).toEqual([8, 16]);
  });

  it('formats and totals', () => {
    expect(formatWater(1250, 'ml')).toBe('1,250 ml');
    expect(formatWater(473.2, 'oz')).toBe('16 fl oz');
    expect(totalWater([{ id: 'a', date: '2026-06-10', ml: 236.6, timestamp: 0 }, { id: 'b', date: '2026-06-10', ml: 236.6, timestamp: 1 }])).toBe(473.2);
  });
});

describe('parseWaterAmount', () => {
  it('accepts drinks and goals in range, in either unit', () => {
    expect(parseWaterAmount('330', 'ml')).toEqual({ ok: true, ml: 330 });
    expect(parseWaterAmount('12', 'oz')).toEqual({ ok: true, ml: 354.9 });
    expect(parseWaterAmount('2,5', 'ml', { goal: false })).toEqual({ ok: true, ml: 3 });
    expect(parseWaterAmount('3000', 'ml', { goal: true })).toEqual({ ok: true, ml: 3000 });
  });

  it('rejects empty, zero, too much, and goals out of range', () => {
    expect(parseWaterAmount('', 'ml').ok).toBe(false);
    expect(parseWaterAmount('0', 'ml').ok).toBe(false);
    expect(parseWaterAmount('5000', 'ml')).toEqual({ ok: false, error: 'Must be up to 3,000 ml' });
    expect(parseWaterAmount('100', 'ml', { goal: true })).toEqual({ ok: false, error: 'Must be 500–10,000 ml' });
  });
});
