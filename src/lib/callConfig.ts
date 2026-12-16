/**
 * Live call with Profe Lola (test): the phone talks straight to OpenAI's realtime voice over WebRTC.
 * The server only mints a short-lived key with the session set up here (persona, scene, level), so
 * audio never passes through Vercel and nothing waits on speech-to-text -> chat -> text-to-speech.
 *
 * Pure helpers, so the unit tests (plain Node) can load this file.
 */
import { levelRules, type TalkLevel } from "./talkLevel.ts";

/** Defaults; each can be overridden with an env var (see README). */
export const CALL_DEFAULTS = {
  model: "gpt-realtime-2.1-mini",
  voice: "marin",
  transcribeModel: "gpt-transcribe",
} as const;

/** A call hangs up by itself after this long, so a forgotten call can't run up the bill. */
export const CALL_MAX_MS = 10 * 60_000;

/**
 * When Lola decides the learner has finished speaking. "auto" (= medium) balances speed against cutting
 * learners off mid-sentence; "low" waits longer for slow speakers, "high" answers sooner.
 */
export const CALL_EAGERNESS = "auto" as const;

type CallScene = { title: string; prompt: string; opener: { es: string } };

export type CallInstructionInput = {
  persona: string;
  tutorName: string;
  scene: CallScene;
  level: TalkLevel;
  mild: boolean;
  weakList: string;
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
- When natural, reuse these words they struggle with: ${i.weakList}.
- Start the call by saying exactly: "${i.scene.opener.es}"${mission}

The learner's level is ${i.level} of 5:
${levelRules(i.level)}`;
}

/** The session part of OpenAI's client-secret request. */
export function buildCallSession(opts: { model: string; voice: string; instructions: string }) {
  return {
    type: "realtime" as const,
    model: opts.model,
    instructions: opts.instructions,
    audio: {
      input: {
        turn_detection: { type: "semantic_vad" as const, eagerness: CALL_EAGERNESS, create_response: true, interrupt_response: true },
      },
      output: { voice: opts.voice },
    },
  };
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
