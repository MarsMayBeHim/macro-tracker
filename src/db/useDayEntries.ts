import { useLiveQuery } from 'dexie-react-hooks';
import type { Entry } from '../domain/types';
import { getEntriesForDate } from './entriesRepo';

/** Live entries for one day; undefined while the first query is loading. */
export function useDayEntries(date: string): Entry[] | undefined {
  return useLiveQuery(() => getEntriesForDate(date), [date]);
}
