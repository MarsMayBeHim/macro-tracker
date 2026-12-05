import { useLiveQuery } from 'dexie-react-hooks';
import { timestampForDay } from '../domain/dates';
import { createId } from '../domain/id';
import type { WaterLog } from '../domain/types';
import { db, type MacroDB } from './db';

export async function addWater(date: string, ml: number, database: MacroDB = db, now = new Date()): Promise<WaterLog> {
  const log: WaterLog = { id: createId(), date, ml, timestamp: timestampForDay(date, now) };
  await database.water.add(log);
  return log;
}

/** Removes the day's most recent drink and returns it, so the caller can offer undo. */
export async function removeLastWater(date: string, database: MacroDB = db): Promise<WaterLog | undefined> {
  return database.transaction('rw', database.water, async () => {
    const logs = await database.water.where('date').equals(date).toArray();
    const last = logs.sort((a, b) => b.timestamp - a.timestamp || (a.id < b.id ? 1 : -1))[0];
    if (last) await database.water.delete(last.id);
    return last;
  });
}

export async function restoreWater(log: WaterLog, database: MacroDB = db): Promise<void> {
  await database.water.put(log);
}

export function getWaterForDate(date: string, database: MacroDB = db): Promise<WaterLog[]> {
  return database.water.where('date').equals(date).toArray();
}

/** Live water logs for one day; undefined while the first query is loading. */
export function useDayWater(date: string): WaterLog[] | undefined {
  return useLiveQuery(() => getWaterForDate(date), [date]);
}
