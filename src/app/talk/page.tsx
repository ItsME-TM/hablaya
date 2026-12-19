"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SCENARIOS, SCENARIO_GROUPS, TUTOR } from "@/data/lessons";
import { speak, speakQueued, stopSpeaking, unlockSpeech, useSpeechInput } from "@/lib/speech";
import { haptic } from "@/lib/haptics";
import { localDay } from "@/lib/progress";
import { looksLikeJson, parseTagged, takeSentences, type TalkReply } from "@/lib/talkFormat";
import { TALK_LEVEL_NAMES, recentPerformance, type TalkLevel } from "@/lib/talkLevel";
import { clearTalk, loadTalk, saveTalk, type SavedTalk } from "@/lib/talkResume";
import { Lola } from "@/components/Lola";
import { MicFeedback } from "@/components/MicFeedback";
import { SwapIcon, SwapText, useDissolve } from "@/components/Motion";
import { MissionCard } from "@/components/MissionCard";
import { MISSIONS, missionFor } from "@/data/missions";
import { sfx } from "@/lib/sfx";

type Turn = { role: "user" | "assistant"; content: string; en?: string; correction?: string | null; streaming?: boolean };
type StreamEvent =
  | { t: "d"; v: string }
  | { t: "reset" }
  | ({ t: "done"; level?: TalkLevel } & TalkReply)
  | { t: "error"; error: string };

/** Said while the AI is still thinking in Talking mode, so the silence never feels dead. */
const FILLERS = ["Mmm…", "A ver…", "Bueno…", "Déjame pensar…"];
const FILLER_AFTER_MS = 1500;

export default function TalkPage() {
  const router = useRouter();
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [typed, setTyped] = useState("");
  const { dissolve, node: dissolving } = useDissolve();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showEn, setShowEn] = useState(false);
  /** Lola's bubbles the learner tapped to see the English translation of. */
  const [openEn, setOpenEn] = useState<Set<number>>(() => new Set());
  const toggleEn = (i: number) =>
    setOpenEn((prev) => {
      const next = new Set(prev);
      if (!next.delete(i)) next.add(i);
      return next;
    });
  const [talkLevel, setTalkLevel] = useState<TalkLevel | null>(null);
  /** Mission goals reached so far (1-based). Lola reports them cumulatively; once ticked, a goal stays ticked. */
  const [goals, setGoals] = useState<number[]>([]);
  const goalsRef = useRef<number[]>([]);
  const [missionDone, setMissionDone] = useState(false);
  function setGoalsBoth(next: number[]) {
    goalsRef.current = next;
    setGoals(next);
  }
  // Talking mode: hands-free loop. Tutor speaks, then the mic opens by itself.
  const [talkMode, setTalkMode] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const talkModeRef = useRef(false);
  const conversationId = useRef<string>("");
  const bottom = useRef<HTMLDivElement>(null);
  const { listen, stop, state, error: micError, mode, interim, level } = useSpeechInput();

  /** A conversation left mid-way on this device (refresh, dropped connection), offered on the picker. */
  const [resume, setResume] = useState<SavedTalk | null>(null);
  useEffect(() => setResume(loadTalk()), []);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns, busy]);

  /** One hands-free turn: listen, then send. Silence pauses the loop until the mic is tapped. */
  async function listenAndSend(history: Turn[], scenario: string) {
    setPaused(false);
    const text = await listen();
    if (!talkModeRef.current) return;
    if (text) send(text, history, scenario);
    else setPaused(true);
  }

  function setTalking(on: boolean) {
    if (on) unlockSpeech();
    talkModeRef.current = on;
    setTalkMode(on);
    setPaused(false);
    if (on && scenarioId && !busy && !speaking && state !== "listening") listenAndSend(turns, scenarioId);
    if (!on) {
      stop();
      stopSpeaking();
    }
  }

  function end() {
    setTalking(false);
    clearTalk();
    conversationId.current = "";
    setScenarioId(null);
    setSpeaking(false);
    router.refresh(); // Talk earns XP: refresh cached Home
  }

  /**
   * Sends the learner's turn and streams Lola's reply: the text appears as it's written,
   * and each finished sentence is queued for speaking right away.
   */
  async function send(text: string, history: Turn[], scenario: string) {
    const nextTurns = text ? [...history, { role: "user" as const, content: text }] : history;
    const conv = conversationId.current;
    const stillHere = () => conversationId.current === conv;
    setTurns(nextTurns);
    setBusy(true);
    setError(null);

    let gotText = false;
    let spokeAnything = false;
    let lastSpoken: Promise<void> = Promise.resolve();
    const say = (s: string) => {
      spokeAnything = true;
      setSpeaking(true);
      lastSpoken = speakQueued(s);
    };
    const filler = talkModeRef.current
      ? setTimeout(() => !gotText && stillHere() && say(FILLERS[Math.floor(Math.random() * FILLERS.length)]), FILLER_AFTER_MS)
      : null;

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId: conv,
          scenarioId: scenario,
          day: localDay(),
          // How the last few answers went, so Lola can make it easier or harder.
          ...recentPerformance(nextTurns),
          // The opening message asks the tutor to start the scene.
          messages: nextTurns.length
            ? nextTurns.map(({ role, content }) => ({ role, content }))
            : [{ role: "user", content: "(Start the conversation with a greeting.)" }],
        }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Something went wrong");
      }

      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let full = "";
      let spokenUpTo = 0;
      let final: TalkReply | null = null;

      read: for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        if (!stillHere()) {
          reader.cancel().catch(() => {});
          stopSpeaking();
          return;
        }
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const event = JSON.parse(line) as StreamEvent;
          if (event.t === "error") throw new Error(event.error);
          if (event.t === "reset") {
            // The server's stream broke; a complete reply follows. Drop the half-written one.
            full = "";
            spokenUpTo = 0;
            gotText = false;
            setTurns(nextTurns);
            continue;
          }
          if (event.t === "done") {
            final = { reply_es: event.reply_es, reply_en: event.reply_en, correction: event.correction };
            if (event.level) setTalkLevel(event.level);
            const mission = missionFor(scenario);
            if (mission && event.goals?.length) {
              const merged = [...new Set([...goalsRef.current, ...event.goals])].sort((a, b) => a - b);
              if (merged.length > goalsRef.current.length) {
                const complete = merged.length >= mission.length;
                if (complete) {
                  setMissionDone(true);
                  sfx.complete();
                  setTimeout(() => haptic("best"), 300);
                } else setTimeout(() => haptic("combo"), 300);
                setGoalsBoth(merged);
              }
            }
            // The server is only saving now: don't wait for it. Read out the rest in the background
            // (cancelling would close the request before the save is done).
            void (async () => {
              try {
                while (!(await reader.read()).done);
              } catch {}
            })();
            break read;
          }
          full += event.v;
          if (looksLikeJson(full)) continue; // model ignored the format: wait for the final reply
          const partial = parseTagged(full);
          if (!partial.es) continue;
          if (!gotText) haptic("message"); // Lola starts answering
          gotText = true;
          setTurns([...nextTurns, { role: "assistant", content: partial.es, streaming: true }]);
          const { sentences, next } = takeSentences(partial.es, spokenUpTo, partial.esDone);
          spokenUpTo = next;
          sentences.forEach(say);
        }
      }

      if (!final) throw new Error("Lola lost her train of thought. Try again.");
      if (!stillHere()) return;
      // Speak whatever wasn't spoken while streaming (or everything, if nothing streamed).
      const rest = takeSentences(final.reply_es, spokenUpTo <= final.reply_es.length && gotText ? spokenUpTo : 0, true);
      rest.sentences.forEach(say);
      if (final.correction) setTimeout(() => haptic("nudge"), gotText ? 0 : 400); // she fixed something
      if (!gotText) haptic("message");

      const finalTurns: Turn[] = [...nextTurns, { role: "assistant", content: final.reply_es, en: final.reply_en, correction: final.correction }];
      setTurns(finalTurns);
      saveTalk({ conversationId: conv, scenarioId: scenario, turns: finalTurns, goals: goalsRef.current });
      setBusy(false);

      if (spokeAnything) await lastSpoken;
      setSpeaking(false);
      if (talkModeRef.current && stillHere()) listenAndSend(finalTurns, scenario);
    } catch (err) {
      haptic("error");
      setError(err instanceof Error ? err.message : "Something went wrong");
      setTurns(nextTurns);
      setSpeaking(false);
    } finally {
      if (filler) clearTimeout(filler);
      setBusy(false);
    }
  }

  /** Picks up the saved conversation where it stopped (no AI request until the learner answers). */
  function continueTalk(saved: SavedTalk) {
    unlockSpeech();
    setOpenEn(new Set());
    conversationId.current = saved.conversationId;
    setScenarioId(saved.scenarioId);
    setTurns(saved.turns);
    setGoalsBoth(saved.goals ?? []);
    setMissionDone(false);
    setTalkLevel(null);
    setError(null);
    setResume(null);
  }

  function start(id: string) {
    // Called from the tap, so the opening line (which arrives after a network wait) is allowed to play.
    unlockSpeech();
    setOpenEn(new Set());
    clearTalk();
    setResume(null);
    conversationId.current = crypto.randomUUID();
    setScenarioId(id);
    setTurns([]);
    setGoalsBoth([]);
    setMissionDone(false);
    setTalkLevel(null);
    send("", [], id);
  }

  async function onMic() {
    unlockSpeech();
    if (state === "listening") return stop();
    if (!scenarioId) return;
    if (talkMode) return listenAndSend(turns, scenarioId);
    const text = await listen();
    if (text) send(text, turns, scenarioId);
  }

  if (!scenarioId) {
    const resumeScene = resume && SCENARIOS.find((s) => s.id === resume.scenarioId);
    return (
      <div>
        <h1 className="text-2xl font-bold">Talk</h1>
        <p className="text-sm text-muted">
          Pick a situation. {TUTOR.name} speaks simple Spanish, teases your mistakes a little, and is sure you&apos;ll get
          there.
        </p>
        <div className="card mt-4 flex items-center gap-3 p-4">
          <Lola mood="smug" size={56} />
          <p className="text-sm">&ldquo;Pick a scene. I promise to only laugh a little.&rdquo;</p>
        </div>
        <Link href="/talk/call" className="card mt-4 flex items-center gap-3 p-4">
          <span className="text-2xl" aria-hidden>
            📞
          </span>
          <span className="flex-1">
            <span className="block text-sm font-semibold">Live call (test)</span>
            <span className="block text-xs text-muted">Talk with {TUTOR.name} in real time, no buttons between turns.</span>
          </span>
          <span className="text-muted" aria-hidden>
            →
          </span>
        </Link>
        {resumeScene && resume && (
          <div className="card mt-4 flex items-center gap-3 p-4">
            <span className="text-2xl" aria-hidden>
              {resumeScene.emoji}
            </span>
            <button onClick={() => continueTalk(resume)} className="flex-1 text-left">
              <span className="block text-xs font-bold uppercase tracking-wide text-muted">Continue</span>
              <span className="text-sm font-semibold">{resumeScene.title}</span>
            </button>
            <button
              onClick={() => {
                clearTalk();
                setResume(null);
              }}
              className="rounded-full border border-line px-3 py-1 text-sm font-semibold"
              aria-label="Forget this conversation"
            >
              ✕
            </button>
          </div>
        )}
        {SCENARIO_GROUPS.map((group) => (
          <section key={group} className="mt-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted">{group}</h2>
            <ul className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-3">
              {SCENARIOS.filter((s) => s.group === group).map((s) => (
                <li key={s.id}>
                  <button onClick={() => start(s.id)} className="card flex h-full w-full flex-col gap-1 p-4 text-left">
                    <span className="text-2xl" aria-hidden>
                      {s.emoji}
                    </span>
                    <span className="text-sm font-semibold leading-snug">{s.title}</span>
                    {MISSIONS[s.id] && (
                      <span className="mt-auto self-start rounded-full bg-lavender/15 px-2 py-0.5 text-xs font-semibold text-lavender">
                        🎯 Mission · {MISSIONS[s.id].length} goals
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="mt-4 text-xs text-muted">Uses the free AI quota, so each reply counts toward the daily limit.</p>
      </div>
    );
  }

  const scenario = SCENARIOS.find((s) => s.id === scenarioId)!;
  const listening = state === "listening";
  const streamingNow = turns[turns.length - 1]?.streaming === true;

  return (
    <div className="flex flex-col">
      <header className="flex items-center justify-between">
        <button onClick={end} className="text-muted">
          ← End
        </button>
        <div className="text-center">
          <p className="font-semibold">
            {scenario.emoji} {scenario.title}
          </p>
          {talkLevel && (
            <p className="text-xs text-muted">
              Level {talkLevel} · {TALK_LEVEL_NAMES[talkLevel]}
            </p>
          )}
        </div>
        <button onClick={() => setShowEn((v) => !v)} className="text-sm text-terra">
          {showEn ? "Hide EN" : "Show EN"}
        </button>
      </header>

      {missionFor(scenarioId) && (
        <MissionCard goals={missionFor(scenarioId)!} done={goals} celebrate={missionDone} onCelebrated={() => setMissionDone(false)} />
      )}

      {mode !== "none" && (
        <button
          onClick={() => setTalking(!talkMode)}
          className={`mt-3 rounded-full px-4 py-2 text-sm font-semibold ${talkMode ? "bg-terra text-white" : "border border-line"}`}
        >
          {talkMode ? "🎧 Talking mode on: tap to switch off" : "🎧 Talking mode (hands-free)"}
        </button>
      )}
      {talkMode && (
        <p className="mt-2 text-center text-sm text-muted">
          <SwapText
            text={
              speaking
                ? `${TUTOR.name} is talking…`
                : busy
                  ? `${TUTOR.name} is thinking of something clever…`
                  : state === "listening"
                    ? "Listening… just speak"
                    : state === "processing"
                      ? "Checking what you said…"
                      : paused
                        ? "Didn't catch that. Tap 🎤 to keep going."
                        : ""
            }
            className={busy || state === "processing" ? "shimmer-text" : ""}
          />
        </p>
      )}

      <div className="mt-4 flex flex-col gap-3">
        {turns.map((t, i) => (
          <div
            key={i}
            className={`anim-card-in flex items-end gap-2 ${t.role === "user" ? "self-end max-w-[85%]" : "self-start max-w-[90%]"}`}
          >
            {t.role === "assistant" && (
              <Lola mood={speaking && i === turns.length - 1 ? "happy" : "smug"} size={34} className="mb-1 shrink-0" />
            )}
            <div>
              <div className="flex items-end gap-1.5">
                <div
                  className={`rounded-2xl px-4 py-2.5 ${t.role === "user" ? "bg-terra text-white" : "card"} ${t.role === "assistant" && t.en ? "cursor-pointer" : ""}`}
                  onClick={() => t.role === "assistant" && !t.streaming && toggleEn(i)}
                  title={t.role === "assistant" && t.en ? "Tap for the English" : undefined}
                >
                  {t.content}
                  {t.streaming && <span className="ml-0.5 inline-block w-2 animate-pulse">▍</span>}
                  {t.role === "assistant" && (showEn || openEn.has(i)) && t.en && (
                    <p className="anim-card-in mt-1 text-sm text-muted">{t.en}</p>
                  )}
                </div>
                {t.role === "assistant" && !t.streaming && (
                  <button
                    onClick={() => {
                      unlockSpeech();
                      speak(t.content);
                    }}
                    className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line bg-card text-sm"
                    aria-label="Hear it again"
                  >
                    🔊
                  </button>
                )}
              </div>
              {t.correction && <p className="anim-card-in mt-1 rounded-xl bg-saffron/20 px-3 py-1.5 text-sm">💡 {t.correction}</p>}
            </div>
          </div>
        ))}
        {busy && !streamingNow && (
          <div className="flex items-end gap-2 self-start">
            <Lola mood="thinking" size={34} className="mb-1 shrink-0" />
            <div className="card flex gap-1 px-4 py-3.5" aria-label={`${TUTOR.name} is typing`}>
              <span className="typing-dot" />
              <span className="typing-dot" style={{ animationDelay: "0.15s" }} />
              <span className="typing-dot" style={{ animationDelay: "0.3s" }} />
            </div>
          </div>
        )}
        {listening && (
          <div className="self-end">
            <MicFeedback listening={listening} mode={mode} interim={interim} level={level} />
          </div>
        )}
        {error && (
          <div className="flex items-center gap-3 text-sm">
            <p className="text-terra">{error}</p>
            {!busy && (
              <button onClick={() => send("", turns, scenarioId)} className="rounded-full border border-line px-3 py-1 font-semibold">
                Try again
              </button>
            )}
          </div>
        )}
        <div ref={bottom} />
      </div>

      <div className="sticky bottom-20 mt-6 flex items-center gap-2 bg-paper py-2 md:bottom-0 md:pb-6">
        <form
          className="flex flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.trim()) {
              dissolve(typed.trim());
              send(typed.trim(), turns, scenarioId);
            }
            setTyped("");
          }}
        >
          <div className="relative flex min-w-0 flex-1">
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Escribe aquí…"
            lang="es"
            disabled={busy}
            className="flex-1 rounded-full border border-line bg-card px-4 py-3 outline-none focus:border-terra"
          />
          {dissolving}
          </div>
        </form>
        {mode !== "none" && (
          <button
            onClick={onMic}
            disabled={busy || state === "processing"}
            className={`flex h-12 w-12 items-center justify-center rounded-full bg-terra text-xl text-white disabled:opacity-60 ${listening ? "listening" : ""}`}
            aria-label="Speak"
          >
            <SwapIcon icon={state === "processing" ? "…" : listening ? "■" : "🎤"} />
          </button>
        )}
      </div>
      {micError && <p className="text-sm text-terra">{micError}</p>}
    </div>
  );
}
