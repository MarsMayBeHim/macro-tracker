# Macro Tracker — Plan

Offline-first calorie & macro tracker PWA. No backend, no accounts; all data in IndexedDB on the device.

## Tech stack

| Concern | Choice |
| --- | --- |
| UI | React 19 + TypeScript, Vite 8 |
| Styling | CSS Modules + one global `index.css` with design tokens (CSS custom properties) |
| Storage | IndexedDB via Dexie 4 (+ `dexie-react-hooks` `useLiveQuery` for reactive reads) |
| Routing | Tiny hash router (4 tabs) — no dependency |
| Charts | Recharts, lazy-loaded with the History tab only |
| PWA | `vite-plugin-pwa` (Workbox `generateSW`, precache everything, prompt-to-reload updates) |
| Icons | Hand-written SVG → PNGs via `sharp` script (`npm run icons`) |
| Tests | Vitest (pure domain logic + Dexie repo tests on `fake-indexeddb`) |

## Folder structure

```
public/                 static files (icons, favicon)
scripts/                generate-icons.mjs
src/
  main.tsx              entry: mounts <App/>, registers SW
  App.tsx               providers + shell
  index.css             tokens, reset, light/dark themes, safe areas
  app/                  AppShell, TabBar, useHashRoute, AppStateContext (selected date)
  components/           shared UI: Sheet (<dialog>), Toast, NumberField, SegmentedControl, EmptyState, icons
  domain/               pure TS logic + unit tests (types, dates, totals, progress, servings, validation, backup)
  db/                   Dexie database, repositories, live-query hooks
  features/
    today/              Dashboard, DayNav, AddEntryForm, EntryList, EntryEditor, WelcomeDialog
    saved/              SavedPage, SavedFoodForm, LogSavedFoodSheet
    history/            HistoryPage, TrendCharts, Stats, DayList
    settings/           SettingsPage, GoalsForm, ThemePicker, BackupSection, StorageStatus
```

## Data model (schema version 1)

```ts
type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';

interface Entry {
  id: string;        // UUID (not auto-increment: makes merge-import collision-free)
  date: string;      // 'YYYY-MM-DD', device local time
  timestamp: number; // epoch ms, when it was eaten/logged
  meal: Meal;
  name: string;      // '' allowed
  calories: number; protein: number; carbs: number; fat: number;
}

interface SavedFood {
  id: string; name: string;
  calories: number; protein: number; carbs: number; fat: number;
  timesUsed: number;
  lastUsed: number | null; // epoch ms
  createdAt: number;
}

interface Settings {
  id: 'settings';    // single-row table
  goals: { calories: number; protein: number; carbs: number; fat: number };
  proteinOnlyMode: boolean;
  theme: 'system' | 'light' | 'dark';
  lastBackupDate: string | null; // ISO timestamp
  onboarded: boolean;            // first-run prompt shown/dismissed
}
```

Dexie stores: `entries: 'id, date'`, `savedFoods: 'id, timesUsed'`, `settings: 'id'`.
`SCHEMA_VERSION = 1` is used for both the Dexie version and the backup file format, so future
migrations go through `db.version(n).upgrade()` and the backup importer can upgrade old files.

Backup file: `{ app: 'macro-tracker', schemaVersion, exportedAt, settings, entries, savedFoods }`.

## Build phases

1. Setup: git, Vite + TS + Vitest config, global styles, AppShell with bottom tab bar + hash routing.
2. Data layer: Dexie DB, repositories, settings with defaults, first-run welcome dialog, Settings goals form + theme.
3. Today: add-entry form, dashboard (ring + bars), day navigation + date picker, grouped list, edit sheet, delete + undo toast.
4. Saved foods: CRUD, search, most-used sort, log sheet with serving multiplier, "save as food" from entries.
5. History: per-day list, 7/30-day charts with goal lines, stats.
6. Backup: export (download / share sheet), import with validation + merge/replace, `storage.persist()`, reminder.
7. PWA: manifest, icons, Workbox SW, iOS meta tags, safe areas; verify offline with `vite preview`.
8. Polish: transitions, empty states, a11y pass, dark mode check, README / DEPLOY / MORNING.

Each phase ends with `npm run typecheck && npm test && npm run build` and a commit.
