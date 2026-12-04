export const TABS = ['today', 'saved', 'history', 'settings'] as const;
export type Tab = (typeof TABS)[number];

export const TAB_LABELS: Record<Tab, string> = {
  today: 'Today',
  saved: 'Saved',
  history: 'History',
  settings: 'Settings',
};

export function parseTab(hash: string): Tab {
  const name = hash.replace(/^#\/?/, '');
  return (TABS as readonly string[]).includes(name) ? (name as Tab) : 'today';
}

/** Navigate from anywhere (the hash router listens for hashchange). */
export function goToTab(tab: Tab): void {
  window.location.hash = `/${tab}`;
}
