-- HablaYa: race-free updates. Run in Supabase SQL Editor after 0002_progress.sql. Safe to run again.
-- Each function locks the row it changes, so fast background saves can't overwrite each other.
-- All run as the caller (security invoker), so row-level security still applies.

-- Saves one answer: spaced-repetition update (SM-2, mirrors src/lib/srs.ts) + counters + attempt row, in one call.
create or replace function public.record_word_attempt(
  p_term text,
  p_translation text,
  p_lesson_slug text,
  p_transcript text,
  p_score int,
  p_passed boolean,
  p_mode text
)
-- Output columns are prefixed so they can't clash with table columns inside the function.
returns table (out_word_id uuid, out_next_review timestamptz)
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  w record;
  v_ease real := 2.5;
  v_interval int := 0;
  v_reps int := 0;
  q int;
  v_next timestamptz;
  v_id uuid;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;

  select uw.ease, uw.interval_days, uw.repetitions into w
  from user_words uw
  where uw.user_id = uid and uw.term = p_term
  for update;
  if found then
    v_ease := w.ease;
    v_interval := w.interval_days;
    v_reps := w.repetitions;
  end if;

  q := round((p_score::numeric / 100) * 5);
  if q < 3 then
    v_reps := 0;
    v_interval := 0;
  else
    v_reps := v_reps + 1;
    v_interval := case when v_reps = 1 then 1 when v_reps = 2 then 3 else round(v_interval * v_ease::numeric) end;
  end if;
  v_ease := greatest(1.3, v_ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  v_next := case when v_interval = 0 then now() + interval '10 minutes' else now() + make_interval(days => v_interval) end;

  insert into user_words as uw (
    user_id, term, translation, lesson_slug, ease, interval_days, repetitions,
    times_correct, times_wrong, last_score, next_review, last_seen
  )
  values (
    uid, p_term, p_translation, p_lesson_slug, v_ease, v_interval, v_reps,
    case when p_passed then 1 else 0 end, case when p_passed then 0 else 1 end, p_score, v_next, now()
  )
  on conflict (user_id, term) do update set
    translation = excluded.translation,
    lesson_slug = coalesce(excluded.lesson_slug, uw.lesson_slug),
    ease = excluded.ease,
    interval_days = excluded.interval_days,
    repetitions = excluded.repetitions,
    times_correct = uw.times_correct + excluded.times_correct,
    times_wrong = uw.times_wrong + excluded.times_wrong,
    last_score = excluded.last_score,
    next_review = excluded.next_review,
    last_seen = excluded.last_seen
  returning uw.id into v_id;

  insert into attempts (user_id, word_id, target, transcript, score, mode)
  values (uid, v_id, p_term, p_transcript, p_score, coalesce(p_mode, 'speak'));

  return query select v_id, v_next;
end;
$$;

-- Adds (or removes) hearts after applying the refill (1 per 30 minutes, max 5). Returns the new count.
create or replace function public.change_hearts(p_delta int)
returns int
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  h int;
  at timestamptz;
  gained int;
  cur int;
  base timestamptz;
  new_h int;
  new_at timestamptz;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;

  select hearts, hearts_at into h, at from profiles where id = uid for update;
  if not found then
    return null;
  end if;

  if h >= 5 then
    cur := 5;
    base := now();
  else
    gained := floor(extract(epoch from (now() - at)) / 1800);
    cur := least(5, h + gained);
    base := case when cur >= 5 then now() else at + make_interval(mins => gained * 30) end;
  end if;

  new_h := greatest(0, least(5, cur + p_delta));
  -- The refill clock starts when dropping from full.
  new_at := case when new_h >= 5 or cur >= 5 then now() else base end;

  update profiles set hearts = new_h, hearts_at = new_at where id = uid;
  return new_h;
end;
$$;

-- Adds a crown (max 5) or, with p_at_least_one, just marks the lesson done. Returns the crown count.
create or replace function public.add_crown(p_slug text, p_score int, p_at_least_one boolean default false)
returns int
language plpgsql
security invoker
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  c int;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;

  insert into lesson_progress as lp (user_id, lesson_slug, crowns, best_score, completed_at)
  values (uid, p_slug, 1, p_score, now())
  on conflict (user_id, lesson_slug) do update set
    crowns = case when p_at_least_one then greatest(1, lp.crowns) else least(5, lp.crowns + 1) end,
    best_score = greatest(lp.best_score, excluded.best_score),
    completed_at = now()
  returning lp.crowns into c;
  return c;
end;
$$;

-- One more streak freeze, max 2.
create or replace function public.grant_streak_freeze()
returns void
language sql
security invoker
set search_path = public
as $$
  update profiles set streak_freezes = least(2, streak_freezes + 1) where id = auth.uid();
$$;
