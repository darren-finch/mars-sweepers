-- Account profiles for I Want A Promotion.
--
-- How to use this: open your Supabase project, choose SQL Editor, paste this whole
-- file and press Run. It is safe to run again. It never deletes a profile.
--
-- To make somebody a developer: open Table Editor, choose "profiles", find their row by
-- display_name, and set is_developer to true. Or run, with their own email address:
--
--   update public.profiles set is_developer = true
--   where id = (select id from auth.users where email = 'them@example.com');
--
-- That gives them the DEV skin, the [DEV] tag, every skin and emote to try, and testing
-- worlds. It gives no access to this database, the servers or the code.
--
-- Set it to false to take it away again. The game notices within about a minute.
-- A row appears the first time somebody opens their profile or joins a co-op world,
-- so ask them to sign in to the game once first.

create table if not exists public.profiles (
  -- Deleting an account deletes its profile.
  id uuid primary key references auth.users (id) on delete cascade
);

-- Added one by one, so running a newer copy of this file adds whatever is missing.
alter table public.profiles
  add column if not exists display_name text not null default '',
  -- Only you change this, by hand. The game never writes it.
  add column if not exists is_developer boolean not null default false,
  add column if not exists worn_skin text not null default 'companyWhite',
  -- Kept free for Steam, later.
  add column if not exists steam_id text unique,
  add column if not exists stats jsonb not null default '{}'::jsonb,
  add column if not exists earned jsonb not null default '{}'::jsonb,
  add column if not exists worlds jsonb not null default '{}'::jsonb,
  -- Goes up with every write, so two co-op servers never undo each other's work.
  add column if not exists version integer not null default 0,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

-- Who may do what. First nobody, then exactly this much.
alter table public.profiles enable row level security;
revoke all on table public.profiles from public, anon, authenticated;
-- A signed-in player may read, and the rule below narrows that to their own row.
grant select on table public.profiles to authenticated;
-- The co-op servers, which hold the secret key.
grant select, insert, update, delete on table public.profiles to service_role;

drop policy if exists "Players read their own profile" on public.profiles;
create policy "Players read their own profile"
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) = id);

-- There is no rule for writing, so no player can write, not even to their own row.
-- There is no trigger on sign-up either: a mistake in one would stop new accounts. The
-- co-op servers open a profile the first time they need it.

-- Tell the web address for this table that it exists.
notify pgrst, 'reload schema';
