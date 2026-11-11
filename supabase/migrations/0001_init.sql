-- HablaYa initial schema. Run in Supabase: SQL Editor -> paste -> Run.

create extension if not exists "pgcrypto";

-- One row per user
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  level text not null default 'A1',
  daily_goal_minutes int not null default 10,
  native_language text not null default 'en',
  created_at timestamptz not null default now()
);

-- AI-generated lessons (the starter lessons live in src/data/lessons.ts)
create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  slug text not null,
  title text not null,
  theme text,
  level text not null default 'A1',
  source text not null default 'ai',
  created_at timestamptz not null default now(),
  unique (user_id, slug)
);

create table if not exists public.lesson_items (
  id uuid primary key default gen_random_uuid(),
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  position int not null default 0,
  es text not null,
  en text not null,
  note text
);

-- Every word or phrase the learner has met, with spaced-repetition state
create table if not exists public.user_words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  term text not null,
  translation text not null,
  lesson_slug text,
  ease real not null default 2.5,
  interval_days int not null default 0,
  repetitions int not null default 0,
  times_correct int not null default 0,
  times_wrong int not null default 0,
  last_score int,
  next_review timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (user_id, term)
);
create index if not exists user_words_due on public.user_words (user_id, next_review);

-- Every spoken (or typed) attempt
create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  word_id uuid references public.user_words(id) on delete set null,
  target text not null,
  transcript text not null,
  score int not null,
  mode text not null default 'speak',
  created_at timestamptz not null default now()
);
create index if not exists attempts_user_time on public.attempts (user_id, created_at desc);

-- Practice sessions (for minutes practised)
create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null,
  started_at timestamptz not null default now(),
  seconds int not null default 0
);

-- Conversation practice history
create table if not exists public.conversations (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  scenario text not null,
  messages jsonb not null default '[]'::jsonb,
  corrections jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Row-level security: each user sees only their own rows
alter table public.profiles enable row level security;
alter table public.lessons enable row level security;
alter table public.lesson_items enable row level security;
alter table public.user_words enable row level security;
alter table public.attempts enable row level security;
alter table public.sessions enable row level security;
alter table public.conversations enable row level security;

drop policy if exists "own profile" on public.profiles;
create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "own lessons" on public.lessons;
create policy "own lessons" on public.lessons
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own lesson items" on public.lesson_items;
create policy "own lesson items" on public.lesson_items
  for all using (exists (select 1 from public.lessons l where l.id = lesson_id and l.user_id = auth.uid()))
  with check (exists (select 1 from public.lessons l where l.id = lesson_id and l.user_id = auth.uid()));
drop policy if exists "own words" on public.user_words;
create policy "own words" on public.user_words
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own attempts" on public.attempts;
create policy "own attempts" on public.attempts
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own sessions" on public.sessions;
create policy "own sessions" on public.sessions
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "own conversations" on public.conversations;
create policy "own conversations" on public.conversations
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Create a profile automatically when a user signs up
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
