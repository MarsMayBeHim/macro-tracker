import type { MacroDB } from '../db/db';
import { onLocalChange } from '../db/outbox';
import type { SessionCheck } from './supabase';
import { getSyncState, pendingCount, syncOnce, type SyncRemote } from './syncEngine';

export type SyncPhase = 'idle' | 'syncing' | 'offline' | 'error' | 'signedOut';

export interface SyncStatus {
  phase: SyncPhase;
  /** Local changes not yet uploaded. */
  pending: number;
  lastSyncedAt: string | null;
  error: string | null;
}

export const INITIAL_STATUS: SyncStatus = { phase: 'idle', pending: 0, lastSyncedAt: null, error: null };

const LOCAL_CHANGE_DELAY = 1500;
const PERIODIC_MS = 2 * 60 * 1000;
const MAX_RETRY_MS = 5 * 60 * 1000;

/**
 * Decides *when* to sync: on start, after local edits (debounced), when the app comes back to the
 * foreground or online, every couple of minutes while visible, and with backoff after failures.
 * Only one sync runs at a time; requests during a sync queue exactly one follow-up run.
 */
export class SyncController {
  private status: SyncStatus = INITIAL_STATUS;
  private listeners = new Set<() => void>();
  private running: Promise<void> | null = null;
  private again = false;
  private stopped = false;
  private timers = { debounce: 0, retry: 0, periodic: 0, pending: 0 };
  private retryMs = 0;
  private cleanups: (() => void)[] = [];

  constructor(
    private db: MacroDB,
    private remote: SyncRemote,
    private userId: string,
    private checkSession: () => Promise<SessionCheck>,
  ) {}

  start(): void {
    const onOnline = () => void this.syncNow();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void this.syncNow();
    };
    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisible);
    this.cleanups.push(
      () => window.removeEventListener('online', onOnline),
      () => document.removeEventListener('visibilitychange', onVisible),
      onLocalChange(() => {
        this.schedule(LOCAL_CHANGE_DELAY);
        window.clearTimeout(this.timers.pending);
        this.timers.pending = window.setTimeout(() => void this.refreshCounts(), 300);
      }),
    );
    this.timers.periodic = window.setInterval(() => {
      if (document.visibilityState === 'visible') void this.syncNow();
    }, PERIODIC_MS);
    void this.refreshCounts();
    void this.syncNow();
  }

  /** Stops scheduling; resolves when any sync in flight has finished (or after `waitMs`). */
  async stop(waitMs = 3000): Promise<void> {
    this.stopped = true;
    this.cleanups.splice(0).forEach((fn) => fn());
    window.clearTimeout(this.timers.debounce);
    window.clearTimeout(this.timers.retry);
    window.clearTimeout(this.timers.pending);
    window.clearInterval(this.timers.periodic);
    if (this.running) {
      await Promise.race([this.running.catch(() => {}), new Promise((r) => setTimeout(r, waitMs))]);
    }
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  getSnapshot = (): SyncStatus => this.status;

  /** Sync as soon as possible. Resolves when that sync (and any queued follow-up) is done. */
  syncNow(): Promise<void> {
    if (this.stopped) return Promise.resolve();
    window.clearTimeout(this.timers.debounce);
    if (this.running) {
      this.again = true;
      return this.running;
    }
    this.running = (async () => {
      try {
        do {
          this.again = false;
          await this.runOnce();
        } while (this.again && !this.stopped);
      } finally {
        this.running = null;
      }
    })();
    return this.running;
  }

  private schedule(ms: number) {
    if (this.stopped) return;
    window.clearTimeout(this.timers.debounce);
    this.timers.debounce = window.setTimeout(() => void this.syncNow(), ms);
  }

  private set(patch: Partial<SyncStatus>) {
    this.status = { ...this.status, ...patch };
    this.listeners.forEach((l) => l());
  }

  private async refreshCounts() {
    const [pending, state] = await Promise.all([pendingCount(this.db), getSyncState(this.db)]);
    if (!this.stopped) this.set({ pending, lastSyncedAt: state?.lastSyncedAt ?? null });
  }

  private retryLater() {
    if (this.stopped) return;
    this.retryMs = Math.min(this.retryMs ? this.retryMs * 2 : 15_000, MAX_RETRY_MS);
    window.clearTimeout(this.timers.retry);
    this.timers.retry = window.setTimeout(() => void this.syncNow(), this.retryMs);
  }

  private async runOnce() {
    const session = await this.checkSession();
    if (this.stopped) return;
    if (session.kind === 'offline') {
      this.set({ phase: 'offline', error: null });
      await this.refreshCounts();
      return; // the 'online' event triggers the next try
    }
    if (session.kind === 'signedOut' || session.userId !== this.userId) {
      // Never sign anyone out from here: the data stays and syncing resumes after signing in again.
      this.set({ phase: 'signedOut', error: null });
      await this.refreshCounts();
      return;
    }
    this.set({ phase: 'syncing', error: null });
    try {
      await syncOnce(this.db, this.remote);
      this.retryMs = 0;
      window.clearTimeout(this.timers.retry);
      if (!this.stopped) this.set({ phase: 'idle', error: null });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const network = navigator.onLine === false || /fetch|network|load failed/i.test(message);
      if (!this.stopped) this.set(network ? { phase: 'offline', error: null } : { phase: 'error', error: message });
      this.retryLater();
    } finally {
      await this.refreshCounts();
    }
  }
}
