import { useCallback, useEffect, useState } from 'react';
import { parseTab, type Tab } from './routes';

/**
 * Minimal hash router: '#/today', '#/saved', ...
 * Hash routing works under any base path (GitHub Pages subpaths) with no server rewrites.
 */
export function useHashRoute(): [Tab, (tab: Tab) => void] {
  const [tab, setTab] = useState<Tab>(() => parseTab(window.location.hash));

  useEffect(() => {
    const onHashChange = () => setTab(parseTab(window.location.hash));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigate = useCallback((next: Tab) => {
    if (parseTab(window.location.hash) !== next) window.location.hash = `/${next}`;
  }, []);

  return [tab, navigate];
}
