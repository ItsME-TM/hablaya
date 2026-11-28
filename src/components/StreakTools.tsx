"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { localDay } from "@/lib/progress";
import {
  STREAK_GOALS,
  STREAK_REPAIR_GEMS,
  repairableStreak,
  streakGoalState,
  type StreakGoal,
  type StreakRepair as Repair,
} from "@/lib/rewards";
import { callRewardRpc, type RewardRow } from "@/lib/rewardRpc";
import { celebrateNow } from "@/lib/celebrate";
import { sfx } from "@/lib/sfx";

/**
 * "Your 12-day streak ended. Repair it for 💎100." Shown only when the streak broke 1–2 days ago (checked
 * against the learner's own day after mount) and the shop is set up. Paid and checked by repair_streak().
 */
export function StreakRepair({ days, freezes, gems, className = "" }: { days: string[]; freezes: number; gems: number | null; className?: string }) {
  const router = useRouter();
  const [repair, setRepair] = useState<Repair | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  // The learner's own day decides (the server only knows UTC), so this is worked out after mount.
  // Keyed on the joined days: callers pass a fresh array each render.
  const daysKey = days.join(",");
  useEffect(() => {
    const list = daysKey ? daysKey.split(",") : [];
    setRepair(repairableStreak(list, localDay(), freezes));
  }, [daysKey, freezes]);

  if (!repair || gems === null) return null;
  const affordable = gems >= STREAK_REPAIR_GEMS;

  async function repairNow() {
    setBusy(true);
    const result = await callRewardRpc<RewardRow & { streak: number | null }>("repair_streak", { p_today: localDay() });
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      sfx.wrong();
      return;
    }
    setRepair(null);
    celebrateNow([{ kind: "streak", streak: result.streak ?? repair!.lost, milestone: false }]);
    router.refresh();
  }

  return (
    <div className={`rounded-2xl border-2 border-saffron/60 bg-saffron/10 p-4 ${className}`}>
      <p className="font-semibold">😢 Your {repair.lost}-day streak ended</p>
      <p className="mt-1 text-sm text-muted">
        You missed {repair.missedDays === 1 ? "a day" : "2 days"}. Repair it and keep every day you earned.
      </p>
      <button
        onClick={repairNow}
        disabled={busy || !affordable}
        className="btn-3d mt-3 w-full rounded-2xl bg-saffron py-2.5 font-bold text-ink disabled:opacity-50"
      >
        {busy ? "…" : `🔧 Repair for 💎 ${STREAK_REPAIR_GEMS}`}
      </button>
      <p className="mt-1 text-center text-xs text-muted">
        {message ?? (affordable ? `You have 💎 ${gems}.` : `You have 💎 ${gems}. Finish lessons and quests to earn more.`)}
      </p>
    </div>
  );
}

/**
 * Streak goal: commit to 7 / 14 / 30 more days for gems (set_streak_goal / claim_streak_goal check it).
 * Shows the choice, the progress, the claim button, or a "missed it" note.
 */
export function StreakGoalPanel({ goal, streak }: { goal: StreakGoal | null; streak: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const state = streakGoalState(goal, streak);

  async function setGoal(days: number) {
    setBusy(true);
    const result = await callRewardRpc("set_streak_goal", { p_days: days, p_today: localDay() });
    setBusy(false);
    setMessage(result.ok ? null : result.message);
    if (result.ok) {
      sfx.tap();
      router.refresh();
    }
  }

  async function claim() {
    setBusy(true);
    const result = await callRewardRpc("claim_streak_goal", { p_today: localDay() });
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    celebrateNow([{ kind: "reward", emoji: "🎯", title: "Streak goal reached!", detail: `${goal!.days} days in a row, as promised.`, gems: goal!.reward }]);
    router.refresh();
  }

  return (
    <section className="mt-4 rounded-2xl border border-line p-3">
      <p className="font-semibold">🎯 Streak goal</p>

      {state === "active" && goal && (
        <>
          <div className="mt-2 flex justify-between text-sm">
            <span>
              {streak - goal.start_streak} / {goal.days} days
            </span>
            <span className="text-muted">💎 {goal.reward} at {goal.target} days</span>
          </div>
          <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-lavender transition-all duration-700"
              style={{ width: `${Math.round(((streak - goal.start_streak) / goal.days) * 100)}%` }}
            />
          </div>
        </>
      )}

      {state === "reached" && goal && (
        <button onClick={claim} disabled={busy} className="btn-3d anim-pop mt-2 w-full rounded-2xl bg-lavender py-2.5 font-bold text-white disabled:opacity-50">
          {busy ? "…" : `🎉 Claim 💎 ${goal.reward}`}
        </button>
      )}

      {(state === "none" || state === "failed" || state === "claimed") && (
        <>
          <p className="mt-1 text-sm text-muted">
            {state === "failed"
              ? "The streak broke before the goal. Set a new one?"
              : state === "claimed"
                ? "Goal done ✓ Up for another?"
                : "Promise yourself a run of days and earn gems for keeping it."}
          </p>
          <div className="mt-2 grid grid-cols-3 gap-2">
            {STREAK_GOALS.map((g) => (
              <button
                key={g.days}
                onClick={() => setGoal(g.days)}
                disabled={busy}
                className="btn-3d rounded-2xl border-2 border-line bg-card px-2 py-2 text-sm disabled:opacity-50"
              >
                <span className="block font-bold">{g.days} days</span>
                <span className="text-xs text-lavender">💎 {g.gems}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {message && <p className="mt-2 text-xs text-terra">{message}</p>}
    </section>
  );
}
