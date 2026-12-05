import { createContext, useContext, type ReactNode } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { DEFAULT_SETTINGS, withSettingsDefaults } from '../domain/constants';
import type { Settings } from '../domain/types';
import { db } from './db';

const SettingsContext = createContext<Settings>(DEFAULT_SETTINGS);

/**
 * `initial` is loaded before the first render (main.tsx), so the UI never sees a
 * placeholder (which would e.g. flash the first-run prompt for returning users).
 */
export function SettingsProvider({ initial, children }: { initial: Settings; children: ReactNode }) {
  const live = useLiveQuery(() => db.settings.get('settings'), [], initial);
  const settings = live ? withSettingsDefaults(live) : initial;
  return <SettingsContext.Provider value={settings}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Settings {
  return useContext(SettingsContext);
}
