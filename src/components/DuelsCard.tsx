"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { duelStatus, type Duel } from "@/lib/duel";
import { loadDuels } from "@/lib/duelClient";

/** Finished duels listed under the ones still going. */
const RESULTS_SHOWN = 3;

/** Duels to play, duels waiting for a friend, and the latest results. Nothing when there are none. */
export function DuelsCard() {
  const [duels, setDuels] = useState<Duel[]>([]);
  useEffect(() => {
    loadDuels().then((loaded) => setDuels(loaded ?? []));
  }, []);

  const withStatus = duels.map((duel) => ({ duel, status: duelStatus(duel) }));
  const toPlay = withStatus.filter(({ status }) => status === "your-turn");
  const waiting = withStatus.filter(({ status }) => status === "waiting");
  const results = withStatus.filter(({ status }) => status === "won" || status === "lost" || status === "tie").slice(0, RESULTS_SHOWN);
  const rows = [...toPlay, ...waiting, ...results];
  if (rows.length === 0) return null;

  return (
    <section className="card anim-rise mt-4 p-4">
      <h2 className="font-semibold">⚔️ Duels</h2>
      <ul className="mt-2 grid gap-2">
        {rows.map(({ duel, status }) => (
          <li key={duel.id} className="flex min-h-9 items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate font-medium">{duel.friend_name}</span>
            {status === "your-turn" ? (
              <Link href={`/duel/${duel.id}`} className="btn-3d shrink-0 rounded-full bg-terra px-4 py-1.5 font-bold text-white">
                Your turn
              </Link>
            ) : status === "waiting" ? (
              <span className="shrink-0 text-muted">Waiting for them · you {duel.my_score}</span>
            ) : (
              <span className="shrink-0 tabular-nums">
                <b className={status === "won" ? "text-olive" : status === "lost" ? "text-terra" : ""}>
                  {status === "won" ? "Won" : status === "lost" ? "Lost" : "Tie"}
                </b>{" "}
                {duel.my_score}–{duel.their_score}
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
