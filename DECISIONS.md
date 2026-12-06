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

## Phase 2 — Data layer & settings
- **Dexie over idb**: slightly bigger, but `useLiveQuery` makes every screen reactive to DB writes (add on Saved → Today updates) without a state-management layer, and `db.version(n).upgrade()` gives migrations.
- **String UUIDs, not auto-increment IDs**: backups from two devices can be merged without ID collisions.
- **Settings are a single row** (`id: 'settings'`) in their own table, loaded *before* first render so the first-run prompt never flashes for returning users.
- **Added `onboarded` to Settings** (not in your model) to track whether the first-run prompt was answered.
- **Numeric fields are `type="text" inputmode="decimal"`**, not `type="number"`: same keypad, but accepts `12,5` (iOS shows a comma on the decimal keypad in many locales) and doesn't silently swallow invalid input. Values are stored rounded to 1 decimal.
- **Limits**: per entry 5000 cal / 500 g protein / 1000 g carbs / 500 g fat. Goals: 500–10000 cal, macros 0–1000+ g.
- **Meal by time of day**: 04–10 breakfast, 11–15 lunch, 16–20 dinner, otherwise snack.
- **No future days**: day navigation stops at today (logging ahead is rare, and it keeps History stats honest).
- **Theme mirror in localStorage**: IndexedDB is async, so a tiny inline script reads a cached copy of the theme to avoid a light→dark flash on launch. IndexedDB stays the source of truth.
- **Midnight rollover**: if the app stays open past midnight and you were viewing "today", it moves to the new day when the app regains focus.
- **Tests run with `TZ=America/New_York`** (set in `vite.config.ts`) so the DST/local-date tests mean the same thing on every machine.

## Phase 3 — Logging & Today
- **Inline add form, not a modal**: fastest repeat entry. After Add, the form clears and focus jumps to **Calories** (the only required field). Focus is moved *synchronously* in the submit handler, because iOS only keeps the keyboard open for `focus()` calls made inside the tap gesture, not after an `await`.
- **Delete is immediate + Undo toast (5 s)**, no confirm dialog. Undo re-inserts the exact same record (same id/timestamp).
- **Goal semantics**: protein is a *minimum* (green "Goal hit" chip at ≥100%), while calories/carbs/fat are *limits* (amber when over, never red). The wording is neutral: "Over goal by 150 cal".
- **Past-day entries** get that day's date with the current clock time as their timestamp, so ordering still looks natural.
- **Date picker** is a transparent native `<input type="date">` over a calendar icon, so it opens the OS picker on iOS/Android, with `showPicker()` for desktop.

## Phase 4 — Saved foods
- **Logged name includes the serving**: logging 1.5× "Protein shake" creates the entry "Protein shake ×1.5", so the day list shows what was actually eaten.
- **Scaled values**: calories round to whole numbers, macros to 0.1 g. Custom multiplier allowed in (0, 20], accepts `0,75` or `2x`.
- **Logging is one transaction** (add entry + bump `timesUsed`/`lastUsed`), and its Undo reverts both.
- **No duplicate saved foods**: "Save to Saved foods" is a no-op if a food with the same name (case-insensitive) and identical macros exists.
- **Saved foods need a name**; entries don't. "Also save to Saved foods" on the add form asks for a name only when ticked.
- **Sort**: times used ↓, then last used ↓, then A–Z. Search is case- and accent-insensitive and matches all words in any order.
- Quick-add logs to the **day selected on Today** (shown at the top of the Saved tab), so you can back-fill yesterday from Saved too.

## Phase 5 — History & trends
- **Two separate charts (calories, protein)**, never one dual-axis chart: the scales differ ~15×. Bar charts with a dashed goal line; unlogged days are gaps, not zero bars.
- **Averages count only logged days.** An unlogged day is missing data, not a 0-calorie day. Tiles say e.g. "4/6 days" so the denominator is visible.
- **History colors use your *current* goals**: goals aren't versioned per day. Simple, and it matches "am I on track for what I want now". Storing goal history would be a schema change (noted for later).
- **Day list instead of a calendar**: denser on a phone, and it doubles as the accessible "table view" of the charts. Tapping a day opens it on Today. It pages 30 days at a time.
- **Chart colors were validated** (light #0d9488/#2f5fd0, dark #12a99a/#6b93f5) for contrast, chroma and color-blind separation. Over-goal and goal-hit cues always come with a text/icon equivalent.
- **All entries are loaded once for History**: years of data is a few thousand small rows, so it's fast. An index-only aggregate isn't worth the complexity yet.
- **Recharts is code-split** into the History chunk (~122 kB gz) so Today loads fast; the service worker precaches it for offline use.

## Phase 6 — Backup
- **Backup format**: `{ app: 'macro-tracker', schemaVersion, exportedAt, settings, entries, savedFoods }`, pretty-printed JSON named `macro-tracker-backup-YYYY-MM-DD.json` (local date). The `app` marker rejects random JSON; files from a *newer* schema are refused with a clear message; older ones would be migrated in `validateBackup`.
- **Validation is hand-written** (no zod). ~150 lines, zero bundle cost, path-level messages like `entries[3].calories: must be a number ≥ 0`, capped at 8 errors. Unknown fields are dropped; optional fields get defaults.
- **Merge never overwrites local data**: it only adds records whose id isn't on the device, and keeps local settings. Merging an old backup therefore can't roll back edits. **Replace** wipes and restores everything, settings included, inside one transaction (all or nothing), behind a red confirm button that states exactly what will be deleted.
- **Export on iPhone uses the share sheet** (→ "Save to Files"), because a blob download inside an installed iOS web app opens a dead-end preview. Android/desktop use a normal download. `lastBackupDate` is only updated when the share isn't cancelled.
- **`navigator.storage.persist()`** is requested on every launch (a no-op once granted) and can be retried from Settings. Safari mostly grants it to Home Screen apps, Chrome to installed/engaged sites.
- **Backup reminder**: an amber note in Settings plus a small dot on the Settings tab once it's been >7 days (or never), but only if there's data to lose. The device keeps its own `lastBackupDate` when restoring a backup.

## Phase 7 — PWA
- **`registerType: 'prompt'`** instead of auto-update: an update shows a "New version available · Reload" toast instead of reloading on its own, which could wipe a half-typed entry. Side effect: on the very first visit the SW takes control from the next load on (no `clientsClaim`), which is fine.
- **Everything is precached** (~870 KB, including the Recharts chunk), so every tab works offline after the first load. No runtime caching is needed: there are no API calls.
- **Status bar style `default`** (not `black-translucent`): translucent forces white status-bar text, which is unreadable on the light theme. `default` follows the system appearance, matching the app's default theme. Safe-area padding is still applied via `env(safe-area-inset-*)` with `viewport-fit=cover`.
- **`theme-color` matches the app background** (light `#f4f5f7`, dark `#0e1013` via media queries), so the browser chrome blends in rather than showing a teal bar.
- **Icons**: a teal tile with a "progress ring" mark. `icon.svg` (rounded) is the favicon and the Android `any` icon. `icon-maskable.svg` is full-bleed with the art inside the 80% safe zone, used for maskable *and* the Apple touch icon (iOS adds its own rounding and dislikes transparency). `npm run icons` regenerates the PNGs with sharp.
- **Base path guard**: `vite.config.ts` throws if `BASE_PATH` isn't like `/` or `/repo/`, because Git Bash silently rewrites `/repo/` into a Windows path (`MSYS_NO_PATHCONV=1` fixes it).
- `start_url`, `scope` and `id` all equal the base path, so the installed app's identity survives future manifest tweaks.

## Phase 8 — Polish
- **Add button says "Add to Yesterday" / "Add to Mon, Nov 30"** when the selected day isn't today, so you can't log to the wrong day by accident.
- **Number fields select their contents on focus**: editing a goal or an entry is "tap, type" instead of "tap, delete, type".
- **GitHub Pages workflow included** (`.github/workflows/deploy.yml`): it runs tests, derives `BASE_PATH` from the repo name, and deploys. Nothing runs until you push to GitHub and enable Pages.
- **Status-bar caveat accepted**: with a manual theme override that differs from the iPhone's system appearance, the iOS status bar won't match. Fixing it needs `black-translucent` plus a custom header behind the status bar, which isn't worth the complexity for v1.

## Follow-up — Deploy
- **GitHub Pages, public repo** (your choice), deployed by the included Actions workflow; Pages enabled through the API with source "GitHub Actions".
- **History rewritten before the first push**: authored as your GitHub noreply identity, and `.claude/launch.json` (which contained a local Windows path) removed from all commits. Code is byte-identical to before the rewrite.
- **No global config changes**: pushes used gh as a one-off credential helper (`git -c credential.helper=…`) rather than `gh auth setup-git`, which would edit your global `.gitconfig`.
- **Workflow actions bumped** to checkout v7 / setup-node v7 / upload-pages-artifact v5 / deploy-pages v5, after the first run warned that the v4 actions target the deprecated Node 20 runtime.
- **Erase all data** added (the earlier known limitation), behind a confirmation sheet that states exact counts. It resets settings too, so the first-run prompt reappears.
- **`theme-color` follows a manual theme override**: both scheme-specific meta tags get the chosen theme's background. iOS ignores this for the status bar, so that cosmetic caveat remains there only.

## Follow-up — Goal calculator
- **More inputs than height and weight**: calorie needs can't be estimated from those two alone. The standard Mifflin-St Jeor equation also needs age and sex, and an activity level and a lose/maintain/gain goal turn BMR into a target. All are on one short form with sensible defaults (moderate, maintain).
- **Formula choices**: BMR × activity factor (1.2–1.9); lose = −20%, gain = +10%; rounded to 10 kcal. Protein 2.0 / 1.6 / 1.8 g per kg for lose / maintain / gain, capped at 35% of calories so very high bodyweights don't produce extreme targets. Fat 25% of calories; carbs fill the rest.
- **Safety floor**: targets aren't pushed below 1200 kcal (female) / 1500 kcal (male), or below maintenance if that's lower, and the preview says when this applied. A "not medical advice" note is shown.
- **Goals stay the source of truth**: the calculator only *suggests*; applying it writes goals, which you can edit like before. There's no hidden "auto" mode that could silently overwrite your edits later. Recalculate is explicit.
- **Profile stored metric** (cm/kg) with your preferred display units, so switching units never loses precision.
- **Additive schema change**: `settings.profile` is optional (`null` by default). The IndexedDB schema (no index change) and `SCHEMA_VERSION` stay the same; older backups import fine, and invalid profiles in a backup are reported like other fields.
- **First run asks for the profile first**, then shows the suggested goals for review. Both steps can be skipped.

## Follow-up — Accounts & sync
- **Supabase, email + password, account required** (your choices). The app only opens once a device is signed in.
- **Local-first sync, not a cloud-only rewrite.** The Dexie database stays the app's source of truth for the UI, and a sync engine copies it to and from Supabase. Every screen and repository worked unchanged, the app still opens instantly and works offline, and nothing waits on the network to log a meal.
- **One generic `records` table** (`user_id, kind, id, data jsonb, deleted, updated_at`) instead of a table per type. Sync only needs "what changed since X"; the app already validates every row (the backup validators are reused for pulled data), and new fields don't need migrations. Row Level Security restricts every operation to `auth.uid() = user_id`.
- **Change tracking via a Dexie DBCore middleware → `outbox` store.** Every write to entries/foods/settings records `table:id` *in the same IndexedDB transaction*, so a change can't be saved without being queued. That means no repository had to remember to call sync code. The outbox holds keys only; a push reads the current row (missing row = tombstone). Writes coming *from* the server run in transactions marked "silent" so they aren't queued back up. The middleware uses `.then()` chains instead of `await` because Dexie's lower layers rely on its transaction zone.
- **Server-stamped `updated_at`** (trigger with `clock_timestamp()`) is the pull cursor; client clocks are never trusted. Pulls re-read a 5-minute overlap, because a row stamped earlier can commit after one already seen. Re-applying a record is harmless.
- **Conflicts: last write wins per record.** A pending local edit is never overwritten by a pull; it's pushed and wins. Two devices editing the same entry while offline is rare for a personal log, and per-field merging isn't worth it.
- **A push only clears outbox items whose stamp didn't change** during the upload, so an edit made mid-push is sent next time and never lost (there's a test for this).
- **First sign-in "links" the device**: pull everything, keep the account's copy of anything it already has, and upload whatever exists only on this device. Settings are uploaded only if the account has none and they were actually set up, so a fresh install never overwrites real goals with defaults. This is how your pre-accounts data moves into your account.
- **Accounts never mix**: signing in as a different account than the one this device's data belongs to clears the device first. Sign-out clears the device's copy too (the data is in the account), after warning about unsynced changes.
- **"Don't auto log out"**: "signed in" means the device has an account in its sync state, not that the token is valid right now. supabase-js keeps the session in localStorage and refreshes it on its own; refresh tokens don't expire on Supabase's default settings. If a refresh fails because the device is offline, the session is kept. If the server truly rejects it (for example after a password reset elsewhere), nothing is deleted and nobody is locked out: the app keeps working and Settings asks for the password once to resume syncing. Sign-out uses `scope: 'local'`, so signing out on one device doesn't sign out the others.
- **Implicit auth flow** (not PKCE) for email links: the link itself carries the session, so confirmation and password-reset links work even when they open in a different browser than the one that asked. On iPhone, mail links open in Safari, not the installed app.
- **Sync triggers**: app start, sign-in, 1.5 s after local edits, coming back to the foreground, coming back online, every 2 minutes while visible, and exponential backoff (15 s → 5 min) after errors. Only one sync runs at a time.
- **Config through `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY`**: `.env.local` locally, GitHub repository *variables* for the deploy. Both are public by design (they ship in the bundle); RLS is the protection. The workflow fails early if they're missing, so a misconfigured build never replaces a working deployment.
- **Backup reminder removed** (the dot on the Settings tab and the 7-day note): with sync, the file export is optional. Export/import stays, mainly for portability and for importing pre-accounts backups. The tab dot now means "sign in again to sync".
- **IndexedDB version 2** adds `outbox` and `syncState`; the backup file format (`SCHEMA_VERSION`) is unchanged because neither is exported.

## Follow-up — Password reset fix
- Supabase emits `PASSWORD_RECOVERY` on a `setTimeout` right after reading the reset link, but the app only mounts React after loading IndexedDB, so a listener added in a component missed it. It's now captured in `sync/supabase.ts` (a listener registered right after `createClient`, plus the link's `type=recovery` read before Supabase clears the URL), and read as plain state so React StrictMode's double render can't consume it.

## Follow-up — Barcode scanning & UI tidy-up
- **Open Food Facts** for products: free, open, no key or account, and CORS-enabled, so the phone asks it directly and only the barcode is sent (no server function, no quota). Responses are treated as untrusted (numbers checked and capped, like AI estimates). kJ-only labels are converted; per-serving values are derived from per-100 g + serving size when the label lacks them. Unknown products say so and point to describing it or typing the label.
- **Scanner**: the browser's own `BarcodeDetector` where it exists (Android Chrome), otherwise the `barcode-detector` ponyfill (ZXing in WebAssembly) for iPhone and desktop. Both packages are pinned to exact versions so the JS and WASM always match. The WASM (~0.9 MB, 415 KB gzipped) is bundled with the app (no CDN) and is a separate file that's only downloaded on first scan; it's not precached, since a lookup needs a connection anyway. Product formats only (EAN-13/8, UPC-A/E); UPC-E is expanded to UPC-A, and 12-digit codes are looked up in their 13-digit form. Typed codes must pass the check digit. Live camera preview, not a still photo, so it reads as soon as the code is in view.
- **Result fills the add form**, like an AI estimate: you choose 1 serving / whole pack / 100 g / your own amount, then review and Add.
- **Whole pack** uses the product's pack size (`product_quantity` + unit, or read from text like "1.5 kg", "33 cl", "6 x 330 ml"; the EU "℮" mark is dropped) times the per-100 values. If that's over the 5,000 cal per-entry limit, Use this is disabled with a message rather than silently capping the numbers. "Also save to Saved foods" makes a product one tap next time.
- **Today layout**: the five stacked nutrient bars became a compact 6-column grid (protein/carbs/fat on one row, fiber/sugar on the next), the Water card moved up under the summary, and the add card now leads with three equal buttons (Scan barcode, Snap a photo, Saved foods) above the describe box, then the details. Nutrient inputs form two even rows of three. The selected segment of segmented controls got its own raised colour, since in dark mode it matched sheet backgrounds and looked unselected.
- **Settings**: the tracking switches and carry-over mode moved out of "Daily goals" into a "Tracking" card; Water is a compact goal + unit row.

## Follow-up — Water, fiber & sugar, carry-over
- **Water is logged per drink, not as a daily total.** Two devices adding water on the same day each create their own record, so sync (last write wins per record) never loses a glass. "Remove last drink" deletes the newest one, with Undo. Stored in ml; fl oz is display only (8 fl oz = 236.6 ml, stored to 0.1 ml so it shows back as exactly 8).
- **New sync kind `water`** needed the server's `records_kind_check` widened, so `schema.sql` now drops and re-adds that constraint by name (safe to re-run). Until it's re-run, pushes of water fail; the sync engine now uploads **one request per kind**, so entries, foods and settings keep syncing and Settings shows "the account database needs an update".
- **Fiber and sugar are optional fields on entries and saved foods.** Records from before they existed don't have them and count as 0 everywhere (totals, scaling, backups, sync). Goals get defaults (fiber 30 g, sugar 55 g at first, see "Maintenance & deficit" below for the change). Settings rows from before get the new fields filled in by `withSettingsDefaults`, including inside `goals`. Fiber is a "minimum" goal (green when hit); sugar is a "limit" (amber when over). A Settings switch hides both; protein-only mode hides them too.
- **Carry-over** (`domain/carryOver.ts`): today's goal = base goal + what carried from yesterday, and each day carries against its *own* adjusted goal, so eating exactly yesterday's raised goal carries nothing (no snowballing). A day with no entries carries nothing and restarts the chain; the chain is followed back at most 14 days. A day's goal never moves by more than half the base goal. Applies to every nutrient; "under"/"over" are relative to each goal. The switch lives on the Today card (as asked); the mode (both / leftovers / overage) is in Settings. History still compares days with the base goals.

## Follow-up — AI "Describe it"
- **Gemini free tier through a Supabase Edge Function.** Free, and the key never reaches the browser. The function checks the caller's Supabase session itself (deployed with `--no-verify-jwt`, because the gateway's JWT check doesn't work with the new publishable keys), so only your users can spend your quota.
- **Per-user daily limit** in Postgres: `use_ai_quota()` is `security definer` and increments-and-returns in one statement; the table has no grants, so users can't read or reset their counter. Calling the function directly only burns your own quota.
- **Model `gemini-3.5-flash-lite`**: stable, free, minimal thinking by default (fast). Overridable with the `GEMINI_MODEL` secret, so a model retirement doesn't need a redeploy of the app.
- **JSON mode without a response schema.** The docs I could read didn't settle the current schema field name for `generateContent`, so the prompt specifies the shape and both the function and the app validate it. The app's `parseEstimate` treats the answer as untrusted: finite, non-negative numbers, rounded like typed values, capped at entry limits.
- **Review, never auto-log.** The estimate fills the normal add form and shows the assumed items and note; you edit and tap Add. AI estimates are often off on portions.
- **One-shot estimate, not per-ingredient lookups** (for example AI parsing plus the USDA database). Much simpler; can be added later if estimates feel off.
- **Photo estimates use the same function and quota.** The app shrinks the photo to 1024px JPEG in a canvas first (a phone photo is 3–12 MB; this is ~100–300 KB, plenty for recognising food, and re-encoding drops EXIF data such as GPS location). Text typed before taking the photo goes along as details ("large bowl"). The camera button opens the camera directly (`capture="environment"`); on a computer it opens a file picker.
- Prompt injection is low-stakes here (the only output is five numbers and short text, all validated), but the prompt still tells the model to treat the description as data.

## Follow-up — Maintenance & deficit, formula audit
- **Maintenance is the calculator's TDEE**: Mifflin-St Jeor BMR × the activity factor from the saved profile (1.2 / 1.375 / 1.55 / 1.725 / 1.9). The activity factor already includes exercise, so there's no separate "exercise calories". It's labelled "≈" everywhere: the equation is usually within about 10% for an individual, and it uses the profile as last saved (it doesn't follow weight changes until you recalculate).
- **Deficit = maintenance − calories eaten**, rounded to whole calories. On Today it reads "so far" because the day isn't over. Carry-over changes the goal, never maintenance.
- **History averages skip today** (and unlogged days). A half-logged today made average intake look lower and a deficit bigger than it was. The average deficit is worked out from the exact mean, not the rounded average shown.
- **Audit results**: BMR formula, activity factors, the 1,200/1,500 floors (never above maintenance), protein by bodyweight capped at 35% of calories, fat 25%, carbs filling the rest (they can't go negative: carbs are always ≥ 40%), and fiber at 14 g per 1,000 cal (US Dietary Guidelines) all check out. Unit conversions use the exact constants (2.54 cm/in, 0.45359237 kg/lb) and kJ → kcal uses 4.184.
- **Sugar limit changed**: it was 10% of calories, which is WHO's limit for *added* sugar. But labels, Open Food Facts and the AI all report *total* sugar (fruit and milk included), so that limit was too strict for what's actually counted. It's now the reference intake for total sugars, 90 g per 2,000 cal (EU Regulation 1169/2011), scaled to the calorie target. The default became 99 g (for the 2,200 cal default). Goals people already saved are left as they are.
- Under-18s still get a result, with a note that the equation was built for adults.
