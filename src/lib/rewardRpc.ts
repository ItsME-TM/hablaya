"use client";
import { supabaseClient } from "@/lib/supabase/lazy";

/** Every gem function in migrations 0004 / 0005 answers with one row like this (plus its own extra columns). */
export type RewardRow = { ok: boolean; message: string; gems: number | null };

const FAILED: RewardRow = { ok: false, message: "That didn't work. Try again in a moment.", gems: null };

/**
 * Calls a gem function (buy_item, repair_streak, set_streak_goal, claim_…) and returns its result row.
 * The rules and prices are checked in the database; a network or database error comes back as ok: false.
 */
export async function callRewardRpc<T extends RewardRow = RewardRow>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await (await supabaseClient()).rpc(fn, args);
  const row = Array.isArray(data) ? (data[0] as T | undefined) : undefined;
  if (error || !row) return FAILED as T;
  return row;
}
