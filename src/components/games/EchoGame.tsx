"use client";
import { useEffect, useRef, useState } from "react";
import { ECHO_LADDERS } from "@/data/echo";
import { MicFeedback } from "@/components/MicFeedback";
import { PASS_SCORE, scoreAttempt } from "@/lib/score";
import { speak, useSpeechInput } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import type { GameApi } from "./GameShell";

const SENTENCES = 3;
const LIVES = 3;
const NEXT_STEP_MS = 900;
/** Points per word repeated from hearing alone; a third with the text showing. */
const POINTS_PER_WORD = 5;
const SLOW_RATE = 0.6;

/** One sentence from the easy, middle and hard part of the list, so every game gets harder. */
function pickSentences() {
  const third = Math.ceil(ECHO_LADDERS.length / SENTENCES);
  return Array.from({ length: SENTENCES }, (_, i) => {
    const group = ECHO_LADDERS.slice(i * third, (i + 1) * third);
    return group[Math.floor(Math.random() * group.length)];
  });
}

/** Echo: Lola says a sentence, you repeat it, and it grows a piece at a time. Three misses and it's over. */
export function EchoGame({ api }: { api: GameApi }) {
  const [sentences] = useState(pickSentences);
  const [at, setAt] = useState({ sentence: 0, step: 0 });
  const [lives, setLives] = useState(LIVES);
  const [showText, setShowText] = useState(false);
  const [plays, setPlays] = useState(1);
  const [typed, setTyped] = useState("");
  const [heard, setHeard] = useState<{ text: string; ok: boolean } | null>(null);
  const { listen, stop, state, error, mode, interim, level } = useSpeechInput();
  const field = useRef<HTMLInputElement>(null);
  const listening = state === "listening";
  const ladder = sentences[at.sentence];
  const phrase = ladder.steps[at.step];
  const moving = heard?.ok === true;

  useEffect(() => {
    speak(phrase);
  }, [phrase]);

  function replay() {
    speak(phrase, plays % 2 === 1 ? SLOW_RATE : undefined);
    setPlays((n) => n + 1);
  }

  function judge(said: string) {
    if (!said.trim() || moving) return;
    const ok = scoreAttempt(phrase, said) >= PASS_SCORE;
    setHeard({ text: said, ok });
    setTyped("");
    if (!ok) {
      sfx.wrong();
      api.miss();
      setShowText(true); // see it, then try again
      setLives(lives - 1);
      if (lives <= 1) setTimeout(api.finish, NEXT_STEP_MS);
      return;
    }
    sfx.correct(api.combo);
    const words = phrase.split(" ").length;
    api.hit(Math.max(1, Math.round((words * POINTS_PER_WORD) / (showText ? 3 : 1))));
    setTimeout(() => {
      if (at.step + 1 < ladder.steps.length) setAt({ ...at, step: at.step + 1 });
      else if (at.sentence + 1 < sentences.length) setAt({ sentence: at.sentence + 1, step: 0 });
      else return api.finish();
      setHeard(null);
      setShowText(false);
      setPlays(1);
    }, NEXT_STEP_MS);
  }

  async function onMic() {
    if (listening) return stop();
    judge(await listen());
  }

  return (
    <div>
      <div className="flex items-center justify-between text-sm font-semibold text-muted">
        <p>
          Sentence {at.sentence + 1} of {sentences.length}
        </p>
        <p aria-label={`${lives} lives left`}>{"❤️".repeat(lives)}{"🤍".repeat(LIVES - lives)}</p>
      </div>
      <div className="mt-2 flex gap-1.5" aria-hidden>
        {ladder.steps.map((step, i) => (
          <span key={step} className={`h-2 flex-1 rounded-full ${i < at.step || (i === at.step && moving) ? "bg-olive" : i === at.step ? "bg-saffron" : "bg-line"}`} />
        ))}
      </div>

      <section key={phrase} className="card anim-card-in mt-3 p-5 text-center">
        <button
          onClick={replay}
          className="btn-3d mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-sky text-3xl text-white"
          aria-label="Hear it again"
        >
          🔊
        </button>
        {showText || moving ? (
          <p className="anim-pop mt-3 text-2xl font-bold leading-tight">{phrase}</p>
        ) : (
          <button onClick={() => setShowText(true)} className="mt-3 text-sm font-semibold text-terra">
            Show the words (fewer points)
          </button>
        )}
        {at.step === ladder.steps.length - 1 && moving && <p className="mt-1 text-sm text-muted">{ladder.en}</p>}
        {heard && (
          <p className={`anim-pop mt-3 font-semibold ${heard.ok ? "text-olive" : "text-terra"}`}>
            {heard.ok ? "✓" : "✗"} &ldquo;{heard.text}&rdquo;
          </p>
        )}
      </section>

      <div className="mt-5 flex flex-col items-center">
        {mode !== "none" && (
          <button
            onClick={onMic}
            disabled={state === "processing" || moving || lives === 0}
            className={`btn-3d flex h-20 w-20 items-center justify-center rounded-full bg-terra text-4xl text-white disabled:opacity-60 ${listening ? "listening" : ""}`}
            aria-label={listening ? "Stop" : "Repeat it"}
          >
            {state === "processing" ? "…" : listening ? "■" : "🎤"}
          </button>
        )}
        <MicFeedback listening={listening} mode={mode} interim={interim} level={level} className="mt-3" />
        {error && <p className="mt-2 text-sm text-terra">{error}</p>}
      </div>

      <form
        className="mt-4 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (lives > 0) judge(typed);
          field.current?.focus();
        }}
      >
        <input
          ref={field}
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder="…or type what you heard"
          aria-label="Type what you heard"
          lang="es"
          autoComplete="off"
          autoCapitalize="off"
          className="min-w-0 flex-1 rounded-full border border-line bg-card px-4 py-3 outline-none focus:border-terra"
        />
        <button disabled={!typed.trim()} className="rounded-full border border-line px-4 font-semibold text-muted disabled:opacity-40">
          Check
        </button>
      </form>
    </div>
  );
}
