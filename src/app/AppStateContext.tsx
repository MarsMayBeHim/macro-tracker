import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { todayKey } from '../domain/dates';

interface AppState {
  /** The day being viewed/logged to (shared by Today, Saved quick-add and History). */
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  today: string;
}

const AppStateContext = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [today, setToday] = useState(todayKey);
  const [selectedDate, setSelectedDateState] = useState(today);
  const todayRef = useRef(today);

  // A PWA can stay open across midnight. When the app becomes visible again on a new day,
  // move "today" forward, and keep following it if the user was looking at today.
  useEffect(() => {
    const refresh = () => {
      const now = todayKey();
      if (now === todayRef.current) return;
      const previous = todayRef.current;
      todayRef.current = now;
      setToday(now);
      setSelectedDateState((sel) => (sel === previous ? now : sel));
    };
    const onVisible = () => document.visibilityState === 'visible' && refresh();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', refresh);
    const interval = window.setInterval(refresh, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', refresh);
      window.clearInterval(interval);
    };
  }, []);

  const setSelectedDate = useCallback((date: string) => {
    // No logging into the future.
    setSelectedDateState(date > todayRef.current ? todayRef.current : date);
  }, []);

  const value = useMemo(() => ({ selectedDate, setSelectedDate, today }), [selectedDate, setSelectedDate, today]);
  return <AppStateContext.Provider value={value}>{children}</AppStateContext.Provider>;
}

export function useAppState(): AppState {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error('useAppState must be used inside AppStateProvider');
  return ctx;
}
