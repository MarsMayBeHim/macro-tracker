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
| Follow-up: accounts & sync (Supabase) | ✅ live |
| Follow-up: password reset fix | ✅ live |
| Follow-up: AI "Describe it" estimates | ✅ live |
| Follow-up: AI photo estimates | ✅ built; needs the function redeployed |
| Follow-up: water, fiber & sugar, carry-over | ✅ built; water sync needs schema.sql re-run |
| Follow-up: barcode scanning + UI tidy-up | ✅ built; camera scanning not yet tried on a phone |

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

### Follow-up: accounts & sync
- Email + password accounts on Supabase: sign in, create account (email confirmation, resend link), forgot password → set new password, expired-link message.
- Account required (auth gate); after sign-in, a short "Getting your data…" screen until the first sync, with Try again / Continue offline.
- Local-first sync: outbox change tracking (Dexie middleware), push/pull with a server cursor, last-write-wins, first-sign-in linking that uploads pre-account data, backoff retries.
- Stays signed in: no automatic sign-out; a rejected session keeps the data and asks for the password once to resume syncing.
- Settings → Account: email, last synced, status (up to date / waiting / offline / error / sign in again), Sync now, Sign out (warns about unsynced changes). Tab dot when sign-in is needed.
- `supabase/schema.sql` (records table, RLS, server timestamps) and SUPABASE.md setup guide. Deploy workflow reads the two repository variables and fails early without them.
- Verified in the browser against an unreachable dummy server: setup screen without config, sign-in screen and network error, pre-account data notice, expired-link message, first-sync failure screen, Account section in the "sign in again" state with the tab dot, sign-out warning with the unsynced count, and sign-out clearing the device.

### Follow-up: password reset fix
- Reset links now open "Choose a new password": Supabase announces recovery before React mounts, so it's captured when the client is created (and from the link's `type=recovery`). The sheet waits for the session and needs an explicit "Skip for now".

### Follow-up: AI "Describe it"
- Describe box on the add form → `estimate-macros` edge function → Gemini (free tier, JSON mode) → validated estimate fills name + numbers, with the assumed items and a note shown until Add.
- Per-user daily limit (`ai_usage` + `use_ai_quota()`, only changeable through the function), sign-in checked inside the function, CORS limited to the app's origins.
- Verified in the browser with the network request stubbed (form fill, note, Add, daily-limit and not-deployed messages); deployed function checked from outside (CORS, sign-in check, quota RPC locked down); confirmed working on your phone against real Gemini.

### Follow-up: AI photo estimates
- Camera button beside the describe box → photo shrunk to 1024px JPEG on the device → same `estimate-macros` function (now accepts `image`, with type, size and base64 checks) → Gemini → same review flow. Typed text is sent as details.
- Verified in the browser with the request stubbed: a 3000×2000 photo goes out as a 1024×683 JPEG, the form fills, details are sent, the thumbnail and "Looking at your photo…" show while waiting, and a not-yet-updated function gives a clear message. Not yet tried with real Gemini: needs the function redeployed.

### Follow-up: water, fiber & sugar, carry-over
- Water card on Today (quick add, custom amount, remove last + Undo), water goal and ml / fl oz in Settings; water syncs (new `water` kind) and is in backups (older backups without it still import).
- Fiber and sugar inputs, goals (Sugar shown as a limit), dashboard bars, AI estimates (the function now returns them; needs redeploying), and a Settings switch to hide them.
- Carry-over switch on the Today card, with the mode in Settings.
- Verified in the browser with old-format data (settings and an entry from before these fields existed): defaults fill in, carry-over from an 1,800 of 2,200 day gives a 2,600 goal with every nutrient listed, "Overage" mode carries nothing for an under day, an entry with fiber 8 / sugar 14 is stored and totalled, water add/remove/Undo/custom amount and the 3,000 ml cap, fl oz display (28 / 68 fl oz), the fiber/sugar switch hides fields, goals and bars, water changes queue for sync. No console errors.

### Follow-up: barcode scanning + UI tidy-up
- "Scan barcode" on the add card → camera sheet (or type the code) → Open Food Facts → choose amount → fills the form for review.
- Verified in the browser: the camera is blocked in the test browser and the sheet says so and offers typing; a wrong check digit is caught; a real lookup (a well-known spread, by its barcode) returned name, brand and per-100 g nutrition; a 15 g custom amount filled the form correctly with a "Scanned" note. The scanner engine itself (ZXing WASM, loaded from the app's own files) decoded two generated EAN-13 barcodes in ~30 ms. Production build: scanner JS and WASM are separate lazy files and the WASM isn't precached.
- Today and Settings re-laid out (compact nutrient grid, water under the summary, source buttons, Tracking card); checked at 375px in dark and light.
- Whole pack option: checked with a 400 g jar (2,156 cal, fills the form with "Whole pack (400 g)") and a 330 ml can (offers 1 serving and Whole pack); 1,000 g of the jar is blocked with a message instead of being capped.
- **Not yet tried with a real phone camera.**

### Follow-up: maintenance & deficit, formula audit, cleaner UI
- Today shows Goal, Eaten and Maintenance next to the ring (now "calories left"), plus a "1,704 cal deficit so far" line. Without a profile it offers "Set up", which opens the calculator with a "Save stats only" option that leaves goals alone.
- History has an average deficit/surplus tile and a maintenance line on the calories chart. Averages now skip today until it's over.
- Formula audit: Mifflin-St Jeor, activity factors, calorie floors, protein cap and fiber all match their sources. Sugar was changed (see DECISIONS).
- UI: one heading style on every screen, sentence-case card titles, softer borderless cards in light mode, each meal as one card, filled source buttons.
- Checked in the browser at 375px, dark and light, with seeded days. Maintenance 2,759 for 180 cm / 80 kg / 30 / male / moderate (matches the hand calculation); Today 2,759 − 1,055 = 1,704 deficit; History average 2,300 over three finished days gives a 459 deficit with today left out.

## What's tested

**Automated: 145 Vitest tests, all passing**
- Barcode: check digits, cleaning typed codes, UPC-E expansion, 13-digit lookup form, Open Food Facts parsing (derived per-serving values, kJ, drinks, missing products and nutrition, junk and absurd numbers), scaling, entry names (`openFoodFacts.test.ts`, `scanner.test.ts`)
- Carry-over: both / leftovers / overage modes, unlogged days, no snowballing, the half-goal cap (`carryOver.test.ts`); water units, quick amounts, parsing (`water.test.ts`); water syncing between devices and not blocking other syncs when the server doesn't accept it yet (`syncEngine.test.ts`); water and fiber/sugar in backups (`backup.test.ts`)
- AI estimate parsing: rounding, rejecting bad numbers, caps, calories derived from macros, junk optional fields, error messages (`aiEstimate.test.ts`); photo resize sizing (`shrinkImage.test.ts`)
- Sync engine with two simulated devices and an in-memory server: data moves between devices, edits/deletes propagate, pending local edits win, erase-all propagates, first-sign-in linking (pre-account data uploaded, account settings win, defaults never uploaded), failed push keeps the queue, an edit during a push isn't lost, paging + cursor, malformed records skipped, account switch and sign-out clear the device without queuing deletes (`syncEngine.test.ts`)
- Outbox: queued once per row, increasing stamps, multi-table transactions, `clear()`, silent writes, rollback with the transaction (`outbox.test.ts`)
- Goal calculator: BMR formula, activity/goal factors, protein cap, calorie floor, unit conversion, form parsing, unit switching, profile sanitizing (`goalCalculator.test.ts`)
- Daily totals, meal grouping, per-day totals (`totals.test.ts`)
- Goal progress: limit vs minimum goals, over/hit, zero goals (`totals.test.ts`)
- Serving multiplier math, custom multiplier parsing, saved-food sort/search/duplicates (`savedFoods.test.ts`)
- Local-date logic: local vs UTC day, DST transitions, ranges, past-day timestamps, labels (`dates.test.ts`)
- Input validation and meal defaults (`validation.test.ts`)
- History series, stats over finished logged days (today left out), average deficit from the exact mean, axis ticks (`history.test.ts`); maintenance and deficit/surplus (`energy.test.ts`)
- Backup validation: valid round trip, junk, newer version, field errors with paths, duplicates, error cap, defaults; merge/replace planning; reminder (`backup.test.ts`)
- IndexedDB repos on fake-indexeddb: settings (incl. erase all), entries CRUD + undo + ranges, saved-food log/undo transaction, full export → JSON → import round trip, merge semantics (`src/db/*.test.ts`)

**Manually, in desktop Chromium (built-in browser, 375px mobile emulation + desktop)**
- Welcome sheet, add/edit/delete/undo, comma decimals, refocus after Add, saved food create → log at 1.5×, history with seeded data (7 + 30 days), import confirm (merge + replace) and invalid-file errors, light + dark mode, protein-only mode, keyboard focus.
- Production build under `vite preview`: SW active and controlling, assets precached; with the server **stopped**, the app (including the History chunk) loads offline.
- Subpath build `/macro-tracker/`: all asset URLs, manifest `start_url`/`scope`/`id` correct.

## What's left / not verified
- **Cross-device sync on real phones** hasn't been confirmed by you yet.
- **Not tested on a real iPhone or Android device**: no device was available. See MORNING.md for the checklist.
- Offline mode on the *live* site isn't separately tested (the same build was verified offline locally under `vite preview`).

## Known issues / limitations
- `npm audit`: 4 moderate advisories in build-time-only Workbox dependencies (glob/minimatch); nothing ships to the browser.
- iOS status bar follows the *system* theme, so with a manual Dark override on a light-mode iPhone the status bar stays light (Android's bar now matches). Cosmetic.
- History colors days against your *current* goals (goals aren't stored per day), without carry-over.
- History charts don't show water, fiber or sugar yet.
- Node.js and the GitHub CLI were installed portably (not on PATH); see MORNING.md.
