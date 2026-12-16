"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SCENARIOS, SCENARIO_GROUPS, TUTOR } from "@/data/lessons";
import { Lola } from "@/components/Lola";
import { haptic } from "@/lib/haptics";
import { stopSpeaking } from "@/lib/speech";
import { CALL_MAX_MS, averageMs, secondsLabel } from "@/lib/callConfig";
import { TALK_LEVEL_NAMES, type TalkLevel } from "@/lib/talkLevel";

/**
 * Live call with Profe Lola (test). The phone connects straight to OpenAI's realtime voice over WebRTC, like a
 * video call without video: Lola hears you as you speak, answers in her own voice, and you can cut in while she
 * talks. Our server only hands out a short-lived key (api/call/session). Nothing is saved yet.
 */

type Line = { key: string; who: "you" | "lola"; text: string };
type Phase = "pick" | "connecting" | "live" | "ended";
type Status = "listening" | "hearing" | "thinking" | "speaking";
type Call = { pc: RTCPeerConnection; dc: RTCDataChannel; stream: MediaStream; audio: HTMLAudioElement; timers: number[] };
/** The fields we read from OpenAI's realtime events. */
type ServerEvent = {
  type: string;
  item_id?: string;
  response_id?: string;
  delta?: string;
  transcript?: string;
  error?: { message?: string; event_id?: string };
  response?: { status?: string; status_details?: { error?: { message?: string } } };
};

const CAPTIONS_EVENT = "captions-on";

function closeCall(call: Call | null) {
  if (!call) return;
  call.timers.forEach((t) => window.clearTimeout(t));
  try {
    call.dc.close();
  } catch {}
  call.pc.getSenders().forEach((s) => s.track?.stop());
  call.pc.close();
  call.stream.getTracks().forEach((t) => t.stop());
  call.audio.srcObject = null;
}

export default function CallPage() {
  const [phase, setPhase] = useState<Phase>("pick");
  const [scenarioId, setScenarioId] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("listening");
  const [lines, setLines] = useState<Line[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [captionsOff, setCaptionsOff] = useState(false);
  const [muted, setMuted] = useState(false);
  const [level, setLevel] = useState<TalkLevel | null>(null);
  const [connectMs, setConnectMs] = useState<number | null>(null);
  const [waits, setWaits] = useState<number[]>([]);
  const [elapsed, setElapsed] = useState(0);

  const callRef = useRef<Call | null>(null);
  /** When the learner stopped talking, so we can time how long Lola takes to answer. */
  const stoppedAt = useRef<number | null>(null);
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
    closeCall(callRef.current);
    callRef.current = null;
    stoppedAt.current = null;
    setPhase("ended");
    if (reason) setError(reason);
    haptic("micOff");
  }

  function replyStarted() {
    if (stoppedAt.current === null) return;
    const ms = performance.now() - stoppedAt.current;
    stoppedAt.current = null;
    setWaits((w) => [...w, ms]);
  }

  function upsertLine(key: string, who: Line["who"], update: (old: string) => string) {
    setLines((prev) => {
      const i = prev.findIndex((l) => l.key === key);
      if (i === -1) return [...prev, { key, who, text: update("") }];
      const next = prev.slice();
      next[i] = { ...next[i], text: update(next[i].text) };
      return next;
    });
  }

  function onEvent(ev: ServerEvent) {
    switch (ev.type) {
      case "input_audio_buffer.speech_started":
        stoppedAt.current = null;
        setStatus("hearing");
        break;
      case "input_audio_buffer.speech_stopped":
        stoppedAt.current = performance.now();
        setStatus("thinking");
        break;
      case "input_audio_buffer.committed":
        // Holds the learner's place in the transcript until their words are written out.
        if (ev.item_id) upsertLine(ev.item_id, "you", (t) => t || "…");
        break;
      case "conversation.item.input_audio_transcription.completed":
        if (ev.item_id) upsertLine(ev.item_id, "you", () => (ev.transcript ?? "").trim() || "…");
        break;
      case "conversation.item.input_audio_transcription.failed":
        if (ev.item_id) upsertLine(ev.item_id, "you", (t) => (t && t !== "…" ? t : "(couldn't write this down)"));
        break;
      case "response.output_audio_transcript.delta": {
        replyStarted();
        const key = ev.response_id ?? ev.item_id ?? "lola";
        upsertLine(key, "lola", (t) => t + (ev.delta ?? ""));
        break;
      }
      case "response.output_audio_transcript.done": {
        const key = ev.response_id ?? ev.item_id ?? "lola";
        if (ev.transcript) upsertLine(key, "lola", () => ev.transcript!);
        break;
      }
      case "output_audio_buffer.started":
        replyStarted();
        setStatus("speaking");
        break;
      case "output_audio_buffer.stopped":
      case "output_audio_buffer.cleared":
        setStatus("listening");
        break;
      case "response.done":
        if (ev.response?.status === "failed") {
          setError(ev.response.status_details?.error?.message || "Lola couldn't answer that turn.");
        }
        break;
      case "error":
        if (ev.error?.event_id === CAPTIONS_EVENT) setCaptionsOff(true);
        else setError(ev.error?.message || "Something went wrong on the call.");
        break;
    }
  }

  async function startCall(id: string) {
    // Everything that needs the tap happens first: the audio element and the microphone.
    stopSpeaking();
    const audio = new Audio();
    audio.autoplay = true;
    setScenarioId(id);
    setPhase("connecting");
    setLines([]);
    setWaits([]);
    setError(null);
    setCaptionsOff(false);
    setMuted(false);
    setConnectMs(null);
    setElapsed(0);
    setStatus("listening");
    const t0 = performance.now();

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
    } catch {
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
      if (!res.ok || typeof session.value !== "string") throw new Error(session.error || "The call couldn't start.");
      setLevel(session.level ?? null);

      const pc = new RTCPeerConnection();
      pc.ontrack = (e) => {
        audio.srcObject = e.streams[0];
        audio.play().catch(() => {});
      };
      pc.addTrack(stream.getAudioTracks()[0], stream);
      const dc = pc.createDataChannel("oai-events");
      const call: Call = { pc, dc, stream, audio, timers: [] };
      callRef.current = call;

      dc.onmessage = (e) => {
        try {
          onEvent(JSON.parse(e.data) as ServerEvent);
        } catch {}
      };
      dc.onopen = () => {
        // Captions of what the learner says. If OpenAI refuses this setting, the call still works without them.
        dc.send(
          JSON.stringify({
            type: "session.update",
            event_id: CAPTIONS_EVENT,
            session: { type: "realtime", audio: { input: { transcription: { model: session.transcribeModel } } } },
          }),
        );
        dc.send(JSON.stringify({ type: "response.create" })); // Lola opens the scene
        setConnectMs(performance.now() - t0);
        startedAt.current = Date.now();
        setPhase("live");
        haptic("micOn");
        call.timers.push(window.setTimeout(() => hangUp("The test call ends after 10 minutes."), CALL_MAX_MS));
      };
      pc.onconnectionstatechange = () => {
        if (callRef.current !== call) return;
        if (pc.connectionState === "failed") hangUp("The call dropped. Check your connection and try again.");
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const answer = await fetch("https://api.openai.com/v1/realtime/calls", {
        method: "POST",
        body: offer.sdp,
        headers: { Authorization: `Bearer ${session.value}`, "Content-Type": "application/sdp" },
      });
      if (!answer.ok) throw new Error(`OpenAI didn't accept the call (${answer.status}).`);
      await pc.setRemoteDescription({ type: "answer", sdp: await answer.text() });
    } catch (err) {
      haptic("error");
      closeCall(callRef.current);
      callRef.current = null;
      stream.getTracks().forEach((t) => t.stop());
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
          Test version: uses OpenAI credit (roughly $0.03 to $0.05 a minute), hangs up after 10 minutes and doesn&apos;t save
          the conversation yet.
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
              : status === "hearing"
                ? "Listening…"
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
        {captionsOff && <p className="text-center text-xs text-muted">Your words aren&apos;t being written down on this call.</p>}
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
