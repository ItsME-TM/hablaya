"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Spanish variety for voices and recognition. Change to "es-ES" for Spain. */
export const SPANISH_LANG = "es-MX";

/* ---------- Speaking (app -> you) ---------- */

/* ---------- Per-device voice settings (synced from the profile by PrefsSync / Settings) ---------- */

export type SpeechPrefs = { lang: string; rate: number };
const PREFS_KEY = "hablaya-prefs";

export function getPrefs(): SpeechPrefs {
  const fallback = { lang: SPANISH_LANG, rate: 0.9 };
  if (typeof window === "undefined") return fallback;
  try {
    const p = JSON.parse(localStorage.getItem(PREFS_KEY) || "null");
    return { lang: typeof p?.lang === "string" ? p.lang : fallback.lang, rate: typeof p?.rate === "number" ? p.rate : fallback.rate };
  } catch {
    return fallback;
  }
}

export function savePrefs(p: SpeechPrefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(p));
  } catch {}
  cachedVoice = null;
}

let cachedVoice: SpeechSynthesisVoice | null = null;

function pickVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  if (cachedVoice) return cachedVoice;
  const lang = getPrefs().lang;
  const spanish = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith("es"));
  cachedVoice = spanish.sort((a, b) => voiceScore(b, lang) - voiceScore(a, lang))[0] ?? null;
  return cachedVoice;
}

// Profe Lola is a woman, so prefer the female Spanish voices that ship with Windows, Apple, Android and Chrome.
// (Browsers don't say whether a voice is male or female; the name is the only clue.)
const FEMALE_VOICES =
  /paulina|m[oó]nica|sabina|dalia|elvira|helena|laura|marisol|ang[eé]lica|francisca|isabela|soledad|paloma|ximena|elena|luciana|camila|catalina|valentina|renata|larissa|beatriz|nuria|carlota|female|mujer|google espa[nñ]ol/i;
const MALE_VOICES = /ra[uú]l|jorge|pablo|diego|juan|carlos|[aá]lvaro|enrique|miguel|andr[eé]s|tom[aá]s|gerardo|\bmale\b|hombre/i;
const LATIN_AMERICAN = /^es-(mx|us|419|co|ar|cl|pe)/i;

/** Higher is better: a woman's voice first, then natural-sounding ones, then the closest Spanish variety. */
function voiceScore(v: SpeechSynthesisVoice, lang: string): number {
  let score = 0;
  if (FEMALE_VOICES.test(v.name)) score += 10;
  if (MALE_VOICES.test(v.name)) score -= 10;
  if (/natural|neural|enhanced|premium|online/i.test(v.name)) score += 3;
  if (v.lang.toLowerCase() === lang.toLowerCase()) score += 4;
  else if (LATIN_AMERICAN.test(lang) && LATIN_AMERICAN.test(v.lang)) score += 2;
  return score;
}

// Warm up voices early: browsers load them lazily, which makes the first phrase slow or use the wrong voice.
if (typeof window !== "undefined" && "speechSynthesis" in window) {
  window.speechSynthesis.getVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", () => {
    cachedVoice = null;
    pickVoice();
  });
}

export function speak(text: string, rate?: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return resolve();
    window.speechSynthesis.cancel();
    const prefs = getPrefs();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = prefs.lang;
    u.rate = rate ?? prefs.rate;
    const voice = pickVoice();
    if (voice) u.voice = voice;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
  });
}

/**
 * Adds a sentence to the browser's speech queue without cutting off what's already playing.
 * Used to speak streamed replies sentence by sentence. Resolves when this sentence finishes.
 */
export function speakQueued(text: string, rate?: number): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) return resolve();
    const prefs = getPrefs();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = prefs.lang;
    u.rate = rate ?? prefs.rate;
    const voice = pickVoice();
    if (voice) u.voice = voice;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
  });
}

export function stopSpeaking() {
  if (typeof window !== "undefined") window.speechSynthesis?.cancel();
}

/* ---------- Listening (you -> app) ---------- */

type Recognition = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onaudiostart?: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function getRecognitionCtor(): (new () => Recognition) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/** iOS home-screen apps don't get the built-in recognizer, so we record and transcribe instead. */
export function isIosStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  const ios = /iphone|ipad|ipod/i.test(nav.userAgent);
  return ios && (nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches);
}

export type ListenState = "idle" | "listening" | "processing" | "error";

/** Browser recognition: stop after this much quiet once the learner has said something… */
const END_OF_SPEECH_MS = 1800;
/** …or after this long if they haven't said anything at all, and never listen longer than MAX_LISTEN_MS. */
const NO_SPEECH_MS = 8000;
const MAX_LISTEN_MS = 30_000;

export function useSpeechInput() {
  const [state, setState] = useState<ListenState>("idle");
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"native" | "record" | "none">("none");
  /** Words recognised so far while listening (native mode), so the learner sees they're being heard. */
  const [interim, setInterim] = useState("");
  /** Microphone loudness 0–1 while recording (record mode), for a live level meter. */
  const [level, setLevel] = useState(0);
  const recRef = useRef<Recognition | null>(null);
  const mediaRef = useRef<MediaRecorder | null>(null);
  const resolveRef = useRef<((t: string) => void) | null>(null);
  const meterStop = useRef<(() => void) | null>(null);

  // Stop the level meter if the component goes away mid-recording.
  useEffect(() => () => meterStop.current?.(), []);

  useEffect(() => {
    if (getRecognitionCtor() && !isIosStandalone()) setMode("native");
    else if (typeof window !== "undefined" && "MediaRecorder" in window) setMode("record");
    else setMode("none");
  }, []);

  /** Starts listening; resolves with the transcript once the user stops (or silence ends it). */
  const listen = useCallback((): Promise<string> => {
    setError(null);
    setInterim("");
    window.speechSynthesis?.cancel();

    if (mode === "native") {
      return new Promise((resolve) => {
        const Ctor = getRecognitionCtor()!;
        const rec = new Ctor();
        rec.lang = getPrefs().lang;
        rec.interimResults = true;
        rec.maxAlternatives = 1;
        // Keep listening through short pauses (learners pause mid-sentence); we stop it ourselves after
        // a real silence. Android Chrome repeats words in continuous mode, so it keeps the old behaviour.
        const keepGoing = !/android/i.test(navigator.userAgent);
        rec.continuous = keepGoing;
        let text = "";
        let silence: ReturnType<typeof setTimeout> | undefined;
        const stopAfter = (ms: number) => {
          clearTimeout(silence);
          silence = setTimeout(() => rec.stop(), ms);
        };
        const maxTimer = setTimeout(() => rec.stop(), MAX_LISTEN_MS);
        if (keepGoing) stopAfter(NO_SPEECH_MS);
        rec.onresult = (e) => {
          // With interim results on, each event holds everything heard so far.
          text = Array.from(e.results)
            .map((r) => r[0].transcript)
            .join(" ")
            .replace(/\s+/g, " ")
            .trim();
          setInterim(text);
          if (keepGoing) stopAfter(END_OF_SPEECH_MS);
        };
        rec.onerror = (e) => {
          if (e.error !== "no-speech" && e.error !== "aborted") setError(`Mic error: ${e.error}`);
        };
        rec.onend = () => {
          clearTimeout(silence);
          clearTimeout(maxTimer);
          setState("idle");
          resolve(text);
        };
        recRef.current = rec;
        setState("listening");
        rec.start();
      });
    }

    if (mode === "record") {
      return new Promise(async (resolve) => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const type = MediaRecorder.isTypeSupported("audio/webm") ? "audio/webm" : "audio/mp4";
          const rec = new MediaRecorder(stream, { mimeType: type });
          const chunks: Blob[] = [];
          rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
          meterStop.current = startMeter(stream, setLevel);
          rec.onstop = async () => {
            meterStop.current?.();
            meterStop.current = null;
            setLevel(0);
            stream.getTracks().forEach((t) => t.stop());
            setState("processing");
            try {
              const form = new FormData();
              form.append("audio", new Blob(chunks, { type }), type === "audio/webm" ? "speech.webm" : "speech.m4a");
              const res = await fetch("/api/transcribe", { method: "POST", body: form });
              const data = await res.json();
              if (!res.ok) throw new Error(data.error || "Transcription failed");
              setState("idle");
              resolve(data.text || "");
            } catch (err) {
              setError(err instanceof Error ? err.message : "Transcription failed");
              setState("error");
              resolve("");
            }
          };
          mediaRef.current = rec;
          resolveRef.current = resolve;
          setState("listening");
          rec.start();
          // Safety stop after 8 seconds
          setTimeout(() => rec.state === "recording" && rec.stop(), 8000);
        } catch {
          setError("Microphone permission was denied.");
          setState("error");
          resolve("");
        }
      });
    }

    setError("Speech input isn't supported on this browser. Type your answer instead.");
    return Promise.resolve("");
  }, [mode]);

  const stop = useCallback(() => {
    recRef.current?.stop();
    if (mediaRef.current?.state === "recording") mediaRef.current.stop();
  }, []);

  return { listen, stop, state, error, mode, interim, level };
}

/** Reads the mic loudness ~12 times a second. Returns a stop function. */
function startMeter(stream: MediaStream, onLevel: (v: number) => void): () => void {
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return () => {};
  const ctx = new Ctor();
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 512;
  ctx.createMediaStreamSource(stream).connect(analyser);
  const data = new Uint8Array(analyser.fftSize);
  let raf = 0;
  let last = 0;
  const tick = (t: number) => {
    raf = requestAnimationFrame(tick);
    if (t - last < 80) return;
    last = t;
    analyser.getByteTimeDomainData(data);
    let sum = 0;
    for (const v of data) sum += ((v - 128) / 128) ** 2;
    onLevel(Math.min(1, Math.sqrt(sum / data.length) * 4));
  };
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    ctx.close().catch(() => {});
  };
}
