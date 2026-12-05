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

## Good to know (free plan)

- **Emails**: Supabase's built-in email sender is rate-limited to a few emails per hour. That's fine for you and a few
  friends. For more sign-ups, add your own SMTP server under **Authentication → Emails → SMTP Settings**.
- **Pausing**: free projects are paused after about a week with no activity at all. Using the app counts as activity.
  If it does pause, open the Supabase dashboard and click **Restore**. Nothing is lost, and the app keeps working
  offline in the meantime.
- **Seeing your data**: **Table Editor → records**. Deleting a user under **Authentication → Users** deletes their
  records too.
