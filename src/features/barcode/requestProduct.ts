import { OFF_FIELDS, parseProduct, type Product } from '../../domain/openFoodFacts';

const isOffline = () => navigator.onLine === false;

export type LookupResult =
  | { ok: true; product: Product }
  | { ok: false; error: 'not_found' | 'no_nutrition' | 'offline' | 'unavailable' };

/** Looks a barcode up in Open Food Facts. Only the barcode is sent. */
export async function requestProduct(code: string): Promise<LookupResult> {
  if (isOffline()) return { ok: false, error: 'offline' };
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`,
      { signal: AbortSignal.timeout(12_000) },
    );
    // Unknown products come back as 404 with a JSON body ({ status: 0 }).
    if (res.status === 404) return { ok: false, error: 'not_found' };
    if (!res.ok) return { ok: false, error: 'unavailable' };
    return parseProduct(await res.json(), code);
  } catch {
    return { ok: false, error: isOffline() ? 'offline' : 'unavailable' };
  }
}

export const LOOKUP_ERRORS: Record<Exclude<LookupResult, { ok: true }>['error'], string> = {
  not_found: "This product isn't in Open Food Facts yet. Describe it or enter the numbers from the label.",
  no_nutrition: 'Found the product, but it has no nutrition info yet. Enter the numbers from the label.',
  offline: "You're offline. Looking up a barcode needs a connection.",
  unavailable: "Couldn't reach the product database. Try again in a moment.",
};
