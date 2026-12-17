-- 0013: the HTTP status of each automated job call, shown on /admin/runs.
-- Run in the Supabase SQL Editor after 0012. Safe to run again.

alter table public.job_runs add column if not exists http_status smallint;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'job_runs_http_status_check') then
    alter table public.job_runs add constraint job_runs_http_status_check check (http_status between 100 and 599);
  end if;
end $$;
