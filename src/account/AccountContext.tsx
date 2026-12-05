import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import type { Session } from '@supabase/supabase-js';
import { db, type SyncState } from '../db/db';
import { checkSession, clearRecovery, createSupabaseRemote, isRecoveryPending, onRecovery, supabase } from '../sync/supabase';
import { INITIAL_STATUS, SyncController, type SyncStatus } from '../sync/syncController';
import { clearLocalData, setAccount } from '../sync/syncEngine';

interface AccountApi {
  /** The account this device's data belongs to; null = signed out. */
  account: SyncState | null;
  status: SyncStatus;
  /** True after opening a password-reset link, until a new password is set. */
  recovering: boolean;
  endRecovery: () => void;
  syncNow: () => Promise<void>;
  /** Explicit sign-out: the only way a session ends. Clears this device's data (it's in the account). */
  signOut: () => Promise<void>;
}

const AccountContext = createContext<AccountApi | null>(null);

export function useAccount(): AccountApi {
  const ctx = useContext(AccountContext);
  if (!ctx) throw new Error('useAccount needs <AccountProvider>');
  return ctx;
}

const noopSubscribe = () => () => {};
const idleSnapshot = () => INITIAL_STATUS;

/**
 * Being signed in = this device has an account in its sync state (IndexedDB), not "the token is
 * valid right now". So the app opens offline, and a session that can't refresh never locks
 * anyone out: they keep using the app and are asked to sign in again only to resume syncing.
 */
export function AccountProvider({ initial, children }: { initial: SyncState | null; children: ReactNode }) {
  const account = useLiveQuery(async () => (await db.syncState.get('state')) ?? null, [], initial);
  const userId = account?.userId ?? null;
  const [controller, setController] = useState<SyncController | null>(null);
  const controllerRef = useRef<SyncController | null>(null);
  // Read at startup: the recovery signal arrives before this component mounts (see sync/supabase.ts).
  const [recovering, setRecovering] = useState(isRecoveryPending);
  const signingOut = useRef(false);
  const adopting = useRef<Promise<void>>(Promise.resolve());

  // Supabase auth events → which account this device belongs to.
  useEffect(() => {
    if (!supabase) return;
    const adopt = (session: Session) => {
      // Serialized: INITIAL_SESSION and SIGNED_IN can arrive back to back.
      adopting.current = adopting.current.then(async () => {
        if (signingOut.current) return;
        await setAccount(db, session.user.id, session.user.email ?? '');
        void controllerRef.current?.syncNow();
      });
    };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      // Supabase advises not to await its own calls inside this callback; defer the work.
      setTimeout(() => {
        if (session && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'USER_UPDATED')) adopt(session);
        else if (event === 'TOKEN_REFRESHED') void controllerRef.current?.syncNow();
        else if (event === 'SIGNED_OUT') void controllerRef.current?.syncNow(); // shows "sign in again to sync"
      }, 0);
    });
    // A reset link can also arrive while the app is already open.
    const offRecovery = onRecovery(() => setRecovering(true));
    return () => {
      data.subscription.unsubscribe();
      offRecovery();
    };
  }, []);

  // One sync controller per signed-in account.
  useEffect(() => {
    if (!supabase || !userId) return;
    const client = supabase;
    const c = new SyncController(db, createSupabaseRemote(client, userId), userId, () => checkSession(client));
    controllerRef.current = c;
    setController(c);
    c.start();
    return () => {
      void c.stop();
      if (controllerRef.current === c) controllerRef.current = null;
      setController((cur) => (cur === c ? null : cur));
    };
  }, [userId]);

  const status = useSyncExternalStore(controller?.subscribe ?? noopSubscribe, controller?.getSnapshot ?? idleSnapshot);

  const syncNow = useCallback(async () => {
    await controllerRef.current?.syncNow();
  }, []);

  const signOut = useCallback(async () => {
    signingOut.current = true;
    try {
      await controllerRef.current?.stop();
      // 'local': ends the session on this device only; other devices stay signed in.
      await supabase?.auth.signOut({ scope: 'local' }).catch(() => {});
      await clearLocalData(db);
    } finally {
      signingOut.current = false;
    }
  }, []);

  const endRecovery = useCallback(() => {
    clearRecovery();
    setRecovering(false);
  }, []);

  const value = useMemo(
    () => ({ account: account ?? null, status, recovering, endRecovery, syncNow, signOut }),
    [account, status, recovering, endRecovery, syncNow, signOut],
  );
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
