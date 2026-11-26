"use client";
import { createClient } from "@/lib/supabase/client";
import type { ShopItemId } from "@/lib/rewards";

export type BuyResult = { ok: boolean; message: string; gems: number | null };

/** Spends gems on a shop item. The price and the rules are checked in the database (buy_item). */
export async function buyItem(item: ShopItemId): Promise<BuyResult> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("buy_item", { p_item: item });
  if (error) return { ok: false, message: "The shop is closed right now. Try again in a moment.", gems: null };
  const row = Array.isArray(data) ? (data[0] as BuyResult | undefined) : undefined;
  if (!row) return { ok: false, message: "Something went wrong.", gems: null };
  return { ok: row.ok, message: row.message, gems: row.gems };
}
