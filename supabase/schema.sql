-- Macro Tracker: account data.
-- Run once in Supabase → SQL Editor → New query → paste → Run. Safe to re-run.
--
-- One generic table holds every synced record (entries, saved foods, settings, water) as JSON.
-- The app keeps its own on-device database and syncs it here; this table is the copy in your account.
-- Row Level Security makes every row visible only to the user who owns it.

create table if not exists public.records (
  user_id    uuid        not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text        not null,
  id         text        not null check (char_length(id) between 1 and 100),
  data       jsonb,
  deleted    boolean     not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, kind, id),
  -- A live record has data; a deleted one (tombstone, so other devices learn about the delete) doesn't need it.
  check (deleted or data is not null),
  -- Generous per-record cap so a bad client can't store huge blobs.
  check (data is null or pg_column_size(data) < 16384)
);

-- Which kinds of record the app syncs. Kept as a named constraint (not inline) so re-running this file
-- updates it when the app adds a kind: 'water' was added after the first version.
alter table public.records drop constraint if exists records_kind_check;
alter table public.records add constraint records_kind_check
  check (kind in ('entry', 'savedFood', 'settings', 'water'));

-- Sync pulls "everything changed since my last sync", per user.
create index if not exists records_user_updated on public.records (user_id, updated_at);

alter table public.records enable row level security;

drop policy if exists "records: read own"   on public.records;
drop policy if exists "records: insert own" on public.records;
drop policy if exists "records: update own" on public.records;
drop policy if exists "records: delete own" on public.records;

create policy "records: read own" on public.records
  for select to authenticated using ((select auth.uid()) = user_id);
create policy "records: insert own" on public.records
  for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "records: update own" on public.records
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "records: delete own" on public.records
  for delete to authenticated using ((select auth.uid()) = user_id);

revoke all on public.records from anon;
grant select, insert, update, delete on public.records to authenticated;

-- The server sets updated_at on every write (client clocks can't be trusted).
-- clock_timestamp() rather than now(): rows written in one request get distinct, increasing times,
-- which the app uses as its sync cursor.
create or replace function public.records_touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := clock_timestamp();
  return new;
end;
$$;

drop trigger if exists records_touch on public.records;
create trigger records_touch
  before insert or update on public.records
  for each row execute function public.records_touch_updated_at();

-- ---------------------------------------------------------------------------
-- AI estimates ("Describe it"): a per-user daily counter, so one account can't use up the
-- free Gemini quota. Only the function below can change it; users can't read or reset it directly.
-- ---------------------------------------------------------------------------

create table if not exists public.ai_usage (
  user_id uuid    not null references auth.users (id) on delete cascade,
  day     date    not null default (now() at time zone 'utc')::date,
  count   integer not null default 0,
  primary key (user_id, day)
);

alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;

-- Adds one use for the calling user today and returns today's total. The edge function compares it
-- with its limit. Calling this directly only uses up your own quota.
create or replace function public.use_ai_quota()
returns integer
language sql
security definer
set search_path = ''
as $$
  insert into public.ai_usage (user_id, day, count)
  values (auth.uid(), (now() at time zone 'utc')::date, 1)
  on conflict (user_id, day) do update set count = public.ai_usage.count + 1
  returning count;
$$;

revoke all on function public.use_ai_quota() from public, anon;
grant execute on function public.use_ai_quota() to authenticated;
