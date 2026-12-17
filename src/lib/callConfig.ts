/**
 * Live call with Profe Lola (test): the phone talks straight to Google Gemini's live voice (Live API) over a
 * WebSocket. The server only mints a short-lived, single-use token with the session locked in (persona, scene,
 * level), so the real API key and audio never pass through Vercel, and nothing waits on
 * speech-to-text -> chat -> text-to-speech. Gemini's live voice models are free on Google's free tier.
 *
 * Pure helpers, so the unit tests (plain Node) can load this file.
 */
import { levelRules, type TalkLevel } from "./talkLevel.ts";

/**
 * Defaults; each can be overridden with an env var (see README).
 * The model was gemini-2.5-flash-native-audio-preview-12-2025 until Dec 2026. Google lists that one for
 * shutdown from Nov 17, 2026 and keeps Gemini 2.5 for earlier users only, so calls now use the Gemini 3.1
 * live model, which is also free on the free tier and starts replying faster (it thinks minimally by default).
 */
export const CALL_DEFAULTS = {
  model: "gemini-3.1-flash-live-preview",
  voice: "Aoede",
} as const;

/** A call hangs up by itself after this long, so a forgotten call doesn't use up the free limits. */
export const CALL_MAX_MS = 10 * 60_000;

/** Ephemeral tokens are a v1alpha feature of the Gemini API. */
export const GEMINI_API_VERSION = "v1alpha";
export const GEMINI_TOKEN_URL = `https://generativelanguage.googleapis.com/${GEMINI_API_VERSION}/auth_tokens`;

/** The browser's WebSocket address for a session started with an ephemeral token. */
export function liveSocketUrl(token: string): string {
  return `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.${GEMINI_API_VERSION}.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(token)}`;
}

/** Gemini takes 16 kHz 16-bit mono PCM in, and sends 24 kHz 16-bit mono PCM back. */
export const MIC_RATE = 16_000;
export const VOICE_RATE = 24_000;

type CallScene = { title: string; prompt: string; opener: { es: string } };

export type CallInstructionInput = {
  persona: string;
  tutorName: string;
  scene: CallScene;
  level: TalkLevel;
  mild: boolean;
  weakList: string;
  /** More lines about the learner from the daily job (known words, recent scenes). */
  extra?: string;
  mission?: readonly { en: string }[] | null;
};

/** The system instructions for one call: spoken-only, short turns, Lola's personality and the learner's level. */
export function buildCallInstructions(i: CallInstructionInput): string {
  const mission = i.mission?.length
    ? `\nThe learner has a MISSION in this scene. Steer the scene so each goal comes up naturally, but let them do it themselves:\n${i.mission
        .map((g, n) => `${n + 1}. ${g.en}`)
        .join("\n")}\nWhen every goal is done, congratulate them warmly and wrap up the scene.`
    : "";
  return `${i.persona}

This is a LIVE VOICE CALL, like a phone call. Scene: ${i.scene.prompt} Play that role, but keep ${i.tutorName}'s personality.${
    i.mild ? " The learner chose MILD mode: keep teasing very light and extra encouraging." : ""
  }
You are helping a learner practise SPEAKING Spanish.
- Speak Latin American Spanish, warmly and a little slowly, with natural pauses. Keep every turn short: you are on a call, not giving a speech.
- Stay in the scene and end each turn with a question so they keep talking.
- If they make a mistake, fix it in one quick playful line (you may use a few English words for the fix), then carry on in Spanish.
- If they speak English or get stuck, give them the exact short Spanish phrase to say, and wait.
- If you didn't understand them, say so kindly in simple Spanish and ask again.
- When natural, reuse these words they struggle with: ${i.weakList}.${i.extra ? `\n${i.extra}` : ""}
- Start the call by saying exactly: "${i.scene.opener.es}"${mission}

The learner's level is ${i.level} of 5:
${levelRules(i.level)}`;
}

/** "models/x" form the Live API wants. */
export function modelPath(model: string): string {
  return model.startsWith("models/") ? model : `models/${model}`;
}

/**
 * The Live API session setup, locked into the ephemeral token so the browser can't change Lola's instructions.
 * Audio replies, Lola's voice, and captions of both sides. Gemini's own voice detection decides when the learner
 * has finished and lets them cut in while Lola talks.
 */
export function buildCallSetup(opts: { model: string; voice: string; instructions: string }) {
  return {
    model: modelPath(opts.model),
    generationConfig: {
      responseModalities: ["AUDIO"],
      speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: opts.voice } } },
    },
    systemInstruction: { parts: [{ text: opts.instructions }] },
    inputAudioTranscription: {},
    outputAudioTranscription: {},
  };
}

/** Body for POST auth_tokens: one session, which must start within a minute and ends with the call limit. */
export function buildTokenRequest(setup: ReturnType<typeof buildCallSetup>, now = Date.now()) {
  return {
    uses: 1,
    expireTime: new Date(now + CALL_MAX_MS + 2 * 60_000).toISOString(),
    newSessionExpireTime: new Date(now + 60_000).toISOString(),
    bidiGenerateContentSetup: setup,
  };
}

/** Mono float samples at `fromRate` -> 16-bit PCM at `toRate` (linear interpolation). */
export function toPcm16(samples: Float32Array, fromRate: number, toRate = MIC_RATE): Int16Array {
  const ratio = fromRate / toRate;
  const length = Math.floor(samples.length / ratio);
  const out = new Int16Array(length);
  for (let i = 0; i < length; i++) {
    const pos = i * ratio;
    const j = Math.floor(pos);
    const next = j + 1 < samples.length ? samples[j + 1] : samples[j];
    const v = Math.max(-1, Math.min(1, samples[j] + (next - samples[j]) * (pos - j)));
    out[i] = v < 0 ? v * 0x8000 : v * 0x7fff;
  }
  return out;
}

/** 16-bit PCM -> floats for an AudioBuffer. */
export function pcm16ToFloat(pcm: Int16Array): Float32Array {
  const out = new Float32Array(pcm.length);
  for (let i = 0; i < pcm.length; i++) out[i] = pcm[i] / 0x8000;
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function base64ToPcm16(b64: string): Int16Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Int16Array(bytes.buffer, 0, Math.floor(bytes.length / 2));
}

/** Loudness of a chunk, to tell when the learner stopped talking (for the answer-time readout). */
export function rms(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  return Math.sqrt(sum / samples.length);
}

/** Average of the reply waits measured so far, in ms (null before the first one). */
export function averageMs(samples: readonly number[]): number | null {
  if (samples.length === 0) return null;
  return Math.round(samples.reduce((a, b) => a + b, 0) / samples.length);
}

/** "0.8 s" style label for a wait. */
export function secondsLabel(ms: number): string {
  return `${(ms / 1000).toFixed(1)} s`;
}

/* ---------- Call help: English translation of Lola's line and reply ideas ---------- */

/**
 * A small, fast text model on the same free Gemini key. One request per Lola turn, made when she finishes
 * talking, so the translation and hints are ready by the time the learner taps.
 */
export const HELP_DEFAULTS = { gemini: "gemini-3.1-flash-lite", groq: "llama-3.1-8b-instant" } as const;
export const HELP_MAX_LINES = 6;
export const HELP_MAX_CHARS = 400;

export type HelpLine = { who: "you" | "lola"; text: string };
export type HelpReply = { es: string; en: string };
export type CallHelp = { en: string; replies: HelpReply[] };

export function buildHelpPrompt(i: { tutorName: string; scenePrompt: string; level: TalkLevel; lines: readonly HelpLine[]; latest: string }): {
  system: string;
  user: string;
} {
  const history = i.lines
    .map((l) => `${l.who === "lola" ? i.tutorName : "Learner"}: ${l.text}`)
    .join("\n");
  const system = `You help a Spanish learner during a live voice call with their tutor ${i.tutorName}.
Scene: ${i.scenePrompt}
The learner's level is ${i.level} of 5 (1 = beginner). The learner's lines come from speech recognition and may have mistakes.
Answer with ONLY a JSON object, nothing else:
{"en": "<natural English translation of ${i.tutorName}'s latest line>", "replies": [{"es": "<a short Spanish reply the learner could say next>", "en": "<its English meaning>"}]}
Give exactly 3 replies. Each is one short sentence the learner can say out loud right now, fits the scene, answers ${i.tutorName}'s latest line, and suits their level (simpler for lower levels). Make the 3 replies different from each other.`;
  const user = `${history ? `Conversation so far:\n${history}\n\n` : ""}${i.tutorName}'s latest line: ${i.latest}`;
  return { system, user };
}

const clean = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** The model's reply -> a checked CallHelp, or null when it isn't usable. Tolerates prose around the JSON. */
export function parseHelp(text: string): CallHelp | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  let data: unknown;
  try {
    data = JSON.parse(match[0]);
  } catch {
    return null;
  }
  if (!data || typeof data !== "object") return null;
  const d = data as { en?: unknown; replies?: unknown };
  const en = clean(d.en, 500);
  const replies = (Array.isArray(d.replies) ? d.replies : [])
    .map((r) => ({ es: clean((r as HelpReply)?.es, 200), en: clean((r as HelpReply)?.en, 200) }))
    .filter((r) => r.es)
    .slice(0, 3);
  if (!en && replies.length === 0) return null;
  return { en, replies };
}

/** Checks the lines the browser sends: the last few, trimmed, each under the length cap. */
export function cleanHelpLines(v: unknown): HelpLine[] {
  if (!Array.isArray(v)) return [];
  return v
    .slice(-HELP_MAX_LINES)
    .map((l) => ({ who: (l as HelpLine)?.who === "lola" ? "lola" : "you", text: clean((l as HelpLine)?.text, HELP_MAX_CHARS) }) as HelpLine)
    .filter((l) => l.text);
}
