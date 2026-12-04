/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// Tests run in a fixed timezone with DST so local-date logic is exercised deterministically.
if (process.env.VITEST) process.env.TZ = 'America/New_York';

/**
 * Public base path — the ONE place to change it.
 * '/' for a root domain (Netlify, Vercel, custom domain),
 * '/<repo-name>/' for GitHub Pages project sites.
 * Can be overridden at build time: BASE_PATH=/macro-tracker/ npm run build
 */
const BASE_PATH = process.env.BASE_PATH ?? '/';
if (!/^\/([\w.-]+\/)*$/.test(BASE_PATH)) {
  // Git Bash on Windows rewrites "/repo/" into "C:/Program Files/Git/repo/". Fail loudly instead.
  throw new Error(`BASE_PATH must look like "/" or "/repo-name/", got "${BASE_PATH}". In Git Bash, prefix the command with MSYS_NO_PATHCONV=1.`);
}

// Light app background; used for the Android splash screen and title bar.
const BACKGROUND = '#f4f5f7';

export default defineConfig({
  base: BASE_PATH,
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '1.0.0'),
  },
  plugins: [
    react(),
    VitePWA({
      // Ask before swapping in a new version, so an update never reloads the page mid-entry.
      registerType: 'prompt',
      includeAssets: ['icons/icon.svg', 'icons/favicon-32.png', 'icons/apple-touch-icon-180.png'],
      manifest: {
        id: BASE_PATH,
        name: 'Macro Tracker',
        short_name: 'Macros',
        description: 'Fast, private calorie and macro tracking. Works offline; your data stays on your device.',
        start_url: BASE_PATH,
        scope: BASE_PATH,
        display: 'standalone',
        orientation: 'portrait',
        theme_color: BACKGROUND,
        background_color: BACKGROUND,
        categories: ['health', 'fitness', 'food'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Precache the whole app shell (including the lazily loaded History/Recharts chunk).
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
      },
      devOptions: { enabled: false },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
