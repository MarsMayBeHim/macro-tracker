# Progress

| Phase | Status |
| --- | --- |
| 1. Setup, layout, tab bar, routing | ✅ done |
| 2. Data layer + settings + first run | ✅ done |
| 3. Logging + Today dashboard | ⏳ |
| 4. Saved foods | ⏳ |
| 5. History + charts | ⏳ |
| 6. Backup | ⏳ |
| 7. PWA | ⏳ |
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
## Known issues
- `npm audit`: 4 moderate, build-time only (see DECISIONS.md).
