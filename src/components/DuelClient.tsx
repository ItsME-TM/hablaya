"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { DUEL_GAME, duelStatus, type Duel } from "@/lib/duel";
import { loadDuels } from "@/lib/duelClient";
import { sendOrQueue } from "@/lib/outbox";
import { DuelGame } from "@/components/games/DuelGame";
import { GameShell } from "@/components/games/GameShell";
import { DrillSkeleton } from "@/components/Skeletons";

const EXIT = { href: "/friends", label: "Friends" };

/** One duel: play your round, then see who won (or that your friend still has to play). */
export function DuelClient({ id }: { id: string }) {
  /** undefined = loading, null = couldn't load or not one of theirs. */
  const [duel, setDuel] = useState<Duel | null | undefined>(undefined);
  /** After playing: the duel as the server has it now, or what went wrong. */
  const [outcome, setOutcome] = useState<Duel | "saving" | "queued" | "failed">("saving");

  useEffect(() => {
    loadDuels().then((duels) => setDuel(duels?.find((d) => d.id === id) ?? null));
  }, [id]);

  const onFinish = useCallback(
    async (score: number) => {
      const { status } = await sendOrQueue("/api/duels", { duel: id, score });
      if (status !== "sent") return setOutcome(status === "queued" ? "queued" : "failed");
      setOutcome((await loadDuels())?.find((d) => d.id === id) ?? "failed");
    },
    [id],
  );

  if (duel === undefined) return <DrillSkeleton />;

  if (duel === null || duelStatus(duel) !== "your-turn") {
    return (
      <div className="card anim-pop mt-10 p-6 text-center">
        <p className="text-5xl">{DUEL_GAME.emoji}</p>
        {duel ? <Result duel={duel} /> : <p className="mt-3 text-muted">This duel couldn&apos;t be opened. Check your connection, or start a new one from Friends.</p>}
        <Link href={EXIT.href} className="btn-3d mt-5 inline-block rounded-full bg-terra px-6 py-2.5 font-semibold text-white">
          Friends
        </Link>
      </div>
    );
  }

  return (
    <>
      <p className="mb-3 text-center text-sm font-semibold text-muted">
        You against {duel.friend_name}
        {duel.they_played && " · they've already played"}
      </p>
      <GameShell
        game={DUEL_GAME}
        exit={EXIT}
        onFinish={onFinish}
        results={
          outcome === "saving" ? (
            <p className="mt-2 text-sm text-muted">Saving your score…</p>
          ) : outcome === "queued" ? (
            <p className="mt-2 text-sm text-muted">You&apos;re offline. Your score is sent when you&apos;re back online.</p>
          ) : outcome === "failed" ? (
            <p className="mt-2 text-sm text-terra">Your score couldn&apos;t be saved. The duel may be over 7 days old.</p>
          ) : (
            <Result duel={outcome} />
          )
        }
      >
        {(api) => <DuelGame seed={duel.seed} lessons={duel.lessons} api={api} />}
      </GameShell>
    </>
  );
}

function Result({ duel }: { duel: Duel }) {
  const status = duelStatus(duel);
  if (status === "waiting") {
    return (
      <p className="mt-3">
        You scored <b>{duel.my_score}</b>. Waiting for {duel.friend_name} to play.
      </p>
    );
  }
  if (status === "expired") return <p className="mt-3 text-muted">This duel ended after 7 days without both of you playing.</p>;
  const title = status === "won" ? "You won! 🏆" : status === "lost" ? `${duel.friend_name} won` : "It's a tie! 🤝";
  return (
    <div className="mt-3">
      <p className="text-xl font-bold">{title}</p>
      <p className="mt-1 text-muted">
        You {duel.my_score} · {duel.friend_name} {duel.their_score}
      </p>
    </div>
  );
}
