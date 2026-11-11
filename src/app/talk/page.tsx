"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { SCENARIOS, TUTOR } from "@/data/lessons";
import { speak, speakQueued, stopSpeaking, useSpeechInput } from "@/lib/speech";
import { localDay } from "@/lib/progress";
import { looksLikeJson, parseTagged, takeSentences, type TalkReply } from "@/lib/talkFormat";
import { Lola } from "@/components/Lola";
import { MicFeedback } from "@/components/MicFeedback";

type Turn = { role: "user" | "assistant"; content: string; en?: string; correction?: string | null; streaming?: boolean };
type StreamEvent = { t: "d"; v: string } | ({ t: "done" } & TalkReply) | { t: "error"; error: string };

/** Said while the AI is still thinking in Talking mode, so the silence never feels dead. */
const FILLERS = ["Mmm…", "A ver…", "Bueno…", "Déjame pensar…"];
const FILLER_AFTER_MS = 1500;

export default function TalkPage() {
  const router = useRouter();
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showEn, setShowEn] = useState(false);
  // Talking mode: hands-free loop. Tutor speaks, then the mic opens by itself.
  const [talkMode, setTalkMode] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [paused, setPaused] = useState(false);
  const talkModeRef = useRef(false);
  const conversationId = useRef<string>("");
  const bottom = useRef<HTMLDivElement>(null);
  const { listen, stop, state, error: micError, mode, interim, level } = useSpeechInput();

  useEffect(() => bottom.current?.scrollIntoView({ behavior: "smooth" }), [turns, busy]);

  /** One hands-free turn: listen, then send. Silence pauses the loop until the mic is tapped. */
  async function listenAndSend(history: Turn[], scenario: string) {
    setPaused(false);
    const text = await listen();
    if (!talkModeRef.current) return;
    if (text) send(text, history, scenario);
    else setPaused(true);
  }

  function setTalking(on: boolean) {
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

      for (;;) {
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
          if (event.t === "done") {
            final = { reply_es: event.reply_es, reply_en: event.reply_en, correction: event.correction };
            continue;
          }
          full += event.v;
          if (looksLikeJson(full)) continue; // model ignored the format: wait for the final reply
          const partial = parseTagged(full);
          if (!partial.es) continue;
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

      const finalTurns: Turn[] = [...nextTurns, { role: "assistant", content: final.reply_es, en: final.reply_en, correction: final.correction }];
      setTurns(finalTurns);
      setBusy(false);

      if (spokeAnything) await lastSpoken;
      setSpeaking(false);
      if (talkModeRef.current && stillHere()) listenAndSend(finalTurns, scenario);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
      setTurns(nextTurns);
      setSpeaking(false);
    } finally {
      if (filler) clearTimeout(filler);
      setBusy(false);
    }
  }

  function start(id: string) {
    conversationId.current = crypto.randomUUID();
    setScenarioId(id);
    setTurns([]);
    send("", [], id);
  }

  async function onMic() {
    if (state === "listening") return stop();
    if (!scenarioId) return;
    if (talkMode) return listenAndSend(turns, scenarioId);
    const text = await listen();
    if (text) send(text, turns, scenarioId);
  }

  if (!scenarioId) {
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
        <ul className="mt-4 grid gap-3">
          {SCENARIOS.map((s) => (
            <li key={s.id}>
              <button onClick={() => start(s.id)} className="card w-full p-5 text-left font-semibold">
                {s.title}
              </button>
            </li>
          ))}
        </ul>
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
        <p className="font-semibold">{scenario.title}</p>
        <button onClick={() => setShowEn((v) => !v)} className="text-sm text-terra">
          {showEn ? "Hide EN" : "Show EN"}
        </button>
      </header>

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
          {speaking
            ? `${TUTOR.name} is talking…`
            : busy
              ? `${TUTOR.name} is thinking of something clever…`
              : state === "listening"
                ? "Listening… just speak"
                : state === "processing"
                  ? "Checking what you said…"
                  : paused
                    ? "Didn't catch that. Tap 🎤 to keep going."
                    : ""}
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
              <div
                className={`rounded-2xl px-4 py-2.5 ${t.role === "user" ? "bg-terra text-white" : "card"}`}
                onClick={() => t.role === "assistant" && !t.streaming && speak(t.content)}
              >
                {t.content}
                {t.streaming && <span className="ml-0.5 inline-block w-2 animate-pulse">▍</span>}
                {t.role === "assistant" && showEn && t.en && <p className="mt-1 text-sm text-muted">{t.en}</p>}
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
        {error && <p className="text-sm text-terra">{error}</p>}
        <div ref={bottom} />
      </div>

      <div className="sticky bottom-20 mt-6 flex items-center gap-2 bg-paper py-2">
        <form
          className="flex flex-1 gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (typed.trim()) send(typed.trim(), turns, scenarioId);
            setTyped("");
          }}
        >
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Escribe aquí…"
            lang="es"
            disabled={busy}
            className="flex-1 rounded-full border border-line bg-card px-4 py-3 outline-none focus:border-terra"
          />
        </form>
        {mode !== "none" && (
          <button
            onClick={onMic}
            disabled={busy || state === "processing"}
            className={`flex h-12 w-12 items-center justify-center rounded-full bg-terra text-xl text-white disabled:opacity-60 ${listening ? "listening" : ""}`}
            aria-label="Speak"
          >
            {state === "processing" ? "…" : listening ? "■" : "🎤"}
          </button>
        )}
      </div>
      {micError && <p className="text-sm text-terra">{micError}</p>}
    </div>
  );
}
