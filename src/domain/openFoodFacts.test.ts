import { describe, expect, it } from 'vitest';
import { cleanBarcode, isValidBarcode, packageSize, parseProduct, productEntryName, scaleProduct } from './openFoodFacts';

describe('isValidBarcode', () => {
  it('accepts real EAN-13, UPC-A and EAN-8 codes', () => {
    expect(isValidBarcode('5000112637922')).toBe(true); // EAN-13
    expect(isValidBarcode('012000161155')).toBe(true); // UPC-A
    expect(isValidBarcode('96385074')).toBe(true); // EAN-8
  });
  it('rejects wrong check digits, lengths and non-digits', () => {
    expect(isValidBarcode('5000112637923')).toBe(false);
    expect(isValidBarcode('12345')).toBe(false);
    expect(isValidBarcode('50001126379a2')).toBe(false);
  });
  it('cleans spaces and dashes people type', () => {
    expect(cleanBarcode('5 000112-637922')).toBe('5000112637922');
  });
});

const cereal = {
  status: 1,
  product: {
    product_name: 'Crunchy Oat Granola',
    brands: 'Acme Foods, Acme',
    serving_size: '45 g',
    serving_quantity: 45,
    quantity: '500 g ℮',
    nutriments: {
      'energy-kcal_100g': 450,
      proteins_100g: 9.5,
      carbohydrates_100g: 62,
      fat_100g: 17.2,
      fiber_100g: 7,
      sugars_100g: 21.3,
    },
  },
};

describe('parseProduct', () => {
  it('reads per-100 g values and derives per-serving ones from the serving size', () => {
    const res = parseProduct(cereal, '5000112637922');
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.product).toMatchObject({
      name: 'Crunchy Oat Granola',
      brand: 'Acme Foods',
      servingLabel: '45 g',
      unit: 'g',
      packageGrams: 500,
      packageLabel: '500 g',
    });
    expect(res.product.per100).toEqual({ calories: 450, protein: 9.5, carbs: 62, fat: 17.2, fiber: 7, sugar: 21.3 });
    expect(res.product.perServing).toEqual({ calories: 203, protein: 4.3, carbs: 27.9, fat: 7.7, fiber: 3.2, sugar: 9.6 });
  });

  it('uses label per-serving values when given, converts kJ, and spots drinks', () => {
    const res = parseProduct(
      {
        status: 1,
        product: {
          product_name: 'Cola',
          serving_size: '330 ml',
          nutriments: { energy_100g: 180, 'energy-kcal_serving': 139, sugars_serving: 35, sugars_100g: 10.6 },
        },
      },
      '96385074',
    );
    expect(res.ok && res.product.per100).toMatchObject({ calories: 43, sugar: 10.6, protein: 0 });
    expect(res.ok && res.product.perServing).toMatchObject({ calories: 139, sugar: 35 });
    expect(res.ok && res.product.unit).toBe('ml');
  });

  it('reports unknown products and products without nutrition', () => {
    expect(parseProduct({ status: 0, status_verbose: 'product not found' }, '1')).toEqual({ ok: false, error: 'not_found' });
    expect(parseProduct({ status: 1, product: { product_name: 'Mystery', nutriments: {} } }, '1')).toEqual({
      ok: false,
      error: 'no_nutrition',
    });
    expect(parseProduct('nope', '1').ok).toBe(false);
  });

  it('ignores junk numbers and caps absurd ones', () => {
    const res = parseProduct(
      { status: 1, product: { nutriments: { 'energy-kcal_100g': 99999, proteins_100g: -3, fat_100g: 'x', sugars_100g: '4,5' } } },
      '1',
    );
    expect(res.ok && res.product.per100).toEqual({ calories: 5000, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 4.5 });
  });
});

describe('scaleProduct and productEntryName', () => {
  it('scales per-100 values to any amount', () => {
    expect(scaleProduct({ calories: 450, protein: 9.5, carbs: 62, fat: 17.2, fiber: 7, sugar: 21.3 }, 30)).toEqual({
      calories: 135,
      protein: 2.9,
      carbs: 18.6,
      fat: 5.2,
      fiber: 2.1,
      sugar: 6.4,
    });
  });
  it('adds the brand unless the name already has it', () => {
    const base = {
      barcode: '1',
      per100: null,
      perServing: null,
      servingLabel: '',
      servingGrams: null,
      packageGrams: null,
      packageLabel: '',
      unit: 'g' as const,
    };
    expect(productEntryName({ ...base, name: 'Oat Granola', brand: 'Acme' })).toBe('Acme Oat Granola');
    expect(productEntryName({ ...base, name: 'Acme Oat Granola', brand: 'Acme' })).toBe('Acme Oat Granola');
    expect(productEntryName({ ...base, name: '', brand: '' })).toBe('Scanned product');
  });
});

describe('packageSize', () => {
  it('uses the numeric pack size, converting the unit', () => {
    expect(packageSize(400, 'g', '')).toBe(400);
    expect(packageSize('1.5', 'kg', '')).toBe(1500);
    expect(packageSize(33, 'cl', '')).toBe(330);
  });
  it('reads the pack size from text when there is no number', () => {
    expect(packageSize(undefined, undefined, '1,5 kg')).toBe(1500);
    expect(packageSize(null, null, '6 x 330 ml')).toBe(1980);
    expect(packageSize(null, null, '2 l')).toBe(2000);
    expect(packageSize(null, null, '12 bars')).toBeNull();
  });
});
