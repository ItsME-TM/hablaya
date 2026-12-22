-- HablaYa: hide my profile, and friend duels.
-- Run in Supabase: SQL Editor -> paste -> Run (after 0015_public_profiles.sql). Safe to run again.
-- Replaces rank_board() and public_profile() from 0015 (same inputs and columns); changes no other function.

/* ================================================================ Hide my profile */

-- true = not on the rank board, and the public page opens only for the learner and their friends. The learner sets it
-- in Settings (the "own profile" rule from 0001 already limits each learner to their own row).
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS hidden boolean NOT NULL DEFAULT false;

-- As in 0015, without the learners who hide.
CREATE OR REPLACE FUNCTION public.rank_board(p_by text, p_today date, p_page int DEFAULT 1, p_size int DEFAULT 50)
RETURNS TABLE (
  place int,
  player_id uuid,
  name text,
  look jsonb,
  xp int,
  week_xp int,
  items int,
  items_value int,
  streak int,
  newest_item text,
  is_me boolean,
  total int
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH settings AS (
    SELECT
      CASE WHEN is_near_today(p_today) THEN p_today ELSE current_date END AS today,
      least(greatest(coalesce(p_size, 50), 1), 100) AS page_size,
      least(greatest(coalesce(p_page, 1), 1), 100000) AS page
  ),
  week AS (
    SELECT
      da.user_id,
      sum(da.xp)::int AS xp
    FROM daily_activity AS da
    CROSS JOIN settings
    WHERE da.day BETWEEN settings.today - (extract(isodow FROM settings.today)::int - 1) AND settings.today + 1
    GROUP BY da.user_id
  ),
  collection AS (
    SELECT
      uc.user_id,
      count(*)::int AS items,
      sum(ci.price)::int AS items_value
    FROM user_cosmetics AS uc
    JOIN cosmetic_items AS ci
      ON ci.id = uc.item_id
    GROUP BY uc.user_id
  ),
  scored AS (
    SELECT
      prof.id,
      prof.public_id,
      prof.xp,
      coalesce(week.xp, 0) AS week_xp,
      coalesce(collection.items, 0) AS items,
      coalesce(collection.items_value, 0) AS items_value,
      prof.created_at
    FROM profiles AS prof
    LEFT JOIN week
      ON week.user_id = prof.id
    LEFT JOIN collection
      ON collection.user_id = prof.id
    -- Hidden learners are left out for everyone but themselves (they still see where they would be).
    WHERE NOT prof.hidden
      OR prof.id = auth.uid()
  ),
  ranked AS (
    SELECT
      scored.*,
      (row_number() OVER (
        ORDER BY
          CASE p_by WHEN 'week' THEN scored.week_xp WHEN 'collection' THEN scored.items_value ELSE scored.xp END DESC,
          scored.xp DESC,
          scored.created_at,
          scored.id
      ))::int AS place,
      (count(*) OVER ())::int AS total
    FROM scored
  )
  SELECT
    ranked.place,
    ranked.public_id AS player_id,
    public_name(ranked.id) AS name,
    av.look,
    ranked.xp,
    ranked.week_xp,
    ranked.items,
    ranked.items_value,
    current_streak_of(ranked.id, settings.today) AS streak,
    (
      SELECT uc.item_id
      FROM user_cosmetics AS uc
      WHERE uc.user_id = ranked.id
      ORDER BY uc.bought_at DESC, uc.item_id
      LIMIT 1
    ) AS newest_item,
    ranked.id = auth.uid() AS is_me,
    ranked.total
  FROM ranked
  CROSS JOIN settings
  LEFT JOIN avatars AS av
    ON av.user_id = ranked.id
  WHERE auth.uid() IS NOT NULL
    AND (
      ranked.id = auth.uid()
      OR (
        ranked.place > (settings.page - 1) * settings.page_size
        AND ranked.place <= settings.page * settings.page_size
      )
    )
  ORDER BY ranked.place;
$$;

-- As in 0015, plus "hidden". NULL for a hidden learner, unless the caller is that learner or their friend.
CREATE OR REPLACE FUNCTION public.public_profile(p_player uuid, p_today date)
RETURNS json
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH player AS (
    SELECT
      prof.id,
      prof.xp,
      prof.created_at,
      prof.hidden,
      CASE WHEN is_near_today(p_today) THEN p_today ELSE current_date END AS today
    FROM profiles AS prof
    WHERE prof.public_id = p_player
      AND auth.uid() IS NOT NULL
      AND (
        NOT prof.hidden
        OR prof.id = auth.uid()
        OR EXISTS (
          SELECT 1
          FROM friendships AS f
          WHERE f.user_id = auth.uid()
            AND f.friend_id = prof.id
        )
      )
  ),
  -- Days in a row share the same (day - row number), so the biggest group is the longest streak.
  streaks AS (
    SELECT count(*)::int AS days
    FROM (
      SELECT da.day - (row_number() OVER (ORDER BY da.day))::int AS run
      FROM daily_activity AS da
      JOIN player
        ON player.id = da.user_id
    ) AS numbered
    GROUP BY numbered.run
  )
  SELECT json_build_object(
    'name', public_name(player.id),
    'is_me', player.id = auth.uid(),
    'hidden', player.hidden,
    'is_friend', EXISTS (
      SELECT 1
      FROM friendships AS f
      WHERE f.user_id = auth.uid()
        AND f.friend_id = player.id
    ),
    'joined', to_char(player.created_at AT TIME ZONE 'UTC', 'YYYY-MM'),
    'xp', player.xp,
    'week_xp', (
      SELECT coalesce(sum(da.xp), 0)::int
      FROM daily_activity AS da
      WHERE da.user_id = player.id
        AND da.day BETWEEN player.today - (extract(isodow FROM player.today)::int - 1) AND player.today + 1
    ),
    -- Same order as rank_board('xp'): XP, then who joined first.
    'rank', (
      SELECT count(*)::int + 1
      FROM profiles AS other
      WHERE (-other.xp, other.created_at, other.id) < (-player.xp, player.created_at, player.id)
        AND (NOT other.hidden OR other.id = auth.uid())
    ),
    'total', (
      SELECT count(*)::int
      FROM profiles AS other
      WHERE NOT other.hidden
        OR other.id IN (player.id, auth.uid())
    ),
    'streak', current_streak_of(player.id, player.today),
    'longest_streak', coalesce((SELECT max(streaks.days) FROM streaks), 0),
    'lessons', (
      SELECT count(*)::int
      FROM lesson_progress AS lp
      WHERE lp.user_id = player.id
        AND lp.crowns > 0
        AND lp.lesson_slug NOT LIKE 'story:%'
    ),
    'words', (
      SELECT count(*)::int
      FROM user_words AS uw
      WHERE uw.user_id = player.id
        AND uw.times_correct >= 1
    ),
    'crowns', (
      SELECT coalesce(sum(lp.crowns), 0)::int
      FROM lesson_progress AS lp
      WHERE lp.user_id = player.id
        AND lp.lesson_slug NOT LIKE 'story:%'
    ),
    'legendary', (
      SELECT count(*)::int
      FROM lesson_progress AS lp
      WHERE lp.user_id = player.id
        AND lp.legendary
    ),
    'league_tier', (
      SELECT lm.tier
      FROM league_members AS lm
      WHERE lm.user_id = player.id
      ORDER BY lm.week_start DESC
      LIMIT 1
    ),
    'look', (
      SELECT av.look
      FROM avatars AS av
      WHERE av.user_id = player.id
    ),
    'badges', coalesce((
      SELECT json_agg(ub.badge ORDER BY ub.earned_at DESC, ub.badge)
      FROM user_badges AS ub
      WHERE ub.user_id = player.id
    ), '[]'::json),
    'items', coalesce((
      SELECT json_agg(
        json_build_object('id', uc.item_id, 'bought_on', to_char(uc.bought_at AT TIME ZONE 'UTC', 'YYYY-MM-DD'))
        ORDER BY uc.bought_at DESC, uc.item_id
      )
      FROM user_cosmetics AS uc
      WHERE uc.user_id = player.id
    ), '[]'::json)
  )
  FROM player;
$$;

/* ================================================================ Friend duels */

-- Two friends play the same 60-second round, each when it suits them; the higher score wins.
-- The questions aren't stored: both browsers build the same ones from `seed` and `lessons` (src/lib/duel.ts).
-- Row-level security is on with no rules, so the table is only reachable through the functions below. That keeps the
-- other player's score secret until you have played.
CREATE TABLE IF NOT EXISTS public.duels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  challenger uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  opponent uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  seed int NOT NULL,
  lessons int NOT NULL,
  challenger_score int,
  opponent_score int,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (challenger <> opponent)
);
CREATE INDEX IF NOT EXISTS duels_challenger ON public.duels (challenger, created_at DESC);
CREATE INDEX IF NOT EXISTS duels_opponent ON public.duels (opponent, created_at DESC);
ALTER TABLE public.duels ENABLE ROW LEVEL SECURITY;

-- Purpose: path lessons a learner has finished (their own AI lessons and stories aren't on the path).
CREATE OR REPLACE FUNCTION public.path_lessons_done(p_user uuid)
RETURNS int
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT count(*)::int
  FROM lesson_progress AS lp
  WHERE lp.user_id = p_user
    AND lp.crowns > 0
    AND lp.lesson_slug NOT LIKE 'story:%'
    AND NOT EXISTS (
      SELECT 1
      FROM lessons AS ai
      WHERE ai.user_id = p_user
        AND ai.slug = lp.lesson_slug
    );
$$;

-- Purpose: challenges a friend. One unfinished duel per pair; one left open for 7 days no longer counts.
--   The words come from as many path lessons as the less advanced of the two has finished, so it's fair for both.
-- Output: ok, message, duel_id (the unfinished one when there already is one).
CREATE OR REPLACE FUNCTION public.create_duel(p_friend uuid)
RETURNS TABLE (ok boolean, message text, duel_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  found_duel uuid;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;
  IF NOT EXISTS (
    SELECT 1
    FROM friendships AS f
    WHERE f.user_id = uid
      AND f.friend_id = p_friend
  ) THEN
    RETURN QUERY SELECT false, 'You can only duel your friends.', NULL::uuid;
    RETURN;
  END IF;

  -- One at a time per pair, so two taps (or both friends at once) can't start two duels.
  PERFORM pg_advisory_xact_lock(hashtextextended(least(uid, p_friend)::text || greatest(uid, p_friend)::text, 0));

  SELECT d.id
  INTO found_duel
  FROM duels AS d
  WHERE least(d.challenger, d.opponent) = least(uid, p_friend)
    AND greatest(d.challenger, d.opponent) = greatest(uid, p_friend)
    AND (d.challenger_score IS NULL OR d.opponent_score IS NULL)
    AND d.created_at > now() - interval '7 days'
  LIMIT 1;
  IF found_duel IS NOT NULL THEN
    RETURN QUERY SELECT true, 'You already have a duel going.', found_duel;
    RETURN;
  END IF;

  INSERT INTO duels (challenger, opponent, seed, lessons)
  VALUES (
    uid,
    p_friend,
    floor(random() * 2000000000)::int,
    least(path_lessons_done(uid), path_lessons_done(p_friend))
  )
  RETURNING id INTO found_duel;
  RETURN QUERY SELECT true, 'Duel started!', found_duel;
END;
$$;

-- Purpose: the caller's duels with current friends from the last 30 days, newest first (at most 30).
-- Output: their_score stays NULL until the caller has played; they_played says whether the friend has.
--   is_open = still waiting for a score and not older than 7 days.
CREATE OR REPLACE FUNCTION public.my_duels()
RETURNS TABLE (
  id uuid,
  friend_id uuid,
  friend_name text,
  seed int,
  lessons int,
  my_score int,
  their_score int,
  they_played boolean,
  is_open boolean,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH mine AS (
    SELECT
      d.id,
      d.seed,
      d.lessons,
      d.created_at,
      CASE WHEN d.challenger = auth.uid() THEN d.opponent ELSE d.challenger END AS friend_id,
      CASE WHEN d.challenger = auth.uid() THEN d.challenger_score ELSE d.opponent_score END AS my_score,
      CASE WHEN d.challenger = auth.uid() THEN d.opponent_score ELSE d.challenger_score END AS their_score
    FROM duels AS d
    WHERE auth.uid() IN (d.challenger, d.opponent)
      AND d.created_at > now() - interval '30 days'
  )
  SELECT
    mine.id,
    mine.friend_id,
    learner_name(mine.friend_id) AS friend_name,
    mine.seed,
    mine.lessons,
    mine.my_score,
    CASE WHEN mine.my_score IS NOT NULL THEN mine.their_score END AS their_score,
    mine.their_score IS NOT NULL AS they_played,
    (mine.my_score IS NULL OR mine.their_score IS NULL) AND mine.created_at > now() - interval '7 days' AS is_open,
    mine.created_at
  FROM mine
  JOIN friendships AS f
    ON f.user_id = auth.uid()
    AND f.friend_id = mine.friend_id
  ORDER BY mine.created_at DESC
  LIMIT 30;
$$;

-- Purpose: saves the caller's score in a duel. Only the first score counts.
-- Params: p_duel, p_score (kept within 0..10000; the game runs in the browser, so duels pay no gems).
-- Output: saved (false = not their duel, already played, or too old).
CREATE OR REPLACE FUNCTION public.submit_duel_score(p_duel uuid, p_score int)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  kept int := least(greatest(coalesce(p_score, 0), 0), 10000);
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;

  UPDATE duels AS d
  SET
    challenger_score = CASE WHEN d.challenger = uid THEN kept ELSE d.challenger_score END,
    opponent_score = CASE WHEN d.opponent = uid THEN kept ELSE d.opponent_score END
  WHERE d.id = p_duel
    AND d.created_at > now() - interval '7 days'
    AND (
      (d.challenger = uid AND d.challenger_score IS NULL)
      OR (d.opponent = uid AND d.opponent_score IS NULL)
    );
  RETURN FOUND;
END;
$$;

/* ================================================================ Permissions */

REVOKE ALL ON TABLE public.duels FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.path_lessons_done(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rank_board(text, date, int, int) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.public_profile(uuid, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.create_duel(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.my_duels() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_duel_score(uuid, int) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rank_board(text, date, int, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.public_profile(uuid, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_duel(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.my_duels() TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_duel_score(uuid, int) TO authenticated;
