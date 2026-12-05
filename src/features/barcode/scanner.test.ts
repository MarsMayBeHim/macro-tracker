import { describe, expect, it } from 'vitest';
import { isValidBarcode } from '../../domain/openFoodFacts';
import { lookupCode, upcEToUpcA } from './scanner';

describe('barcode codes', () => {
  it('expands UPC-E to a valid UPC-A', () => {
    expect(upcEToUpcA('04252614')).toBe('042100005264');
    expect(isValidBarcode(upcEToUpcA('04252614')!)).toBe(true);
    expect(upcEToUpcA('01234565')).toBe('012345000065');
    expect(upcEToUpcA('12345')).toBeNull();
  });
  it('looks up UPC-A as 13 digits and leaves EAN codes alone', () => {
    expect(lookupCode('012000161155')).toBe('0012000161155');
    expect(lookupCode('5000112637922')).toBe('5000112637922');
    expect(lookupCode('04252614', 'upc_e')).toBe('0042100005264');
  });
});
