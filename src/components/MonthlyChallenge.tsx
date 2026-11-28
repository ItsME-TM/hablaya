"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { localDay } from "@/lib/progress";
import { MONTHLY_GEMS, MONTHLY_XP_GOAL, monthLabel } from "@/lib/rewards";
import { callRewardRpc } from "@/lib/rewardRpc";
import { celebrateNow } from "@/lib/celebrate";

/** "November challenge: earn 1,000 XP" with progress, and a claim button once it's done (claim_monthly_challenge). */
export function MonthlyChallenge({ month, xp, claimed }: { month: string; xp: number; claimed: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const done = xp >= MONTHLY_XP_GOAL;
  const name = monthLabel(month).split(" ")[0];

  async function claim() {
    setBusy(true);
    const result = await callRewardRpc("claim_monthly_challenge", { p_today: localDay() });
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    celebrateNow([
      { kind: "reward", emoji: "🏅", title: `${name} challenge done!`, detail: `${MONTHLY_XP_GOAL.toLocaleString()} XP in one month. A trophy for your profile.`, gems: MONTHLY_GEMS },
    ]);
    router.refresh();
  }

  return (
    <section className="card mt-4 flex items-center gap-4 p-4">
      <span className={`text-4xl ${claimed ? "" : done ? "anim-bob" : "opacity-60 grayscale"}`}>🏅</span>
      <div className="flex-1">
        <p className="font-semibold">{name} challenge</p>
        <p className="text-sm text-muted">
          {claimed
            ? "Done! Trophy on your profile ✓"
            : `Earn ${MONTHLY_XP_GOAL.toLocaleString()} XP this month · 💎 ${MONTHLY_GEMS} + a trophy`}
        </p>
        {!claimed && (
          <>
            <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-line">
              <div
                className="h-full rounded-full bg-saffron transition-all duration-700"
                style={{ width: `${Math.min(100, Math.round((xp / MONTHLY_XP_GOAL) * 100))}%` }}
              />
            </div>
            <p className="mt-1 text-xs tabular-nums text-muted">
              {Math.min(xp, MONTHLY_XP_GOAL).toLocaleString()} / {MONTHLY_XP_GOAL.toLocaleString()} XP
            </p>
          </>
        )}
        {message && <p className="mt-1 text-xs text-terra">{message}</p>}
      </div>
      {done && !claimed && (
        <button onClick={claim} disabled={busy} className="btn-3d shrink-0 rounded-full bg-lavender px-4 py-2 text-sm font-bold text-white disabled:opacity-50">
          {busy ? "…" : "Claim"}
        </button>
      )}
    </section>
  );
}
