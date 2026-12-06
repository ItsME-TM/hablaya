-- HablaYa: the 3D hero is the avatar. The 2D face / hair / outfit pieces go; heroes get gear, colours and parts.
-- Run in Supabase: SQL Editor -> paste -> Run (after 0009_heroes.sql). Safe to run again.
--
-- 1. Every paid 2D piece a learner bought (skin, face, eyes, hair, outfit, hat, glasses...) is refunded into their wallet.
-- 2. Those owned pieces and the 2D slots in saved looks are removed, then the 2D items themselves.
-- 3. The catalog is upserted, adding hand gear (gearRight / gearLeft), colour themes (tint) and the hat / cape
--    switches (headgear / cape). save_avatar() / buy_cosmetic() already work for any slot, so no function changes.
-- Running it again refunds nothing: the refund only counts 2D pieces that are still owned, and step 2 removes them.

BEGIN;

-- 1. Refund paid 2D pieces (badge pieces cost nothing, so they refund 0 and are skipped).
WITH old_piece_refunds AS (
  SELECT
    owned.user_id,
    SUM(item.price) AS refund
  FROM public.user_cosmetics AS owned
  JOIN public.cosmetic_items AS item
    ON item.id = owned.item_id
  WHERE item.slot IN ('skin', 'faceShape', 'eyes', 'eyeColor', 'brows', 'nose', 'mouth', 'cheeks', 'hair', 'hairColor', 'beard', 'outfit', 'hat', 'face')
    AND item.price > 0
  GROUP BY owned.user_id
)
INSERT INTO public.wallets AS wallet (user_id, gems)
SELECT
  old_piece_refunds.user_id,
  old_piece_refunds.refund
FROM old_piece_refunds
ON CONFLICT (user_id) DO UPDATE
  SET gems = wallet.gems + EXCLUDED.gems;

-- 2. Remove owned 2D pieces, the 2D slots in saved looks, then the 2D items.
DELETE FROM public.user_cosmetics AS owned
USING public.cosmetic_items AS item
WHERE item.id = owned.item_id
  AND item.slot IN ('skin', 'faceShape', 'eyes', 'eyeColor', 'brows', 'nose', 'mouth', 'cheeks', 'hair', 'hairColor', 'beard', 'outfit', 'hat', 'face');

UPDATE public.avatars
SET look = look - ARRAY['skin', 'faceShape', 'eyes', 'eyeColor', 'brows', 'nose', 'mouth', 'cheeks', 'hair', 'hairColor', 'beard', 'outfit', 'hat', 'face'],
    updated_at = now()
WHERE look ?| ARRAY['skin', 'faceShape', 'eyes', 'eyeColor', 'brows', 'nose', 'mouth', 'cheeks', 'hair', 'hairColor', 'beard', 'outfit', 'hat', 'face'];

DELETE FROM public.cosmetic_items
WHERE slot IN ('skin', 'faceShape', 'eyes', 'eyeColor', 'brows', 'nose', 'mouth', 'cheeks', 'hair', 'hairColor', 'beard', 'outfit', 'hat', 'face');

-- 3. The whole catalog, mirrored from src/lib/avatar.ts COSMETICS.
INSERT INTO public.cosmetic_items (id, slot, price, badge)
VALUES
  ('hero_knight', 'hero', 0, NULL),
  ('hero_mage', 'hero', 0, NULL),
  ('hero_rogue', 'hero', 300, NULL),
  ('hero_barbarian', 'hero', 600, NULL),
  ('hero_ranger', 'hero', 700, NULL),
  ('hero_skeleton_knight', 'hero', 1000, NULL),
  ('hero_skeleton_mage', 'hero', 1100, NULL),
  ('hero_dragon', 'hero', 2000, NULL),
  ('right_none', 'gearRight', 0, NULL),
  ('right_sword', 'gearRight', 0, NULL),
  ('right_wand', 'gearRight', 0, NULL),
  ('right_dagger', 'gearRight', 120, NULL),
  ('right_axe', 'gearRight', 150, NULL),
  ('right_mug', 'gearRight', 250, NULL),
  ('right_staff', 'gearRight', 300, NULL),
  ('right_bone_blade', 'gearRight', 320, NULL),
  ('right_crossbow', 'gearRight', 350, NULL),
  ('right_great_sword', 'gearRight', 600, NULL),
  ('right_great_axe', 'gearRight', 650, NULL),
  ('right_skull_staff', 'gearRight', 900, NULL),
  ('left_none', 'gearLeft', 0, NULL),
  ('left_shield_round', 'gearLeft', 0, NULL),
  ('left_spellbook', 'gearLeft', 0, NULL),
  ('left_shield_square', 'gearLeft', 120, NULL),
  ('left_book_open', 'gearLeft', 0, 'lessons_25'),
  ('left_smokebomb', 'gearLeft', 220, NULL),
  ('left_bow', 'gearLeft', 300, NULL),
  ('left_shield_spikes', 'gearLeft', 350, NULL),
  ('left_shield_royal', 'gearLeft', 550, NULL),
  ('left_bone_shield', 'gearLeft', 600, NULL),
  ('tint_none', 'tint', 0, NULL),
  ('tint_ocean', 'tint', 0, NULL),
  ('tint_forest', 'tint', 0, NULL),
  ('tint_sunset', 'tint', 80, NULL),
  ('tint_violet', 'tint', 80, NULL),
  ('tint_rose', 'tint', 150, NULL),
  ('tint_midnight', 'tint', 150, NULL),
  ('tint_ice', 'tint', 300, NULL),
  ('tint_shadow', 'tint', 300, NULL),
  ('tint_rainbow', 'tint', 800, NULL),
  ('headgear_on', 'headgear', 0, NULL),
  ('headgear_off', 'headgear', 0, NULL),
  ('cape_on', 'cape', 0, NULL),
  ('cape_off', 'cape', 0, NULL),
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
  ('effect_gems', 'effect', 900, NULL)
ON CONFLICT (id) DO UPDATE
  SET slot = EXCLUDED.slot,
      price = EXCLUDED.price,
      badge = EXCLUDED.badge;

COMMIT;
