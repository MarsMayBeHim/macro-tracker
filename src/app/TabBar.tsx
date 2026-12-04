import type { ComponentType } from 'react';
import { HistoryIcon, SavedIcon, SettingsIcon, TodayIcon } from '../components/icons';
import { TABS, TAB_LABELS, type Tab } from './routes';
import styles from './TabBar.module.css';

const ICONS: Record<Tab, ComponentType<{ size?: number }>> = {
  today: TodayIcon,
  saved: SavedIcon,
  history: HistoryIcon,
  settings: SettingsIcon,
};

interface Props {
  active: Tab;
  onSelect: (tab: Tab) => void;
}

export function TabBar({ active, onSelect }: Props) {
  return (
    <nav className={styles.bar} aria-label="Main">
      <ul className={styles.list}>
        {TABS.map((tab) => {
          const Icon = ICONS[tab];
          const isActive = tab === active;
          return (
            <li key={tab}>
              <a
                href={`#/${tab}`}
                className={styles.tab}
                aria-current={isActive ? 'page' : undefined}
                onClick={(e) => {
                  e.preventDefault();
                  onSelect(tab);
                }}
              >
                <Icon size={24} />
                <span className={styles.label}>{TAB_LABELS[tab]}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
