# Decisions

Short notes on non-obvious choices. Newest phase at the bottom.

## Phase 1 — Setup
- **Node installed portably**: the machine had no Node.js, so I unpacked the official Node v26.14.0 LTS zip (SHA-256 verified against nodejs.org) into `%LOCALAPPDATA%\Programs\nodejs`. It's **not on your PATH**; see MORNING.md.
- **TypeScript 7 (native `tsc`)**: it's the current release and works with `tsc -b` and Vite 8. If an editor plugin complains, pin `typescript@6`; nothing depends on TS 7 specifics.
- **Hash router instead of react-router**: there are only 4 flat tabs. Hash URLs (`#/history`) work under any base path (GitHub Pages subpath) with no 404 fallback trick, and add 0 dependencies.
- **Only History is lazy-loaded**: it's the only heavy page (Recharts). Eager-loading the others avoids a blank flash on launch.
- **CSS Modules + one small global `controls.css`**: buttons/inputs/cards are used everywhere, so they're global primitives. Everything component-specific is a module.
- **Dark theme tokens are duplicated** in `@media (prefers-color-scheme: dark)` and `[data-theme='dark']`: that's the only plain-CSS way to support "follow system" plus a manual override without JS-generated styles.
- **`npm audit` shows 4 moderate warnings** in `workbox-build`'s glob/minimatch. These are build-time only and never ship to the browser. The only "fix" is downgrading vite-plugin-pwa, so I left it.
