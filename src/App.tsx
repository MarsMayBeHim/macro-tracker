import type { Settings } from './domain/types';
import { AppShell } from './app/AppShell';
import { AppStateProvider } from './app/AppStateContext';
import { UpdatePrompt } from './app/UpdatePrompt';
import { WelcomeDialog } from './app/WelcomeDialog';
import { useThemeEffect } from './app/useThemeEffect';
import { ToastProvider } from './components/Toast';
import { SettingsProvider, useSettings } from './db/SettingsContext';

function ThemedApp() {
  const settings = useSettings();
  useThemeEffect(settings.theme);
  return (
    <>
      <AppShell />
      <WelcomeDialog />
      <UpdatePrompt />
    </>
  );
}

export function App({ initialSettings }: { initialSettings: Settings }) {
  return (
    <SettingsProvider initial={initialSettings}>
      <AppStateProvider>
        <ToastProvider>
          <ThemedApp />
        </ToastProvider>
      </AppStateProvider>
    </SettingsProvider>
  );
}
