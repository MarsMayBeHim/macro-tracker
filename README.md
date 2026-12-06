# Macro Tracker

**Live app: https://marsmaybehim.github.io/macro-tracker/** (open on your phone and add it to your Home Screen; see [DEPLOY.md](DEPLOY.md#install-on-iphone-safari)).

A fast calorie & macro tracker that installs on your phone as an app (PWA).
Sign in with email and password and your log syncs across your devices through your own Supabase project. It stays
local-first: everything is also kept in IndexedDB on the device, so it opens instantly and works fully offline, and changes sync when you're back online.

## Features

- **Accounts & sync**: email + password accounts (sign up with email confirmation, forgot password). You stay signed in until you tap Sign out. Changes sync automatically in the background, and Settings shows the sync status. Data already on a device is added to the account at first sign-in.
- **Scan a barcode**: point the camera at a packaged food (or type the number) and the product's nutrition comes from Open Food Facts, a free open database. Pick 1 serving, the whole pack, 100 g or your own amount, then check and Add. Works on iPhone and Android.
- **Today**: calories eaten vs goal with a progress ring and calories remaining, plus a compact grid for protein, carbs, fat, fiber and sugar. A subtle green "Goal hit" for protein and fiber; amber (never red) when over a limit. Fiber and sugar can be turned off in Settings.
- **Carry over**: a switch on the Today card moves yesterday's leftovers and/or overages onto today's goals. Settings picks the mode: both ways, only leftovers, or only overage.
- **Water**: a Water card with +250 ml / +500 ml (or 8 / 16 fl oz), a custom amount, and remove-last with Undo. Goal and ml / fl oz unit in Settings.
- **Describe it or snap it (AI)**: type "2 eggs and a slice of toast", or tap the camera and photograph your plate, and the AI fills in calories, macros, fiber and sugar for you to check before adding. Free Gemini API via a Supabase Edge Function; 50 estimates per user per day. Setup in [SUPABASE.md](SUPABASE.md#ai-estimates-describe-it).
- **Fast logging**: only calories are required. The meal defaults from the time of day and the numeric keypad opens on phones. After Add, the form clears and refocuses for the next entry.
- **Day list** grouped by meal, with times and per-meal subtotals. Tap to edit; delete with a 5-second Undo.
- **Any day**: ‹ › arrows, a date picker, and a Today button. Log or edit past days.
- **Saved foods**: create them directly or save any entry. Searchable, sorted by most used. One tap logs at 0.5× / 1× / 1.5× / 2× / custom servings.
- **History**: 7/30-day calorie and protein charts with goal lines, averages, protein-goal days, and a list of every logged day.
- **Export & import**: JSON export, and import with validation and Merge/Replace (also how to bring in a backup from before accounts). Persistent-storage request.
- **Goal calculator**: enter height, weight, age, sex, activity and goal (lose/maintain/gain; cm/kg or ft/lb) to get suggested calories and macros. Shown on first run and under Settings → Recalculate; every goal stays editable.
- **Settings**: account and sync status, goals, protein-only mode (hides carbs/fat), System/Light/Dark theme, and erase all data (with confirmation).
- **PWA**: installable on iPhone (Safari → Add to Home Screen) and Android (Chrome → Install app); safe-area aware; offline after first load.

## Run locally

Requires Node.js 20+ (built with Node 26 LTS), and the Supabase project URL and publishable key in `.env.local`
(see [SUPABASE.md](SUPABASE.md)). Without them the app shows an "Accounts aren't set up" screen.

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

145 unit tests cover barcode lookups (check digits, UPC-E, pack sizes, Open Food Facts parsing), AI estimate parsing, photo resizing, carry-over, water units, sync (two simulated devices against an in-memory server: edits, deletes, conflicts, first-sign-in linking, failed pushes, edits during a push, paging), the outbox change tracking, the goal calculator (BMR, activity, deficits, floors, unit conversion), maintenance and deficit, daily totals, goal progress, serving-multiplier math, local-date / DST logic, meal grouping,
input validation, history stats, backup validation, merge/replace planning, and the IndexedDB repositories
(via `fake-indexeddb`, including a full export → JSON → import round trip). Tests run in `America/New_York` (set
in `vite.config.ts`) so DST cases are deterministic on any machine.

## Your data

Your data is saved to your account and synced to every device you sign in on. Each device also keeps a full copy, so
the app works offline; changes made offline sync when the connection is back. Signing out removes the device's copy
(it stays in the account).

You can also export a copy as a file:

- **Export**: Settings → Export & import → **Export backup**. On iPhone this opens the share sheet: choose *Save to Files* (iCloud Drive is a good place). On Android/desktop it downloads `macro-tracker-backup-YYYY-MM-DD.json`.
- **Import**: Settings → Export & import → **Import…** and pick a backup file. The file is validated first, then you choose:
  - **Merge**: adds entries/foods that aren't on this device yet. Never overwrites or deletes anything; keeps your current settings.
  - **Replace**: deletes everything on this device and restores the backup exactly, settings included.
- Imported data syncs to your account like any other change.

## Project structure

```
src/
  account/      account state, sign-in / sign-up / reset screens, auth gate, password sheets
  app/          shell, tab bar, hash routing, app state (selected day), welcome + update prompts
  components/   shared UI: Sheet (<dialog>), Toast, fields, icons, empty state
  domain/       pure logic + unit tests: types, dates, totals, progress, validation, saved foods, history, backup
  db/           Dexie database, outbox change tracking, repositories, live-query hooks, storage persistence
  sync/         sync engine (push/pull/linking), scheduler, Supabase client
  features/     today/ saved/ history/ settings/
public/icons/   SVG sources + generated PNG icons
supabase/       schema.sql (records table + RLS, AI usage counter), functions/estimate-macros (AI edge function)
scripts/        generate-icons.mjs
```

See [PLAN.md](PLAN.md) for the data model, [DECISIONS.md](DECISIONS.md) for the reasoning behind choices,
[DEPLOY.md](DEPLOY.md) to put it online, and [SUPABASE.md](SUPABASE.md) to set up accounts.

## Changing the base path

The base path is set in one place, `vite.config.ts` (`BASE_PATH`), and can be overridden at build time:

```bash
BASE_PATH=/macro-tracker/ npm run build                     # macOS/Linux
MSYS_NO_PATHCONV=1 BASE_PATH=/macro-tracker/ npm run build  # Git Bash on Windows
```

```powershell
$env:BASE_PATH = "/macro-tracker/"; npm run build; Remove-Item Env:BASE_PATH   # PowerShell
```
