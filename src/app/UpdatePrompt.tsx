import { useEffect } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { useToast } from '../components/Toast';

/** Registers the service worker; shows a toast when offline is ready or an update is waiting. */
export function UpdatePrompt() {
  const toast = useToast();
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisterError(error) {
      console.warn('Service worker registration failed', error);
    },
  });

  useEffect(() => {
    if (!offlineReady) return;
    toast({ message: 'Ready to work offline', duration: 3000 });
    setOfflineReady(false);
  }, [offlineReady, setOfflineReady, toast]);

  useEffect(() => {
    if (!needRefresh) return;
    toast({
      message: 'A new version is available',
      actionLabel: 'Reload',
      onAction: () => void updateServiceWorker(true),
      duration: 0,
    });
  }, [needRefresh, toast, updateServiceWorker]);

  return null;
}
