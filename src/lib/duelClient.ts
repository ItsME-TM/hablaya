"use client";
import type { Duel } from "./duel";
import { supabaseClient } from "./supabase/lazy";

/** The learner's duels, newest first. Null when they can't be loaded (offline, or migration 0016 isn't in yet). */
export async function loadDuels(): Promise<Duel[] | null> {
  try {
    const { data, error } = await (await supabaseClient()).rpc("my_duels");
    return error ? null : ((data ?? []) as Duel[]);
  } catch {
    return null;
  }
}
