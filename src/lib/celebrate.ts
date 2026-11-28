"use client";
import { celebrationsFor, localDay, snapshotAfter, type Celebration } from "@/lib/progress";
import { loadSnapshot, saveSnapshot } from "@/lib/snapshot";

export const CELEBRATE_EVENT = "hablaya:celebrate";

/** What /api/progress replies when something is finished. */
export type FinishReply = {
  streak?: number;
  totalXp?: number | null;
  todayXp?: number | null;
  goal?: number | null;
  crowns?: number | null;
  badges?: { id: string }[];
};

/** Plays celebrations straight away (or after `delayMs`), e.g. after opening a chest. */
export function celebrateNow(list: Celebration[], delayMs = 0) {
  if (!list.length) return;
  setTimeout(() => window.dispatchEvent(new CustomEvent<Celebration[]>(CELEBRATE_EVENT, { detail: list })), delayMs);
}

/**
 * Works out what's new after a finish (streak, daily goal, level, badges, mastered lesson), moves the
 * device snapshot forward so it won't celebrate twice, and asks the Celebrations overlay to play them.
 */
export function celebrateFinish(reply: FinishReply | null | undefined, prevCrowns: number | null = null, delayMs = 1200) {
  if (!reply || typeof reply.streak !== "number") return;
  const before = loadSnapshot();
  const after = {
    day: localDay(),
    streak: reply.streak,
    totalXp: reply.totalXp ?? null,
    todayXp: reply.todayXp ?? null,
    goal: reply.goal ?? null,
    badges: (reply.badges ?? []).map((b) => b.id),
    crowns: reply.crowns ?? null,
    prevCrowns,
  };
  const list = celebrationsFor(before, after);
  saveSnapshot(snapshotAfter(before, after));
  if (list.length) setTimeout(() => window.dispatchEvent(new CustomEvent<Celebration[]>(CELEBRATE_EVENT, { detail: list })), delayMs);
}
