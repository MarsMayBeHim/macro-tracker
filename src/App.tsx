import type { ReactNode } from 'react';
import type { Settings } from './domain/types';
import type { SyncState } from './db/db';
import { AccountProvider } from './account/AccountContext';
import { AuthGate } from './account/AuthGate';
import { SetPasswordSheet } from './account/SetPasswordSheet';
import { AppShell } from './app/AppShell';
import { AppStateProvider } from './app/AppStateContext';
import { UpdatePrompt } from './app/UpdatePrompt';
import { WelcomeDialog } from './app/WelcomeDialog';
import { useThemeEffect } from './app/useThemeEffect';
import { ToastProvider } from './components/Toast';
import { SettingsProvider, useSettings } from './db/SettingsContext';

function Themed({ children }: { children: ReactNode }) {
  const settings = useSettings();
  useThemeEffect(settings.theme);
  return children;
}

export function App({ initialSettings, initialAccount }: { initialSettings: Settings; initialAccount: SyncState | null }) {
  return (
    <SettingsProvider initial={initialSettings}>
      <Themed>
        <ToastProvider>
          <AccountProvider initial={initialAccount}>
            <AuthGate>
              <AppStateProvider>
                <AppShell />
                <WelcomeDialog />
              </AppStateProvider>
            </AuthGate>
            <SetPasswordSheet />
            <UpdatePrompt />
          </AccountProvider>
        </ToastProvider>
      </Themed>
    </SettingsProvider>
  );
}
