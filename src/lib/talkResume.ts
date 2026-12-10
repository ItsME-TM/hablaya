/**
 * The Talk conversation in progress, kept in localStorage so a refresh or a dropped connection
 * can pick it up again instead of starting over (and spending free AI quota on a new opening).
 * Per device only; the server copy in `conversations` stays the record.
 */

export type SavedTurn = { role: "user" | "assistant"; content: string; en?: string; correction?: string | null };
/** `goals` = mission goals reached so far (1-based), for scenes with a mission. */
export type SavedTalk = { conversationId: string; scenarioId: string; turns: SavedTurn[]; savedAt: number; goals?: number[] };

const KEY = "hablaya-talk";
/** Older than this, the scene has gone cold: start fresh. */
export const RESUME_FOR_MS = 2 * 60 * 60_000;

/** Checks a stored value; null when it's missing, malformed, empty or too old. */
export function parseSavedTalk(raw: string | null, now: number): SavedTalk | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (typeof v?.conversationId !== "string" || typeof v?.scenarioId !== "string" || typeof v?.savedAt !== "number") return null;
    if (now - v.savedAt > RESUME_FOR_MS || !Array.isArray(v.turns)) return null;
    const turns: SavedTurn[] = v.turns
      .filter((t: SavedTurn) => (t?.role === "user" || t?.role === "assistant") && typeof t.content === "string")
      .map((t: SavedTurn) => ({
        role: t.role,
        content: t.content,
        ...(typeof t.en === "string" ? { en: t.en } : {}),
        ...(typeof t.correction === "string" ? { correction: t.correction } : {}),
      }));
    // Only worth offering once the learner has actually said something.
    if (!turns.some((t) => t.role === "user")) return null;
    const goals = Array.isArray(v.goals) ? v.goals.filter((n: unknown): n is number => Number.isInteger(n) && (n as number) > 0) : [];
    return { conversationId: v.conversationId, scenarioId: v.scenarioId, turns, savedAt: v.savedAt, ...(goals.length ? { goals } : {}) };
  } catch {
    return null;
  }
}

export function loadTalk(): SavedTalk | null {
  try {
    return parseSavedTalk(localStorage.getItem(KEY), Date.now());
  } catch {
    return null;
  }
}

export function saveTalk(talk: Omit<SavedTalk, "savedAt">) {
  try {
    const turns = talk.turns.slice(-40).map(({ role, content, en, correction }) => ({ role, content, en, correction }));
    localStorage.setItem(KEY, JSON.stringify({ ...talk, turns, savedAt: Date.now() }));
  } catch {}
}

export function clearTalk() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
