import { DEFAULT_SETTINGS } from '../domain/constants';
import { sanitizeRecord, type RecordKind } from '../domain/backup';
import type { MacroDB, SyncState } from '../db/db';
import { nextChangeStamp, outboxKey, silently, SYNCED_TABLES, type OutboxItem, type SyncedTable } from '../db/outbox';

/**
 * Local-first sync between the on-device database and the account.
 *
 * - Every local write queues its key in the outbox (see db/outbox.ts).
 * - Push: upload the current value of each queued key (or a tombstone if it was deleted).
 * - Pull: download every record changed since the cursor and write it locally, except keys
 *   with a pending local change: those win and get pushed (last write wins per record).
 * - Linking (first sync after sign-in): the account's data wins for records it already has,
 *   and anything only on this device is uploaded. That's how pre-account data moves in.
 */

export interface PushRow {
  kind: RecordKind;
  id: string;
  data: unknown;
  deleted: boolean;
}

export interface RemoteRecord extends PushRow {
  /** Server timestamp, as the server formats it. */
  updated_at: string;
}

export interface SyncRemote {
  /** Upserts rows; the server stamps `updated_at`. */
  push(rows: PushRow[]): Promise<void>;
  /** Records with `updated_at` > `since` (all if null), oldest first, at most `limit`. */
  pull(since: string | null, limit: number): Promise<RemoteRecord[]>;
}

export const KIND_BY_TABLE: Record<SyncedTable, RecordKind> = {
  entries: 'entry',
  savedFoods: 'savedFood',
  settings: 'settings',
  water: 'water',
};
const TABLE_BY_KIND: Record<RecordKind, SyncedTable> = {
  entry: 'entries',
  savedFood: 'savedFoods',
  settings: 'settings',
  water: 'water',
};

/**
 * Pulls re-read a few minutes before the cursor: a row stamped earlier can commit later than one
 * we've already seen (concurrent writes from two devices). Re-applying a record is harmless.
 */
export const PULL_OVERLAP_MS = 5 * 60 * 1000;
const PAGE_SIZE = 500;
const ALL_TABLES = [...SYNCED_TABLES, 'outbox', 'syncState'];

export function pendingCount(db: MacroDB): Promise<number> {
  return db.outbox.count();
}

export function getSyncState(db: MacroDB): Promise<SyncState | undefined> {
  return db.syncState.get('state');
}

/** Uploads queued changes. Returns how many records were sent. */
export async function pushChanges(db: MacroDB, remote: SyncRemote, batchSize = PAGE_SIZE): Promise<number> {
  let sent = 0;
  // Bounded so a device that keeps writing during sync can't keep this loop alive forever.
  for (let round = 0; round < 50; round++) {
    const items = await db.outbox.limit(batchSize).toArray();
    if (items.length === 0) break;
    const rows = await db.transaction('r', [...SYNCED_TABLES], () =>
      Promise.all(
        items.map(async (item): Promise<PushRow> => {
          const value = await db.table(item.table).get(item.id);
          return { kind: KIND_BY_TABLE[item.table], id: item.id, data: value ?? null, deleted: value === undefined };
        }),
      ),
    );
    // One upload per kind: if the server rejects one kind (e.g. its database hasn't been updated for a
    // newer kind yet), the others still sync. The error is re-thrown below so it shows in Settings.
    const failedKinds = new Set<RecordKind>();
    let firstError: unknown = null;
    for (const kind of new Set(rows.map((r) => r.kind))) {
      const group = rows.filter((r) => r.kind === kind);
      try {
        await remote.push(group);
        sent += group.length;
      } catch (err) {
        failedKinds.add(kind);
        firstError ??= err;
      }
    }
    // Only clear items that weren't changed again while the upload was in flight.
    let cleared = 0;
    await db.transaction('rw', db.outbox, async () => {
      for (const item of items) {
        if (failedKinds.has(KIND_BY_TABLE[item.table])) continue;
        const current = await db.outbox.get(item.key);
        if (current && current.at === item.at) {
          await db.outbox.delete(item.key);
          cleared++;
        }
      }
    });
    if (firstError !== null) throw firstError;
    if (cleared === 0) break;
  }
  return sent;
}

async function applyRemote(db: MacroDB, records: RemoteRecord[], linking: boolean): Promise<number> {
  return silently(db, ALL_TABLES, async () => {
    let applied = 0;
    for (const r of records) {
      const table = TABLE_BY_KIND[r.kind];
      if (!table) continue; // a kind from a newer app version
      const key = outboxKey(table, r.id);
      if (await db.outbox.get(key)) {
        // Normally the pending local edit wins. While linking, the account's copy wins: anything queued
        // before the first sync is default data (e.g. first-launch settings), not a real edit.
        if (!linking) continue;
        await db.outbox.delete(key);
      }
      if (r.deleted) {
        await db.table(table).delete(r.id);
      } else {
        const row = sanitizeRecord(r.kind, r.id, r.data);
        if (!row) continue; // malformed: skip rather than break the app
        await db.table(table).put(row);
      }
      applied++;
    }
    return applied;
  });
}

const later = (a: string | null, b: string) => (a === null || Date.parse(b) > Date.parse(a) ? b : a);

/** Downloads and applies changes since the cursor. Returns the keys seen and how many were applied. */
export async function pullChanges(
  db: MacroDB,
  remote: SyncRemote,
  { linking = false, pageSize = PAGE_SIZE } = {},
): Promise<{ applied: number; seen: Set<string> }> {
  const state = await getSyncState(db);
  const cursor = state?.cursor ?? null;
  let since = cursor === null ? null : new Date(Date.parse(cursor) - PULL_OVERLAP_MS).toISOString();
  let newest = cursor;
  let applied = 0;
  const seen = new Set<string>();
  for (;;) {
    const page = await remote.pull(since, pageSize);
    if (page.length === 0) break;
    applied += await applyRemote(db, page, linking);
    for (const r of page) {
      if (TABLE_BY_KIND[r.kind]) seen.add(outboxKey(TABLE_BY_KIND[r.kind], r.id));
      newest = later(newest, r.updated_at);
    }
    since = page[page.length - 1]!.updated_at;
    if (page.length < pageSize) break;
  }
  if (newest !== cursor) await db.syncState.update('state', { cursor: newest });
  return { applied, seen };
}

/** Queues everything on this device that the account doesn't have yet (first sync after sign-in). */
async function queueLocalOnly(db: MacroDB, remoteKeys: Set<string>): Promise<void> {
  await db.transaction('rw', [...SYNCED_TABLES, 'outbox'], async () => {
    const at = nextChangeStamp();
    const queue: OutboxItem[] = [];
    for (const table of ['entries', 'savedFoods', 'water'] as const) {
      const ids = (await db.table(table).toCollection().primaryKeys()) as string[];
      for (const id of ids) {
        const key = outboxKey(table, id);
        if (!remoteKeys.has(key)) queue.push({ key, table, id, at });
      }
    }
    const settingsKey = outboxKey('settings', 'settings');
    if (!remoteKeys.has(settingsKey)) {
      const local = await db.settings.get('settings');
      // Upload settings only if they were actually set up here; never overwrite with defaults.
      if (local?.onboarded) queue.push({ key: settingsKey, table: 'settings', id: 'settings', at });
      else await db.outbox.delete(settingsKey);
    }
    await db.outbox.bulkPut(queue);
  });
}

export interface SyncResult {
  pushed: number;
  pulled: number;
}

/** One full sync. Throws on network/server errors (nothing is lost: the outbox stays). */
export async function syncOnce(db: MacroDB, remote: SyncRemote, now = () => new Date()): Promise<SyncResult> {
  const state = await getSyncState(db);
  if (!state) throw new Error('Not signed in');
  let pushed: number;
  let pulled: number;
  if (!state.linked) {
    const { applied, seen } = await pullChanges(db, remote, { linking: true });
    pulled = applied;
    await queueLocalOnly(db, seen);
    await db.syncState.update('state', { linked: true });
    pushed = await pushChanges(db, remote);
  } else {
    pushed = await pushChanges(db, remote);
    pulled = (await pullChanges(db, remote)).applied;
  }
  await db.syncState.update('state', { lastSyncedAt: now().toISOString() });
  return { pushed, pulled };
}

/** Removes all of this device's data and account link, without queuing anything for the server. */
export async function clearLocalData(db: MacroDB): Promise<void> {
  await silently(db, ALL_TABLES, async () => {
    await db.entries.clear();
    await db.savedFoods.clear();
    await db.water.clear();
    await db.settings.put(DEFAULT_SETTINGS);
    await db.outbox.clear();
    await db.syncState.clear();
  });
}

/**
 * Records which account this device is signed in to. Signing in as a *different* account than the
 * one this data belongs to clears it first, so accounts never mix. Data from before accounts
 * existed (no sync state yet) is kept and uploaded by the first sync.
 */
export async function setAccount(db: MacroDB, userId: string, email: string): Promise<void> {
  const state = await getSyncState(db);
  if (state && state.userId !== userId) await clearLocalData(db);
  if (state && state.userId === userId) {
    if (state.email !== email) await db.syncState.update('state', { email });
    return;
  }
  await db.syncState.put({ id: 'state', userId, email, linked: false, cursor: null, lastSyncedAt: null });
}
