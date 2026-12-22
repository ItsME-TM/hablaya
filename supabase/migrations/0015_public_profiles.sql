-- HablaYa: rank board of every learner, and a public profile page for each one (models, purchases, badges).
-- Run in Supabase: SQL Editor -> paste -> Run (after 0011_more_heroes_creatures.sql). Safe to run again.
-- Changes no existing function.
--
-- Privacy:
-- - Tables keep their "own rows only" rules. Other learners are only readable through the SECURITY DEFINER functions
--   below, which return game details and nothing else: name, avatar, XP, streak, league, badges, lesson counts and
--   bought pieces. Never the email, user id, gem balance, words, chats, mistakes, settings or reminder times.
-- - Pages use profiles.public_id, a random id. The user id stays private: friend codes are made from it, so showing
--   it would let anyone add anyone as a friend without being given their code.
-- - Only signed-in learners can call these functions.

/* ================================================================ Public id */

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS public_id uuid NOT NULL DEFAULT gen_random_uuid();
CREATE UNIQUE INDEX IF NOT EXISTS profiles_public_id ON public.profiles (public_id);

/* ================================================================ public_name */

-- Purpose: the name every learner sees: the display name, or "Learner XXXX" when there is none or it looks like an
--   email address. XXXX comes from the public id, not from the friend code as in learner_name().
CREATE OR REPLACE FUNCTION public.public_name(p_user uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE
    WHEN coalesce(trim(prof.display_name), '') = '' OR prof.display_name LIKE '%@%'
      THEN 'Learner ' || upper(left(prof.public_id::text, 4))
    ELSE left(trim(prof.display_name), 24)
  END
  FROM profiles AS prof
  WHERE prof.id = p_user;
$$;

/* ================================================================ rank_board */

-- Purpose: every learner, ranked. One page of rows, plus the caller's own row when it is on another page.
-- Params: p_by ('xp' = all-time XP, 'week' = XP this week, 'collection' = gems' worth of bought pieces),
--   p_today (learner's local day; outside ±1 day of the server date the server date is used),
--   p_page (from 1), p_size (rows per page, 1..100).
-- Output: place (ties go to whoever joined first), player_id (public_id), name, look, xp, week_xp, items (pieces
--   bought), items_value (their price in gems), streak, newest_item (last piece bought), is_me, total (all learners).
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

/* ================================================================ public_profile */

-- Purpose: one learner's public page.
-- Params: p_player (profiles.public_id), p_today (as in rank_board).
-- Output: json, or NULL when there is no such learner:
--   { name, is_me, is_friend, joined ("YYYY-MM"), xp, week_xp, rank, total, streak, longest_streak, lessons, words,
--     crowns, legendary, league_tier (latest, or null), look, badges[], items[{ id, bought_on }] (newest first) }.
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
      CASE WHEN is_near_today(p_today) THEN p_today ELSE current_date END AS today
    FROM profiles AS prof
    WHERE prof.public_id = p_player
      AND auth.uid() IS NOT NULL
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
    ),
    'total', (SELECT count(*)::int FROM profiles),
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

/* ================================================================ friend_players */

-- Purpose: the public ids of the caller's friends, so the Friends page can link to their profiles.
CREATE OR REPLACE FUNCTION public.friend_players()
RETURNS TABLE (friend_id uuid, player_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    f.friend_id,
    prof.public_id AS player_id
  FROM friendships AS f
  JOIN profiles AS prof
    ON prof.id = f.friend_id
  WHERE f.user_id = auth.uid();
$$;

/* ================================================================ Permissions */

REVOKE ALL ON FUNCTION public.public_name(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.rank_board(text, date, int, int) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.public_profile(uuid, date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.friend_players() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rank_board(text, date, int, int) TO authenticated;
GRANT EXECUTE ON FUNCTION public.public_profile(uuid, date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.friend_players() TO authenticated;
