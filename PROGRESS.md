# Progress

| Phase | Status |
| --- | --- |
| 1. Setup, layout, tab bar, routing | ✅ done |
| 2. Data layer + settings + first run | ✅ done |
| 3. Logging + Today dashboard | ✅ done |
| 4. Saved foods | ✅ done |
| 5. History + charts | ✅ done |
| 6. Backup | ✅ done |
| 7. PWA | ✅ done |
| 8. Polish + docs | ⏳ |

## Phase 1
- Vite 8 + React 19 + TS 7 + Vitest 5 configured; base path in `vite.config.ts` (`BASE_PATH`).
- App shell with fixed bottom tab bar (safe-area aware), hash routing, light/dark tokens.
- Checks: typecheck ✅, tests ✅ (2), build ✅.


## Phase 2
- Dexie DB (`entries`, `savedFoods`, `settings`), schema version constant, settings repo with first-launch defaults.
- Settings page: goals form (validated), protein-only switch, theme (System/Light/Dark) with flash-free preload.
- First-run welcome sheet (save goals or keep defaults). Shared components: Sheet (`<dialog>`), Toast, NumberField, SegmentedControl, Switch.
- Tests: dates (local-day, DST, ranges), validation, meal defaults, settings repo on fake-indexeddb.

## Phase 3
- Today screen: dashboard (calorie ring, remaining, macro bars with subtle hit/over cues), day nav (prev/next, native date picker, Today button, capped at today).
- Add form: meal defaulting by time, numeric keypad, only calories required, clears + refocuses for repeat entry.
- Entries grouped by meal with times and subtotals; tap to edit (sheet), delete with Undo toast.
- Tests: totals, meal grouping, per-day totals, goal progress (limit/minimum, zero goal), entries repo (CRUD + undo + range).
- Manually verified in the browser at 375px: add, comma decimals, refocus, delete + undo, edit sheet.

## Phase 4
- Saved tab: create/edit/delete (with Undo), search, most-used sort, empty + no-results states.
- Log sheet: meal, servings 0.5× / 1× / 1.5× / 2× / custom, live preview, Undo after logging.
- "Save to Saved foods" from the entry editor, plus an "Also save to Saved foods" checkbox on the add form.
- Tests: serving multiplier math, custom multiplier parsing, sort, search, duplicate detection, repo log/undo transaction.
- Manually verified: create food → log at 1.5× → usage count updates.

## Phase 5
- History tab: 7/30-day toggle, stat tiles (avg calories, avg protein, protein-goal days), calorie and protein bar charts with goal lines + tooltips, logged-days list (tap → open day on Today), empty state.
- Tests: series building (gaps for unlogged days), stats over logged days, nice axis ticks.
- Manually verified with ~20 seeded days at 375px in dark mode.

## Phase 6
- Export (share sheet on iOS, download elsewhere), import with validation → confirm sheet with Merge/Replace summary → atomic apply.
- Persistent storage requested at startup; status + usage + retry in Settings. Last-backup display, 7-day reminder note and tab badge.
- Tests: backup creation/filename, validation (good file, junk, newer version, field errors, duplicates, caps, defaults), merge/replace planning, reminder logic, full export→JSON→import round trip on fake-indexeddb.
- Manually verified import confirm (merge + replace summaries) and the invalid-file error list in the browser. Export download wasn't clicked (it would write to your Downloads); it's covered by tests.

## Phase 7
- Manifest (name/short_name/colors/standalone/start_url/scope/id/icons incl. maskable), Workbox SW precaching all assets, update-available toast, offline-ready toast.
- iOS: apple-mobile-web-app-* meta, apple-touch-icon 180, viewport-fit=cover + safe-area insets, 16px inputs.
- Icons generated from SVG via `npm run icons` (192, 512, maskable 512, apple 180, favicon 32).
- Verified: production build served by `vite preview` → SW active and controlling, 14 assets precached; stopped the server and reloaded → app (incl. History chunk) loads fully offline. Subpath build (`/macro-tracker/`) checked: all URLs, start_url and scope correct.
## Known issues
- `npm audit`: 4 moderate, build-time only (see DECISIONS.md).
