import { useEffect } from 'react';
import type { ThemePref } from '../domain/types';

export const THEME_CACHE_KEY = 'mt-theme';

/**
 * Applies the theme preference to <html data-theme>. It's also mirrored to localStorage, which an
 * inline script in index.html reads before first paint to avoid a light/dark flash.
 * (The source of truth is still IndexedDB.)
 */
export function useThemeEffect(theme: ThemePref) {
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
    syncThemeColorMeta(theme);
    try {
      localStorage.setItem(THEME_CACHE_KEY, theme);
    } catch {
      // Storage may be unavailable (private mode); the flash is the only cost.
    }
  }, [theme]);
}

const THEME_BG = { light: '#f4f5f7', dark: '#0e1013' } as const;

/**
 * index.html has one theme-color per color scheme (media queries). With a manual override, point
 * both at the chosen theme's background; with 'system', restore the scheme-specific values.
 */
function syncThemeColorMeta(theme: ThemePref) {
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const scheme = meta.media.includes('dark') ? 'dark' : 'light';
    meta.content = theme === 'system' ? THEME_BG[scheme] : THEME_BG[theme];
  });
}
