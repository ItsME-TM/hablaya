/**
 * Daily limit on AI requests per learner (Talk replies, call starts and call help, word lookups, AI lessons),
 * so one account can't use up the shared free Gemini / OpenRouter keys. Admins (ADMIN_EMAILS) have no limit.
 * The count lives in Supabase (migration 0017, use_ai()). Pure parts here so the tests (plain Node) can load them.
 */
import { isAdminEmail } from "./jobRuns.ts";

export const DEFAULT_AI_DAILY_LIMIT = 30;

/** AI_DAILY_LIMIT from the environment when it is a whole number from 1 up, else 30. */
export function aiDailyLimit(raw: string | undefined = process.env.AI_DAILY_LIMIT): number {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 ? n : DEFAULT_AI_DAILY_LIMIT;
}

export type AiAllowance = { allowed: true } | { allowed: false; error: string };

export function limitMessage(limit: number): string {
  return `You've used today's ${limit} AI requests. They reset at 5:30 AM Sri Lanka time (midnight UTC).`;
}

type RpcClient = {
  rpc: (fn: "use_ai", args: { p_limit: number }) => PromiseLike<{ data: unknown; error: { message: string } | null }>;
};

/**
 * Counts one AI request for this learner and says whether it may go ahead. Admins are never counted.
 * If the count can't be read (for example migration 0017 hasn't been run yet), the request goes ahead,
 * so the app keeps working; the problem is logged.
 */
export async function countAiRequest(
  supabase: RpcClient,
  user: { email?: string | null },
  opts: { limit?: number; adminEmails?: string } = {},
): Promise<AiAllowance> {
  if (isAdminEmail(user.email, opts.adminEmails ?? process.env.ADMIN_EMAILS ?? "")) return { allowed: true };
  const limit = opts.limit ?? aiDailyLimit();
  try {
    const { data, error } = await supabase.rpc("use_ai", { p_limit: limit });
    if (error) {
      console.error("[ai-limit] use_ai failed, letting the request through:", error.message);
      return { allowed: true };
    }
    const row = (Array.isArray(data) ? data[0] : data) as { allowed?: unknown } | null | undefined;
    if (row && row.allowed === false) return { allowed: false, error: limitMessage(limit) };
    return { allowed: true };
  } catch (err) {
    console.error("[ai-limit] use_ai threw, letting the request through:", err);
    return { allowed: true };
  }
}
