"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SCENARIOS, SCENARIO_GROUPS, TUTOR } from "@/data/lessons";
import { missionFor } from "@/data/missions";
import { Lola } from "@/components/Lola";
import { haptic } from "@/lib/haptics";
import { stopSpeaking } from "@/lib/speech";
import {
  CALL_MAX_MS,
  MIC_RATE,
  VOICE_RATE,
  averageMs,
  base64ToPcm16,
  bytesToBase64,
  pcm16ToFloat,
  rms,
  secondsLabel,
  toPcm16,
  type CallHelp,
} from "@/lib/callConfig";
import { TALK_LEVEL_NAMES, type TalkLevel } from "@/lib/talkLevel";

/**
 * Live call with Profe Lola (test). The phone talks straight to Google Gemini's live voice over a WebSocket,
 * like a phone call: Lola hears you as you speak, answers in her own voice, and you can cut in while she talks.
 * Our server only hands out a single-use token (api/call/session). When the call ends, what was said goes to
 * api/call/save, and the daily learning job turns the learner's lines into Review cards.
 * The conversation shows as chat bubbles. When Lola finishes a turn, api/call/help fetches the English of her
 * line (the 🌐 button on her bubble) and 3 replies the learner could say (the 💡 Hint button).
 */

type Line = { key: string; who: "you" | "lola"; text: string };
type Phase = "pick" | "connecting" | "live" | "ended";
type Status = "listening" | "thinking" | "speaking";
type Help = { state: "loading" | "error" } | ({ state: "ready" } & CallHelp);
type Call = {
  ws: WebSocket;
  ctx: AudioContext;
  stream: MediaStream;
  mic: AudioWorkletNode | null;
  sources: Set<AudioBufferSourceNode>;
  nextPlayAt: number;
  timers: number[];
};
/** The fields we read from the Live API's server messages. */
type ServerMessage = {
  setupComplete?: object;
  serverContent?: {
    modelTurn?: { parts?: { inlineData?: { mimeType?: string; data?: string } }[] };
    inputTranscription?: { text?: string };
    outputTranscription?: { text?: string };
    interrupted?: boolean;
    turnComplete?: boolean;
  };
  goAway?: { timeLeft?: string };
};

/** Hands the microphone's raw samples to the page, about every 3 ms. */
const MIC_WORKLET = `class MicTap extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (ch) this.port.postMessage(ch.slice(0));
    return true;
  }
}
registerProcessor("mic-tap", MicTap);`;

/** Send the microphone in ~100 ms pieces. */
const SEND_EVERY = MIC_RATE / 10;
/** Louder than this counts as the learner talking (for the answer-time readout). */
const TALKING_RMS = 0.02;
/** Captions can trail the audio a little, so wait this long after Lola's turn before asking for help. */
const HELP_DELAY_MS = 700;

function stopPlayback(call: Call) {
  call.sources.forEach((s) => {
    try {
      s.stop();
    } catch {}
  });
  call.sources.clear();
  call.nextPlayAt = 0;
}

function closeCall(call: Call | null) {
  if (!call) return;
  call.timers.forEach((t) => window.clearTimeout(t));
  try {
    call.ws.close();
  } catch {}
  stopPlayback(call);
  call.mic?.disconnect();
  call.stream.getTracks().forEach((t) => t.stop());
  call.ctx.close().catch(() => {});
}

export default function CallPage() {
  const [phase, setPhase] = useState<Phase>("pick");
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("listening");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState<TalkLevel | null>(null);
  const [connectMs, setConnectMs] = useState<number | null>(null);
  const [waits, setWaits] = useState<number[]>([]);
  const [elapsed, setElapsed] = useState(0);
  /** Translation + reply ideas per Lola bubble, and which bubbles show their English. */
  const [help, setHelp] = useState<Record<string, Help>>({});
  const [shownEn, setShownEn] = useState<Set<string>>(new Set());
  const [hintOpen, setHintOpen] = useState(false);
  const [lastLola, setLastLola] = useState<string | null>(null);

  const callRef = useRef<Call | null>(null);
  /** Last time the learner's mic was loud, and whether they spoke since Lola's last answer. */
  const lastLoudAt = useRef(0);
  const spokeSinceReply = useRef(false);
  /** Lola is mid-answer (first audio received, turn not finished yet). */
  const replying = useRef(false);
  /** Who the newest caption line belongs to, so new words join it or start a new line. */
  const openLine = useRef<{ who: Line["who"]; key: string } | null>(null);
  const lineCount = useRef(0);
  /** Mirrors `lines` and `level` for the call's event handlers, which outlive a render. */
  const linesRef = useRef<Line[]>([]);
  const levelRef = useRef<TalkLevel | null>(null);
  const scenarioRef = useRef<string | null>(null);
  const lastLolaRef = useRef<string | null>(null);
  const helpAsked = useRef<Set<string>>(new Set());
  const startedAt = useRef(0);
  /** This call's id, and whether its lines were already sent (hang-up and page close can both fire). */
  const callId = useRef<string | null>(null);
  const callSaved = useRef(true);
  const bottom = useRef<HTMLDivElement>(null);

  // Hang up if the page goes away mid-call.
  useEffect(() => {
    const onHide = () => {
      saveCall();
      closeCall(callRef.current);
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      closeCall(callRef.current);
      callRef.current = null;
    };
  }, []);

  // Call clock.
  useEffect(() => {
    if (phase !== "live") return;
    const id = window.setInterval(() => setElapsed(Date.now() - startedAt.current), 1000);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth" });
  }, [lines]);

  /** Sends what was said to api/call/save once per call, if the call went live and the learner spoke. */
  function saveCall() {
    if (callSaved.current || !callId.current || !startedAt.current || !scenarioRef.current) return;
    const lines = linesRef.current.map(({ who, text }) => ({ who, text }));
    if (!lines.some((l) => l.who === "you" && l.text.trim())) return;
    callSaved.current = true;
    // keepalive lets the request finish even if the page is closing.
    void fetch("/api/call/save", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        id: callId.current,
        scenarioId: scenarioRef.current,
        level: levelRef.current,
        seconds: Math.round((Date.now() - startedAt.current) / 1000),
        lines: lines.slice(-120).map((l) => ({ ...l, text: l.text.slice(0, 300) })),
      }),
    }).catch(() => undefined);
  }

  function hangUp(reason?: string) {
    saveCall();
    const call = callRef.current;
    callRef.current = null;
    closeCall(call);
    setPhase("ended");
    if (reason) setError(reason);
    haptic("micOff");
  }

  function addCaption(who: Line["who"], text: string) {
    if (!text) return;
    let key = openLine.current?.who === who ? openLine.current.key : null;
    if (!key) {
      key = `${who}-${lineCount.current++}`;
      openLine.current = { who, key };
    }
    const k = key;
    if (who === "lola" && lastLolaRef.current !== k) {
      lastLolaRef.current = k;
      setLastLola(k);
      setHintOpen(false);
    }
    const prev = linesRef.current;
    const i = prev.findIndex((l) => l.key === k);
    let next: Line[];
    if (i === -1) next = [...prev, { key: k, who, text: text.trimStart() }];
    else {
      next = prev.slice();
      next[i] = { ...next[i], text: next[i].text + text };
    }
    linesRef.current = next;
    setLines(next);
  }

  /** Asks for the English of one Lola bubble and reply ideas for it. Once per bubble, unless it failed. */
  async function askHelp(key: string) {
    if (helpAsked.current.has(key)) return;
    const all = linesRef.current;
    const at = all.findIndex((l) => l.key === key);
    const latest = all[at]?.text.trim();
    if (!latest || !scenarioRef.current) return;
    helpAsked.current.add(key);
    setHelp((h) => ({ ...h, [key]: { state: "loading" } }));
    try {
      const res = await fetch("/api/call/help", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scenarioId: scenarioRef.current,
          level: levelRef.current,
          latest,
          lines: all.slice(Math.max(0, at - 6), at).map((l) => ({ who: l.who, text: l.text })),
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error();
      setHelp((h) => ({ ...h, [key]: { state: "ready", en: data.en ?? "", replies: data.replies ?? [] } }));
    } catch {
      helpAsked.current.delete(key);
      setHelp((h) => ({ ...h, [key]: { state: "error" } }));
    }
  }

  function toggleEnglish(key: string) {
    setShownEn((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    const h = help[key];
    if (!h || h.state === "error") void askHelp(key);
  }

  function toggleHint() {
    const key = lastLolaRef.current;
    setHintOpen((o) => !o);
    if (key && (!help[key] || help[key].state === "error")) void askHelp(key);
  }

  function playAudio(call: Call, b64: string) {
    const samples = pcm16ToFloat(base64ToPcm16(b64));
    if (samples.length === 0) return;
    const buffer = call.ctx.createBuffer(1, samples.length, VOICE_RATE);
    buffer.getChannelData(0).set(samples);
    const src = call.ctx.createBufferSource();
    src.buffer = buffer;
    src.connect(call.ctx.destination);
    const at = Math.max(call.ctx.currentTime + 0.02, call.nextPlayAt);
    src.start(at);
    call.nextPlayAt = at + buffer.duration;
    call.sources.add(src);
    src.onended = () => {
      call.sources.delete(src);
      if (call.sources.size === 0 && !replying.current && callRef.current === call) setStatus("listening");
    };
  }

  function onMessage(call: Call, msg: ServerMessage) {
    if (msg.setupComplete) {
      // Lola opens the scene.
      call.ws.send(
        JSON.stringify({
          clientContent: {
            turns: [{ role: "user", parts: [{ text: "(The learner just joined the call. Start the scene now.)" }] }],
            turnComplete: true,
          },
        }),
      );
      startedAt.current = Date.now();
      setPhase("live");
      haptic("micOn");
      call.timers.push(window.setTimeout(() => hangUp("The test call ends after 10 minutes."), CALL_MAX_MS));
      return;
    }
    if (msg.goAway) return;
    const sc = msg.serverContent;
    if (!sc) return;

    if (sc.interrupted) {
      // The learner cut in: drop whatever Lola still had queued.
      stopPlayback(call);
      replying.current = false;
      setStatus("listening");
    }
    for (const part of sc.modelTurn?.parts ?? []) {
      const data = part.inlineData?.data;
      if (!data || !part.inlineData?.mimeType?.startsWith("audio/")) continue;
      if (!replying.current) {
        replying.current = true;
        // Each answer from Lola gets its own bubble (and its own translation and hints).
        if (openLine.current?.who === "lola") openLine.current = null;
        if (spokeSinceReply.current && lastLoudAt.current) {
          const ms = performance.now() - lastLoudAt.current;
          setWaits((w) => [...w, ms]);
        }
        spokeSinceReply.current = false;
      }
      setStatus("speaking");
      playAudio(call, data);
    }
    if (sc.inputTranscription?.text) {
      addCaption("you", sc.inputTranscription.text);
      if (!replying.current) setStatus("thinking");
    }
    if (sc.outputTranscription?.text) addCaption("lola", sc.outputTranscription.text);
    if (sc.turnComplete) {
      replying.current = false;
      if (call.sources.size === 0) setStatus("listening");
      const key = lastLolaRef.current;
      if (key) call.timers.push(window.setTimeout(() => callRef.current === call && void askHelp(key), HELP_DELAY_MS));
    }
  }

  async function startCall(id: string) {
    // Everything that needs the tap happens first: the audio output and the microphone.
    stopSpeaking();
    const ctx = new AudioContext();
    void ctx.resume();
    setScenarioId(id);
    scenarioRef.current = id;
    callId.current = crypto.randomUUID();
    callSaved.current = false;
    setPhase("connecting");
    setLines([]);
    linesRef.current = [];
    setHelp({});
    setShownEn(new Set());
    setHintOpen(false);
    setLastLola(null);
    lastLolaRef.current = null;
    helpAsked.current = new Set();
    levelRef.current = null;
    setWaits([]);
    setError(null);
    setMuted(false);
    setConnectMs(null);
    setElapsed(0);
    setStatus("listening");
    openLine.current = null;
    replying.current = false;
    spokeSinceReply.current = false;
    lastLoudAt.current = 0;
    startedAt.current = 0;
    const t0 = performance.now();

    // The call token, the microphone and the audio worklet don't depend on each other, so all three start at
    // once instead of one after another (the token request alone is a server round trip plus Google's).
    const sessionReq = fetch("/api/call/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scenarioId: id }),
    }).then(async (res) => {
      const session = await res.json().catch(() => ({}));
      if (!res.ok || typeof session.url !== "string") throw new Error(session.error || "The call couldn't start.");
      return session as { url: string; model: string; level?: TalkLevel | null };
    });
    sessionReq.catch(() => {}); // handled below; stops an "unhandled rejection" if the mic is refused first
    const moduleUrl = URL.createObjectURL(new Blob([MIC_WORKLET], { type: "application/javascript" }));
    const workletReady = ctx.audioWorklet.addModule(moduleUrl).finally(() => URL.revokeObjectURL(moduleUrl));
    workletReady.catch(() => {});

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch {
      void ctx.close();
      setPhase("ended");
      setError("Microphone permission was denied, so the call can't start.");
      return;
    }

    try {
      const [session] = await Promise.all([sessionReq, workletReady]);
      setLevel(session.level ?? null);
      levelRef.current = session.level ?? null;

      // Microphone -> 16 kHz PCM pieces.
      const mic = new AudioWorkletNode(ctx, "mic-tap");
      const silent = ctx.createGain();
      silent.gain.value = 0;
      ctx.createMediaStreamSource(stream).connect(mic).connect(silent).connect(ctx.destination);

      const ws = new WebSocket(session.url);
      // Binary frames as ArrayBuffers, decoded on the spot, so audio pieces stay in order.
      ws.binaryType = "arraybuffer";
      const call: Call = { ws, ctx, stream, mic, sources: new Set(), nextPlayAt: 0, timers: [] };
      callRef.current = call;

      let pending: Int16Array[] = [];
      let pendingLen = 0;
      mic.port.onmessage = (e: MessageEvent<Float32Array>) => {
        if (callRef.current !== call || ws.readyState !== WebSocket.OPEN || !startedAt.current) return;
        const chunk = e.data;
        if (call.sources.size === 0 && rms(chunk) > TALKING_RMS) {
          lastLoudAt.current = performance.now();
          spokeSinceReply.current = true;
        }
        const pcm = toPcm16(chunk, ctx.sampleRate);
        pending.push(pcm);
        pendingLen += pcm.length;
        if (pendingLen < SEND_EVERY) return;
        const all = new Int16Array(pendingLen);
        let o = 0;
        for (const p of pending) {
          all.set(p, o);
          o += p.length;
        }
        pending = [];
        pendingLen = 0;
        ws.send(
          JSON.stringify({
            realtimeInput: {
              audio: { mimeType: `audio/pcm;rate=${MIC_RATE}`, data: bytesToBase64(new Uint8Array(all.buffer)) },
            },
          }),
        );
      };

      ws.onopen = () => {
        setConnectMs(performance.now() - t0);
        // The token already holds Lola's settings; the setup message only names the model.
        ws.send(JSON.stringify({ setup: { model: session.model } }));
      };
      const decoder = new TextDecoder();
      ws.onmessage = (e: MessageEvent<string | ArrayBuffer>) => {
        if (callRef.current !== call) return;
        try {
          const text = typeof e.data === "string" ? e.data : decoder.decode(e.data);
          onMessage(call, JSON.parse(text) as ServerMessage);
        } catch {}
      };
      ws.onclose = (e) => {
        if (callRef.current !== call) return;
        haptic("error");
        hangUp(
          e.code === 1000
            ? "Lola ended the call."
            : `The call dropped${e.reason ? `: ${e.reason}` : ` (code ${e.code})`}. Try again.`,
        );
      };
    } catch (err) {
      haptic("error");
      const call = callRef.current;
      callRef.current = null;
      closeCall(call);
      stream.getTracks().forEach((t) => t.stop());
      void ctx.close().catch(() => {});
      setPhase("ended");
      setError(err instanceof Error ? err.message : "The call couldn't start.");
    }
  }

  function toggleMute() {
    const track = callRef.current?.stream.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled;
    setMuted(!track.enabled);
  }

  if (phase === "pick" || !scenarioId) {
    return (
      <div>
        <Link href="/talk" className="text-muted">
          ← Talk
        </Link>
        <h1 className="mt-2 text-2xl font-bold">Live call (test)</h1>
        <p className="text-sm text-muted">
          Call {TUTOR.name} and just talk: no buttons between turns, and you can cut in while she speaks. Tap 🌐 on her
          messages for English, and 💡 when you&apos;re stuck.
        </p>
        <div className="card mt-4 flex items-center gap-3 p-4">
          <Lola mood="smug" size={56} />
          <p className="text-sm">&ldquo;Pick a scene and call me. I answer fast, so don&apos;t be shy.&rdquo;</p>
        </div>
        {SCENARIO_GROUPS.map((group) => (
          <section key={group} className="mt-5">
            <h2 className="text-sm font-bold uppercase tracking-wide text-muted">{group}</h2>
            <ul className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-3">
              {SCENARIOS.filter((s) => s.group === group).map((s) => (
                <li key={s.id}>
                  <button onClick={() => startCall(s.id)} className="card flex h-full w-full flex-col gap-1 p-4 text-left">
                    <span className="text-2xl" aria-hidden>
                      {s.emoji}
                    </span>
                    <span className="text-sm font-semibold leading-snug">{s.title}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="mt-4 text-xs text-muted">
          Test version: uses Google Gemini&apos;s free live voice, hangs up after 10 minutes and doesn&apos;t save the
          conversation yet.
        </p>
      </div>
    );
  }

  const scenario = SCENARIOS.find((s) => s.id === scenarioId)!;
  const avg = averageMs(waits);
  const last = waits[waits.length - 1];
  const clock = `${Math.floor(elapsed / 60000)}:${String(Math.floor(elapsed / 1000) % 60).padStart(2, "0")}`;
  const statusText =
    phase === "connecting"
      ? `Calling ${TUTOR.name}…`
      : phase === "ended"
        ? "Call ended"
        : muted
          ? "You're muted"
          : status === "speaking"
            ? `${TUTOR.name} is talking (you can cut in)`
            : status === "thinking"
              ? `${TUTOR.name} is answering…`
              : "Your turn: just speak";

  return (
    <div className="flex flex-col">
      <header className="flex items-center justify-between">
        <button
          onClick={() => {
            if (phase === "live" || phase === "connecting") hangUp();
            setPhase("pick");
          }}
          className="text-muted"
        >
          ← Scenes
        </button>
        <div className="text-center">
          <p className="font-semibold">
            {scenario.emoji} {scenario.title}
          </p>
          {level && (
            <p className="text-xs text-muted">
              Level {level} · {TALK_LEVEL_NAMES[level]}
            </p>
          )}
        </div>
        <span className="w-14 text-right text-sm tabular-nums text-muted">{phase === "live" ? clock : ""}</span>
      </header>

      <div className="mt-6 flex flex-col items-center gap-2">
        <div className={status === "speaking" && phase === "live" ? "listening rounded-full" : ""}>
          <Lola mood={phase === "ended" ? "smug" : status === "speaking" ? "happy" : status === "thinking" ? "thinking" : "smug"} size={96} />
        </div>
        <p className="text-sm font-semibold">{statusText}</p>
        <p className="text-xs text-muted">
          {connectMs !== null && <>Connected in {secondsLabel(connectMs)}</>}
          {last !== undefined && avg !== null && (
            <>
              {" · "}Last answer {secondsLabel(last)} · average {secondsLabel(avg)} ({waits.length})
            </>
          )}
        </p>
      </div>

      <div className="mt-5 flex flex-col gap-3">
        {lines.map((l) => {
          if (l.who === "you") {
            return (
              <div key={l.key} className="anim-card-in self-end max-w-[85%]">
                <p className="mb-0.5 text-right text-xs text-muted">You</p>
                <div className="rounded-2xl bg-terra px-4 py-2.5 text-white">{l.text}</div>
              </div>
            );
          }
          const h = help[l.key];
          const open = shownEn.has(l.key);
          return (
            <div key={l.key} className="anim-card-in self-start max-w-[90%]">
              <p className="mb-0.5 text-xs text-muted">{TUTOR.name}</p>
              <div className="card flex items-start gap-2 px-4 py-2.5">
                <div className="flex-1">
                  <p>{l.text}</p>
                  {open && (
                    <p className="mt-1 border-t border-line pt-1 text-sm text-muted">
                      {h?.state === "ready" && h.en
                        ? h.en
                        : h?.state === "error"
                          ? "Couldn't translate. Tap 🌐 to try again."
                          : "Translating…"}
                    </p>
                  )}
                </div>
                <button
                  onClick={() => toggleEnglish(l.key)}
                  className={`-mr-1 shrink-0 rounded-full px-1.5 text-base leading-7 ${open ? "bg-saffron/30" : ""}`}
                  aria-label={open ? "Hide English" : "Show English"}
                  aria-pressed={open}
                >
                  🌐
                </button>
              </div>
            </div>
          );
        })}
        {error && <p className="text-center text-sm text-terra">{error}</p>}
        <div ref={bottom} />
      </div>

      <div className="sticky bottom-20 mt-6 bg-paper py-3 md:bottom-0 md:pb-6">
        {phase === "live" && hintOpen && (
          <HintPanel help={lastLola ? help[lastLola] : undefined} goals={missionFor(scenarioId)} onClose={() => setHintOpen(false)} />
        )}
        <div className="flex items-center justify-center gap-4">
        {phase === "live" && (
          <button
            onClick={toggleHint}
            disabled={!lastLola}
            className={`flex h-14 w-14 items-center justify-center rounded-full border border-line text-xl disabled:opacity-40 ${hintOpen ? "bg-saffron/30" : "bg-card"}`}
            aria-label={hintOpen ? "Hide hints" : "Show reply hints"}
            aria-pressed={hintOpen}
          >
            💡
          </button>
        )}
        {phase === "live" && (
          <button
            onClick={toggleMute}
            className={`flex h-14 w-14 items-center justify-center rounded-full border border-line text-xl ${muted ? "bg-saffron/30" : "bg-card"}`}
            aria-label={muted ? "Unmute" : "Mute"}
          >
            {muted ? "🔇" : "🎙️"}
          </button>
        )}
        {phase === "live" || phase === "connecting" ? (
          <button
            onClick={() => hangUp()}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-terra text-2xl text-white"
            aria-label="Hang up"
          >
            📞
          </button>
        ) : (
          <button onClick={() => startCall(scenarioId)} className="rounded-full bg-terra px-6 py-3 font-semibold text-white">
            Call again
          </button>
        )}
        </div>
      </div>
    </div>
  );
}

/** What the learner could say next: reply ideas for Lola's latest line, or the scene's mission lines meanwhile. */
function HintPanel({
  help,
  goals,
  onClose,
}: {
  help: Help | undefined;
  goals: { en: string; hint: string }[] | null;
  onClose: () => void;
}) {
  const replies = help?.state === "ready" ? help.replies : [];
  return (
    <div className="card anim-card-in mb-3 p-3">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">💡 You could say…</p>
        <button onClick={onClose} className="text-sm text-muted" aria-label="Close hints">
          ✕
        </button>
      </div>
      {replies.length > 0 ? (
        <ul className="mt-2 flex flex-col gap-2">
          {replies.map((r) => (
            <li key={r.es} className="rounded-xl bg-paper px-3 py-2">
              <p className="font-semibold">{r.es}</p>
              {r.en && <p className="text-xs text-muted">{r.en}</p>}
            </li>
          ))}
        </ul>
      ) : (
        <>
          <p className="mt-1 text-xs text-muted">
            {help?.state === "error" ? "Couldn't get ideas just now. These might help:" : help ? "Finding ideas…" : "Ideas for this scene:"}
          </p>
          {goals && goals.length > 0 && (
            <ul className="mt-2 flex flex-col gap-2">
              {goals.map((g) => (
                <li key={g.en} className="rounded-xl bg-paper px-3 py-2">
                  <p className="font-semibold">{g.hint}</p>
                  <p className="text-xs text-muted">{g.en}</p>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <p className="mt-2 text-xs text-muted">Say one out loud, or make it your own.</p>
    </div>
  );
}
