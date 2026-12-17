/**
 * Talk reply format. The AI answers in three tagged lines instead of JSON, because a half-written
 * line can be shown and spoken while it streams in; half-written JSON can't.
 *
 *   ES: <Spanish reply>
 *   EN: <English translation>
 *   FIX: <one-line correction, or "none">
 *   GOALS: <mission goals reached so far, e.g. "1,3", or "none">   (only in scenes with a mission)
 */

// Relative import with extension so the unit tests (plain Node) can load this file too.
import { extractJson } from "./openrouter.ts";

export type TalkReply = { reply_es: string; reply_en: string; correction: string | null; goals?: number[] };

export const TALK_FORMAT_INSTRUCTIONS = `Reply in EXACTLY this format: three lines, nothing before or after:
ES: <your Spanish reply>
EN: <English translation of your reply>
FIX: <one-line correction in English, or none>`;

/** Extra instructions for a scene with a mission: the goals, and a fourth line reporting them. */
export function missionInstructions(goals: readonly { en: string }[]): string {
  return `The learner has a MISSION in this scene. Goals:
${goals.map((g, i) => `${i + 1}. ${g.en}`).join("\n")}
Steer the scene so each goal comes up naturally, but let the learner do it themselves. A goal counts once the learner has done it in Spanish, even with small mistakes.
Add a FOURTH line after FIX:
GOALS: <numbers of all goals the learner has reached so far in the whole conversation, comma-separated, or none>`;
}

/** Reads the GOALS line: goal numbers (1-based) that exist in a mission of `count` goals. */
export function parseGoals(text: string, count: number): number[] {
  const m = text.replace(/\*\*/g, "").match(/(?:^|\n)\s*GOALS:\s*([^\n]*)/i);
  if (!m) return [];
  const nums = (m[1].match(/\d+/g) ?? []).map(Number).filter((n) => n >= 1 && n <= count);
  return [...new Set(nums)].sort((a, b) => a - b);
}

const NONE = /^(none|null|n\/a|-|no)\.?$/i;

/** Reads whatever has arrived so far. `esDone` is true once the EN line has started. */
export function parseTagged(text: string): { es: string; en: string; fix: string | null; esDone: boolean } {
  const t = text.replace(/\*\*/g, "").replace(/\r/g, "");
  // [ \t]* after a label, not \s*: an empty line like "FIX:" must not swallow the line break and then read
  // the next line ("GOALS: none") as its text.
  const es = t.match(/(?:^|\n)\s*ES:[ \t]*([\s\S]*?)(?=\n\s*(?:EN|FIX|GOALS):|$)/i);
  const en = t.match(/(?:^|\n)\s*EN:[ \t]*([\s\S]*?)(?=\n\s*(?:FIX|GOALS):|$)/i);
  const fix = t.match(/(?:^|\n)\s*FIX:[ \t]*([\s\S]*?)(?=\n\s*GOALS:|$)/i);
  // A label line can still sneak in (e.g. "FIX: GOALS: none"): never show a label as a correction.
  const fixText = fix ? fix[1].trim().replace(/^(?:GOALS|EN|ES|FIX):.*$/is, "") : "";
  // Some models leave out the "ES:" label and start straight with the Spanish: then everything before
  // the first EN:/FIX: line is the Spanish. (While "ES:" is still arriving, show nothing yet.)
  const unlabeled = es || /^\s*(E|ES|ES:)?\s*$/i.test(t) ? "" : t.split(/(?:^|\n)\s*(?:EN|FIX|GOALS):/i)[0].trim();
  return {
    es: es ? es[1].trim() : unlabeled,
    en: en ? en[1].trim() : "",
    fix: fixText && !NONE.test(fixText) ? fixText : null,
    esDone: !!en,
  };
}

/** True when the reply looks like JSON (some models ignore the format); don't show it while streaming. */
export const looksLikeJson = (text: string) => text.trimStart().startsWith("{");

/** Turns the complete reply into the final shape, whatever format the model actually used. */
export function finalizeReply(text: string): TalkReply {
  if (looksLikeJson(text)) {
    const j = extractJson<Partial<TalkReply>>(text);
    if (j?.reply_es) {
      return { reply_es: String(j.reply_es).trim(), reply_en: String(j.reply_en ?? "").trim(), correction: j.correction ? String(j.correction) : null };
    }
  }
  const p = parseTagged(text);
  if (p.es) return { reply_es: p.es, reply_en: p.en, correction: p.fix };
  // No tags at all: treat the whole thing as Lola's Spanish reply.
  return { reply_es: text.replace(/\*\*/g, "").trim(), reply_en: "", correction: null };
}

const ENDS = ".!?…";
const CLOSERS = `"”»')`;

/**
 * Splits off complete sentences from `es`, starting at `from`, for speaking while the text streams.
 * A sentence counts as complete when its end mark is followed by whitespace, or when `final` is true.
 * Returns the sentences and the offset to continue from next time.
 */
export function takeSentences(es: string, from: number, final: boolean): { sentences: string[]; next: number } {
  const sentences: string[] = [];
  let start = from;
  for (let i = from; i < es.length; i++) {
    if (!ENDS.includes(es[i])) continue;
    let end = i + 1;
    while (end < es.length && (ENDS.includes(es[end]) || CLOSERS.includes(es[end]))) end++;
    if (end < es.length && /\s/.test(es[end])) {
      const s = es.slice(start, end).trim();
      if (s) sentences.push(s);
      start = end;
      i = end - 1;
    } else if (end >= es.length) {
      break; // the end mark is the last thing so far: wait, more may come
    }
  }
  if (final) {
    const rest = es.slice(start).trim();
    if (rest) sentences.push(rest);
    start = es.length;
  }
  return { sentences, next: start };
}
