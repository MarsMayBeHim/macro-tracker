import { createClient, isAuthRetryableFetchError, type SupabaseClient } from '@supabase/supabase-js';
import type { PushRow, RemoteRecord, SyncRemote } from './syncEngine';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;

// ---- Password recovery ----
// Supabase announces PASSWORD_RECOVERY right after reading the reset link, long before React has
// mounted (the app first loads IndexedDB), so a listener added from a component misses it.
// Capture it here instead: from the link itself (read before Supabase clears the URL), and from a
// listener registered as soon as the client exists.

let recoveryPending = typeof window !== 'undefined' && /(?:^#|&)type=recovery(?:&|$)/.test(window.location.hash);
const recoveryListeners = new Set<() => void>();

/** True if the app was opened from a password-reset link and no new password has been set yet. */
export function isRecoveryPending(): boolean {
  return recoveryPending;
}

export function clearRecovery(): void {
  recoveryPending = false;
}

export function onRecovery(listener: () => void): () => void {
  recoveryListeners.add(listener);
  return () => recoveryListeners.delete(listener);
}

/**
 * Null when the build has no Supabase settings (see SUPABASE.md); the app then shows a setup screen.
 *
 * Sessions persist in localStorage and the access token refreshes itself, so people stay signed in
 * until they choose Sign out. Refresh tokens don't expire on Supabase's default settings.
 */
export const supabase: SupabaseClient | null =
  url && key
    ? createClient(url, key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          // Picks up the session from email links (confirm sign-up, reset password).
          detectSessionInUrl: true,
          // Implicit flow: the link carries the session itself, so it also works when it opens in a
          // different browser than the one that asked for it (common on phones).
          flowType: 'implicit',
          storageKey: 'macro-tracker-auth',
        },
      })
    : null;

supabase?.auth.onAuthStateChange((event) => {
  if (event !== 'PASSWORD_RECOVERY') return;
  recoveryPending = true;
  recoveryListeners.forEach((l) => l());
});

/** Where email links send people back to: the app's own URL (respects the GitHub Pages subpath). */
export function authRedirectUrl(): string {
  return new URL(import.meta.env.BASE_URL, window.location.origin).href;
}

export type SessionCheck = { kind: 'ok'; userId: string } | { kind: 'offline' } | { kind: 'signedOut' };

/**
 * Is there a usable session right now? An expired token that can't refresh because of the network
 * is "offline", not "signed out": the session is kept and refreshes once the connection is back.
 */
export async function checkSession(client: SupabaseClient): Promise<SessionCheck> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return { kind: 'offline' };
  const { data, error } = await client.auth.getSession();
  if (data.session) return { kind: 'ok', userId: data.session.user.id };
  if (error && isAuthRetryableFetchError(error)) return { kind: 'offline' };
  return { kind: 'signedOut' };
}

const RECORD_COLUMNS = 'kind,id,data,deleted,updated_at';

/** The `records` table (supabase/schema.sql) as a SyncRemote. Row Level Security limits it to this user. */
export function createSupabaseRemote(client: SupabaseClient, userId: string): SyncRemote {
  return {
    async push(rows: PushRow[]) {
      const { error } = await client
        .from('records')
        .upsert(
          rows.map((r) => ({ user_id: userId, kind: r.kind, id: r.id, data: r.data, deleted: r.deleted })),
          { onConflict: 'user_id,kind,id' },
        );
      if (error) {
        // The account database predates a newer kind of record (e.g. water): schema.sql needs re-running.
        if (error.code === '23514' && error.message.includes('records_kind_check')) {
          throw new Error('the account database needs an update (re-run supabase/schema.sql in Supabase)');
        }
        throw new Error(error.message);
      }
    },
    async pull(since, limit) {
      let query = client
        .from('records')
        .select(RECORD_COLUMNS)
        .eq('user_id', userId)
        .order('updated_at', { ascending: true })
        .limit(limit);
      if (since !== null) query = query.gt('updated_at', since);
      const { data, error } = await query;
      if (error) throw new Error(error.message);
      return data as RemoteRecord[];
    },
  };
}

