-- HablaYa: quest chests, streak repair, streak goals, monthly challenge, friends, reminders, onboarding,
-- and one-call Home data. Run in Supabase: SQL Editor -> paste -> Run (after 0004_gems_leagues.sql). Safe to run again.
--
-- Security, same rules as 0004:
-- - Tables these functions write are SELECT-only for their owner; the SECURITY DEFINER functions below are the
--   only writers. They touch only the caller's rows (auth.uid()) and the amounts are fixed here.
-- - Every function that takes the learner's local day checks it is within one day of the server date, so a
--   made-up date can't create streak days or reopen old rewards.

/* ================================================================ Tables */

-- One row per reward that can only be taken once: daily quest chest (key = day), monthly challenge
-- (key = YYYY-MM), friend quest (key = week start + ':' + friend id).
CREATE TABLE IF NOT EXISTS public.reward_claims (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  claim_key text NOT NULL,
  gems int NOT NULL DEFAULT 0,
  claimed_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, kind, claim_key)
);

-- The learner's streak goal: reach `target` days (their streak when set + `days`) for `reward` gems.
CREATE TABLE IF NOT EXISTS public.streak_goals (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  days int NOT NULL,
  start_streak int NOT NULL,
  target int NOT NULL,
  reward int NOT NULL,
  set_day date NOT NULL,
  claimed boolean NOT NULL DEFAULT false
);

-- Friends, stored both ways (A->B and B->A) so each side reads its own rows.
CREATE TABLE IF NOT EXISTS public.friendships (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  friend_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, friend_id),
  CHECK (user_id <> friend_id)
);

-- Web push subscriptions for practice reminders (one per device). Written by the learner's own browser.
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  endpoint text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  p256dh text NOT NULL,
  auth_key text NOT NULL,
  reminder_hour int NOT NULL DEFAULT 19 CHECK (reminder_hour BETWEEN 0 AND 23),
  time_zone text NOT NULL DEFAULT 'UTC',
  last_sent_day date,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS push_subscriptions_user ON public.push_subscriptions (user_id);

-- Onboarding: new learners see /welcome once. Existing learners with any activity count as onboarded.
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarded boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS learning_reason text;

UPDATE public.profiles AS prof
SET onboarded = true
WHERE prof.onboarded = false
  AND (
    prof.xp > 0
    OR EXISTS (
      SELECT 1
      FROM public.daily_activity AS da
      WHERE da.user_id = prof.id
    )
  );

ALTER TABLE public.reward_claims ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.streak_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "read own claims" ON public.reward_claims;
CREATE POLICY "read own claims" ON public.reward_claims
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "read own streak goal" ON public.streak_goals;
CREATE POLICY "read own streak goal" ON public.streak_goals
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "read own friendships" ON public.friendships;
CREATE POLICY "read own friendships" ON public.friendships
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "own push subscriptions" ON public.push_subscriptions;
CREATE POLICY "own push subscriptions" ON public.push_subscriptions
  FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

/* ================================================================ Internal helpers (no EXECUTE for app users) */

-- Purpose: true when a learner's "today" is plausible (within one day of the server date, any time zone).
CREATE OR REPLACE FUNCTION public.is_near_today(p_day date)
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT p_day BETWEEN current_date - 1 AND current_date + 1;
$$;

-- Purpose: consecutive active (or frozen) days that end exactly on p_day (0 if p_day itself is empty).
--   Days sorted newest first: the k-th one (from 0) is part of the run only if it is p_day - k.
CREATE OR REPLACE FUNCTION public.streak_ending(p_user uuid, p_day date)
RETURNS int
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH numbered AS (
    SELECT
      p_day - da.day AS days_back,
      row_number() OVER (ORDER BY da.day DESC) - 1 AS rank_back
    FROM daily_activity AS da
    WHERE da.user_id = p_user
      AND da.day <= p_day
  )
  SELECT count(*)::int
  FROM numbered
  WHERE days_back = rank_back;
$$;

-- Purpose: the learner's streak as Home shows it: ending today, or yesterday if today is still empty.
CREATE OR REPLACE FUNCTION public.current_streak_of(p_user uuid, p_today date)
RETURNS int
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN EXISTS (
      SELECT 1
      FROM daily_activity AS da
      WHERE da.user_id = p_user
        AND da.day = p_today
    ) THEN streak_ending(p_user, p_today)
    ELSE streak_ending(p_user, p_today - 1)
  END;
$$;

-- Purpose: days in a row that BOTH learners practised, since p_since, ending today (or yesterday).
CREATE OR REPLACE FUNCTION public.shared_streak_of(p_a uuid, p_b uuid, p_since date, p_today date)
RETURNS int
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH both_days AS (
    SELECT a_day.day
    FROM daily_activity AS a_day
    JOIN daily_activity AS b_day
      ON b_day.user_id = p_b
     AND b_day.day = a_day.day
    WHERE a_day.user_id = p_a
      AND a_day.day BETWEEN p_since AND p_today
  ),
  end_day AS (
    SELECT CASE
      WHEN EXISTS (SELECT 1 FROM both_days WHERE both_days.day = p_today) THEN p_today
      ELSE p_today - 1
    END AS day
  ),
  numbered AS (
    SELECT
      end_day.day - bd.day AS days_back,
      row_number() OVER (ORDER BY bd.day DESC) - 1 AS rank_back
    FROM both_days AS bd
    CROSS JOIN end_day
    WHERE bd.day <= end_day.day
  )
  SELECT count(*)::int
  FROM numbered
  WHERE days_back = rank_back;
$$;

-- Purpose: the name other learners see (display name, or "Learner XXXX"). Same rule as league_standings().
CREATE OR REPLACE FUNCTION public.learner_name(p_user uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (SELECT nullif(trim(prof.display_name), '') FROM profiles AS prof WHERE prof.id = p_user),
    'Learner ' || upper(substr(md5(p_user::text), 1, 4))
  );
$$;

-- Purpose: adds gems to a learner's wallet (creating it if needed). Output: the new balance.
CREATE OR REPLACE FUNCTION public.grant_gems(p_user uuid, p_gems int)
RETURNS int
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  INSERT INTO wallets AS w (user_id, gems)
  VALUES (p_user, greatest(p_gems, 0))
  ON CONFLICT (user_id) DO UPDATE
    SET gems = w.gems + greatest(p_gems, 0)
  RETURNING w.gems;
$$;

-- Purpose: a learner's 8-character friend code (from their user id, so nothing has to be stored).
CREATE OR REPLACE FUNCTION public.friend_code(p_user uuid)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT upper(substr(md5(p_user::text), 1, 8));
$$;

/* ================================================================ #17 Home in one call */

-- Purpose: everything Home shows, in one round trip. Runs as the caller (row-level security applies).
-- Params: p_since (first day of activity to return, ~120 days back).
-- Output: json { profile, activity[], learned, due, progress[], badges[], weak[], wallet, league[], streak_goal }.
CREATE OR REPLACE FUNCTION public.home_summary(p_since date)
RETURNS json
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT json_build_object(
    'profile', (
      SELECT row_to_json(prof_row)
      FROM (
        SELECT
          prof.xp,
          prof.daily_goal_xp,
          prof.streak_freezes,
          prof.hearts,
          prof.hearts_at,
          prof.spanish_variety,
          prof.voice_rate,
          prof.onboarded,
          prof.display_name
        FROM profiles AS prof
        WHERE prof.id = auth.uid()
      ) AS prof_row
    ),
    'activity', coalesce((
      SELECT json_agg(json_build_object('day', da.day, 'xp', da.xp, 'seconds', da.seconds, 'frozen', da.frozen) ORDER BY da.day)
      FROM daily_activity AS da
      WHERE da.user_id = auth.uid()
        AND da.day >= p_since
    ), '[]'::json),
    'learned', (
      SELECT count(*)
      FROM user_words AS uw
      WHERE uw.user_id = auth.uid()
        AND uw.times_correct >= 1
    ),
    'due', (
      SELECT count(*)
      FROM user_words AS uw
      WHERE uw.user_id = auth.uid()
        AND uw.next_review <= now()
    ),
    'progress', coalesce((
      SELECT json_agg(json_build_object('lesson_slug', lp.lesson_slug, 'crowns', lp.crowns))
      FROM lesson_progress AS lp
      WHERE lp.user_id = auth.uid()
    ), '[]'::json),
    'badges', coalesce((
      SELECT json_agg(ub.badge)
      FROM user_badges AS ub
      WHERE ub.user_id = auth.uid()
    ), '[]'::json),
    'weak', coalesce((
      SELECT json_agg(weak_row)
      FROM (
        SELECT
          uw.term,
          uw.translation,
          uw.times_wrong
        FROM user_words AS uw
        WHERE uw.user_id = auth.uid()
          AND uw.times_wrong > 0
        ORDER BY uw.times_wrong DESC
        LIMIT 5
      ) AS weak_row
    ), '[]'::json),
    'wallet', (
      SELECT row_to_json(wallet_row)
      FROM (
        SELECT
          w.gems,
          w.xp_boost_until
        FROM wallets AS w
        WHERE w.user_id = auth.uid()
      ) AS wallet_row
    ),
    'league', coalesce((
      SELECT json_agg(standing ORDER BY standing.place)
      FROM league_standings() AS standing
    ), '[]'::json),
    'streak_goal', (
      SELECT row_to_json(goal_row)
      FROM (
        SELECT
          g.days,
          g.start_streak,
          g.target,
          g.reward,
          g.claimed
        FROM streak_goals AS g
        WHERE g.user_id = auth.uid()
      ) AS goal_row
    )
  );
$$;

/* ================================================================ #1 Daily quest chest */

-- Purpose: opens today's quest chest once. api/quests/claim checks all three quests are done first
--   (the quests are picked in TypeScript, src/lib/daily.ts), then calls this.
-- Params: p_day (learner's local day), p_gems (capped at 30).
-- Output: ok, message, gems (balance after).
CREATE OR REPLACE FUNCTION public.record_quest_chest(p_day date, p_gems int)
RETURNS TABLE (ok boolean, message text, gems int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  uid uuid := auth.uid();
  max_chest_gems CONSTANT int := 30;
  gem_gain int := least(greatest(p_gems, 0), max_chest_gems);
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;
  IF NOT is_near_today(p_day) THEN
    RETURN QUERY SELECT false, 'Your device date looks off.', NULL::int;
    RETURN;
  END IF;

  INSERT INTO reward_claims (user_id, kind, claim_key, gems)
  VALUES (uid, 'quest_chest', p_day::text, gem_gain)
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Today''s chest is already open.', NULL::int;
    RETURN;
  END IF;

  RETURN QUERY SELECT true, 'Chest opened!', grant_gems(uid, gem_gain);
END;
$$;

/* ================================================================ #3 Streak repair */

-- Purpose: rebuilds a streak that broke in the last 2 days (1 or 2 missed days, streak of 2+), for 100 gems.
--   The missed days are filled with frozen days, like a streak freeze.
-- Params: p_today (learner's local day).
-- Output: ok, message, gems (balance after), streak (after the repair).
CREATE OR REPLACE FUNCTION public.repair_streak(p_today date)
RETURNS TABLE (ok boolean, message text, gems int, streak int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  uid uuid := auth.uid();
  repair_price CONSTANT int := 100;
  max_missed_days CONSTANT int := 2;
  min_lost_streak CONSTANT int := 2;
  last_active date;
  missed_days int;
  lost_streak int;
  balance int;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;
  IF NOT is_near_today(p_today) THEN
    RETURN QUERY SELECT false, 'Your device date looks off.', NULL::int, NULL::int;
    RETURN;
  END IF;

  SELECT max(da.day)
  INTO last_active
  FROM daily_activity AS da
  WHERE da.user_id = uid
    AND da.day < p_today;

  missed_days := p_today - last_active - 1;
  IF last_active IS NULL OR missed_days < 1 THEN
    RETURN QUERY SELECT false, 'There''s no broken streak to repair.', NULL::int, NULL::int;
    RETURN;
  END IF;
  IF missed_days > max_missed_days THEN
    RETURN QUERY SELECT false, 'This streak ended too long ago to repair.', NULL::int, NULL::int;
    RETURN;
  END IF;

  lost_streak := streak_ending(uid, last_active);
  IF lost_streak < min_lost_streak THEN
    RETURN QUERY SELECT false, 'Only streaks of 2 days or more can be repaired.', NULL::int, NULL::int;
    RETURN;
  END IF;

  INSERT INTO wallets (user_id)
  VALUES (uid)
  ON CONFLICT DO NOTHING;
  SELECT w.gems
  INTO balance
  FROM wallets AS w
  WHERE w.user_id = uid
  FOR UPDATE;
  IF balance < repair_price THEN
    RETURN QUERY SELECT false, 'Not enough gems yet.', balance, NULL::int;
    RETURN;
  END IF;

  INSERT INTO daily_activity (user_id, day, frozen)
  SELECT
    uid,
    missed.day::date,
    true
  FROM generate_series(last_active + 1, p_today - 1, interval '1 day') AS missed(day)
  ON CONFLICT DO NOTHING;

  UPDATE wallets AS w
  SET gems = w.gems - repair_price
  WHERE w.user_id = uid
  RETURNING w.gems INTO balance;

  RETURN QUERY SELECT true, 'Streak repaired!', balance, current_streak_of(uid, p_today);
END;
$$;

/* ================================================================ #9 Streak goal */

-- Purpose: sets (or replaces) the learner's streak goal: 7, 14 or 30 more days for 20 / 50 / 120 gems.
-- Params: p_days, p_today (learner's local day).
-- Output: ok, message, target (the streak to reach).
CREATE OR REPLACE FUNCTION public.set_streak_goal(p_days int, p_today date)
RETURNS TABLE (ok boolean, message text, target int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  uid uuid := auth.uid();
  goal_reward int;
  start_at int;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;
  IF NOT is_near_today(p_today) THEN
    RETURN QUERY SELECT false, 'Your device date looks off.', NULL::int;
    RETURN;
  END IF;

  goal_reward := CASE p_days
    WHEN 7 THEN 20
    WHEN 14 THEN 50
    WHEN 30 THEN 120
  END;
  IF goal_reward IS NULL THEN
    RETURN QUERY SELECT false, 'Pick 7, 14 or 30 days.', NULL::int;
    RETURN;
  END IF;

  start_at := current_streak_of(uid, p_today);
  INSERT INTO streak_goals AS g (user_id, days, start_streak, target, reward, set_day, claimed)
  VALUES (uid, p_days, start_at, start_at + p_days, goal_reward, p_today, false)
  ON CONFLICT (user_id) DO UPDATE
    SET days = excluded.days,
        start_streak = excluded.start_streak,
        target = excluded.target,
        reward = excluded.reward,
        set_day = excluded.set_day,
        claimed = false;

  RETURN QUERY SELECT true, 'Goal set!', start_at + p_days;
END;
$$;

-- Purpose: pays out a reached streak goal once.
-- Params: p_today (learner's local day).
-- Output: ok, message, gems (balance after).
CREATE OR REPLACE FUNCTION public.claim_streak_goal(p_today date)
RETURNS TABLE (ok boolean, message text, gems int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  uid uuid := auth.uid();
  goal record;
  streak_now int;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;
  IF NOT is_near_today(p_today) THEN
    RETURN QUERY SELECT false, 'Your device date looks off.', NULL::int;
    RETURN;
  END IF;

  SELECT g.target, g.reward, g.claimed
  INTO goal
  FROM streak_goals AS g
  WHERE g.user_id = uid
  FOR UPDATE;
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'No streak goal to claim.', NULL::int;
    RETURN;
  END IF;
  IF goal.claimed THEN
    RETURN QUERY SELECT false, 'You already claimed this goal.', NULL::int;
    RETURN;
  END IF;

  streak_now := current_streak_of(uid, p_today);
  IF streak_now < goal.target THEN
    RETURN QUERY SELECT false, format('%s more day(s) to go!', goal.target - streak_now), NULL::int;
    RETURN;
  END IF;

  UPDATE streak_goals AS g
  SET claimed = true
  WHERE g.user_id = uid;

  RETURN QUERY SELECT true, 'Goal reached!', grant_gems(uid, goal.reward);
END;
$$;

/* ================================================================ #10 Monthly challenge */

-- Purpose: 1,000 XP in a calendar month -> 30 gems + a "monthly:YYYY-MM" trophy, once per month.
-- Params: p_today (learner's local day; the month is the one it falls in).
-- Output: ok, message, gems (balance after).
CREATE OR REPLACE FUNCTION public.claim_monthly_challenge(p_today date)
RETURNS TABLE (ok boolean, message text, gems int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  uid uuid := auth.uid();
  monthly_xp_goal CONSTANT int := 1000;
  monthly_gems CONSTANT int := 30;
  month_start date;
  month_label text;
  month_xp int;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;
  IF NOT is_near_today(p_today) THEN
    RETURN QUERY SELECT false, 'Your device date looks off.', NULL::int;
    RETURN;
  END IF;

  month_start := date_trunc('month', p_today)::date;
  month_label := to_char(month_start, 'YYYY-MM');

  SELECT coalesce(sum(da.xp), 0)
  INTO month_xp
  FROM daily_activity AS da
  WHERE da.user_id = uid
    AND da.day >= month_start
    AND da.day < (month_start + interval '1 month')::date;
  IF month_xp < monthly_xp_goal THEN
    RETURN QUERY SELECT false, format('%s XP to go.', monthly_xp_goal - month_xp), NULL::int;
    RETURN;
  END IF;

  INSERT INTO reward_claims (user_id, kind, claim_key, gems)
  VALUES (uid, 'monthly', month_label, monthly_gems)
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Already claimed this month.', NULL::int;
    RETURN;
  END IF;

  INSERT INTO user_badges (user_id, badge)
  VALUES (uid, 'monthly:' || month_label)
  ON CONFLICT DO NOTHING;

  RETURN QUERY SELECT true, 'Challenge complete!', grant_gems(uid, monthly_gems);
END;
$$;

/* ================================================================ #12 Friends */

-- Purpose: the caller's own friend code.
CREATE OR REPLACE FUNCTION public.my_friend_code()
RETURNS text
LANGUAGE sql
STABLE
SET search_path = public
AS $$
  SELECT friend_code(auth.uid());
$$;

-- Purpose: adds a friend by their code (both ways, no request to accept: sharing the code is the consent).
-- Params: p_code (8 characters, any case). Max 50 friends.
-- Output: ok, message, name (the friend's name).
CREATE OR REPLACE FUNCTION public.add_friend(p_code text)
RETURNS TABLE (ok boolean, message text, name text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  uid uuid := auth.uid();
  max_friends CONSTANT int := 50;
  wanted text := upper(trim(coalesce(p_code, '')));
  found_friend uuid;
  friend_count int;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;
  IF length(wanted) <> 8 THEN
    RETURN QUERY SELECT false, 'Friend codes have 8 letters and numbers.', NULL::text;
    RETURN;
  END IF;

  SELECT prof.id
  INTO found_friend
  FROM profiles AS prof
  WHERE friend_code(prof.id) = wanted
  LIMIT 1;
  IF found_friend IS NULL THEN
    RETURN QUERY SELECT false, 'No one has that code. Check it and try again.', NULL::text;
    RETURN;
  END IF;
  IF found_friend = uid THEN
    RETURN QUERY SELECT false, 'That''s your own code 😄', NULL::text;
    RETURN;
  END IF;

  SELECT count(*)
  INTO friend_count
  FROM friendships AS f
  WHERE f.user_id = uid;
  IF friend_count >= max_friends THEN
    RETURN QUERY SELECT false, 'You have the most friends allowed (50).', NULL::text;
    RETURN;
  END IF;

  INSERT INTO friendships (user_id, friend_id)
  VALUES (uid, found_friend), (found_friend, uid)
  ON CONFLICT DO NOTHING;

  RETURN QUERY SELECT true, 'Friend added!', learner_name(found_friend);
END;
$$;

-- Purpose: removes a friend (both ways).
CREATE OR REPLACE FUNCTION public.remove_friend(p_friend uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  DELETE FROM friendships AS f
  WHERE (f.user_id = auth.uid() AND f.friend_id = p_friend)
     OR (f.user_id = p_friend AND f.friend_id = auth.uid());
$$;

-- Purpose: the caller's friends with their streak, this week's XP, the days in a row you both practised
--   (since you became friends) and the weekly friend quest (500 XP together).
-- Params: p_today (learner's local day; outside ±1 day of the server date the server date is used).
-- Output: one row per friend, most XP this week first.
CREATE OR REPLACE FUNCTION public.friend_list(p_today date)
RETURNS TABLE (
  friend_id uuid,
  name text,
  streak int,
  week_xp int,
  my_week_xp int,
  practised_today boolean,
  friend_streak int,
  quest_claimed boolean
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH local_today AS (
    SELECT CASE WHEN is_near_today(p_today) THEN p_today ELSE current_date END AS day
  ),
  this_week AS (
    SELECT local_today.day - (extract(isodow FROM local_today.day)::int - 1) AS start_day
    FROM local_today
  ),
  my_week AS (
    SELECT coalesce(sum(da.xp), 0)::int AS xp
    FROM daily_activity AS da
    CROSS JOIN this_week
    WHERE da.user_id = auth.uid()
      AND da.day BETWEEN this_week.start_day AND this_week.start_day + 6
  )
  SELECT
    f.friend_id,
    learner_name(f.friend_id) AS name,
    current_streak_of(f.friend_id, local_today.day) AS streak,
    (
      SELECT coalesce(sum(da.xp), 0)::int
      FROM daily_activity AS da
      WHERE da.user_id = f.friend_id
        AND da.day BETWEEN this_week.start_day AND this_week.start_day + 6
    ) AS week_xp,
    my_week.xp AS my_week_xp,
    EXISTS (
      SELECT 1
      FROM daily_activity AS da
      WHERE da.user_id = f.friend_id
        AND da.day = local_today.day
        AND NOT da.frozen
    ) AS practised_today,
    shared_streak_of(auth.uid(), f.friend_id, f.created_at::date, local_today.day) AS friend_streak,
    EXISTS (
      SELECT 1
      FROM reward_claims AS rc
      WHERE rc.user_id = auth.uid()
        AND rc.kind = 'friend_quest'
        AND rc.claim_key = this_week.start_day::text || ':' || f.friend_id::text
    ) AS quest_claimed
  FROM friendships AS f
  CROSS JOIN local_today
  CROSS JOIN this_week
  CROSS JOIN my_week
  WHERE f.user_id = auth.uid()
  ORDER BY week_xp DESC, name;
$$;

-- Purpose: the weekly friend quest: you and one friend earn 500 XP together this week -> 20 gems each
--   (each side claims their own).
-- Params: p_friend, p_today (learner's local day).
-- Output: ok, message, gems (balance after).
CREATE OR REPLACE FUNCTION public.claim_friend_quest(p_friend uuid, p_today date)
RETURNS TABLE (ok boolean, message text, gems int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
#variable_conflict use_column
DECLARE
  uid uuid := auth.uid();
  friend_quest_xp CONSTANT int := 500;
  friend_quest_gems CONSTANT int := 20;
  week_start date;
  together int;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;
  IF NOT is_near_today(p_today) THEN
    RETURN QUERY SELECT false, 'Your device date looks off.', NULL::int;
    RETURN;
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM friendships AS f
    WHERE f.user_id = uid
      AND f.friend_id = p_friend
  ) THEN
    RETURN QUERY SELECT false, 'You aren''t friends with them.', NULL::int;
    RETURN;
  END IF;

  week_start := p_today - (extract(isodow FROM p_today)::int - 1);
  SELECT coalesce(sum(da.xp), 0)
  INTO together
  FROM daily_activity AS da
  WHERE da.user_id IN (uid, p_friend)
    AND da.day BETWEEN week_start AND week_start + 6;
  IF together < friend_quest_xp THEN
    RETURN QUERY SELECT false, format('%s XP to go together.', friend_quest_xp - together), NULL::int;
    RETURN;
  END IF;

  INSERT INTO reward_claims (user_id, kind, claim_key, gems)
  VALUES (uid, 'friend_quest', week_start::text || ':' || p_friend::text, friend_quest_gems)
  ON CONFLICT DO NOTHING;
  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Already claimed this week.', NULL::int;
    RETURN;
  END IF;

  RETURN QUERY SELECT true, 'Friend quest complete!', grant_gems(uid, friend_quest_gems);
END;
$$;

/* ================================================================ Permissions */

REVOKE ALL ON FUNCTION public.streak_ending(uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.current_streak_of(uuid, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.shared_streak_of(uuid, uuid, date, date) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.learner_name(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.grant_gems(uuid, int) FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.home_summary(date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.record_quest_chest(date, int) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.repair_streak(date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_streak_goal(int, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_streak_goal(date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_monthly_challenge(date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.my_friend_code() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.add_friend(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.remove_friend(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.friend_list(date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.claim_friend_quest(uuid, date) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.home_summary(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.record_quest_chest(date, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.repair_streak(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_streak_goal(int, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_streak_goal(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_monthly_challenge(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_friend_code() TO authenticated;
GRANT EXECUTE ON FUNCTION public.add_friend(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.remove_friend(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.friend_list(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_friend_quest(uuid, date) TO authenticated;
