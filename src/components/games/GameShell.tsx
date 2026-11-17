"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FinishLink } from "@/components/FinishLink";
import { MEMORY_GAMES, comboMultiplier, type GameAnswer, type GameInfo, type GameItem } from "@/lib/games";
import { sendOrQueue } from "@/lib/outbox";
import { localDay } from "@/lib/progress";
import { sfx } from "@/lib/sfx";
import { haptic } from "@/lib/haptics";
import { celebrateFinish } from "@/lib/celebrate";
import { Lola } from "@/components/Lola";

/** What a game can do while it's being played. */
export type GameApi = {
  /** Right answer: adds `base` × the combo multiplier and grows the streak. */
  hit: (base?: number) => number;
  /** Wrong answer: resets the streak and (in timed games) takes `penaltySeconds` off the clock. */
  miss: (penaltySeconds?: number) => void;
  /** Records how the learner did on a phrase, for word memory (sent when the game ends). */
  answer: (item: GameItem, ok: boolean, helped?: boolean) => void;
  /** Adds points without touching the streak (end-of-game bonus). */
  bonus: (points: number) => void;
  /** Ends the game now (for games that run out of rounds). */
  finish: () => void;
  /** Seconds since the game started. */
  elapsed: () => number;
  combo: number;
};

const bestKey = (id: string) => `hablaya-best-${id}`;

export function readBest(id: string): number {
  try {
    return Number(localStorage.getItem(bestKey(id))) || 0;
  } catch {
    return 0;
  }
}

/**
 * Frame shared by every game: start screen, score / combo / timer bar while playing, and a results
 * screen with the best score (saved on this device) and +XP. Hides the tab bar while playing.
 */
export function GameShell({ game, wordCount, children }: { game: GameInfo; wordCount: number; children: (api: GameApi) => ReactNode }) {
  const [phase, setPhase] = useState<"ready" | "playing" | "over">("ready");
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [right, setRight] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [timeLeft, setTimeLeft] = useState(game.seconds ?? 0);
  const [best, setBest] = useState(0);
  const [newBest, setNewBest] = useState(false);
  const [xp, setXp] = useState<number | null>(null);
  const [run, setRun] = useState(0); // remounts the game for "Play again"
  const [pop, setPop] = useState<{ key: number; text: string } | null>(null);
  const startedAt = useRef(0);
  const endsAt = useRef(0);
  const scoreRef = useRef(0);
  const comboRef = useRef(0);
  const phaseRef = useRef<"ready" | "playing" | "over">("ready");
  /** Last countdown second that ticked (haptics in the final seconds). */
  const lastTick = useRef(0);
  const router = useRouter();
  /** The finish save in flight, so leaving waits for it and shows up-to-date pages. */
  const finishSaved = useRef<Promise<unknown> | null>(null);
  /** This run's answers per phrase, sent at the end so games also update word memory. */
  const answers = useRef<GameAnswer[]>([]);

  useEffect(() => setBest(readBest(game.id)), [game.id]);

  // Focus mode while playing, like lessons.
  useEffect(() => {
    if (phase !== "playing") return;
    document.body.classList.add("drilling");
    return () => document.body.classList.remove("drilling");
  }, [phase]);

  const finish = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    phaseRef.current = "over";
    {
      const final = scoreRef.current;
      const prev = readBest(game.id);
      const isBest = final > prev && (prev > 0 || final > 0);
      if (final > prev) {
        try {
          localStorage.setItem(bestKey(game.id), String(final));
        } catch {}
        setNewBest(prev > 0 || final > 0);
        setBest(final);
      }
      sfx.complete();
      // Time's up gets its own buzz before the finish roll; a new best score ends with its own pattern.
      const timedOut = !!game.seconds && endsAt.current <= Date.now();
      if (timedOut) {
        haptic("timeUp");
        setTimeout(() => haptic(isBest ? "best" : "complete"), 400);
      } else if (isBest) setTimeout(() => haptic("best"), 600);
      // What the learner got right and wrong updates word memory (queued on the device when offline).
      const played = answers.current;
      answers.current = [];
      const memorySaved =
        played.length && MEMORY_GAMES.includes(game.id)
          ? sendOrQueue("/api/game-answers", { game: game.id, answers: played })
          : Promise.resolve();
      // A finished game counts as practice for the day: +XP and streak.
      const progressSaved = fetch("/api/progress", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "game",
          slug: game.id,
          seconds: Math.round((Date.now() - startedAt.current) / 1000),
          day: localDay(),
          hour: new Date().getHours(),
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          setXp(typeof d?.xp === "number" ? d.xp : 0);
          celebrateFinish(d, null, 1800); // after the results screen has had its moment
        })
        .catch(() => setXp(0));
      // Home (XP, streak, quests) and Review are in the client cache: refresh once both saves are done.
      finishSaved.current = Promise.allSettled([progressSaved, memorySaved]).then(() => router.refresh());
    }
    setPhase("over");
  }, [game.id, game.seconds, router]);

  // Countdown for timed games.
  useEffect(() => {
    if (phase !== "playing" || !game.seconds) return;
    const id = setInterval(() => {
      const left = Math.max(0, (endsAt.current - Date.now()) / 1000);
      setTimeLeft(left);
      const sec = Math.ceil(left);
      if (sec > 0 && sec <= 5 && sec !== lastTick.current) {
        lastTick.current = sec;
        haptic("tick");
      }
      if (left <= 0) finish();
    }, 100);
    return () => clearInterval(id);
  }, [phase, game.seconds, finish]);

  function start() {
    answers.current = [];
    lastTick.current = 0;
    scoreRef.current = 0;
    comboRef.current = 0;
    setScore(0);
    setCombo(0);
    setBestCombo(0);
    setRight(0);
    setWrong(0);
    setNewBest(false);
    setXp(null);
    setRun((r) => r + 1);
    startedAt.current = Date.now();
    endsAt.current = Date.now() + (game.seconds ?? 0) * 1000;
    setTimeLeft(game.seconds ?? 0);
    phaseRef.current = "playing";
    setPhase("playing");
    sfx.tap();
  }

  const api = useMemo<GameApi>(
    () => ({
      hit(base = 10) {
        const points = base * comboMultiplier(comboRef.current);
        comboRef.current += 1;
        // Every 3 in a row (when the multiplier goes up): a combo pattern after the "correct" one.
        if (comboRef.current % 3 === 0) setTimeout(() => haptic("combo"), 180);
        scoreRef.current += points;
        setScore(scoreRef.current);
        setCombo(comboRef.current);
        setBestCombo((b) => Math.max(b, comboRef.current));
        setRight((n) => n + 1);
        setPop({ key: Date.now(), text: `+${points}` });
        return points;
      },
      miss(penaltySeconds = 0) {
        comboRef.current = 0;
        setCombo(0);
        setWrong((n) => n + 1);
        if (penaltySeconds && game.seconds) {
          endsAt.current -= penaltySeconds * 1000;
          setPop({ key: Date.now(), text: `−${penaltySeconds}s` });
        }
      },
      answer(item, ok, helped) {
        answers.current.push({ es: item.es, ok, helped: !!helped });
      },
      bonus(points) {
        scoreRef.current += points;
        setScore(scoreRef.current);
      },
      finish,
      elapsed: () => Math.round((Date.now() - startedAt.current) / 1000),
      combo,
    }),
    [combo, finish, game.seconds],
  );

  // Enter / Space starts (or restarts) the game on desktop.
  useEffect(() => {
    if (phase === "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        start();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // start() only reads refs and setters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  if (phase === "ready") {
    return (
      <div className="anim-pop">
        <Link href="/games" className="text-sm text-muted">
          ← All games
        </Link>
        <section className="card mt-4 overflow-hidden">
          <div className="flex items-center gap-4 p-6 text-white" style={{ background: game.color }}>
            <span className="text-6xl">{game.emoji}</span>
            <div>
              <h1 className="text-2xl font-bold">{game.title}</h1>
              <p className="text-sm opacity-90">{game.skill} · {game.seconds ? `${game.seconds} seconds` : "no timer"}</p>
            </div>
          </div>
          <div className="p-6">
            <p>{game.howTo}</p>
            <p className="mt-3 hidden text-sm text-muted md:block">⌨️ {game.keys} · Enter to start</p>
            <div className="mt-5 flex items-center justify-between gap-3">
              <p className="text-sm text-muted">
                {best > 0 ? (
                  <>
                    🏆 Best: <span className="font-bold text-ink">{best}</span>
                  </>
                ) : (
                  "No best score yet"
                )}
                <span className="ml-2">· {wordCount} phrases</span>
              </p>
              <button onClick={start} className="btn-3d rounded-full bg-terra px-8 py-3 text-lg font-bold text-white">
                Play
              </button>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (phase === "over") {
    const total = right + wrong;
    return (
      <div className="anim-pop card mt-6 p-6 text-center">
        <Lola mood={newBest ? "shocked" : score > 0 ? "proud" : "smug"} size={96} className="mx-auto" />
        <p className="mt-2 text-sm font-semibold uppercase tracking-wide text-muted">
          {game.emoji} {game.title}
        </p>
        <p className="mt-1 text-5xl font-bold">{score}</p>
        {newBest ? (
          <p className="anim-pop mt-2 inline-block rounded-full bg-saffron/30 px-4 py-1 font-bold">🏆 New best score!</p>
        ) : (
          <p className="mt-2 text-sm text-muted">Best: {best}</p>
        )}
        <ul className="mt-5 grid grid-cols-3 gap-3 text-sm">
          <li className="rounded-2xl bg-line/60 p-3">
            <p className="text-xl font-bold">{total ? Math.round((right / total) * 100) : 0}%</p>
            <p className="text-muted">accuracy</p>
          </li>
          <li className="rounded-2xl bg-line/60 p-3">
            <p className="text-xl font-bold">🔥 {bestCombo}</p>
            <p className="text-muted">best streak</p>
          </li>
          <li className="rounded-2xl bg-line/60 p-3">
            <p className="text-xl font-bold">{xp === null ? "…" : `+${xp}`}</p>
            <p className="text-muted">XP</p>
          </li>
        </ul>
        <div className="mt-6 flex justify-center gap-3">
          <FinishLink
            href="/games"
            waitFor={() => finishSaved.current}
            className="btn-3d rounded-full border border-line bg-card px-5 py-2.5 font-semibold"
          >
            All games
          </FinishLink>
          <button onClick={start} className="btn-3d rounded-full bg-terra px-6 py-2.5 font-semibold text-white">
            Play again
          </button>
        </div>
        <p className="mt-3 hidden text-xs text-muted md:block">Enter to play again</p>
      </div>
    );
  }

  const pct = game.seconds ? (timeLeft / game.seconds) * 100 : 0;
  const mult = comboMultiplier(combo);
  return (
    <div>
      <header className="flex items-center gap-3">
        <button onClick={finish} className="text-2xl leading-none text-muted" aria-label="End game">
          ✕
        </button>
        {game.seconds ? (
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-line">
            <div
              className={`h-full rounded-full transition-[width] duration-100 ${timeLeft < 10 ? "bg-terra" : "bg-olive"}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        ) : (
          <p className="flex-1 text-sm font-semibold text-muted">
            {game.emoji} {game.title}
          </p>
        )}
        {game.seconds ? <span className={`w-9 text-right font-bold tabular-nums ${timeLeft < 10 ? "text-terra" : ""}`}>{Math.ceil(timeLeft)}</span> : null}
      </header>
      <div className="relative mt-3 flex items-center justify-between">
        <p className="text-2xl font-bold tabular-nums">{score}</p>
        {pop && (
          <span key={pop.key} className="anim-float-up absolute left-14 top-0 font-bold text-olive">
            {pop.text}
          </span>
        )}
        <p className={`rounded-full px-3 py-1 text-sm font-bold ${combo >= 3 ? "bg-saffron/30" : "bg-line/60 text-muted"}`}>
          🔥 {combo}
          {mult > 1 && <span className="ml-1 text-terra">{mult}×</span>}
        </p>
      </div>
      <div key={run} className="mt-4">
        {children(api)}
      </div>
    </div>
  );
}
