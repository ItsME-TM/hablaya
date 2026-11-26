-- HablaYa: gems + shop, weekly leagues, legendary lessons, XP boost.
-- Run in Supabase: SQL Editor -> paste -> Run (after 0003_atomic.sql). Safe to run again.
--
-- Security: profiles can be updated by their owner (Settings writes to it), so gems and the XP boost live in
-- their own table that users can only READ. Every change goes through the SECURITY DEFINER functions below,
-- which only ever touch the caller's own rows (auth.uid()) and cap the amounts per call.

/* ---------------------------------------------------------------- Tables */

-- One row per user: gem balance and when the current double-XP boost ends.
CREATE TABLE IF NOT EXISTS public.wallets (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  gems int NOT NULL DEFAULT 0 CHECK (gems >= 0),
  xp_boost_until timestamptz
);

-- One row per user per league week. week_start = Monday of the learner's local week.
-- tier 1..7 (Bronze..Diamond); cohort splits a busy tier into groups of 30.
-- moved = what happened at the end of the previous week: 1 promoted, 0 stayed, -1 demoted (shown once).
CREATE TABLE IF NOT EXISTS public.league_members (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start date NOT NULL,
  tier int NOT NULL DEFAULT 1,
  cohort int NOT NULL DEFAULT 0,
  xp int NOT NULL DEFAULT 0,
  moved int NOT NULL DEFAULT 0,
  joined_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, week_start)
);
CREATE INDEX IF NOT EXISTS league_members_group ON public.league_members (week_start, tier, cohort, xp DESC);

-- A lesson finished at 5 crowns can be taken once more as a hard "legendary" run.
ALTER TABLE public.lesson_progress
  ADD COLUMN IF NOT EXISTS legendary boolean NOT NULL DEFAULT false;

ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.league_members ENABLE ROW LEVEL SECURITY;

-- Read-only for the owner: no insert / update / delete policies, so only the functions below can write.
DROP POLICY IF EXISTS "read own wallet" ON public.wallets;
CREATE POLICY "read own wallet" ON public.wallets
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "read own league rows" ON public.league_members;
CREATE POLICY "read own league rows" ON public.league_members
  FOR SELECT USING (auth.uid() = user_id);

/* ---------------------------------------------------------------- league_add_xp */

-- Purpose: adds XP to the caller's league week, joining it first if needed.
--   On joining, last week's result decides the tier: top 3 of the group move up (+20 gems),
--   the bottom 3 of a group of 6+ move down, and anyone who skipped a whole week drops one tier.
-- Params: p_week (Monday of the learner's local week), p_xp (XP to add, capped at 500 per call).
-- Output: none. Internal: only record_activity calls it (no EXECUTE for app users).
CREATE OR REPLACE FUNCTION public.league_add_xp(p_week date, p_xp int)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  max_tier CONSTANT int := 7;
  group_size CONSTANT int := 30;
  move_count CONSTANT int := 3;
  min_group_for_demotion CONSTANT int := 6;
  promotion_gems CONSTANT int := 20;
  prev record;
  prev_rank int;
  prev_group_size int;
  new_tier int := 1;
  new_moved int := 0;
  new_cohort int;
BEGIN
  IF uid IS NULL OR p_xp <= 0 THEN
    RETURN;
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM league_members
    WHERE user_id = uid
      AND week_start = p_week
  ) THEN
    SELECT lm.week_start, lm.tier, lm.cohort
    INTO prev
    FROM league_members AS lm
    WHERE lm.user_id = uid
      AND lm.week_start < p_week
    ORDER BY lm.week_start DESC
    LIMIT 1;

    IF FOUND THEN
      new_tier := prev.tier;
      IF prev.week_start = p_week - 7 THEN
        WITH ranked AS (
          SELECT
            lm.user_id,
            row_number() OVER (ORDER BY lm.xp DESC, lm.joined_at) AS place
          FROM league_members AS lm
          WHERE lm.week_start = prev.week_start
            AND lm.tier = prev.tier
            AND lm.cohort = prev.cohort
        )
        SELECT
          (SELECT r.place FROM ranked AS r WHERE r.user_id = uid),
          (SELECT count(*) FROM ranked)
        INTO prev_rank, prev_group_size;

        IF prev_rank <= move_count AND prev.tier < max_tier THEN
          new_tier := prev.tier + 1;
          new_moved := 1;
        ELSIF prev_group_size >= min_group_for_demotion
          AND prev_rank > prev_group_size - move_count
          AND prev.tier > 1 THEN
          new_tier := prev.tier - 1;
          new_moved := -1;
        END IF;
      ELSIF prev.tier > 1 THEN
        -- Skipped at least one whole week.
        new_tier := prev.tier - 1;
        new_moved := -1;
      END IF;
    END IF;

    SELECT count(*) / group_size
    INTO new_cohort
    FROM league_members
    WHERE week_start = p_week
      AND tier = new_tier;

    INSERT INTO league_members (user_id, week_start, tier, cohort, xp, moved)
    VALUES (uid, p_week, new_tier, new_cohort, 0, new_moved)
    ON CONFLICT (user_id, week_start) DO NOTHING;

    IF new_moved = 1 THEN
      INSERT INTO wallets AS w (user_id, gems)
      VALUES (uid, promotion_gems)
      ON CONFLICT (user_id) DO UPDATE
        SET gems = w.gems + promotion_gems;
    END IF;
  END IF;

  UPDATE league_members
  SET xp = xp + least(p_xp, 500)
  WHERE user_id = uid
    AND week_start = p_week;
END;
$$;

/* ---------------------------------------------------------------- record_activity (replaces 0002) */

-- Purpose: adds XP / seconds / lessons to the user's day, total XP and league week in one call.
--   XP counts double while the caller's XP boost is running. Uses a streak freeze if exactly yesterday was missed.
--   SECURITY DEFINER so it can reach league_add_xp; every statement is limited to the caller (auth.uid()).
-- Params: p_day (learner's local day), p_xp (capped at 500), p_seconds, p_lessons.
-- Output: true when a streak freeze was used.
CREATE OR REPLACE FUNCTION public.record_activity(p_day date, p_xp int, p_seconds int DEFAULT 0, p_lessons int DEFAULT 0)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  froze boolean := false;
  boosted boolean;
  xp_gain int := least(greatest(p_xp, 0), 500);
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM wallets
    WHERE user_id = uid
      AND xp_boost_until > now()
  )
  INTO boosted;
  IF boosted THEN
    xp_gain := xp_gain * 2;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM daily_activity WHERE user_id = uid AND day = p_day)
     AND NOT EXISTS (SELECT 1 FROM daily_activity WHERE user_id = uid AND day = p_day - 1)
     AND EXISTS (SELECT 1 FROM daily_activity WHERE user_id = uid AND day = p_day - 2)
     AND EXISTS (SELECT 1 FROM profiles WHERE id = uid AND streak_freezes > 0) THEN
    INSERT INTO daily_activity (user_id, day, frozen)
    VALUES (uid, p_day - 1, true);
    UPDATE profiles
    SET streak_freezes = streak_freezes - 1
    WHERE id = uid;
    froze := true;
  END IF;

  INSERT INTO daily_activity (user_id, day, xp, seconds, lessons)
  VALUES (uid, p_day, xp_gain, greatest(p_seconds, 0), greatest(p_lessons, 0))
  ON CONFLICT (user_id, day) DO UPDATE
    SET xp = daily_activity.xp + excluded.xp,
        seconds = daily_activity.seconds + excluded.seconds,
        lessons = daily_activity.lessons + excluded.lessons;

  UPDATE profiles
  SET xp = xp + xp_gain
  WHERE id = uid;

  -- Monday of the learner's week.
  PERFORM league_add_xp(p_day - (extract(isodow FROM p_day)::int - 1), xp_gain);
  RETURN froze;
END;
$$;

/* ---------------------------------------------------------------- league_standings */

-- Purpose: the caller's league group for their latest league week, ranked by XP.
-- Params: none.
-- Output: one row per member: place, name (display name or "Learner XXXX"), xp, is_me, tier, week_start,
--   my_moved (the caller's last-week result). No rows if the caller never joined a league.
CREATE OR REPLACE FUNCTION public.league_standings()
RETURNS TABLE (place int, name text, xp int, is_me boolean, tier int, week_start date, my_moved int)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH mine AS (
    SELECT
      lm.week_start,
      lm.tier,
      lm.cohort,
      lm.moved
    FROM league_members AS lm
    WHERE lm.user_id = auth.uid()
    ORDER BY lm.week_start DESC
    LIMIT 1
  )
  SELECT
    (row_number() OVER (ORDER BY lm.xp DESC, lm.joined_at))::int AS place,
    coalesce(nullif(trim(prof.display_name), ''), 'Learner ' || upper(substr(md5(lm.user_id::text), 1, 4))) AS name,
    lm.xp,
    lm.user_id = auth.uid() AS is_me,
    lm.tier,
    lm.week_start,
    mine.moved AS my_moved
  FROM league_members AS lm
  JOIN mine
    ON mine.week_start = lm.week_start
   AND mine.tier = lm.tier
   AND mine.cohort = lm.cohort
  LEFT JOIN profiles AS prof
    ON prof.id = lm.user_id
  ORDER BY place;
$$;

/* ---------------------------------------------------------------- wallet_reward */

-- Purpose: gives the caller gems and/or extends their double-XP boost after a finished activity.
-- Params: p_gems (0..50 per call), p_boost_minutes (0..15 per call; extends a running boost).
-- Output: the new gem balance and boost end time.
CREATE OR REPLACE FUNCTION public.wallet_reward(p_gems int, p_boost_minutes int DEFAULT 0)
RETURNS TABLE (gems int, xp_boost_until timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  gem_gain int := least(greatest(p_gems, 0), 50);
  boost_minutes int := least(greatest(p_boost_minutes, 0), 15);
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;

  INSERT INTO wallets AS w (user_id, gems, xp_boost_until)
  VALUES (
    uid,
    gem_gain,
    CASE WHEN boost_minutes > 0 THEN now() + make_interval(mins => boost_minutes) END
  )
  ON CONFLICT (user_id) DO UPDATE
    SET gems = w.gems + gem_gain,
        xp_boost_until = CASE
          WHEN boost_minutes > 0 THEN greatest(coalesce(w.xp_boost_until, now()), now()) + make_interval(mins => boost_minutes)
          ELSE w.xp_boost_until
        END;

  RETURN QUERY
  SELECT
    w.gems,
    w.xp_boost_until
  FROM wallets AS w
  WHERE w.user_id = uid;
END;
$$;

/* ---------------------------------------------------------------- buy_item */

-- Purpose: spends gems on a shop item. Prices live here (src/lib/rewards.ts SHOP_ITEMS mirrors them for display).
--   streak_freeze 50 (max 2 held) · heart_refill 40 (only when not full) · xp_boost 60 (15 min of double XP)
-- Params: p_item.
-- Output: ok, a short message for the learner, and the gem balance after.
CREATE OR REPLACE FUNCTION public.buy_item(p_item text)
RETURNS TABLE (ok boolean, message text, gems int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  price int;
  balance int;
  freezes int;
  hearts_now int;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;

  price := CASE p_item
    WHEN 'streak_freeze' THEN 50
    WHEN 'heart_refill' THEN 40
    WHEN 'xp_boost' THEN 60
  END;
  IF price IS NULL THEN
    RETURN QUERY SELECT false, 'Unknown item.', NULL::int;
    RETURN;
  END IF;

  INSERT INTO wallets (user_id)
  VALUES (uid)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT w.gems
  INTO balance
  FROM wallets AS w
  WHERE w.user_id = uid
  FOR UPDATE;

  IF balance < price THEN
    RETURN QUERY SELECT false, 'Not enough gems yet.', balance;
    RETURN;
  END IF;

  IF p_item = 'streak_freeze' THEN
    SELECT prof.streak_freezes
    INTO freezes
    FROM profiles AS prof
    WHERE prof.id = uid
    FOR UPDATE;
    IF freezes >= 2 THEN
      RETURN QUERY SELECT false, 'You already hold the most freezes (2).', balance;
      RETURN;
    END IF;
    UPDATE profiles
    SET streak_freezes = streak_freezes + 1
    WHERE id = uid;
  ELSIF p_item = 'heart_refill' THEN
    -- change_hearts(0) applies the time-based refill and returns the real count right now.
    hearts_now := change_hearts(0);
    IF hearts_now >= 5 THEN
      RETURN QUERY SELECT false, 'Your hearts are already full.', balance;
      RETURN;
    END IF;
    PERFORM change_hearts(5);
  ELSE
    UPDATE wallets
    SET xp_boost_until = greatest(coalesce(wallets.xp_boost_until, now()), now()) + interval '15 minutes'
    WHERE wallets.user_id = uid;
  END IF;

  -- Qualified: "gems" alone would clash with this function's output column of the same name.
  UPDATE wallets
  SET gems = wallets.gems - price
  WHERE wallets.user_id = uid
  RETURNING wallets.gems INTO balance;

  RETURN QUERY SELECT true, 'Done!', balance;
END;
$$;

/* ---------------------------------------------------------------- Permissions */

REVOKE ALL ON FUNCTION public.league_add_xp(date, int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.record_activity(date, int, int, int) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.league_standings() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.wallet_reward(int, int) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.buy_item(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.record_activity(date, int, int, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.league_standings() TO authenticated;
GRANT EXECUTE ON FUNCTION public.wallet_reward(int, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.buy_item(text) TO authenticated;
