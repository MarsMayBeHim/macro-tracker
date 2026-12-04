# Progress

All 8 phases are complete, and the app is **deployed at https://marsmaybehim.github.io/macro-tracker/**. Every phase ended with `npm run typecheck`, `npm test` and `npm run build` passing, then a commit.

| Phase | Status |
| --- | --- |
| 1. Setup, layout, tab bar, routing | ✅ |
| 2. Data layer + settings + first run | ✅ |
| 3. Logging + Today dashboard | ✅ |
| 4. Saved foods | ✅ |
| 5. History + charts | ✅ |
| 6. Backup | ✅ |
| 7. PWA | ✅ |
| 8. Polish + docs | ✅ |
| Follow-up: finishing work + deploy | ✅ |
| Follow-up: goal calculator | ✅ |

## What's done

### Phase 1: Setup
- Vite 8 + React 19 + TypeScript 7 + Vitest 5. Base path in one place (`vite.config.ts` → `BASE_PATH`, env-overridable, validated).
- App shell, fixed bottom tab bar (safe-area aware), hash routing, light/dark design tokens.

### Phase 2: Data layer & settings
- Dexie DB (`entries`, `savedFoods`, `settings`) with `SCHEMA_VERSION`, repositories, settings created with defaults before first render.
- Settings: validated goals form, protein-only switch, theme System/Light/Dark (flash-free). First-run welcome sheet.
- Shared components: Sheet (`<dialog>`), Toast (with action), NumberField (`inputmode="decimal"`), SegmentedControl, Switch.

### Phase 3: Today
- Dashboard: calorie ring, big remaining number, macro bars, subtle "Goal hit" / over cues.
- Day navigation: ‹ ›, native date picker, Today button, capped at today, follows midnight rollover.
- Add form (meal by time of day, only calories required, clears + refocuses), meal-grouped list with times and subtotals, edit sheet, delete with Undo.

### Phase 4: Saved foods
- CRUD with Undo, search, most-used sort, log sheet with 0.5×/1×/1.5×/2×/custom and live preview, Undo after logging.
- Save from the entry editor or via "Also save to Saved foods" on the add form; duplicates are detected.

### Phase 5: History
- 7/30-day toggle, stat tiles (avg calories, avg protein, protein-goal days), calorie + protein bar charts with goal lines and tooltips, logged-days list → opens the day on Today.

### Phase 6: Backup
- Export (iOS share sheet / download), import with validation → Merge/Replace confirm → atomic apply.
- `navigator.storage.persist()` at launch, status + usage + retry in Settings; last-backup display, >7-day reminder note + tab dot.

### Phase 7: PWA
- Manifest, generated icons (incl. maskable + apple-touch), Workbox precache of everything, update/offline-ready toasts, iOS meta tags, safe areas.

### Phase 8: Polish
- "Add to <day>" label when logging to a past day; number fields select their value on focus; light-mode, protein-only and keyboard-focus pass; GitHub Pages workflow; README / DEPLOY / MORNING.

### Follow-up: finishing work + deploy
- Settings → Danger zone → **Erase all data…** (confirmation sheet; resets to first-run).
- Browser `theme-color` now follows a manual Light/Dark override (Android/desktop Chrome).
- Export flow verified in the browser (generated file captured in-page: valid backup, "Last backup" updated).
- Commits re-authored as MarsMayBeHim (GitHub noreply email); `.claude/` stripped from history; public repo created and pushed.
- GitHub Pages enabled (source: GitHub Actions). CI run: tests ✅ build ✅ deploy ✅. Workflow actions bumped to current majors (checkout v7, setup-node v7, upload-pages-artifact v5, deploy-pages v5).
- Live site checked: HTTPS, all assets 200 with correct types, base path `/macro-tracker/` everywhere, manifest + icons served, service worker active with 14 assets precached, no console errors.

### Follow-up: goal calculator
- Profile (height, weight, age, sex, activity, goal; metric or imperial) → Mifflin-St Jeor BMR × activity, ±goal adjustment, protein by bodyweight, 25% fat, carbs as the remainder; live preview.
- First run is now 2 steps: body stats → suggested goals you can edit before saving (skippable; Back keeps your inputs).
- Settings → Daily goals → Calculate/Recalculate (prefilled from the saved profile). Applying overwrites goals, which stay editable.
- Profile stored in settings and included in backups (optional, so older backups still import).
- Verified in the browser: preview numbers match the tests, unit switch converts values, override (protein 128 → 160) is kept, Recalculate updates goals.

## What's tested

**Automated: 82 Vitest tests, all passing**
- Goal calculator: BMR formula, activity/goal factors, protein cap, calorie floor, unit conversion, form parsing, unit switching, profile sanitizing (`goalCalculator.test.ts`)
- Daily totals, meal grouping, per-day totals (`totals.test.ts`)
- Goal progress: limit vs minimum goals, over/hit, zero goals (`totals.test.ts`)
- Serving multiplier math, custom multiplier parsing, saved-food sort/search/duplicates (`savedFoods.test.ts`)
- Local-date logic: local vs UTC day, DST transitions, ranges, past-day timestamps, labels (`dates.test.ts`)
- Input validation and meal defaults (`validation.test.ts`)
- History series, stats over logged days, axis ticks (`history.test.ts`)
- Backup validation: valid round trip, junk, newer version, field errors with paths, duplicates, error cap, defaults; merge/replace planning; reminder (`backup.test.ts`)
- IndexedDB repos on fake-indexeddb: settings (incl. erase all), entries CRUD + undo + ranges, saved-food log/undo transaction, full export → JSON → import round trip, merge semantics (`src/db/*.test.ts`)

**Manually, in desktop Chromium (built-in browser, 375px mobile emulation + desktop)**
- Welcome sheet, add/edit/delete/undo, comma decimals, refocus after Add, saved food create → log at 1.5×, history with seeded data (7 + 30 days), import confirm (merge + replace) and invalid-file errors, light + dark mode, protein-only mode, keyboard focus.
- Production build under `vite preview`: SW active and controlling, assets precached; with the server **stopped**, the app (including the History chunk) loads offline.
- Subpath build `/macro-tracker/`: all asset URLs, manifest `start_url`/`scope`/`id` correct.

## What's left / not verified
- **Not tested on a real iPhone or Android device**: no device was available. See MORNING.md for the checklist.
- Offline mode on the *live* site isn't separately tested (the same build was verified offline locally under `vite preview`).

## Known issues / limitations
- `npm audit`: 4 moderate advisories in build-time-only Workbox dependencies (glob/minimatch); nothing ships to the browser.
- iOS status bar follows the *system* theme, so with a manual Dark override on a light-mode iPhone the status bar stays light (Android's bar now matches). Cosmetic.
- History colors days against your *current* goals (goals aren't stored per day).
- Node.js and the GitHub CLI were installed portably (not on PATH); see MORNING.md.
