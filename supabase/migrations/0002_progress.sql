-- HablaYa progress & engagement. Run in Supabase: SQL Editor -> paste -> Run (after 0001_init.sql).

-- Profile: XP, goal, streak freezes, hearts, settings, daily roast
alter table public.profiles
  add column if not exists xp int not null default 0,
  add column if not exists daily_goal_xp int not null default 30,
  add column if not exists streak_freezes int not null default 1,
  add column if not exists hearts int not null default 5,
  add column if not exists hearts_at timestamptz not null default now(),
  add column if not exists spanish_variety text not null default 'es-MX',
  add column if not exists voice_rate real not null default 0.9,
  add column if not exists sass text not null default 'spicy',
  add column if not exists roast text,
  add column if not exists roast_day date;

-- Make sure every existing user has a profile row
insert into public.profiles (id) select id from auth.users on conflict do nothing;

-- AI-generated lessons get an emoji too
alter table public.lessons add column if not exists emoji text;

-- One row per user per local day: powers streak, daily goal ring, calendar and minutes
create table if not exists public.daily_activity (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  xp int not null default 0,
  seconds int not null default 0,
  lessons int not null default 0,
  frozen boolean not null default false,
  primary key (user_id, day)
);

-- Lesson path progress (crowns = times completed, max 5)
create table if not exists public.lesson_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  lesson_slug text not null,
  crowns int not null default 0,
  best_score int not null default 0,
  completed_at timestamptz not null default now(),
  primary key (user_id, lesson_slug)
);

create table if not exists public.user_badges (
  user_id uuid not null references auth.users(id) on delete cascade,
  badge text not null,
  earned_at timestamptz not null default now(),
  primary key (user_id, badge)
);

alter table public.daily_activity enable row level security;
alter table public.lesson_progress enable row level security;
alter table public.user_badges enable row level security;

drop policy if exists "own activity" on public.daily_activity;
create policy "own activity" on public.daily_activity
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own lesson progress" on public.lesson_progress;
create policy "own lesson progress" on public.lesson_progress
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own badges" on public.user_badges;
create policy "own badges" on public.user_badges
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Backfill: turn existing attempts into daily activity + XP so current streaks carry over
insert into public.daily_activity (user_id, day, xp)
select user_id, (created_at at time zone 'utc')::date, sum(case when score >= 75 then 10 else 2 end)
from public.attempts
group by user_id, (created_at at time zone 'utc')::date
on conflict do nothing;

update public.profiles p
set xp = s.total
from (select user_id, sum(xp) as total from public.daily_activity group by user_id) s
where p.id = s.user_id and p.xp = 0;

-- Adds XP / seconds / lessons to the user's day and total XP in one call.
-- If the user missed exactly yesterday and has a streak freeze, it is used automatically.
-- Runs as the caller, so row-level security still applies.
create or replace function public.record_activity(p_day date, p_xp int, p_seconds int default 0, p_lessons int default 0)
returns boolean
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  froze boolean := false;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;

  if not exists (select 1 from daily_activity where user_id = uid and day = p_day)
     and not exists (select 1 from daily_activity where user_id = uid and day = p_day - 1)
     and exists (select 1 from daily_activity where user_id = uid and day = p_day - 2)
     and exists (select 1 from profiles where id = uid and streak_freezes > 0) then
    insert into daily_activity (user_id, day, frozen) values (uid, p_day - 1, true);
    update profiles set streak_freezes = streak_freezes - 1 where id = uid;
    froze := true;
  end if;

  insert into daily_activity (user_id, day, xp, seconds, lessons)
  values (uid, p_day, greatest(p_xp, 0), greatest(p_seconds, 0), greatest(p_lessons, 0))
  on conflict (user_id, day) do update
    set xp = daily_activity.xp + excluded.xp,
        seconds = daily_activity.seconds + excluded.seconds,
        lessons = daily_activity.lessons + excluded.lessons;

  update profiles set xp = xp + greatest(p_xp, 0) where id = uid;
  return froze;
end;
$$;
