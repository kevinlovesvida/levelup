-- Level Up — initial schema
--
-- Two rules run through all of this:
--   1. Row Level Security is on for every table, with no exceptions, before a single row exists.
--   2. Anything that records what you did is append-only. Progress is never stored, only derived.
--
-- Uniqueness:
--   email  — enforced by Supabase on auth.users.email
--   phone  — enforced by Supabase on auth.users.phone
--   username — enforced here, case-insensitively, by the citext unique index on profiles

create extension if not exists citext;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------

create table public.profiles (
  id               uuid primary key references auth.users on delete cascade,
  username         citext not null unique,
  display_name     text,
  -- Day boundaries follow this, not the device, so flying somewhere does not kill a streak.
  home_timezone    text not null default 'UTC',
  follow_device_tz boolean not null default false,
  weight_unit      text not null default 'lbs, USD',
  appearance       text not null default 'Light',
  quiet_hours      text not null default '11:00 pm — 6:00 am',
  ai_insights_on   boolean not null default true,
  task_reminders   boolean not null default true,
  streak_warning   boolean not null default true,
  last_call        boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),

  constraint username_shape check (username ~ '^[a-z0-9_]{3,20}$')
);

comment on constraint username_shape on public.profiles is
  '3-20 characters, lowercase letters, numbers and underscores only.';

-- ---------------------------------------------------------------------------
-- tracks · goals · tasks  (mutable, last-write-wins on updated_at)
-- ---------------------------------------------------------------------------

create table public.tracks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users on delete cascade,
  name        text not null,
  base        text not null,
  tint        text not null,
  text_color  text not null,
  icon        text not null,
  sort_order  int not null default 0,
  is_archived boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

create type public.metric_type as enum ('numeric', 'habit', 'checklist', 'duration');
create type public.goal_status as enum ('active', 'finished', 'closed');
create type public.task_kind   as enum ('tick', 'log');
create type public.expense_kind as enum ('fixed', 'variable', 'saving');

create table public.goals (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users on delete cascade,
  track_id     uuid references public.tracks on delete set null,
  title        text not null,
  why          text,
  metric_type  public.metric_type not null,
  unit         text,
  start_value  numeric,
  target_value numeric,
  direction    text check (direction in ('down', 'up')),
  window_start date not null,
  window_days  int not null check (window_days between 1 and 3650),
  status       public.goal_status not null default 'active',
  finished_on  date,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

create table public.tasks (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users on delete cascade,
  goal_id          uuid not null references public.goals on delete cascade,
  title            text not null,
  schedule_days    smallint[] not null default '{0,1,2,3,4,5,6}',  -- 0=Sun .. 6=Sat
  time_of_day      time,
  kind             public.task_kind not null default 'tick',
  reminder_enabled boolean not null default true,
  sort_order       int not null default 0,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  deleted_at       timestamptz
);

create table public.checklist_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users on delete cascade,
  goal_id    uuid not null references public.goals on delete cascade,
  title      text not null,
  sort_order int not null default 0,
  done_at    date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

-- ---------------------------------------------------------------------------
-- entries · measurements  (APPEND ONLY)
--
-- Client-generated ids make every write idempotent, so a retry after a request that
-- actually succeeded is harmless. Two devices offline at once cannot conflict: the
-- union of both sets is correct.
-- ---------------------------------------------------------------------------

create table public.entries (
  id           uuid primary key,
  user_id      uuid not null references auth.users on delete cascade,
  task_id      uuid not null references public.tasks on delete cascade,
  goal_id      uuid not null references public.goals on delete cascade,
  local_date   date not null,
  completed_at timestamptz not null default now(),
  value        numeric,
  duration_s   int,
  tz_at_write  text not null default 'UTC',
  unique (task_id, local_date)
);

create table public.measurements (
  id          uuid primary key,
  user_id     uuid not null references auth.users on delete cascade,
  goal_id     uuid not null references public.goals on delete cascade,
  local_date  date not null,
  value       numeric not null,
  recorded_at timestamptz not null default now(),
  tz_at_write text not null default 'UTC',
  unique (goal_id, local_date)
);

-- ---------------------------------------------------------------------------
-- budget
-- ---------------------------------------------------------------------------

create table public.income_sources (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users on delete cascade,
  name         text not null,
  amount       numeric not null check (amount >= 0),
  day_of_month int not null check (day_of_month between 1 and 31),
  note         text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  deleted_at   timestamptz
);

create table public.expenses (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users on delete cascade,
  name        text not null,
  kind        public.expense_kind not null,
  category_id text not null,
  amount      numeric not null check (amount >= 0),
  due_day     int check (due_day between 1 and 31),
  autopay     boolean not null default false,
  goal_id     uuid references public.goals on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  deleted_at  timestamptz
);

-- APPEND ONLY
create table public.payments (
  id         uuid primary key,
  user_id    uuid not null references auth.users on delete cascade,
  expense_id uuid not null references public.expenses on delete cascade,
  local_date date not null,
  amount     numeric not null,
  note       text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- indexes the derived views will actually use
-- ---------------------------------------------------------------------------

create index on public.tracks         (user_id);
create index on public.goals          (user_id, status);
create index on public.tasks          (user_id, goal_id);
create index on public.checklist_items(user_id, goal_id);
create index on public.entries        (user_id, local_date);
create index on public.entries        (goal_id, local_date);
create index on public.measurements   (user_id, goal_id, local_date);
create index on public.income_sources (user_id);
create index on public.expenses       (user_id, kind);
create index on public.payments       (user_id, local_date);
create index on public.payments       (expense_id, local_date);

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array[
    'profiles','tracks','goals','tasks','checklist_items','income_sources','expenses'
  ] loop
    execute format(
      'create trigger touch_%1$s before update on public.%1$s
         for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Row Level Security — on for everything, owner-only, no exceptions
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'profiles','tracks','goals','tasks','checklist_items',
    'entries','measurements','income_sources','expenses','payments'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
  end loop;
end $$;

-- profiles keys on id; every other table keys on user_id
create policy "own profile" on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());

do $$
declare t text;
begin
  foreach t in array array[
    'tracks','goals','tasks','checklist_items',
    'entries','measurements','income_sources','expenses','payments'
  ] loop
    execute format(
      'create policy "own rows" on public.%I for all
         using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Table privileges, stated explicitly
--
-- Written so this migration works whether or not "Automatically expose new tables" is on in
-- the project settings. With it off, these grants are what make the tables reachable at all;
-- with it on, the revokes below strip the defaults back to what we actually want.
--
-- RLS is still the thing that decides *which* rows. These only decide which verbs exist.
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;

grant select, insert, update, delete on
  public.profiles,
  public.tracks,
  public.goals,
  public.tasks,
  public.checklist_items,
  public.income_sources,
  public.expenses
to authenticated;

-- The log is append-only: written once, never edited, never deleted — not even by its owner.
grant select, insert on public.entries, public.measurements, public.payments to authenticated;
revoke update, delete on public.entries      from authenticated;
revoke update, delete on public.measurements from authenticated;
revoke update, delete on public.payments     from authenticated;

-- Signed-out visitors get nothing but the username check.
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------------------
-- username availability
--
-- RLS hides other people's profiles, so a plain select can never answer "is this
-- taken?". This runs as the definer to answer that one question and nothing else.
-- The unique index is still the real guard — this check is only advisory, and the
-- client must handle a 23505 on insert for the case where two people race.
-- ---------------------------------------------------------------------------

create or replace function public.username_available(candidate text)
returns boolean
language sql
security definer
set search_path = public, pg_temp
stable
as $$
  select
    candidate ~ '^[a-z0-9_]{3,20}$'
    and not exists (select 1 from public.profiles where username = candidate::citext);
$$;

revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;
