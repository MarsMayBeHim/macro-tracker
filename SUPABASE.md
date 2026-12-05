# Setting up accounts (Supabase)

Accounts and sync run on a free Supabase project that **you** own. It takes about 5 minutes.
You only do this once. Every device and every user of your app uses the same project.

## 1. Create the project

1. Go to <https://supabase.com> → **Start your project** → sign in (GitHub works).
2. **New project**: name `macro-tracker`, set a database password (save it in your password manager; the app
   never needs it), pick the region closest to you → **Create new project**. Wait about a minute.

## 2. Create the table

1. Left sidebar → **SQL Editor** → **New query**.
2. Paste the whole of [`supabase/schema.sql`](supabase/schema.sql) → **Run**. It should say *Success. No rows returned*.

This creates one `records` table with Row Level Security, so each user can only ever read or write their own rows.

## 3. Auth settings

**Authentication → URL Configuration**

- **Site URL**: `https://marsmaybehim.github.io/macro-tracker/`
- **Redirect URLs** → *Add URL*, add both of these:
  - `https://marsmaybehim.github.io/macro-tracker/**`
  - `http://localhost:5173/**` (for local development)

These are where the "confirm your email" and "reset password" links send people.

**Authentication → Sign In / Providers → Email**: leave it **enabled**. **Confirm email** is on by default. Keep it on so
nobody can sign up with someone else's address. (Turn it off if you'd rather skip the confirmation email.)

**Staying signed in**: leave **Authentication → Sessions** at the defaults (no time-box, no inactivity timeout).
The app refreshes its session on its own, so people stay signed in until they tap **Sign out**.

## 4. Send me two values

**Project Settings → API Keys** (or the **Connect** button at the top):

- **Project URL**, like `https://abcdefghijkl.supabase.co`
- **Publishable key**, starting `sb_publishable_…` (older projects call it the **anon public** key, a long `eyJ…` string)

Both are public by design: they ship inside the app's JavaScript, and Row Level Security is what protects the data.

> ⚠️ **Never share the `secret` / `service_role` key**: not with me, not in the repo, not in the app. It bypasses
> Row Level Security.

## How the app uses them

- **Locally**: they go in `.env.local` (git-ignored):

  ```
  VITE_SUPABASE_URL=https://abcdefghijkl.supabase.co
  VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_...
  ```

- **Deployed site**: they're GitHub repository *variables* (Settings → Secrets and variables → Actions → Variables),
  which the deploy workflow passes to the build. Set them from PowerShell with:

  ```powershell
  gh variable set VITE_SUPABASE_URL --body "https://abcdefghijkl.supabase.co"
  ```

  ```powershell
  gh variable set VITE_SUPABASE_PUBLISHABLE_KEY --body "sb_publishable_..."
  ```

  Then re-run the deploy (push a commit, or Actions → *Deploy to GitHub Pages* → Run workflow).

A build without them shows an "Accounts aren't set up" screen instead of the app.

## Updating the database (water)

Water intake syncs as a new kind of record. **SQL Editor → New query** → paste the whole of
[`supabase/schema.sql`](supabase/schema.sql) again → **Run**. It's safe to re-run and keeps all data. Until then, water
stays on each device and Settings says the account database needs an update; everything else keeps syncing.

## Good to know (free plan)

- **Emails**: Supabase's built-in email sender is rate-limited to a few emails per hour. That's fine for you and a few
  friends. For more sign-ups, add your own SMTP server under **Authentication → Emails → SMTP Settings**.
- **Pausing**: free projects are paused after about a week with no activity at all. Using the app counts as activity.
  If it does pause, open the Supabase dashboard and click **Restore**. Nothing is lost, and the app keeps working
  offline in the meantime.
- **Seeing your data**: **Table Editor → records**. Deleting a user under **Authentication → Users** deletes their
  records too.

---

# AI estimates ("Describe it" and photos)

The add form has a **Describe it** box: type "2 eggs and a slice of toast", or tap the **camera** button and photograph
your plate, and the AI fills in the calories and macros for you to check before tapping Add. Anything typed in the box
before taking the photo is sent along as details ("large bowl", "no dressing"). It runs on Google's free Gemini API through a small Supabase Edge Function, which
keeps the Gemini key secret and allows each signed-in user 50 estimates a day.

Until it's set up, the box just says it couldn't get an estimate. The rest of the app works as before.

## 1. Update the database

**SQL Editor → New query** → paste the whole of [`supabase/schema.sql`](supabase/schema.sql) again → **Run**.
It's safe to re-run; this adds the `ai_usage` table that counts estimates per user per day.

## 2. Get a free Gemini API key

1. Go to <https://aistudio.google.com/apikey> and sign in with a Google account.
2. **Create API key**. No credit card is needed for the free tier.
3. Copy the key. Don't paste it anywhere except step 3. **Don't send it to me.**

Free-tier note: Google may use what's sent on the free tier to improve its products. Here that's only the food
descriptions people type and the food photos they take (shrunk, with location data removed).

## 3. Store the key in Supabase

**Edge Functions → Secrets** (or *Project Settings → Edge Functions*) → **Add new secret**:

- Name: `GEMINI_API_KEY`
- Value: the key from step 2

Optional secrets: `AI_DAILY_LIMIT` (estimates per user per day, default 50) and `GEMINI_MODEL`
(default `gemini-3.5-flash-lite`; change it if Google retires that model).

## 4. Deploy the function

**Edge Functions → Deploy a new function → Via Editor**:

1. Name it exactly `estimate-macros`.
2. Replace the example code with the whole of
   [`supabase/functions/estimate-macros/index.ts`](supabase/functions/estimate-macros/index.ts).
3. **Deploy**.
4. Open the function's **Details / Settings** and turn **off** "Enforce JWT verification" (or "Verify JWT"), then save.
   The function checks the sign-in itself, in a way that works with the new publishable keys.

Alternative from PowerShell (opens a browser to log in to Supabase):

```powershell
npx supabase login
```

```powershell
npx supabase functions deploy estimate-macros --project-ref xvzyxcwapiddyipkwcdo --no-verify-jwt
```

Then tell me it's deployed and I'll check it responds.

## Updating the function

When the function's code changes (photo estimates were added after the first version), deploy it again the same way:
**Edge Functions → estimate-macros → Code**, replace everything with the new
[`index.ts`](supabase/functions/estimate-macros/index.ts), **Deploy**. Check that "Enforce JWT verification" is still
off. Or re-run the `npx supabase functions deploy …` command above. Secrets and the daily counter are kept.
