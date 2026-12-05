# Deploying Macro Tracker

> **Status: deployed** to GitHub Pages at **https://marsmaybehim.github.io/macro-tracker/**
> (repo: https://github.com/MarsMayBeHim/macro-tracker). Every push to `main` runs the tests, rebuilds and redeploys
> automatically. You only need the sections below to set it up somewhere else, or for the phone install steps.
>
> **Accounts**: the build needs the `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` repository variables
> ([SUPABASE.md](SUPABASE.md)). Without them the workflow stops before deploying, so the current site stays up.

The app is a static site (HTML/JS/CSS + service worker), so any static host works. It **must be served over
HTTPS**: service workers, install-to-home-screen and persistent storage only work on HTTPS (or `localhost`).

## Which host?

| Host | Cost | URL | Base path | Why / why not |
| --- | --- | --- | --- | --- |
| **GitHub Pages** (recommended) | Free | `https://<user>.github.io/macro-tracker/` | `/macro-tracker/` | You already have GitHub; the workflow is already in the repo (`.github/workflows/deploy.yml`), so every `git push` tests, builds and deploys. |
| Netlify | Free tier | `https://<name>.netlify.app/` | `/` | Easiest if you'd rather not touch GitHub settings; root path, instant deploys. |
| Vercel | Free tier | `https://<name>.vercel.app/` | `/` | Same idea as Netlify. |

All three give free HTTPS. I recommend **GitHub Pages** because the deploy pipeline is ready and it runs the tests
before every deploy.

> **Moving to another URL** (another host or a custom domain): your data is in your Supabase account, so just sign
> in at the new address. Add the new URL to Supabase → Authentication → URL Configuration (Site URL + Redirect URLs),
> or the email links will point to the old one. Other hosts need the same two `VITE_SUPABASE_*` build variables.

---

## Option A: GitHub Pages (recommended)

The workflow computes the base path from the repo name automatically (`/<repo>/`, or `/` for a `<user>.github.io` repo).

1. **Create the repo** on GitHub: <https://github.com/new>, name it `macro-tracker`, **Public**, and *don't* add a README/license (the project already has them).
   (Pages on private repos needs a paid plan.)
2. **Push the code** (PowerShell, in the project folder):

   ```powershell
   git remote add origin https://github.com/<your-username>/macro-tracker.git
   ```

   ```powershell
   git push -u origin main
   ```

3. **Enable Pages**: repo → **Settings** → **Pages** → *Build and deployment* → **Source: GitHub Actions**.
4. **Run the deploy**: the push already triggered the workflow, but it fails until step 3 is done. Go to the
   **Actions** tab → *Deploy to GitHub Pages* → **Re-run all jobs** (or push any commit).
5. After ~1 minute it's live at **`https://<your-username>.github.io/macro-tracker/`** (the URL is also shown on the
   workflow run and in Settings → Pages).

Updates: commit and `git push`. The installed app shows "A new version is available · Reload" the next time it's opened.

Optional: before you push, re-author my commits with your own name and email (see MORNING.md).

## Option B: Netlify

**Drag and drop (no Git):**

1. Build locally: `npm run build` (default base path `/` is right for Netlify).
2. Go to <https://app.netlify.com/drop> and drag the **`dist`** folder onto the page.
3. Netlify gives you a `https://<random-name>.netlify.app` URL. Rename it under *Site configuration → Change site name*.

**Connected to GitHub (auto-deploys):** *Add new site → Import an existing project →* pick the repo.
Build command `npm run build`, publish directory `dist`. No base path needed.

## Option C: Vercel

<https://vercel.com/new> → import the GitHub repo → framework preset **Vite** (build `npm run build`,
output `dist`) → Deploy. No base path needed.

---

## Install on iPhone (Safari)

1. Open the app URL in **Safari** (on iOS 16.4+ other browsers can do this too, but Safari is most reliable).
2. Wait for it to load once fully. It caches itself for offline use; you'll see a "Ready to work offline" toast.
3. Tap the **Share** button (square with an up arrow) → scroll down → **Add to Home Screen**.
4. Keep the name **Macros** → **Add**.
5. Open it from the Home Screen icon. It runs full-screen, without Safari's bars.
6. Sign in (or create your account). You stay signed in from then on.
7. In the app: Settings → Account should say **Up to date ✓**, and Settings → Storage **Persistent ✓** (Safari grants
   this to Home Screen apps).

Note: on iPhone, the Home Screen app and the Safari tab have **separate storage**, so you sign in once in each. Email
links (confirm account, reset password) open in Safari; after confirming, come back to the installed app and sign in.

## Install on Android (Chrome)

1. Open the app URL in **Chrome**.
2. Tap **⋮** (top right) → **Install app** (older Chrome versions say *Add to Home screen* → *Install*).
   Chrome may also show an install banner at the bottom on its own.
3. Open **Macros** from the home screen or app drawer.
4. Settings → Storage should show **Persistent ✓** once installed (Chrome may grant it after a little use).

## Troubleshooting

- **Blank page on GitHub Pages**: the base path is wrong. The workflow sets it from the repo name; if you renamed
  the repo, just push again. Building manually for Pages needs `BASE_PATH=/<repo>/` (README → *Changing the base path*).
- **Not offline / no install option**: make sure you're on the `https://` URL and the page fully loaded once.
- **Old version keeps showing**: close and reopen the app; tap **Reload** on the update toast.
- **`BASE_PATH must look like "/" or "/repo-name/"` error in Git Bash**: Git Bash rewrote the path. Prefix the
  command with `MSYS_NO_PATHCONV=1`, or use PowerShell.
