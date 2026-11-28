"use client";
import { callRewardRpc, type RewardRow } from "@/lib/rewardRpc";
import type { ShopItemId } from "@/lib/rewards";

export type BuyResult = RewardRow;

/** Spends gems on a shop item. The price and the rules are checked in the database (buy_item). */
export function buyItem(item: ShopItemId): Promise<BuyResult> {
  return callRewardRpc("buy_item", { p_item: item });
}
