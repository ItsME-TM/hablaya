-- 0014: Spanish news twice a day (api/news/run, the /news page).
--
-- Run this whole file once in the Supabase SQL Editor. Running it again is safe: it keeps the saved news and the
-- token, and updates the timers.
--
-- - news_items: 3 stories in simple Spanish per edition (morning / night). Signed-in learners can read them;
--   only the app's server (service role) writes them. Rows older than 30 days are deleted.
-- - news_settings: the app's address and a random token that only the database and the app's server can read.
--   The timers send the token, so no secret has to be copied anywhere by hand.
-- - Timers (pg_cron + pg_net, both free on Supabase): call the app at 7:00 AM and 9:00 PM Colombo time
--   (01:30 and 15:30 UTC), and delete old news once a day as a backup to the app's own cleanup.
--
-- If the site moves to another address, run:
--   update public.news_settings set app_url = 'https://new-address' where id = 1;

/* ================================================================ Tables */

create table if not exists public.news_items (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null, -- one batch = the 3 stories sent together
  edition text not null check (edition in ('morning', 'night')),
  edition_day date not null, -- the day in Colombo time
  scheduled boolean not null default true, -- false for "Run now" from /admin/runs
  position smallint not null check (position between 1 and 3),
  title_es text not null check (char_length(title_es) <= 200),
  summary_es text not null check (char_length(summary_es) <= 800),
  source text check (char_length(source) <= 100),
  url text check (char_length(url) <= 1000),
  original_title text check (char_length(original_title) <= 400),
  published_at timestamptz,
  created_at timestamptz not null default now()
);

-- Each scheduled edition is made once a day, even if a timer fires twice.
create unique index if not exists news_items_scheduled_slot on public.news_items (edition_day, edition, position) where scheduled;
create index if not exists news_items_created on public.news_items (created_at desc);

create table if not exists public.news_settings (
  id int primary key default 1 check (id = 1),
  app_url text not null,
  cron_token text not null check (char_length(cron_token) >= 32),
  updated_at timestamptz not null default now()
);

insert into public.news_settings (id, app_url, cron_token)
values (1, 'https://hablaya-three.vercel.app', replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''))
on conflict (id) do nothing;

/* ================================================================ Row-level security */

alter table public.news_items enable row level security;
alter table public.news_settings enable row level security; -- no policies: only the service role reads it

drop policy if exists "news read" on public.news_items;
create policy "news read" on public.news_items for select to authenticated using (true);

/* ================================================================ Timers */

create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron with schema pg_catalog;

-- Asks the app to make and send one edition. The app works out morning or night from the time in Colombo.
create or replace function public.news_call_app()
returns bigint
language sql
security definer
set search_path = public
as $$
  select net.http_post(
    url := s.app_url || '/api/news/run',
    body := '{}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'X-News-Token', s.cron_token, 'X-Run-Trigger', 'schedule'),
    timeout_milliseconds := 60000
  )
  from public.news_settings s
  where s.id = 1;
$$;

revoke all on function public.news_call_app() from public, anon, authenticated;

-- cron.schedule with an existing name replaces that timer, so running this file again doesn't add copies.
select cron.schedule('hablaya-news-morning', '30 1 * * *', 'select public.news_call_app()'); -- 7:00 AM Colombo
select cron.schedule('hablaya-news-night', '30 15 * * *', 'select public.news_call_app()'); -- 9:00 PM Colombo
select cron.schedule(
  'hablaya-news-cleanup',
  '0 2 * * *', -- 7:30 AM Colombo
  $$delete from public.news_items where created_at < now() - interval '30 days'$$
);

-- Check: this should list the three timers.
select jobname, schedule, active from cron.job where jobname like 'hablaya-news-%' order by jobname;
