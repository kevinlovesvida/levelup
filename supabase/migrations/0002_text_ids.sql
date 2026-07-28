-- Level Up — make ids text, and let the log be edited
--
-- Two corrections to 0001:
--
-- 1. The client generates ids like 'g-1785196500636' and 'body', not UUIDs. Client-generated
--    ids are the point — they make every write idempotent, so a retry after a request that
--    actually succeeded is harmless. They just need to be text.
--
-- 2. 0001 revoked UPDATE and DELETE on the log tables to enforce append-only. But un-ticking a
--    task deletes its entry, so the app cannot function under that rule yet. The append-only
--    guarantee comes back in the form the architecture doc describes — undo writing a
--    compensating tombstone rather than removing the row — once sync is conflict-merging.
--    Until then, honesty is better than a constraint the client has to fight.
--
-- Safe to run destructively: profiles is left alone, and no goal data exists yet.

drop table if exists public.payments        cascade;
drop table if exists public.expenses        cascade;
drop table if exists public.income_sources  cascade;
drop table if exists public.measurements    cascade;
drop table if exists public.entries         cascade;
drop table if exists public.checklist_items cascade;
drop table if exists public.tasks           cascade;
drop table if exists public.goals           cascade;
drop table if exists public.tracks          cascade;

-- ---------------------------------------------------------------------------

create table public.tracks (
  id         text primary key,
  user_id    uuid not null references auth.users on delete cascade,
  name       text not null,
  base       text not null,
  tint       text not null,
  text_color text not null,
  icon       text not null,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);

create table public.goals (
  id           text primary key,
  user_id      uuid not null references auth.users on delete cascade,
  track_id     text,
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
  updated_at   timestamptz not null default now()
);

create table public.tasks (
  id            text primary key,
  user_id       uuid not null references auth.users on delete cascade,
  goal_id       text not null references public.goals on delete cascade,
  title         text not null,
  schedule_days smallint[] not null default '{0,1,2,3,4,5,6}',
  time_of_day   time,
  kind          public.task_kind not null default 'tick',
  sort_order    int not null default 0,
  updated_at    timestamptz not null default now()
);

create table public.checklist_items (
  id         text primary key,
  user_id    uuid not null references auth.users on delete cascade,
  goal_id    text not null references public.goals on delete cascade,
  title      text not null,
  sort_order int not null default 0,
  done_at    date,
  updated_at timestamptz not null default now()
);

create table public.entries (
  id           text primary key,
  user_id      uuid not null references auth.users on delete cascade,
  task_id      text not null references public.tasks on delete cascade,
  goal_id      text not null,
  local_date   date not null,
  value        numeric,
  tz_at_write  text not null default 'UTC',
  completed_at timestamptz not null default now(),
  unique (task_id, local_date)
);

create table public.measurements (
  id          text primary key,
  user_id     uuid not null references auth.users on delete cascade,
  goal_id     text not null references public.goals on delete cascade,
  local_date  date not null,
  value       numeric not null,
  tz_at_write text not null default 'UTC',
  recorded_at timestamptz not null default now(),
  unique (goal_id, local_date)
);

create table public.income_sources (
  id           text primary key,
  user_id      uuid not null references auth.users on delete cascade,
  name         text not null,
  amount       numeric not null check (amount >= 0),
  day_of_month int not null check (day_of_month between 1 and 31),
  note         text,
  updated_at   timestamptz not null default now()
);

create table public.expenses (
  id          text primary key,
  user_id     uuid not null references auth.users on delete cascade,
  name        text not null,
  kind        public.expense_kind not null,
  category_id text not null,
  amount      numeric not null check (amount >= 0),
  due_day     int check (due_day between 1 and 31),
  autopay     boolean not null default false,
  goal_id     text,
  updated_at  timestamptz not null default now()
);

create table public.payments (
  id         text primary key,
  user_id    uuid not null references auth.users on delete cascade,
  expense_id text not null references public.expenses on delete cascade,
  local_date date not null,
  amount     numeric not null,
  note       text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------

create index on public.tracks         (user_id);
create index on public.goals          (user_id, status);
create index on public.tasks          (user_id, goal_id);
create index on public.checklist_items(user_id, goal_id);
create index on public.entries        (user_id, local_date);
create index on public.measurements   (user_id, goal_id);
create index on public.income_sources (user_id);
create index on public.expenses       (user_id, kind);
create index on public.payments       (user_id, local_date);

-- ---------------------------------------------------------------------------
-- RLS, on and forced, owner-only. Same rule as 0001, restated for the new tables.
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'tracks','goals','tasks','checklist_items',
    'entries','measurements','income_sources','expenses','payments'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('alter table public.%I force row level security', t);
    execute format(
      'create policy "own rows" on public.%I for all
         using (user_id = auth.uid()) with check (user_id = auth.uid())', t);
    execute format(
      'grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

revoke all on all tables in schema public from anon;
grant execute on function public.username_available(text) to anon, authenticated;
