import { useLiveQuery } from 'dexie-react-hooks';
import { totalsByDate, type DayTotal } from '../domain/totals';
import { db } from './db';

/**
 * Per-day totals for every logged day, newest first. Loads all entries: at a few entries a day,
 * even years of data are a few thousand small rows, which IndexedDB reads in milliseconds.
 */
export function useAllDayTotals(): DayTotal[] | undefined {
  return useLiveQuery(async () => totalsByDate(await db.entries.toArray()), []);
}
