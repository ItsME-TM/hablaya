-- HablaYa: 3D heroes replace pets.
-- Run in Supabase: SQL Editor -> paste -> Run (after 0008_avatar_effects.sql). Safe to run again.
--
-- 1. Every pet a learner bought is refunded: its price goes back into their wallet.
-- 2. Owned pets and the "pet" piece in saved looks are removed, then the pet items themselves.
-- 3. The catalog is upserted, adding the 3D heroes (slot "hero"). save_avatar() / buy_cosmetic() already work
--    for any slot, so no function changes.
-- Running it again refunds nothing: the refund only counts pets that are still owned, and step 2 removes them.

BEGIN;

-- 1. Refund paid pets (badge pets cost nothing, so they refund 0 and are skipped).
WITH pet_refunds AS (
  SELECT
    owned.user_id,
    SUM(item.price) AS refund
  FROM public.user_cosmetics AS owned
  JOIN public.cosmetic_items AS item
    ON item.id = owned.item_id
  WHERE item.slot = 'pet'
    AND item.price > 0
  GROUP BY owned.user_id
)
INSERT INTO public.wallets AS wallet (user_id, gems)
SELECT
  pet_refunds.user_id,
  pet_refunds.refund
FROM pet_refunds
ON CONFLICT (user_id) DO UPDATE
  SET gems = wallet.gems + EXCLUDED.gems;

-- 2. Remove owned pets, pets in saved looks, then the pet items.
DELETE FROM public.user_cosmetics AS owned
USING public.cosmetic_items AS item
WHERE item.id = owned.item_id
  AND item.slot = 'pet';

UPDATE public.avatars
SET look = look - 'pet',
    updated_at = now()
WHERE look ? 'pet';

DELETE FROM public.cosmetic_items
WHERE slot = 'pet';

-- 3. The whole catalog, mirrored from src/lib/avatar.ts COSMETICS (heroes included).
INSERT INTO public.cosmetic_items (id, slot, price, badge)
VALUES
  ('skin_porcelain', 'skin', 0, NULL),
  ('skin_peach', 'skin', 0, NULL),
  ('skin_tan', 'skin', 0, NULL),
  ('skin_bronze', 'skin', 0, NULL),
  ('skin_brown', 'skin', 0, NULL),
  ('skin_deep', 'skin', 0, NULL),
  ('shape_round', 'faceShape', 0, NULL),
  ('shape_oval', 'faceShape', 0, NULL),
  ('shape_square', 'faceShape', 0, NULL),
  ('shape_heart', 'faceShape', 0, NULL),
  ('shape_long', 'faceShape', 0, NULL),
  ('eyes_dot', 'eyes', 0, NULL),
  ('eyes_big', 'eyes', 0, NULL),
  ('eyes_happy', 'eyes', 0, NULL),
  ('eyes_sleepy', 'eyes', 0, NULL),
  ('eyes_lashes', 'eyes', 0, NULL),
  ('eyes_wink', 'eyes', 0, NULL),
  ('eyes_anime', 'eyes', 150, NULL),
  ('eyes_sparkle', 'eyes', 180, NULL),
  ('eyes_hearts', 'eyes', 240, NULL),
  ('ec_brown', 'eyeColor', 0, NULL),
  ('ec_hazel', 'eyeColor', 0, NULL),
  ('ec_blue', 'eyeColor', 0, NULL),
  ('ec_green', 'eyeColor', 0, NULL),
  ('ec_gray', 'eyeColor', 0, NULL),
  ('ec_violet', 'eyeColor', 100, NULL),
  ('ec_gold', 'eyeColor', 200, NULL),
  ('brows_soft', 'brows', 0, NULL),
  ('brows_thick', 'brows', 0, NULL),
  ('brows_arched', 'brows', 0, NULL),
  ('brows_straight', 'brows', 0, NULL),
  ('brows_none', 'brows', 0, NULL),
  ('nose_button', 'nose', 0, NULL),
  ('nose_round', 'nose', 0, NULL),
  ('nose_pointy', 'nose', 0, NULL),
  ('nose_none', 'nose', 0, NULL),
  ('mouth_smile', 'mouth', 0, NULL),
  ('mouth_grin', 'mouth', 0, NULL),
  ('mouth_laugh', 'mouth', 0, NULL),
  ('mouth_smirk', 'mouth', 0, NULL),
  ('mouth_o', 'mouth', 0, NULL),
  ('mouth_tongue', 'mouth', 0, NULL),
  ('mouth_lipstick', 'mouth', 60, NULL),
  ('mouth_vampire', 'mouth', 140, NULL),
  ('cheeks_blush', 'cheeks', 0, NULL),
  ('cheeks_none', 'cheeks', 0, NULL),
  ('cheeks_freckles', 'cheeks', 0, NULL),
  ('cheeks_mole', 'cheeks', 0, NULL),
  ('cheeks_hearts', 'cheeks', 50, NULL),
  ('cheeks_glitter', 'cheeks', 110, NULL),
  ('hair_short', 'hair', 0, NULL),
  ('hair_long', 'hair', 0, NULL),
  ('hair_curly', 'hair', 0, NULL),
  ('hair_bun', 'hair', 0, NULL),
  ('hair_ponytail', 'hair', 0, NULL),
  ('hair_buzz', 'hair', 0, NULL),
  ('hair_bob', 'hair', 0, NULL),
  ('hair_afro', 'hair', 0, NULL),
  ('hair_braids', 'hair', 0, NULL),
  ('hair_spiky', 'hair', 0, NULL),
  ('hair_bald', 'hair', 0, NULL),
  ('hair_mohawk', 'hair', 150, NULL),
  ('hair_space_buns', 'hair', 150, NULL),
  ('hc_black', 'hairColor', 0, NULL),
  ('hc_brown', 'hairColor', 0, NULL),
  ('hc_blonde', 'hairColor', 0, NULL),
  ('hc_red', 'hairColor', 0, NULL),
  ('hc_gray', 'hairColor', 0, NULL),
  ('hc_pink', 'hairColor', 120, NULL),
  ('hc_blue', 'hairColor', 120, NULL),
  ('hc_green', 'hairColor', 120, NULL),
  ('hc_purple', 'hairColor', 250, NULL),
  ('hc_fire', 'hairColor', 250, NULL),
  ('hc_white', 'hairColor', 120, NULL),
  ('beard_none', 'beard', 0, NULL),
  ('beard_stubble', 'beard', 0, NULL),
  ('beard_goatee', 'beard', 0, NULL),
  ('beard_full', 'beard', 0, NULL),
  ('beard_chinstrap', 'beard', 0, NULL),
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
  ('effect_none', 'effect', 0, NULL),
  ('effect_light', 'effect', 0, NULL),
  ('effect_glow', 'effect', 0, NULL),
  ('effect_sparkles', 'effect', 80, NULL),
  ('effect_bubbles', 'effect', 90, NULL),
  ('effect_hearts', 'effect', 100, NULL),
  ('effect_notes', 'effect', 150, NULL),
  ('effect_snow', 'effect', 160, NULL),
  ('effect_petals', 'effect', 180, NULL),
  ('effect_confetti', 'effect', 200, NULL),
  ('effect_flawless', 'effect', 0, 'perfect'),
  ('effect_fire', 'effect', 350, NULL),
  ('effect_thunder', 'effect', 380, NULL),
  ('effect_orbit', 'effect', 400, NULL),
  ('effect_rainbow', 'effect', 420, NULL),
  ('effect_cosmic', 'effect', 800, NULL),
  ('effect_gems', 'effect', 900, NULL),
  ('hero_knight', 'hero', 0, NULL),
  ('hero_mage', 'hero', 0, NULL),
  ('hero_rogue', 'hero', 300, NULL),
  ('hero_barbarian', 'hero', 600, NULL),
  ('hero_ranger', 'hero', 700, NULL),
  ('hero_skeleton_knight', 'hero', 1000, NULL),
  ('hero_skeleton_mage', 'hero', 1100, NULL),
  ('hero_dragon', 'hero', 2000, NULL)
ON CONFLICT (id) DO UPDATE
  SET slot = EXCLUDED.slot,
      price = EXCLUDED.price,
      badge = EXCLUDED.badge;

COMMIT;
