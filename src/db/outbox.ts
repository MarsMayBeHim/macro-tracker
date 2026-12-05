import type Dexie from 'dexie';
import type { DBCore, DBCoreMutateRequest, DBCoreMutateResponse, DBCoreTable, Middleware } from 'dexie';

/**
 * Change tracking for sync.
 *
 * A Dexie DBCore middleware sits under every write to the synced tables. Whenever a row is
 * added, changed or deleted it records "table:id" in the `outbox` store, in the same
 * transaction, so a change is never saved without also being queued (and vice versa).
 * The outbox holds keys only: at push time the current row is read (missing row = delete).
 *
 * Writes that come *from* the server are made inside `silently(...)` and aren't queued.
 */

export const SYNCED_TABLES = ['entries', 'savedFoods', 'settings', 'water'] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];

export interface OutboxItem {
  /** `${table}:${id}` */
  key: string;
  table: SyncedTable;
  id: string;
  /** Increases on every change; a push only clears items whose `at` didn't move meanwhile. */
  at: number;
}

export const isSyncedTable = (name: string): name is SyncedTable => (SYNCED_TABLES as readonly string[]).includes(name);

export const outboxKey = (table: SyncedTable, id: string) => `${table}:${id}`;

let lastAt = 0;
/** Monotonic within this page, and roughly wall-clock across reloads. */
export function nextChangeStamp(): number {
  lastAt = Math.max(Date.now(), lastAt + 1);
  return lastAt;
}

// IDB transactions whose writes should not be queued (applying server data, clearing on sign-out).
const silentTransactions = new WeakSet<object>();

/** Runs `fn` in a read-write transaction whose writes to synced tables are NOT added to the outbox. */
export function silently<T>(db: Dexie, tableNames: string[], fn: () => Promise<T>): Promise<T> {
  return db.transaction('rw', tableNames, async (tx) => {
    silentTransactions.add(tx.idbtrans);
    return fn();
  });
}

type Listener = () => void;
const listeners = new Set<Listener>();

/** Called (synchronously, before commit) whenever a local write queues changes. Consumers should debounce. */
export function onLocalChange(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Keys a write touches. Range deletes (e.g. Table.clear()) need a lookup first, so that case is a promise. */
function affectedKeys(table: DBCoreTable, req: DBCoreMutateRequest): unknown[] | Promise<unknown[]> {
  switch (req.type) {
    case 'add':
    case 'put':
      return req.keys ?? req.values.map((v) => table.schema.primaryKey.extractKey!(v));
    case 'delete':
      return req.keys;
    case 'deleteRange':
      return table
        .query({ trans: req.trans, values: false, query: { index: table.schema.primaryKey, range: req.range } })
        .then((res) => res.result);
  }
}

function succeeded(keys: unknown[], res: DBCoreMutateResponse): unknown[] {
  if (!res.numFailures) return keys;
  return keys.filter((_, i) => !res.failures[i]);
}

export const outboxMiddleware: Middleware<DBCore> = {
  stack: 'dbcore',
  name: 'SyncOutbox',
  // Above Observability (level 0), so liveQuery still sees outbox writes.
  level: 1,
  create(down) {
    return {
      ...down,
      transaction(stores, mode, options) {
        // Any read-write transaction touching a synced table also needs the outbox in scope.
        const scope =
          mode === 'readwrite' && stores.some(isSyncedTable) && !stores.includes('outbox') ? [...stores, 'outbox'] : stores;
        return down.transaction(scope, mode, options);
      },
      table(name) {
        const table = down.table(name);
        if (!isSyncedTable(name)) return table;
        return {
          ...table,
          // Written with .then() rather than async/await on purpose: the layers below read Dexie's
          // transaction zone, which survives Dexie promise callbacks but not a native await.
          mutate(req) {
            if (silentTransactions.has(req.trans)) return table.mutate(req);
            const record = (keys: unknown[], res: DBCoreMutateResponse) => {
              const changed = succeeded(keys, res).filter((k) => k != null);
              if (changed.length === 0) return res;
              const at = nextChangeStamp();
              const values: OutboxItem[] = changed.map((k) => {
                const id = String(k);
                return { key: outboxKey(name, id), table: name, id, at };
              });
              return down
                .table('outbox')
                .mutate({ type: 'put', trans: req.trans, values })
                .then(() => {
                  listeners.forEach((l) => l());
                  return res;
                });
            };
            const keys = affectedKeys(table, req);
            if (Array.isArray(keys)) return table.mutate(req).then((res) => record(keys, res));
            return keys.then((k) => table.mutate(req).then((res) => record(k, res)));
          },
        };
      },
    };
  },
};
