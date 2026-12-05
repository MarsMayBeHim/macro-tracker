# Good morning ☀️

> **Update: accounts.** The app now has email + password accounts with sync (Supabase). To turn them on, follow
> [SUPABASE.md](SUPABASE.md) (about 5 minutes) and send me the Project URL and publishable key. Your data already on
> your phone is uploaded to your account the first time you sign in there. Details in DECISIONS.md → *Accounts & sync*.

All 8 phases are done, with one commit per phase. `npm run build`, `npm test` (68 tests) and the type checker all pass.

**It's live: https://marsmaybehim.github.io/macro-tracker/** (code: https://github.com/MarsMayBeHim/macro-tracker). Every push to `main` tests and
redeploys it automatically.

## What was built

**Macro Tracker**, an offline-first PWA with 4 tabs:

- **Today**: calorie ring + "remaining", protein/carbs/fat bars, fast add form (only calories required), meal-grouped list, tap to edit, delete with Undo, ‹ › / date picker / Today to move between days.
- **Saved**: reusable foods, search, most-used first, one-tap logging with 0.5×/1×/1.5×/2×/custom servings.
- **History**: 7/30-day calorie and protein charts with goal lines, averages, protein-goal days, list of all logged days.
- **Settings**: goals, protein-only mode, theme, backup export/import (merge or replace), persistent-storage status, backup reminder.

Stack: React 19 + TypeScript + Vite 8, Dexie (IndexedDB), Recharts (History only, lazy-loaded), vite-plugin-pwa, Vitest.

## Run it locally (PowerShell)

⚠️ **Node.js wasn't installed on this PC.** I unpacked the official Node 26 LTS zip (checksum-verified) into
`%LOCALAPPDATA%\Programs\nodejs` without touching your PATH. Pick one:

- Use it for this terminal session:

  ```powershell
  $env:Path = "$env:LOCALAPPDATA\Programs\nodejs;$env:Path"
  ```

- Or install Node properly (adds it to PATH; then you can delete the portable folder):

  ```powershell
  winget install OpenJS.NodeJS.LTS
  ```

Then, in the project folder:

```powershell
npm install
```

```powershell
npm run dev
```

Open <http://localhost:5173>. To try the real production build with offline support:

```powershell
npm run build; npm run preview
```

Open <http://localhost:4173>. Other commands: `npm test`, `npm run typecheck`, `npm run check` (all three checks).

**On your phone before deploying?** `npm run dev -- --host` prints a LAN URL you can open on your phone (same Wi-Fi).
That's plain http, so install/offline/persistent storage won't work there; it's fine for checking the layout and keypad.
For the real thing, deploy first (DEPLOY.md).

## Test these on your iPhone first

1. **Install**: open https://marsmaybehim.github.io/macro-tracker/ in Safari → Share → Add to Home Screen. Is the icon right? Does it open full-screen? Does the layout clear the **notch and home indicator**?
2. **First run**: the welcome sheet appears; set your goals.
3. **Logging speed**: type calories → Add. Does the **decimal keypad** show? After Add, does the **keyboard stay up** with the cursor in Calories? (This is the iOS behavior I'm least sure about; it's handled but untested on a device.)
4. **Date picker**: tapping the calendar icon should open the iOS date wheel.
5. **Offline**: turn on Airplane mode, force-quit, reopen. It should load and still log.
6. **Backup**: Settings → Export backup → *Save to Files*. Then Import that file → Merge → it should say "Adds 0 entries…".
7. **Storage**: Settings → Storage should say *Persistent ✓* in the Home Screen app.
8. **Dark mode**: switch iOS appearance and check readability, including the status bar.

Your friend on Android: Chrome → ⋮ → **Install app**, then steps 2–7.

## Decisions worth a look (details in DECISIONS.md)

1. **Merge import only adds new records** (never overwrites local data); Replace swaps everything. Want "backup wins" instead?
2. **History averages count logged days only** (unlogged days are gaps, not zeros).
3. **History colors use current goals**: goals aren't versioned per day.
4. **Protein = "reach" goal (green when hit); calories/carbs/fat = "limit" goals (amber when over)**. There's no red anywhere.
5. **Delete is instant with a 5 s Undo**, no confirm dialog.
6. **Logging a saved food at 1.5×** names the entry "Protein shake ×1.5".
7. **No logging into the future**: day navigation stops at today.
8. **Updates prompt before reloading** (`registerType: 'prompt'`), so a mid-entry form never gets wiped.
9. **Per-entry limits**: 5000 cal, 500 g protein, 1000 g carbs, 500 g fat (in `src/domain/constants.ts`).
10. **Meal from time of day**: 04–10 breakfast, 11–15 lunch, 16–20 dinner, otherwise snack.

## Housekeeping

- **Git author**: all commits are authored as **MarsMayBeHim** with your private GitHub noreply address
  (`170868452+MarsMayBeHim@users.noreply.github.com`), set as this repo's local git identity, so no real email is public.
  The pre-rewrite history is kept locally only, as the tag `backup-before-reauthor`; delete it with
  `git tag -d backup-before-reauthor` once you're happy.
- **GitHub CLI** was installed portably to `%LOCALAPPDATA%\Programs\gh` and is signed in as MarsMayBeHim (token in the
  Windows credential manager). I didn't change your global git config; to push from a terminal, either install gh
  properly (`winget install GitHub.cli`, then `gh auth setup-git`) or sign in when git prompts.
  Sign out any time with `& "$env:LOCALAPPDATA\Programs\gh\bin\gh.exe" auth logout`.
- `npm audit` shows 4 moderate warnings in build-time-only dependencies (see DECISIONS.md, Phase 1).
- `.claude/launch.json` (dev-server config for my preview browser) is git-ignored; delete it if you like.
