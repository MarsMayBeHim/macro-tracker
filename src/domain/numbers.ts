/** Rounds to one decimal place (macros are stored with at most 1 decimal). */
export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

/** Display a number: integers as-is, otherwise one decimal. */
export function fmt(n: number): string {
  const r = round1(n);
  return Number.isInteger(r) ? r.toLocaleString() : r.toLocaleString(undefined, { maximumFractionDigits: 1 });
}
