"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SCENARIOS, SCENARIO_GROUPS, TUTOR } from "@/data/lessons";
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
} from "@/lib/callConfig";
import { TALK_LEVEL_NAMES, type TalkLevel } from "@/lib/talkLevel";

/**
 * Live call with Profe Lola (test). The phone talks straight to Google Gemini's live voice over a WebSocket,
 * like a phone call: Lola hears you as you speak, answers in her own voice, and you can cut in while she talks.
 * Our server only hands out a single-use token (api/call/session). Nothing is saved yet.
 */

type Line = { key: string; who: "you" | "lola"; text: string };
type Phase = "pick" | "connecting" | "live" | "ended";
type Status = "listening" | "thinking" | "speaking";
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

  const callRef = useRef<Call | null>(null);
  /** Last time the learner's mic was loud, and whether they spoke since Lola's last answer. */
  const lastLoudAt = useRef(0);
  const spokeSinceReply = useRef(false);
  /** Lola is mid-answer (first audio received, turn not finished yet). */
  const replying = useRef(false);
  /** Who the newest caption line belongs to, so new words join it or start a new line. */
  const openLine = useRef<{ who: Line["who"]; key: string } | null>(null);
  const lineCount = useRef(0);
  const startedAt = useRef(0);
  const bottom = useRef<HTMLDivElement>(null);

  // Hang up if the page goes away mid-call.
  useEffect(() => {
    const onHide = () => closeCall(callRef.current);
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

  function hangUp(reason?: string) {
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
    setLines((prev) => {
      const i = prev.findIndex((l) => l.key === k);
      if (i === -1) return [...prev, { key: k, who, text: text.trimStart() }];
      const next = prev.slice();
      next[i] = { ...next[i], text: next[i].text + text };
      return next;
    });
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
    }
  }

  async function startCall(id: string) {
    // Everything that needs the tap happens first: the audio output and the microphone.
    stopSpeaking();
    const ctx = new AudioContext();
    void ctx.resume();
    setScenarioId(id);
    setPhase("connecting");
    setLines([]);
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
      const res = await fetch("/api/call/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scenarioId: id }),
      });
      const session = await res.json().catch(() => ({}));
      if (!res.ok || typeof session.url !== "string") throw new Error(session.error || "The call couldn't start.");
      setLevel(session.level ?? null);

      // Microphone -> 16 kHz PCM pieces.
      const moduleUrl = URL.createObjectURL(new Blob([MIC_WORKLET], { type: "application/javascript" }));
      await ctx.audioWorklet.addModule(moduleUrl);
      URL.revokeObjectURL(moduleUrl);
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
          Call {TUTOR.name} and just talk: no buttons between turns, and you can cut in while she speaks.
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
        {lines.map((l) => (
          <div key={l.key} className={`anim-card-in ${l.who === "you" ? "self-end max-w-[85%]" : "self-start max-w-[90%]"}`}>
            <div className={`rounded-2xl px-4 py-2.5 ${l.who === "you" ? "bg-terra text-white" : "card"}`}>{l.text}</div>
          </div>
        ))}
        {error && <p className="text-center text-sm text-terra">{error}</p>}
        <div ref={bottom} />
      </div>

      <div className="sticky bottom-20 mt-6 flex items-center justify-center gap-4 bg-paper py-3 md:bottom-0 md:pb-6">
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
  );
}
