import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { geminiChat, hasGemini } from "@/lib/gemini";
import { chat } from "@/lib/openrouter";
import { readJson } from "@/lib/validate";
import { errorText, finishRun, logRejected, runOrigin, startRun } from "@/lib/jobRuns";
import {
  askedDay,
  MAX_MISTAKES_PER_RUN,
  RETENTION,
  cardsPrompt,
  dailyCounts,
  dailyLevel,
  daysToProcess,
  isStale,
  learnerLines,
  parseCards,
  parseDayStats,
  pickFocus,
  shiftDay,
  type Card,
  type WordRow,
} from "@/lib/adaptive";

/** Vercel Hobby stops a function after about 60 s; stop taking new learners well before that. */
const TIME_BUDGET_MS = 40_000;
export const maxDuration = 60;

/**
 * The daily learning job. Called once a day by .github/workflows/adaptive-daily.yml (and by hand from the
 * Actions tab) with `Authorization: Bearer <ADAPTIVE_CRON_SECRET>` (or REMINDER_CRON_SECRET if that's the only
 * one set). Public path in middleware; the secret is the lock. Needs SUPABASE_SERVICE_ROLE_KEY and migration 0012.
 *
 * Body (all optional): {"day": "YYYY-MM-DD"} to redo one day, {"cursor": "<user id>"} to carry on a day that
 * ran out of time. Answers {"more": true, ...} while there's still work; the workflow calls again until false.
 * Each call: finds the next unfinished UTC day (catching up to 7 missed days), handles the learners active that
 * day, and once every day is done, tidies old data. Safe to run again: records are upserts, mistakes and calls
 * are marked when used, and the cleanup counts each old day once.
 */
export async function POST(req: Request) {
  const secret = process.env.ADAPTIVE_CRON_SECRET || process.env.REMINDER_CRON_SECRET;
  const admin = createAdminClient();
  const origin = runOrigin(req.headers);
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    if (admin) await logRejected(admin, "adaptive-daily", origin);
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }
  if (!admin) return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY isn't set on this server." }, { status: 503 });

  // Every call goes in the run log (/admin/runs), with what it did or why it failed.
  const logged = await startRun(admin, "adaptive-daily", origin);
  try {
    const { status, body } = await runJob(req, admin);
    const failed = Number(body.failed) || 0;
    await finishRun(admin, logged, {
      ok: status < 400 && failed === 0,
      httpStatus: status,
      summary: body,
      error: typeof body.error === "string" ? body.error : failed ? `${failed} learner(s) failed. First error: ${String(body.first_error ?? "unknown")}` : null,
    });
    return NextResponse.json(body, { status });
  } catch (err) {
    console.error("[adaptive] run failed:", err);
    await finishRun(admin, logged, { ok: false, httpStatus: 500, error: errorText(err) });
    return NextResponse.json({ error: errorText(err) }, { status: 500 });
  }
}

type Result = { status: number; body: Record<string, unknown> };
const answer = (body: Record<string, unknown>, status = 200): Result => ({ status, body });

async function runJob(req: Request, admin: SupabaseClient): Promise<Result> {
  const startedAt = Date.now();
  const now = new Date();
  const body: Record<string, unknown> = (await readJson(req)) ?? {};
  const cursor = typeof body.cursor === "string" && /^[0-9a-f-]{36}$/i.test(body.cursor) ? body.cursor : null;
  const pick = askedDay(body.day, now);
  if (pick.error) return answer({ error: pick.error }, 400);
  const asked = pick.day;

  // Which day: the one asked for, or the oldest finished day the job hasn't done yet.
  let day = asked;
  let remaining: string[] = [];
  if (!day) {
    const { data: last, error } = await admin
      .from("adaptive_runs")
      .select("day")
      .not("finished_at", "is", null)
      .order("day", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) return answer({ error: `Run migration 0012 first (${error.message})` }, 500);
    remaining = daysToProcess((last?.day as string | undefined) ?? null, now);
    day = remaining[0] ?? null;
  }

  if (!day) {
    // Every day is done: keep the tables small, then stop.
    const { data: cleaned, error } = await admin.rpc("adaptive_cleanup", {
      p_daily_days: RETENTION.dailyDays,
      p_raw_days: RETENTION.rawDays,
      p_mistake_days: RETENTION.mistakeDays,
      p_call_text_days: RETENTION.callTextDays,
      p_call_days: RETENTION.callDays,
      p_chat_text_days: RETENTION.chatTextDays,
    });
    if (error) return answer({ error: `Cleanup failed: ${error.message}` }, 500);
    return answer({ more: false, cleaned });
  }

  if (!cursor) {
    await admin.from("adaptive_runs").upsert({ day, started_at: now.toISOString(), finished_at: null, users: 0, cards_added: 0, error: null });
  }

  const { data: active, error: activeError } = await admin.rpc("adaptive_active_users", { p_day: day });
  if (activeError) return answer({ error: activeError.message }, 500);
  const users = ((active ?? []) as { user_id: string }[]).map((r) => r.user_id).filter((id) => !cursor || id > cursor);

  let done = 0;
  let cards = 0;
  const failed: string[] = [];
  let firstError: string | null = null;
  for (const userId of users) {
    if (Date.now() - startedAt > TIME_BUDGET_MS) {
      await addToRun(admin, day, done, cards, failed.length, false);
      return answer({ more: true, day, cursor: users[done - 1] ?? cursor, done, cards, failed: failed.length, first_error: firstError });
    }
    try {
      cards += await processLearner(admin, userId, day, now);
    } catch (err) {
      console.error(`[adaptive] ${day} learner failed:`, err);
      failed.push(userId);
      firstError ??= errorText(err).slice(0, 300);
    }
    done++;
  }

  // The day is finished.
  await addToRun(admin, day, done, cards, failed.length, true);

  // One more call does the next missed day, or the cleanup.
  return answer({ more: !asked, day, cursor: null, done, cards, failed: failed.length, first_error: firstError });
}

/** Adds one call's counts to the day's run row (a day can take several calls), and marks it finished. */
async function addToRun(admin: SupabaseClient, day: string, users: number, cards: number, failed: number, finished: boolean) {
  const { data: run } = await admin.from("adaptive_runs").select("users, cards_added, error").eq("day", day).maybeSingle();
  await admin
    .from("adaptive_runs")
    .update({
      users: ((run?.users as number) ?? 0) + users,
      cards_added: ((run?.cards_added as number) ?? 0) + cards,
      error: failed ? `${failed} learner(s) failed` : ((run?.error as string | null) ?? null),
      ...(finished ? { finished_at: new Date().toISOString() } : {}),
    })
    .eq("day", day);
}

/** One learner, one day: the progress record, new Review cards, and the level and focus words. */
async function processLearner(admin: SupabaseClient, userId: string, day: string, now: Date): Promise<number> {
  const { data: rawStats, error } = await admin.rpc("adaptive_user_day", { p_user: userId, p_day: day });
  if (error) throw new Error(error.message);
  const stats = parseDayStats(rawStats);

  const cardsAdded = await mistakesToCards(admin, userId, now);

  const [{ data: week }, { data: words }] = await Promise.all([
    admin
      .from("learner_daily")
      .select("talk_turns, talk_corrections")
      .eq("user_id", userId)
      .gte("day", shiftDay(day, -6))
      .lt("day", day),
    admin
      .from("user_words")
      .select("term, times_correct, times_wrong, repetitions, last_score, next_review")
      .eq("user_id", userId)
      .limit(3000),
  ]);
  const last7 = (week ?? []).reduce(
    (sum, d) => ({ turns: sum.turns + (d.talk_turns as number), corrections: sum.corrections + (d.talk_corrections as number) }),
    { turns: stats.talk_turns, corrections: stats.talk_corrections },
  );
  const level = dailyLevel(stats.words_learned, stats.conversations, last7);
  const { focus, strong } = pickFocus((words ?? []) as WordRow[], now);

  const [{ error: dailyError }, { error: focusError }] = await Promise.all([
    admin.from("learner_daily").upsert({
      user_id: userId,
      day,
      ...dailyCounts(stats),
      cards_added: cardsAdded,
      talk_level: level,
      focus_terms: focus,
      computed_at: now.toISOString(),
    }),
    admin.from("learner_focus").upsert({
      user_id: userId,
      talk_level: level,
      focus_terms: focus,
      strong_terms: strong,
      recent_scenes: stats.recent_scenes,
      updated_at: now.toISOString(),
    }),
  ]);
  if (dailyError || focusError) throw new Error((dailyError ?? focusError)!.message);
  return cardsAdded;
}

/**
 * Turns the learner's Talk corrections and call lines not used yet into Review cards due now. Rows are marked
 * used only when the AI answered, so a failed day is retried next time (and dropped after a week).
 */
async function mistakesToCards(admin: SupabaseClient, userId: string, now: Date): Promise<number> {
  const [{ data: mistakes }, { data: calls }] = await Promise.all([
    admin
      .from("learning_mistakes")
      .select("id, said, fix, scenario, created_at")
      .eq("user_id", userId)
      .is("processed_at", null)
      .order("created_at", { ascending: true })
      .limit(MAX_MISTAKES_PER_RUN),
    admin
      .from("call_logs")
      .select("id, turns, started_at")
      .eq("user_id", userId)
      .is("processed_at", null)
      .order("started_at", { ascending: false })
      .limit(5),
  ]);
  const mistakeRows = (mistakes ?? []) as { id: string; said: string; fix: string; scenario: string | null; created_at: string }[];
  const callRows = (calls ?? []) as { id: string; turns: unknown; started_at: string }[];
  if (!mistakeRows.length && !callRows.length) return 0;

  const { system, user } = cardsPrompt(mistakeRows, learnerLines(callRows));
  const messages = [
    { role: "system" as const, content: system },
    { role: "user" as const, content: user },
  ];
  let cards: Card[] | null = null;
  try {
    const text = hasGemini()
      ? await geminiChat(messages, { maxTokens: 800, timeoutMs: 12_000 })
      : await chat(messages, { json: true, maxTokens: 800, timeoutMs: 12_000, attempts: 1 });
    cards = parseCards(text);
  } catch (err) {
    console.warn("[adaptive] no cards this time:", err instanceof Error ? err.message : err);
  }

  const stamp = now.toISOString();
  const useMistakes = mistakeRows.filter((m) => cards || isStale(m.created_at, now)).map((m) => m.id);
  const useCalls = callRows.filter((c) => cards || isStale(c.started_at, now)).map((c) => c.id);

  let added = 0;
  if (cards?.length) {
    const terms = cards.map((c) => c.es);
    const { data: existing } = await admin.from("user_words").select("term").eq("user_id", userId).in("term", terms);
    const known = new Set((existing ?? []).map((w) => w.term as string));
    const fresh = cards.filter((c) => !known.has(c.es));
    if (fresh.length) {
      const { error } = await admin.from("user_words").upsert(
        fresh.map((c) => ({ user_id: userId, term: c.es, translation: c.en, lesson_slug: "talk-mistakes", next_review: stamp })),
        { onConflict: "user_id,term", ignoreDuplicates: true },
      );
      if (error) throw new Error(error.message);
      added = fresh.length;
    }
    // Words they already had come up in Review again now.
    if (known.size) {
      await admin.from("user_words").update({ next_review: stamp }).eq("user_id", userId).in("term", [...known]).gt("next_review", stamp);
    }
  }

  await Promise.all([
    useMistakes.length ? admin.from("learning_mistakes").update({ processed_at: stamp }).in("id", useMistakes) : null,
    useCalls.length ? admin.from("call_logs").update({ processed_at: stamp }).in("id", useCalls) : null,
  ]);
  return added;
}
