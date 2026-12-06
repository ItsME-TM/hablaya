import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_LOOK, normalizeLook, type AvatarLook } from "@/lib/avatar";

/** The signed-in learner's avatar and the pieces they own. `ready` = migration 0006 is in. */
export type MyAvatar = { look: AvatarLook; owned: string[]; ready: boolean };

/** Loads the learner's own look and wardrobe (RLS: their own rows only). Falls back to the default look. */
export async function loadMyAvatar(supabase: SupabaseClient): Promise<MyAvatar> {
  const [avatar, owned] = await Promise.all([
    supabase.from("avatars").select("look").maybeSingle(),
    supabase.from("user_cosmetics").select("item_id"),
  ]);
  if (avatar.error) return { look: DEFAULT_LOOK, owned: [], ready: false };
  return {
    look: normalizeLook(avatar.data?.look),
    owned: (owned.data ?? []).map((row) => row.item_id as string),
    ready: true,
  };
}

/** Just the look, for places that only show the avatar (Home, Profile). Default look when there's none. */
export async function loadMyLook(supabase: SupabaseClient): Promise<AvatarLook> {
  const { data, error } = await supabase.from("avatars").select("look").maybeSingle();
  return error ? DEFAULT_LOOK : normalizeLook(data?.look);
}
