/** What a saved call keeps: who spoke and what they said, short and capped, nothing else. */
export type CallLogLine = { who: "you" | "lola"; text: string };

export const CALL_LOG_MAX_LINES = 120;
export const CALL_LOG_MAX_CHARS = 300;

export function cleanCallLines(v: unknown): CallLogLine[] {
  if (!Array.isArray(v)) return [];
  const out: CallLogLine[] = [];
  for (const raw of v) {
    const l = raw as Partial<CallLogLine> | null;
    if (!l || (l.who !== "you" && l.who !== "lola") || typeof l.text !== "string") continue;
    const text = l.text.replace(/\s+/g, " ").trim().slice(0, CALL_LOG_MAX_CHARS);
    if (text) out.push({ who: l.who, text });
    if (out.length >= CALL_LOG_MAX_LINES) break;
  }
  return out;
}
