import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { MacroDB } from '../db/db';
import { addEntry, deleteEntry, updateEntry } from '../db/entriesRepo';
import { addSavedFood, updateSavedFood } from '../db/savedFoodsRepo';
import { eraseAllData, ensureSettings, updateSettings } from '../db/settingsRepo';
import { addWater, removeLastWater } from '../db/waterRepo';
import { DEFAULT_SETTINGS } from '../domain/constants';
import {
  clearLocalData,
  pendingCount,
  pullChanges,
  setAccount,
  syncOnce,
  type PushRow,
  type RemoteRecord,
  type SyncRemote,
} from './syncEngine';

/** In-memory stand-in for the `records` table of one user, with a server clock. */
class FakeServer {
  rows = new Map<string, RemoteRecord>();
  private clock = Date.parse('2026-06-01T00:00:00Z');
  pushCalls = 0;
  failNext = false;
  /** Rejects pushes of this kind, like an account database that predates it. */
  rejectKind: string | null = null;
  /** Runs during a push, before the server stores anything (to simulate concurrent local edits). */
  duringPush: (() => Promise<void>) | null = null;

  remote(): SyncRemote {
    return {
      push: async (rows: PushRow[]) => {
        this.pushCalls++;
        if (this.failNext) {
          this.failNext = false;
          throw new Error('network down');
        }
        if (this.rejectKind && rows.some((r) => r.kind === this.rejectKind)) {
          throw new Error('violates check constraint "records_kind_check"');
        }
        const hook = this.duringPush;
        this.duringPush = null;
        if (hook) await hook();
        for (const r of rows) {
          this.clock += 1;
          this.rows.set(`${r.kind}:${r.id}`, {
            ...structuredClone(r),
            updated_at: new Date(this.clock).toISOString(),
          });
        }
      },
      pull: async (since, limit) =>
        [...this.rows.values()]
          .filter((r) => since === null || Date.parse(r.updated_at) > Date.parse(since))
          .sort((a, b) => Date.parse(a.updated_at) - Date.parse(b.updated_at))
          .slice(0, limit)
          .map((r) => structuredClone(r)),
    };
  }

  live(kind: string) {
    return [...this.rows.values()].filter((r) => r.kind === kind && !r.deleted);
  }
}

const opened: MacroDB[] = [];
let n = 0;
function device(): MacroDB {
  const d = new MacroDB(`test-sync-${n++}`);
  opened.push(d);
  return d;
}
afterEach(async () => {
  await Promise.all(opened.splice(0).map((d) => d.delete()));
});

const lunch = { date: '2026-06-10', meal: 'lunch' as const, name: 'Soup', calories: 200, protein: 8, carbs: 20, fat: 6 };
const oats = { name: 'Oats', calories: 150, protein: 5, carbs: 27, fat: 3 };

async function signedInDevice(server: FakeServer, user = 'user-1') {
  const d = device();
  await ensureSettings(d);
  await setAccount(d, user, 'me@example.com');
  await syncOnce(d, server.remote());
  return d;
}

describe('sync between two devices', () => {
  it('moves entries, foods and settings from one device to another', async () => {
    const server = new FakeServer();
    const phone = await signedInDevice(server);
    const e = await addEntry(lunch, phone);
    const f = await addSavedFood(oats, phone);
    await updateSettings({ onboarded: true, goals: { calories: 2500, protein: 180, carbs: 250, fat: 70 } }, phone);
    expect(await pendingCount(phone)).toBe(3);

    expect(await syncOnce(phone, server.remote())).toEqual({ pushed: 3, pulled: 3 }); // own changes come back once
    expect(await pendingCount(phone)).toBe(0);

    const laptop = await signedInDevice(server);
    expect(await laptop.entries.get(e.id)).toEqual(e);
    expect(await laptop.savedFoods.get(f.id)).toEqual(f);
    const s = await laptop.settings.get('settings');
    expect(s?.goals.calories).toBe(2500);
    expect(s?.onboarded).toBe(true);
    expect(await pendingCount(laptop)).toBe(0); // pulled data isn't queued back up
  });

  it('propagates edits and deletes', async () => {
    const server = new FakeServer();
    const a = await signedInDevice(server);
    const e = await addEntry(lunch, a);
    const f = await addSavedFood(oats, a);
    await syncOnce(a, server.remote());
    const b = await signedInDevice(server);

    await deleteEntry(e.id, b);
    await updateSavedFood(f.id, { calories: 160 }, b);
    await syncOnce(b, server.remote());
    await syncOnce(a, server.remote());

    expect(await a.entries.get(e.id)).toBeUndefined();
    expect((await a.savedFoods.get(f.id))?.calories).toBe(160);
    expect(server.rows.get(`entry:${e.id}`)?.deleted).toBe(true);
  });

  it('keeps a pending local edit over an incoming one (last write wins)', async () => {
    const server = new FakeServer();
    const a = await signedInDevice(server);
    const e = await addEntry(lunch, a);
    await syncOnce(a, server.remote());
    const b = await signedInDevice(server);

    await updateEntry(e.id, { calories: 300 }, b);
    await syncOnce(b, server.remote()); // server: 300
    await updateEntry(e.id, { calories: 400 }, a); // a edits later, offline

    await syncOnce(a, server.remote());
    expect((await a.entries.get(e.id))?.calories).toBe(400);
    await syncOnce(b, server.remote());
    expect((await b.entries.get(e.id))?.calories).toBe(400);
  });

  it('erasing all data on one device erases it everywhere', async () => {
    const server = new FakeServer();
    const a = await signedInDevice(server);
    await addEntry(lunch, a);
    await updateSettings({ onboarded: true }, a);
    await syncOnce(a, server.remote());
    const b = await signedInDevice(server);
    expect(await b.entries.count()).toBe(1);

    await eraseAllData(a);
    await syncOnce(a, server.remote());
    await syncOnce(b, server.remote());
    expect(await b.entries.count()).toBe(0);
    expect((await b.settings.get('settings'))?.onboarded).toBe(false); // first-run prompt shows again
  });
});

describe('water', () => {
  it('syncs drinks between devices, and adding on both never loses one', async () => {
    const server = new FakeServer();
    const phone = await signedInDevice(server);
    const laptop = await signedInDevice(server);
    await addWater('2026-06-10', 250, phone);
    await addWater('2026-06-10', 500, laptop);
    await syncOnce(phone, server.remote());
    await syncOnce(laptop, server.remote());
    await syncOnce(phone, server.remote());
    const total = async (d: MacroDB) => (await d.water.toArray()).reduce((sum, w) => sum + w.ml, 0);
    expect(await total(phone)).toBe(750);
    expect(await total(laptop)).toBe(750);

    await removeLastWater('2026-06-10', laptop);
    await syncOnce(laptop, server.remote());
    await syncOnce(phone, server.remote());
    expect(await phone.water.count()).toBe(1);
  });

  it("keeps syncing everything else if the account database doesn't accept water yet", async () => {
    const server = new FakeServer();
    server.rejectKind = 'water';
    const phone = await signedInDevice(server);
    await addEntry(lunch, phone);
    await addWater('2026-06-10', 250, phone);
    await expect(syncOnce(phone, server.remote())).rejects.toThrow(/records_kind_check/);
    expect(server.live('entry')).toHaveLength(1);
    expect(await pendingCount(phone)).toBe(1); // the drink waits for the database update

    server.rejectKind = null; // schema.sql re-run
    await syncOnce(phone, server.remote());
    expect(server.live('water')).toHaveLength(1);
    expect(await pendingCount(phone)).toBe(0);
  });
});

describe('first sync after sign-in (linking)', () => {
  it("uploads data that was on the device before accounts, without overwriting the account's", async () => {
    const server = new FakeServer();
    const first = await signedInDevice(server);
    const remoteEntry = await addEntry({ ...lunch, name: 'From account' }, first);
    await updateSettings({ onboarded: true, theme: 'dark' }, first);
    await syncOnce(first, server.remote());

    // An older install: local data, set up, never signed in.
    const old = device();
    await ensureSettings(old);
    await updateSettings({ onboarded: true, theme: 'light' }, old);
    const localEntry = await addEntry({ ...lunch, name: 'Old local' }, old);
    await old.outbox.clear(); // data written before this version had no outbox

    await setAccount(old, 'user-1', 'me@example.com');
    await syncOnce(old, server.remote());

    expect((await old.entries.toArray()).map((e) => e.name).sort()).toEqual(['From account', 'Old local']);
    expect((await old.settings.get('settings'))?.theme).toBe('dark'); // the account's settings win
    expect(server.live('entry').map((r) => r.id).sort()).toEqual([remoteEntry.id, localEntry.id].sort());
    expect(await pendingCount(old)).toBe(0);
  });

  it('uploads local settings only if the account has none and they were set up', async () => {
    const server = new FakeServer();
    const fresh = await signedInDevice(server); // brand-new install: default settings
    expect(server.live('settings')).toHaveLength(0);

    const used = device();
    await updateSettings({ onboarded: true, theme: 'dark' }, used);
    await setAccount(used, 'user-1', 'me@example.com');
    await syncOnce(used, server.remote());
    expect(server.live('settings')).toHaveLength(1);

    await syncOnce(fresh, server.remote());
    expect((await fresh.settings.get('settings'))?.theme).toBe('dark');
  });
});

describe('reliability', () => {
  it('keeps the queue when a push fails, and sends it next time', async () => {
    const server = new FakeServer();
    const a = await signedInDevice(server);
    await addEntry(lunch, a);
    server.failNext = true;
    await expect(syncOnce(a, server.remote())).rejects.toThrow('network down');
    expect(await pendingCount(a)).toBe(1);
    await syncOnce(a, server.remote());
    expect(await pendingCount(a)).toBe(0);
    expect(server.live('entry')).toHaveLength(1);
  });

  it("doesn't lose an edit made while a push is in flight", async () => {
    const server = new FakeServer();
    const a = await signedInDevice(server);
    const e = await addEntry(lunch, a);
    server.duringPush = async () => {
      await updateEntry(e.id, { calories: 999 }, a);
    };
    await syncOnce(a, server.remote());
    // The in-flight push carried the old value; the edit is either still queued or already re-sent.
    if ((await pendingCount(a)) > 0) await syncOnce(a, server.remote());
    expect((server.rows.get(`entry:${e.id}`)?.data as { calories: number }).calories).toBe(999);
    expect((await a.entries.get(e.id))?.calories).toBe(999);
  });

  it('pulls in pages and advances the cursor', async () => {
    const server = new FakeServer();
    const a = await signedInDevice(server);
    for (let i = 0; i < 12; i++) await addEntry({ ...lunch, name: `e${i}` }, a);
    await syncOnce(a, server.remote());

    const b = device();
    await setAccount(b, 'user-1', 'me@example.com');
    await pullChanges(b, server.remote(), { linking: true, pageSize: 5 });
    expect(await b.entries.count()).toBe(12);
    const state = await b.syncState.get('state');
    expect(state?.cursor).toBe([...server.rows.values()].map((r) => r.updated_at).sort().at(-1));
    // Pulling again (with the overlap window) is harmless.
    await pullChanges(b, server.remote(), { pageSize: 5 });
    expect(await b.entries.count()).toBe(12);
    expect(await pendingCount(b)).toBe(0);
  });

  it('skips malformed records from the server', async () => {
    const server = new FakeServer();
    const a = await signedInDevice(server);
    server.rows.set('entry:bad', {
      kind: 'entry',
      id: 'bad',
      data: { id: 'bad', calories: 'lots' },
      deleted: false,
      updated_at: '2026-07-01T00:00:00.000Z',
    });
    server.rows.set('entry:mismatch', {
      kind: 'entry',
      id: 'mismatch',
      data: { ...lunch, id: 'other', timestamp: 1 },
      deleted: false,
      updated_at: '2026-07-01T00:00:01.000Z',
    });
    await syncOnce(a, server.remote());
    expect(await a.entries.count()).toBe(0);
  });
});

describe('accounts on one device', () => {
  it('clears the data when a different account signs in, keeps it for the same one', async () => {
    const server = new FakeServer();
    const d = await signedInDevice(server, 'user-1');
    await addEntry(lunch, d);
    await setAccount(d, 'user-1', 'new@example.com');
    expect(await d.entries.count()).toBe(1);
    expect((await d.syncState.get('state'))?.email).toBe('new@example.com');

    await setAccount(d, 'user-2', 'other@example.com');
    expect(await d.entries.count()).toBe(0);
    expect(await pendingCount(d)).toBe(0);
    expect(await d.syncState.get('state')).toMatchObject({ userId: 'user-2', linked: false, cursor: null });
  });

  it('sign-out clears local data without queuing deletes for the account', async () => {
    const server = new FakeServer();
    const d = await signedInDevice(server);
    await addEntry(lunch, d);
    await syncOnce(d, server.remote());
    await clearLocalData(d);
    expect(await d.entries.count()).toBe(0);
    expect(await d.settings.get('settings')).toEqual(DEFAULT_SETTINGS);
    expect(await pendingCount(d)).toBe(0);
    expect(await d.syncState.get('state')).toBeUndefined();
    expect(server.live('entry')).toHaveLength(1);
  });
});
