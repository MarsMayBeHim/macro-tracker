import { Suspense, lazy, type ComponentType } from 'react';
import { TabBar } from './TabBar';
import { useHashRoute } from './useHashRoute';
import { TAB_LABELS, type Tab } from './routes';
import TodayPage from '../features/today/TodayPage';
import SavedPage from '../features/saved/SavedPage';
import SettingsPage from '../features/settings/SettingsPage';
import styles from './AppShell.module.css';

// History pulls in Recharts (~100 kB gz), so it is split into its own chunk.
const HistoryPage = lazy(() => import('../features/history/HistoryPage'));

const pages: Record<Tab, ComponentType> = {
  today: TodayPage,
  saved: SavedPage,
  history: HistoryPage,
  settings: SettingsPage,
};

export function AppShell() {
  const [tab, navigate] = useHashRoute();
  const Page = pages[tab];

  return (
    <div className={styles.shell}>
      <main className={styles.main} id="main" aria-label={TAB_LABELS[tab]}>
        <Suspense fallback={<div className={styles.loading} aria-busy="true" />}>
          <div key={tab} className={styles.page}>
            <Page />
          </div>
        </Suspense>
      </main>
      <TabBar active={tab} onSelect={navigate} />
    </div>
  );
}
