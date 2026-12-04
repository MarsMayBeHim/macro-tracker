/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Public base path — the ONE place to change it.
 * '/' for a root domain (Netlify, Vercel, custom domain),
 * '/<repo-name>/' for GitHub Pages project sites.
 * Can be overridden at build time: BASE_PATH=/macro-tracker/ npm run build
 */
// Tests run in a fixed timezone with DST so local-date logic is exercised deterministically.
if (process.env.VITEST) process.env.TZ = 'America/New_York';

const BASE_PATH = process.env.BASE_PATH ?? '/';

export default defineConfig({
  base: BASE_PATH,
  define: {
    __APP_VERSION__: JSON.stringify(process.env.npm_package_version ?? '1.0.0'),
  },
  plugins: [react()],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
