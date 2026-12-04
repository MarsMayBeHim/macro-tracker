import { useLiveQuery } from 'dexie-react-hooks';
import type { SavedFood } from '../domain/types';
import { db } from './db';

export function useSavedFoods(): SavedFood[] | undefined {
  return useLiveQuery(() => db.savedFoods.toArray(), []);
}
