# Macro Tracker

**Live app: https://marsmaybehim.github.io/macro-tracker/** (open on your phone and add it to your Home Screen; see [DEPLOY.md](DEPLOY.md#install-on-iphone-safari)).

A fast, private calorie & macro tracker that installs on your phone as an app (PWA).
No account, no backend, no tracking: everything is stored in IndexedDB on your device and it works fully offline.

## Features

- **Today**: calories eaten vs goal with a progress ring and calories remaining, plus bars for protein, carbs and fat. A subtle green "Goal hit" for protein; amber (never red) when over a limit.
- **Fast logging**: only calories are required. The meal defaults from the time of day and the numeric keypad opens on phones. After Add, the form clears and refocuses for the next entry.
- **Day list** grouped by meal, with times and per-meal subtotals. Tap to edit; delete with a 5-second Undo.
- **Any day**: ‹ › arrows, a date picker, and a Today button. Log or edit past days.
- **Saved foods**: create them directly or save any entry. Searchable, sorted by most used. One tap logs at 0.5× / 1× / 1.5× / 2× / custom servings.
- **History**: 7/30-day calorie and protein charts with goal lines, averages, protein-goal days, and a list of every logged day.
- **Backup**: JSON export, and import with validation and Merge/Replace. Persistent-storage request and a 7-day backup reminder.
- **Goal calculator**: enter height, weight, age, sex, activity and goal (lose/maintain/gain; cm/kg or ft/lb) to get suggested calories and macros. Shown on first run and under Settings → Recalculate; every goal stays editable.
- **Settings**: goals, protein-only mode (hides carbs/fat), System/Light/Dark theme, and erase all data (with confirmation).
- **PWA**: installable on iPhone (Safari → Add to Home Screen) and Android (Chrome → Install app); safe-area aware; offline after first load.

## Run locally

Requires Node.js 20+ (built with Node 26 LTS).

```bash
npm install
npm run dev        # http://localhost:5173
```

Production build + local preview (this is where the service worker / offline mode runs):

```bash
npm run build
npm run preview    # http://localhost:4173
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Vite dev server (no service worker in dev) |
| `npm run build` | Type-check + production build into `dist/` |
| `npm run preview` | Serve `dist/` locally |
| `npm test` | Run the Vitest unit tests once |
| `npm run test:watch` | Tests in watch mode |
| `npm run typecheck` | `tsc -b` only |
| `npm run check` | typecheck → tests → build (what CI runs) |
| `npm run icons` | Regenerate PNG icons from `public/icons/*.svg` |

## Tests

```bash
npm test
```

82 unit tests cover the goal calculator (BMR, activity, deficits, floors, unit conversion), daily totals, goal progress, serving-multiplier math, local-date / DST logic, meal grouping,
input validation, history stats, backup validation, merge/replace planning, and the IndexedDB repositories
(via `fake-indexeddb`, including a full export → JSON → import round trip). Tests run in `America/New_York` (set
in `vite.config.ts`) so DST cases are deterministic on any machine.

## Backing up your data

Your data exists **only on the device**. Clearing website data, uninstalling the app, or switching phones loses it unless you have a backup.

- **Export**: Settings → Backup → **Export backup**. On iPhone this opens the share sheet: choose *Save to Files* (iCloud Drive is a good place). On Android/desktop it downloads `macro-tracker-backup-YYYY-MM-DD.json`.
- **Import**: Settings → Backup → **Import…** and pick a backup file. The file is validated first, then you choose:
  - **Merge**: adds entries/foods that aren't on this device yet. Never overwrites or deletes anything; keeps your current settings.
  - **Replace**: deletes everything on this device and restores the backup exactly, settings included.
- The Settings tab shows a small dot when your last backup is more than 7 days old.
- Moving to a new phone or a new web address: export on the old one, import on the new one.

## Project structure

```
src/
  app/          shell, tab bar, hash routing, app state (selected day), welcome + update prompts
  components/   shared UI: Sheet (<dialog>), Toast, fields, icons, empty state
  domain/       pure logic + unit tests: types, dates, totals, progress, validation, saved foods, history, backup
  db/           Dexie database, repositories, live-query hooks, storage persistence
  features/     today/ saved/ history/ settings/
public/icons/   SVG sources + generated PNG icons
scripts/        generate-icons.mjs
```

See [PLAN.md](PLAN.md) for the data model, [DECISIONS.md](DECISIONS.md) for the reasoning behind choices,
and [DEPLOY.md](DEPLOY.md) to put it online.

## Changing the base path

The base path is set in one place, `vite.config.ts` (`BASE_PATH`), and can be overridden at build time:

```bash
BASE_PATH=/macro-tracker/ npm run build                     # macOS/Linux
MSYS_NO_PATHCONV=1 BASE_PATH=/macro-tracker/ npm run build  # Git Bash on Windows
```

```powershell
$env:BASE_PATH = "/macro-tracker/"; npm run build; Remove-Item Env:BASE_PATH   # PowerShell
```
