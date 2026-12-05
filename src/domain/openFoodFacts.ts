import { ENTRY_LIMITS, MAX_NAME_LENGTH } from './constants';
import { round1 } from './numbers';
import type { Macros } from './types';

/**
 * Barcode lookups use Open Food Facts (https://world.openfoodfacts.org), a free, open database of
 * packaged foods. No key or account; the request goes straight from the device and carries only the barcode.
 */

/** A product as the add form needs it. Nutrition is per 100 g/ml and, when the label gives one, per serving. */
export interface Product {
  barcode: string;
  name: string;
  brand: string;
  per100: Macros | null;
  perServing: Macros | null;
  /** e.g. "30 g", "1 bar (40 g)". */
  servingLabel: string;
  /** Grams (or ml) in one serving, when known. */
  servingGrams: number | null;
  /** Grams (or ml) in the whole pack, when known. */
  packageGrams: number | null;
  /** e.g. "500 g", "6 x 330 ml". */
  packageLabel: string;
  /** 'ml' for drinks, so amounts read "per 100 ml". */
  unit: 'g' | 'ml';
}

export const OFF_FIELDS = 'product_name,brands,serving_size,serving_quantity,nutriments,quantity,product_quantity,product_quantity_unit';

const TO_BASE: Record<string, number> = { mg: 0.001, g: 1, kg: 1000, ml: 1, cl: 10, dl: 100, l: 1000 };

/** Pack size in g or ml: the numeric field when given, else read from text like "1.5 kg", "33 cl" or "6 x 330 ml". */
export function packageSize(productQuantity: unknown, unit: unknown, quantityText: string): number | null {
  const n = num(productQuantity);
  if (n !== null && n > 0) {
    const factor = typeof unit === 'string' ? (TO_BASE[unit.toLowerCase()] ?? 1) : 1;
    return round1(n * factor);
  }
  const m = /(?:(\d+)\s*[x×]\s*)?(\d+(?:[.,]\d+)?)\s*(mg|kg|g|ml|cl|dl|l)\b/i.exec(quantityText);
  if (!m) return null;
  const count = m[1] ? Number(m[1]) : 1;
  const size = Number(m[2]!.replace(',', '.')) * TO_BASE[m[3]!.toLowerCase()]!;
  return size > 0 ? round1(count * size) : null;
}

/** True for EAN-8, UPC-A (12), EAN-13 and GTIN-14 codes with a valid check digit. */
export function isValidBarcode(code: string): boolean {
  if (!/^(\d{8}|\d{12,14})$/.test(code)) return false;
  const digits = [...code].map(Number);
  const check = digits.pop()!;
  // Weights 3,1,3,1… from the right, not counting the check digit.
  const sum = digits.reverse().reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** Strips spaces/dashes people type, e.g. "5 000112 637922". */
export const cleanBarcode = (raw: string) => raw.replace(/[\s-]/g, '');

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

function num(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
}

/** Nutrition for one basis ('100g' or 'serving'); null if the label doesn't give calories for it. */
function nutrition(n: Obj, basis: '100g' | 'serving'): Macros | null {
  const kcal = num(n[`energy-kcal_${basis}`]);
  const kj = num(n[`energy-kj_${basis}`]) ?? num(n[`energy_${basis}`]);
  const calories = kcal ?? (kj !== null ? kj / 4.184 : null);
  if (calories === null) return null;
  const g = (key: string) => num(n[`${key}_${basis}`]) ?? 0;
  return clampMacros({
    calories,
    protein: g('proteins'),
    carbs: g('carbohydrates'),
    fat: g('fat'),
    fiber: g('fiber'),
    sugar: g('sugars'),
  });
}

function clampMacros(m: Required<Macros>): Macros {
  return {
    calories: Math.min(Math.round(m.calories), ENTRY_LIMITS.calories),
    protein: Math.min(round1(m.protein), ENTRY_LIMITS.protein),
    carbs: Math.min(round1(m.carbs), ENTRY_LIMITS.carbs),
    fat: Math.min(round1(m.fat), ENTRY_LIMITS.fat),
    fiber: Math.min(round1(m.fiber), ENTRY_LIMITS.fiber),
    sugar: Math.min(round1(m.sugar), ENTRY_LIMITS.sugar),
  };
}

const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, max) : '');

export type ProductResult = { ok: true; product: Product } | { ok: false; error: 'not_found' | 'no_nutrition' };

/** Reads an Open Food Facts v2 product response. Treated as untrusted: every number is checked and capped. */
export function parseProduct(json: unknown, barcode: string): ProductResult {
  if (!isObj(json) || json.status === 0 || !isObj(json.product)) return { ok: false, error: 'not_found' };
  const p = json.product;
  const n = isObj(p.nutriments) ? p.nutriments : {};
  const per100 = nutrition(n, '100g');
  const servingGrams = num(p.serving_quantity);
  let perServing = nutrition(n, 'serving');
  // Many labels give per-100 g values and a serving size but no per-serving numbers: derive them.
  if (!perServing && per100 && servingGrams) perServing = scaleProduct(per100, servingGrams);
  if (!per100 && !perServing) return { ok: false, error: 'no_nutrition' };
  const servingLabel = text(p.serving_size, 40);
  // EU packs add the "℮" (estimated quantity) mark, often typed as a trailing "e": drop it.
  const packageLabel = text(p.quantity, 40).replace(/\s+[℮e]$/i, '');
  const packageGrams = packageSize(p.product_quantity, p.product_quantity_unit, packageLabel);
  const isDrink = /\bml\b|\bcl\b|\bl\b/i.test(`${servingLabel} ${text(p.quantity, 40)}`);
  return {
    ok: true,
    product: {
      barcode,
      name: text(p.product_name, MAX_NAME_LENGTH),
      brand: text(p.brands, 60).split(',')[0]!.trim(),
      per100,
      perServing,
      servingLabel: servingLabel || (servingGrams ? `${servingGrams} ${isDrink ? 'ml' : 'g'}` : ''),
      servingGrams,
      packageGrams,
      packageLabel: packageLabel || (packageGrams ? `${packageGrams} ${isDrink ? 'ml' : 'g'}` : ''),
      unit: isDrink ? 'ml' : 'g',
    },
  };
}

/** Nutrition for `amount` g/ml, from per-100 values. */
export function scaleProduct(per100: Macros, amount: number): Macros {
  const f = amount / 100;
  return clampMacros({
    calories: per100.calories * f,
    protein: per100.protein * f,
    carbs: per100.carbs * f,
    fat: per100.fat * f,
    fiber: (per100.fiber ?? 0) * f,
    sugar: (per100.sugar ?? 0) * f,
  });
}

/** Name for the log: "Brand Product", without repeating a brand that's already in the name. */
export function productEntryName(p: Product): string {
  const name = p.name || 'Scanned product';
  if (!p.brand || name.toLowerCase().includes(p.brand.toLowerCase())) return name.slice(0, MAX_NAME_LENGTH);
  return `${p.brand} ${name}`.slice(0, MAX_NAME_LENGTH);
}
