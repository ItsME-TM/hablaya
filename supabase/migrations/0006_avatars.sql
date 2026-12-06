-- HablaYa: learner avatars and the wardrobe (costumes bought with gems).
-- Run in Supabase: SQL Editor -> paste -> Run (after 0004_gems_leagues.sql and 0005_engagement.sql). Safe to run again.
-- Changes no existing function, so 0004 and 0005 can still be run again afterwards.
--
-- Security, same rules as 0004:
-- - Prices live here, in cosmetic_items (src/lib/avatar.ts COSMETICS mirrors them for display; a test keeps them equal).
-- - user_cosmetics and avatars are SELECT-only for their owner; buy_cosmetic / save_avatar (SECURITY DEFINER) are the
--   only writers, touch only the caller's rows (auth.uid()) and check the price, gems and ownership themselves.
-- - Other learners' avatars are only readable through league_avatars / friend_avatars (people you already see).

/* ================================================================ Tables */

-- The catalog: every avatar piece, its slot and price. price 0 + badge NULL = free; badge set = free once that
-- badge is earned (user_badges).
CREATE TABLE IF NOT EXISTS public.cosmetic_items (
  id text PRIMARY KEY,
  slot text NOT NULL,
  price int NOT NULL DEFAULT 0 CHECK (price >= 0),
  badge text NULL
);

-- Pieces each learner has bought.
CREATE TABLE IF NOT EXISTS public.user_cosmetics (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  item_id text NOT NULL REFERENCES public.cosmetic_items(id) ON DELETE CASCADE,
  bought_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, item_id)
);

-- What each learner is wearing: {"skin": "skin_peach", "hat": "hat_crown", ...} (one item id per slot).
CREATE TABLE IF NOT EXISTS public.avatars (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  look jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.cosmetic_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_cosmetics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.avatars ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "anyone signed in reads the catalog" ON public.cosmetic_items;
CREATE POLICY "anyone signed in reads the catalog" ON public.cosmetic_items
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "read own cosmetics" ON public.user_cosmetics;
CREATE POLICY "read own cosmetics" ON public.user_cosmetics
  FOR SELECT USING (auth.uid() = user_id);
DROP POLICY IF EXISTS "read own avatar" ON public.avatars;
CREATE POLICY "read own avatar" ON public.avatars
  FOR SELECT USING (auth.uid() = user_id);

/* ================================================================ Catalog seed */

-- Keep in step with COSMETICS in src/lib/avatar.ts (tests/avatar.test.ts compares them).
INSERT INTO public.cosmetic_items (id, slot, price, badge)
VALUES
  ('skin_porcelain', 'skin', 0, NULL),
  ('skin_peach', 'skin', 0, NULL),
  ('skin_tan', 'skin', 0, NULL),
  ('skin_bronze', 'skin', 0, NULL),
  ('skin_brown', 'skin', 0, NULL),
  ('skin_deep', 'skin', 0, NULL),
  ('hair_short', 'hair', 0, NULL),
  ('hair_long', 'hair', 0, NULL),
  ('hair_curly', 'hair', 0, NULL),
  ('hair_bun', 'hair', 0, NULL),
  ('hair_ponytail', 'hair', 0, NULL),
  ('hair_buzz', 'hair', 0, NULL),
  ('hc_black', 'hairColor', 0, NULL),
  ('hc_brown', 'hairColor', 0, NULL),
  ('hc_blonde', 'hairColor', 0, NULL),
  ('hc_red', 'hairColor', 0, NULL),
  ('hc_gray', 'hairColor', 0, NULL),
  ('hc_pink', 'hairColor', 120, NULL),
  ('hc_blue', 'hairColor', 120, NULL),
  ('hc_green', 'hairColor', 120, NULL),
  ('hc_purple', 'hairColor', 250, NULL),
  ('outfit_tee', 'outfit', 0, NULL),
  ('outfit_tee_coral', 'outfit', 0, NULL),
  ('outfit_hoodie', 'outfit', 60, NULL),
  ('outfit_jersey', 'outfit', 80, NULL),
  ('outfit_overalls', 'outfit', 90, NULL),
  ('outfit_chef', 'outfit', 140, NULL),
  ('outfit_poncho', 'outfit', 160, NULL),
  ('outfit_tuxedo', 'outfit', 200, NULL),
  ('outfit_flamenco', 'outfit', 320, NULL),
  ('outfit_charro', 'outfit', 350, NULL),
  ('outfit_astronaut', 'outfit', 400, NULL),
  ('outfit_hero', 'outfit', 750, NULL),
  ('hat_none', 'hat', 0, NULL),
  ('hat_beanie', 'hat', 50, NULL),
  ('hat_cap', 'hat', 60, NULL),
  ('hat_party', 'hat', 70, NULL),
  ('hat_beret', 'hat', 120, NULL),
  ('hat_headphones', 'hat', 150, NULL),
  ('hat_flowers', 'hat', 160, NULL),
  ('hat_sombrero', 'hat', 180, NULL),
  ('hat_grad', 'hat', 0, 'lessons_25'),
  ('hat_wizard', 'hat', 350, NULL),
  ('hat_crown', 'hat', 800, NULL),
  ('face_none', 'face', 0, NULL),
  ('face_mustache', 'face', 50, NULL),
  ('face_shades', 'face', 60, NULL),
  ('face_round', 'face', 100, NULL),
  ('face_hearts', 'face', 140, NULL),
  ('face_stars', 'face', 260, NULL),
  ('face_paint', 'face', 280, NULL),
  ('frame_none', 'frame', 0, NULL),
  ('frame_leaf', 'frame', 80, NULL),
  ('frame_gold', 'frame', 150, NULL),
  ('frame_ice', 'frame', 150, NULL),
  ('frame_flame', 'frame', 0, 'streak_30'),
  ('frame_rainbow', 'frame', 400, NULL),
  ('frame_galaxy', 'frame', 900, NULL),
  ('bg_plain', 'bg', 0, NULL),
  ('bg_sunset', 'bg', 70, NULL),
  ('bg_mountains', 'bg', 90, NULL),
  ('bg_beach', 'bg', 130, NULL),
  ('bg_city', 'bg', 160, NULL),
  ('bg_fiesta', 'bg', 300, NULL),
  ('bg_space', 'bg', 650, NULL),
  ('pet_none', 'pet', 0, NULL),
  ('pet_turtle', 'pet', 120, NULL),
  ('pet_dog', 'pet', 200, NULL),
  ('pet_cat', 'pet', 200, NULL),
  ('pet_owl', 'pet', 0, 'night_owl'),
  ('pet_parrot', 'pet', 350, NULL),
  ('pet_llama', 'pet', 400, NULL),
  ('pet_dragon', 'pet', 1000, NULL)
ON CONFLICT (id) DO UPDATE
  SET slot = EXCLUDED.slot,
      price = EXCLUDED.price,
      badge = EXCLUDED.badge;

/* ================================================================ buy_cosmetic */

-- Purpose: buys one avatar piece with gems.
-- Params: p_item (cosmetic_items.id).
-- Output: ok, a short message for the learner, and the gem balance after.
CREATE OR REPLACE FUNCTION public.buy_cosmetic(p_item text)
RETURNS TABLE (ok boolean, message text, gems int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  item_price int;
  item_badge text;
  balance int;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;

  SELECT
    ci.price,
    ci.badge
  INTO item_price, item_badge
  FROM cosmetic_items AS ci
  WHERE ci.id = p_item;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'Unknown item.', NULL::int;
    RETURN;
  END IF;

  IF item_price = 0 OR item_badge IS NOT NULL THEN
    RETURN QUERY SELECT false, 'This one can''t be bought: it''s free or a badge reward.', NULL::int;
    RETURN;
  END IF;

  INSERT INTO wallets (user_id)
  VALUES (uid)
  ON CONFLICT (user_id) DO NOTHING;

  -- Locking the wallet row also stops two quick taps from buying the same piece twice.
  SELECT w.gems
  INTO balance
  FROM wallets AS w
  WHERE w.user_id = uid
  FOR UPDATE;

  IF EXISTS (
    SELECT 1
    FROM user_cosmetics AS uc
    WHERE uc.user_id = uid
      AND uc.item_id = p_item
  ) THEN
    RETURN QUERY SELECT false, 'You already own this.', balance;
    RETURN;
  END IF;

  IF balance < item_price THEN
    RETURN QUERY SELECT false, 'Not enough gems yet. Keep learning to earn more!', balance;
    RETURN;
  END IF;

  -- Qualified: "gems" alone would clash with this function's output column of the same name.
  UPDATE wallets
  SET gems = wallets.gems - item_price
  WHERE wallets.user_id = uid
  RETURNING wallets.gems INTO balance;

  INSERT INTO user_cosmetics (user_id, item_id)
  VALUES (uid, p_item);

  RETURN QUERY SELECT true, 'It''s yours!', balance;
END;
$$;

/* ================================================================ save_avatar */

-- Purpose: saves the caller's look. Every slot must hold a piece of that slot that the caller may wear
--   (free, bought, or unlocked by a badge they have); otherwise nothing is saved.
-- Params: p_look, a JSON object of slot -> item id (slots left out show the default in the app).
-- Output: ok, a message, and gems (always NULL: kept so the app reads it like every other gem function).
CREATE OR REPLACE FUNCTION public.save_avatar(p_look jsonb)
RETURNS TABLE (ok boolean, message text, gems int)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  uid uuid := auth.uid();
  not_allowed int;
BEGIN
  IF uid IS NULL THEN
    RAISE EXCEPTION 'not signed in';
  END IF;

  IF p_look IS NULL OR jsonb_typeof(p_look) <> 'object' THEN
    RETURN QUERY SELECT false, 'That look couldn''t be read.', NULL::int;
    RETURN;
  END IF;

  WITH wanted AS (
    SELECT
      piece.key AS slot,
      piece.value AS item_id
    FROM jsonb_each_text(p_look) AS piece
  )
  SELECT count(*)
  INTO not_allowed
  FROM wanted
  LEFT JOIN cosmetic_items AS ci
    ON ci.id = wanted.item_id
   AND ci.slot = wanted.slot
  WHERE ci.id IS NULL
     OR NOT (
       (ci.price = 0 AND ci.badge IS NULL)
       OR EXISTS (
         SELECT 1
         FROM user_cosmetics AS uc
         WHERE uc.user_id = uid
           AND uc.item_id = ci.id
       )
       OR EXISTS (
         SELECT 1
         FROM user_badges AS ub
         WHERE ub.user_id = uid
           AND ub.badge = ci.badge
       )
     );

  IF not_allowed > 0 THEN
    RETURN QUERY SELECT false, 'Some of those pieces aren''t yours yet.', NULL::int;
    RETURN;
  END IF;

  INSERT INTO avatars (user_id, look, updated_at)
  VALUES (uid, p_look, now())
  ON CONFLICT (user_id) DO UPDATE
    SET look = EXCLUDED.look,
        updated_at = EXCLUDED.updated_at;

  RETURN QUERY SELECT true, 'Looking good!', NULL::int;
END;
$$;

/* ================================================================ league_avatars */

-- Purpose: the avatars of the caller's league group, by place (same group and order as league_standings()).
-- Params: none.
-- Output: place, look (NULL when that learner never saved one).
CREATE OR REPLACE FUNCTION public.league_avatars()
RETURNS TABLE (place int, look jsonb)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH mine AS (
    SELECT
      lm.week_start,
      lm.tier,
      lm.cohort
    FROM league_members AS lm
    WHERE lm.user_id = auth.uid()
    ORDER BY lm.week_start DESC
    LIMIT 1
  )
  SELECT
    (row_number() OVER (ORDER BY lm.xp DESC, lm.joined_at))::int AS place,
    av.look
  FROM league_members AS lm
  JOIN mine
    ON mine.week_start = lm.week_start
   AND mine.tier = lm.tier
   AND mine.cohort = lm.cohort
  LEFT JOIN avatars AS av
    ON av.user_id = lm.user_id
  ORDER BY place;
$$;

/* ================================================================ friend_avatars */

-- Purpose: the avatars of the caller's friends.
-- Params: none.
-- Output: friend_id, look (friends who never saved a look are left out).
CREATE OR REPLACE FUNCTION public.friend_avatars()
RETURNS TABLE (friend_id uuid, look jsonb)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    fr.friend_id,
    av.look
  FROM friendships AS fr
  JOIN avatars AS av
    ON av.user_id = fr.friend_id
  WHERE fr.user_id = auth.uid();
$$;

/* ================================================================ Grants */

REVOKE ALL ON FUNCTION public.buy_cosmetic(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.save_avatar(jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.league_avatars() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.friend_avatars() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.buy_cosmetic(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.save_avatar(jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.league_avatars() TO authenticated;
GRANT EXECUTE ON FUNCTION public.friend_avatars() TO authenticated;
