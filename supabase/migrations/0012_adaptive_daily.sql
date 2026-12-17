-- HablaYa: daily learning job (api/adaptive/daily, run by .github/workflows/adaptive-daily.yml).
-- Run in Supabase: SQL Editor -> paste -> Run (after 0011_more_heroes_creatures.sql). Safe to run again.
--
-- What it adds:
-- - learning_mistakes: one row per Talk correction (written by api/chat). The daily job turns them into Review cards.
-- - call_logs: what the learner said on a live call (written by api/call/save). Same use, then trimmed.
-- - learner_daily: one progress record per learner per day (UTC). learner_monthly: older days rolled up.
-- - learner_focus: the learner's current Talk level and focus words, read by Talk, calls and AI lessons.
-- - adaptive_runs: which days the job has finished, so a missed day is caught up on the next run.
-- - job_runs: one row per call of an automated job (daily learning job, reminders), shown at /admin/runs.
-- - adaptive_* functions: the job's counting, catch-up and cleanup, run only with the service role key.
-- - Indexes on the time columns the job reads, so it stays quick as the tables grow.
--
-- Security: learners can add and read their own mistakes and call logs, and read their own records and focus.
-- Only the job (service role) writes records, focus and runs. The functions are not callable by learners.

/* ================================================================ Tables */

create table if not exists public.learning_mistakes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('talk', 'call')),
  scenario text,
  conversation_id uuid,
  said text not null check (char_length(said) <= 500),
  fix text not null check (char_length(fix) <= 500),
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

create table if not exists public.call_logs (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  scenario text not null,
  level int,
  started_at timestamptz not null default now(),
  seconds int not null default 0 check (seconds between 0 and 3600),
  you_turns int not null default 0,
  turns jsonb not null default '[]'::jsonb,
  processed_at timestamptz
);

create table if not exists public.learner_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  xp int not null default 0,
  lessons int not null default 0,
  seconds int not null default 0,
  answers int not null default 0,
  answers_right int not null default 0,
  new_words int not null default 0,
  words_learned int not null default 0,
  words_due int not null default 0,
  talk_chats int not null default 0,
  talk_turns int not null default 0,
  talk_corrections int not null default 0,
  calls int not null default 0,
  call_seconds int not null default 0,
  cards_added int not null default 0,
  talk_level int not null default 1,
  focus_terms text[] not null default '{}',
  computed_at timestamptz not null default now(),
  primary key (user_id, day)
);

create table if not exists public.learner_monthly (
  user_id uuid not null references auth.users(id) on delete cascade,
  month date not null, -- first day of the month
  active_days int not null default 0,
  xp int not null default 0,
  lessons int not null default 0,
  seconds int not null default 0,
  answers int not null default 0,
  answers_right int not null default 0,
  new_words int not null default 0,
  words_learned int not null default 0, -- at the end of the month's last recorded day
  talk_chats int not null default 0,
  talk_turns int not null default 0,
  talk_corrections int not null default 0,
  calls int not null default 0,
  call_seconds int not null default 0,
  cards_added int not null default 0,
  primary key (user_id, month)
);

create table if not exists public.learner_focus (
  user_id uuid primary key references auth.users(id) on delete cascade,
  talk_level int not null default 1 check (talk_level between 1 and 5),
  focus_terms text[] not null default '{}',
  strong_terms text[] not null default '{}',
  recent_scenes text[] not null default '{}',
  updated_at timestamptz not null default now()
);

create table if not exists public.adaptive_runs (
  day date primary key,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  users int not null default 0,
  cards_added int not null default 0,
  error text
);

create table if not exists public.job_runs (
  id uuid primary key default gen_random_uuid(),
  job text not null,
  status text not null default 'running' check (status in ('running', 'ok', 'error', 'rejected')),
  trigger text, -- schedule, workflow_dispatch, ... (from the GitHub workflow)
  run_url text, -- the GitHub Actions run that made the call
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  duration_ms int,
  summary jsonb,
  error text check (char_length(error) <= 2000)
);

/* ================================================================ Row-level security */

alter table public.learning_mistakes enable row level security;
alter table public.call_logs enable row level security;
alter table public.learner_daily enable row level security;
alter table public.learner_monthly enable row level security;
alter table public.learner_focus enable row level security;
alter table public.adaptive_runs enable row level security; -- no policies: only the service role reads it
alter table public.job_runs enable row level security; -- no policies: only the service role reads and writes it

drop policy if exists "own mistakes read" on public.learning_mistakes;
create policy "own mistakes read" on public.learning_mistakes for select using (auth.uid() = user_id);
drop policy if exists "own mistakes add" on public.learning_mistakes;
create policy "own mistakes add" on public.learning_mistakes for insert
  with check (auth.uid() = user_id and processed_at is null);

drop policy if exists "own calls read" on public.call_logs;
create policy "own calls read" on public.call_logs for select using (auth.uid() = user_id);
drop policy if exists "own calls add" on public.call_logs;
create policy "own calls add" on public.call_logs for insert
  with check (auth.uid() = user_id and processed_at is null);

drop policy if exists "own daily read" on public.learner_daily;
create policy "own daily read" on public.learner_daily for select using (auth.uid() = user_id);
drop policy if exists "own monthly read" on public.learner_monthly;
create policy "own monthly read" on public.learner_monthly for select using (auth.uid() = user_id);
drop policy if exists "own focus read" on public.learner_focus;
create policy "own focus read" on public.learner_focus for select using (auth.uid() = user_id);

/* ================================================================ Indexes */

-- New rows the job still has to turn into Review cards (small: processed rows drop out of these).
create index if not exists learning_mistakes_todo on public.learning_mistakes (user_id, created_at) where processed_at is null;
create index if not exists learning_mistakes_done on public.learning_mistakes (processed_at) where processed_at is not null;
create index if not exists call_logs_todo on public.call_logs (user_id, started_at) where processed_at is null;
create index if not exists call_logs_started on public.call_logs (started_at);
create index if not exists call_logs_user_started on public.call_logs (user_id, started_at desc);
-- Time windows the job reads across all learners.
create index if not exists attempts_created on public.attempts (created_at);
create index if not exists sessions_started on public.sessions (started_at);
create index if not exists conversations_updated on public.conversations (updated_at);
create index if not exists conversations_user_updated on public.conversations (user_id, updated_at desc);
create index if not exists daily_activity_day on public.daily_activity (day);
create index if not exists user_words_created on public.user_words (user_id, created_at);
create index if not exists learner_daily_day on public.learner_daily (day);
create index if not exists job_runs_job_started on public.job_runs (job, started_at desc);
create index if not exists job_runs_started on public.job_runs (started_at);

/* ================================================================ Functions for the job (service role only) */

-- Learners with anything to count on one UTC day, or with mistakes / calls not yet turned into cards.
create or replace function public.adaptive_active_users(p_day date)
returns table (user_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  with bounds as (select p_day::timestamptz as t0, (p_day + 1)::timestamptz as t1)
  select distinct u.user_id from (
    select da.user_id from daily_activity da where da.day = p_day
    union all select a.user_id from attempts a, bounds b where a.created_at >= b.t0 and a.created_at < b.t1
    union all select s.user_id from sessions s, bounds b where s.started_at >= b.t0 and s.started_at < b.t1
    union all select c.user_id from conversations c, bounds b where c.updated_at >= b.t0 and c.updated_at < b.t1
    union all select cl.user_id from call_logs cl, bounds b where cl.started_at >= b.t0 and cl.started_at < b.t1
    union all select m.user_id from learning_mistakes m where m.processed_at is null
    union all select cl.user_id from call_logs cl where cl.processed_at is null
  ) u
  order by u.user_id;
$$;

-- One learner's numbers for one UTC day, counted in the database so no raw rows travel to the app.
create or replace function public.adaptive_user_day(p_user uuid, p_day date)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with b as (select p_day::timestamptz as t0, (p_day + 1)::timestamptz as t1)
  select jsonb_build_object(
    'xp', coalesce((select da.xp from daily_activity da where da.user_id = p_user and da.day = p_day), 0),
    'lessons', coalesce((select da.lessons from daily_activity da where da.user_id = p_user and da.day = p_day), 0),
    'seconds', coalesce((select da.seconds from daily_activity da where da.user_id = p_user and da.day = p_day), 0),
    'answers', (select count(*) from attempts a, b where a.user_id = p_user and a.created_at >= b.t0 and a.created_at < b.t1),
    'answers_right', (select count(*) from attempts a, b where a.user_id = p_user and a.created_at >= b.t0 and a.created_at < b.t1 and a.score >= 50),
    'new_words', (select count(*) from user_words w, b where w.user_id = p_user and w.created_at >= b.t0 and w.created_at < b.t1),
    'words_learned', (select count(*) from user_words w where w.user_id = p_user and w.times_correct >= 1),
    'words_due', (select count(*) from user_words w, b where w.user_id = p_user and w.next_review < b.t1),
    'talk_chats', (select count(*) from conversations c, b where c.user_id = p_user and c.updated_at >= b.t0 and c.updated_at < b.t1),
    'talk_turns', coalesce((
      select sum((select count(*) from jsonb_array_elements(c.messages) as m(v)
                  where m.v->>'role' = 'user' and coalesce(m.v->>'content', '') not like '(Start%'))
      from conversations c, b where c.user_id = p_user and c.updated_at >= b.t0 and c.updated_at < b.t1), 0),
    'talk_corrections', (select count(*) from learning_mistakes m, b
                         where m.user_id = p_user and m.source = 'talk' and m.created_at >= b.t0 and m.created_at < b.t1),
    'calls', (select count(*) from call_logs cl, b where cl.user_id = p_user and cl.started_at >= b.t0 and cl.started_at < b.t1),
    'call_seconds', coalesce((select sum(cl.seconds) from call_logs cl, b
                              where cl.user_id = p_user and cl.started_at >= b.t0 and cl.started_at < b.t1), 0),
    'conversations', (select count(*) from conversations c where c.user_id = p_user),
    'recent_scenes', coalesce((
      select array_agg(s.scenario order by s.at desc) from (
        select x.scenario, max(x.at) as at from (
          select c.scenario, c.updated_at as at from conversations c, b
            where c.user_id = p_user and c.updated_at >= b.t1 - interval '7 days' and c.updated_at < b.t1
          union all
          select cl.scenario, cl.started_at from call_logs cl, b
            where cl.user_id = p_user and cl.started_at >= b.t1 - interval '7 days' and cl.started_at < b.t1
        ) x group by x.scenario order by at desc limit 5
      ) s), '{}'::text[])
  );
$$;

-- Keeps the tables small. Old daily records are rolled into monthly ones, then removed; raw rows the app no
-- longer reads are removed or trimmed. Never touches user_words (Review), daily_activity (streaks) or
-- lesson_progress. Runs inside one transaction, so a rerun can't count a day twice.
create or replace function public.adaptive_cleanup(
  p_daily_days int default 120,
  p_raw_days int default 180,
  p_mistake_days int default 30,
  p_call_text_days int default 30,
  p_call_days int default 365,
  p_chat_text_days int default 180
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  cut_daily date := current_date - greatest(p_daily_days, 35);
  n_rolled int; n_attempts int; n_sessions int; n_mistakes int; n_call_text int; n_calls int; n_chats int; n_jobs int;
begin
  -- 1. Daily records older than the window become (or add to) monthly ones.
  insert into learner_monthly as lm (
    user_id, month, active_days, xp, lessons, seconds, answers, answers_right, new_words, words_learned,
    talk_chats, talk_turns, talk_corrections, calls, call_seconds, cards_added
  )
  select d.user_id, date_trunc('month', d.day)::date, count(*),
    sum(d.xp), sum(d.lessons), sum(d.seconds), sum(d.answers), sum(d.answers_right), sum(d.new_words),
    (array_agg(d.words_learned order by d.day desc))[1],
    sum(d.talk_chats), sum(d.talk_turns), sum(d.talk_corrections), sum(d.calls), sum(d.call_seconds), sum(d.cards_added)
  from learner_daily d
  where d.day < cut_daily
  group by d.user_id, date_trunc('month', d.day)
  on conflict (user_id, month) do update set
    active_days = lm.active_days + excluded.active_days,
    xp = lm.xp + excluded.xp,
    lessons = lm.lessons + excluded.lessons,
    seconds = lm.seconds + excluded.seconds,
    answers = lm.answers + excluded.answers,
    answers_right = lm.answers_right + excluded.answers_right,
    new_words = lm.new_words + excluded.new_words,
    words_learned = greatest(lm.words_learned, excluded.words_learned),
    talk_chats = lm.talk_chats + excluded.talk_chats,
    talk_turns = lm.talk_turns + excluded.talk_turns,
    talk_corrections = lm.talk_corrections + excluded.talk_corrections,
    calls = lm.calls + excluded.calls,
    call_seconds = lm.call_seconds + excluded.call_seconds,
    cards_added = lm.cards_added + excluded.cards_added;
  delete from learner_daily where day < cut_daily;
  get diagnostics n_rolled = row_count;

  -- 2. Raw answers and practice sessions: the app only reads the last few hours of these.
  delete from attempts where created_at < now() - make_interval(days => greatest(p_raw_days, 30));
  get diagnostics n_attempts = row_count;
  delete from sessions where started_at < now() - make_interval(days => greatest(p_raw_days, 30));
  get diagnostics n_sessions = row_count;

  -- 3. Mistakes already turned into Review cards.
  delete from learning_mistakes
  where processed_at is not null and processed_at < now() - make_interval(days => greatest(p_mistake_days, 7));
  get diagnostics n_mistakes = row_count;

  -- 4. Call words are only needed until they're turned into cards; the call's length stays for the records.
  update call_logs set turns = '[]'::jsonb
  where processed_at is not null and started_at < now() - make_interval(days => greatest(p_call_text_days, 7))
    and turns <> '[]'::jsonb;
  get diagnostics n_call_text = row_count;
  delete from call_logs where started_at < now() - make_interval(days => greatest(p_call_days, 60));
  get diagnostics n_calls = row_count;

  -- 5. Old Talk chats keep their row (they count toward Lola's level) but drop the text nobody reads again.
  update conversations set messages = '[]'::jsonb, corrections = '[]'::jsonb
  where updated_at < now() - make_interval(days => greatest(p_chat_text_days, 60))
    and (messages <> '[]'::jsonb or corrections <> '[]'::jsonb);
  get diagnostics n_chats = row_count;

  delete from adaptive_runs where day < current_date - 400;
  -- 6. The run log keeps 90 days.
  delete from job_runs where started_at < now() - interval '90 days';
  get diagnostics n_jobs = row_count;

  return jsonb_build_object(
    'daily_rolled_up', n_rolled, 'attempts_removed', n_attempts, 'sessions_removed', n_sessions,
    'mistakes_removed', n_mistakes, 'call_texts_trimmed', n_call_text, 'calls_removed', n_calls,
    'chats_trimmed', n_chats, 'run_log_removed', n_jobs
  );
end;
$$;

revoke all on function public.adaptive_active_users(date) from public, anon, authenticated;
revoke all on function public.adaptive_user_day(uuid, date) from public, anon, authenticated;
revoke all on function public.adaptive_cleanup(int, int, int, int, int, int) from public, anon, authenticated;
grant execute on function public.adaptive_active_users(date) to service_role;
grant execute on function public.adaptive_user_day(uuid, date) to service_role;
grant execute on function public.adaptive_cleanup(int, int, int, int, int, int) to service_role;
