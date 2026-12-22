"use client";
import { useEffect, useRef, useState } from "react";
import { QUEST_SCENES, type QuestScene } from "@/data/quests";
import { shuffle } from "@/lib/exercises";
import { speak } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

const FIRST_TRY_POINTS = 20;
const RETRY_POINTS = 5;
const NEXT_STEP_MS = 1600;

/** Conversation Quest: pick a scene, then choose the reply that fits, all the way to the end. */
export function QuestGame({ api }: { api: GameApi }) {
  const [scene, setScene] = useState<QuestScene | null>(null);
  if (scene) return <Scene scene={scene} api={api} />;
  return (
    <div>
      <h2 className="text-center text-lg font-bold">Where to?</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {QUEST_SCENES.map((option) => (
          <li key={option.id}>
            <button onClick={() => setScene(option)} className="card btn-3d flex w-full items-center gap-4 p-4 text-left">
              <span className="text-4xl">{option.emoji}</span>
              <span className="font-semibold">{option.title}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

type Said = { es: string; en: string; mine: boolean };

function Scene({ scene, api }: { scene: QuestScene; api: GameApi }) {
  const [index, setIndex] = useState(0);
  const step = scene.steps[index];
  const [replies, setReplies] = useState(() => shuffle(step.replies));
  const [talk, setTalk] = useState<Said[]>([{ es: step.es, en: step.en, mine: false }]);
  const [wrong, setWrong] = useState<string[]>([]);
  const [answered, setAnswered] = useState(false);
  const [english, setEnglish] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    speak(step.es);
  }, [step]);
  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [talk.length, wrong.length]);

  function choose(es: string) {
    if (answered || wrong.includes(es)) return;
    const right = step.replies[0];
    if (es !== right.es) {
      setWrong((w) => [...w, es]);
      sfx.wrong();
      api.miss();
      return;
    }
    setAnswered(true);
    sfx.correct(api.combo);
    api.hit(wrong.length ? RETRY_POINTS : FIRST_TRY_POINTS);
    setTalk((t) => [...t, { ...right, mine: true }]);
    speak(right.es);
    setTimeout(() => {
      const next = scene.steps[index + 1];
      if (!next) return api.finish();
      setIndex(index + 1);
      setReplies(shuffle(next.replies));
      setTalk((t) => [...t, { es: next.es, en: next.en, mine: false }]);
      setWrong([]);
      setAnswered(false);
    }, NEXT_STEP_MS);
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= replies.length) choose(replies[n - 1].es);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div>
      <div className="flex items-center justify-between text-sm font-semibold text-muted">
        <p>
          {scene.emoji} {scene.title} · {index + 1}/{scene.steps.length}
        </p>
        <button onClick={() => setEnglish((on) => !on)} aria-pressed={english} className="px-2 py-1 text-terra">
          {english ? "Hide EN" : "EN"}
        </button>
      </div>

      {/* Only the last few lines, so the replies stay on screen on a small phone. */}
      <ol className="mt-3 grid gap-2">
        {talk.slice(-3).map((line) => (
          <li key={line.es} className={`flex ${line.mine ? "justify-end" : ""}`}>
            <button
              onClick={() => speak(line.es)}
              className={`anim-card-in max-w-[85%] rounded-2xl border px-4 py-2.5 text-left ${line.mine ? "border-olive/40 bg-olive/15" : "border-line bg-card"}`}
            >
              <span className="block text-xs font-semibold text-muted">{line.mine ? "You" : scene.who}</span>
              {line.es} 🔊
              {english && <span className="block text-sm text-muted">{line.en}</span>}
            </button>
          </li>
        ))}
      </ol>

      {wrong.length > 0 && !answered && (
        <p key={wrong.length} className="anim-pop mt-3 rounded-2xl bg-saffron/20 px-4 py-2.5 text-sm">
          💡 {step.why}
        </p>
      )}

      <ul className="mt-4 grid gap-2.5">
        {replies.map((reply, i) => {
          const missed = wrong.includes(reply.es);
          const right = answered && reply.es === step.replies[0].es;
          return (
            <li key={reply.es}>
              <button
                onClick={() => choose(reply.es)}
                disabled={answered || missed}
                className={`btn-3d flex w-full items-center gap-3 rounded-2xl border-2 bg-card p-3.5 text-left font-semibold ${
                  right ? "border-olive bg-olive/15" : missed ? "anim-shake border-terra opacity-60" : "border-line"
                }`}
              >
                <span className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-line text-sm text-muted md:flex">{i + 1}</span>
                <span>
                  {reply.es}
                  {(english || missed) && <span className="block text-sm font-normal text-muted">{reply.en}</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div ref={bottom} />
    </div>
  );
}
