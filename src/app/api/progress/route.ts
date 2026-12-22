import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { PASS_SCORE } from "@/lib/score";
import { XP } from "@/lib/progress";
import { checkBadges, recordActivity, safeDay } from "@/lib/awards";
import { getLesson } from "@/lib/lessonSource";
import { LESSONS, UNITS } from "@/data/lessons";
import { STORIES } from "@/data/stories";
import { int, oneOf, readJson, str } from "@/lib/validate";
import {
  GEMS,
  LEGENDARY_CROWNS,
  LEGENDARY_MAX_MISSES,
  LEGENDARY_XP_BONUS,
  PERFECT_BOOST_MINUTES,
  xpMultiplier,
} from "@/lib/rewards";
import { JUMP_MAX_MISSES, jumpPlan, jumpQuestionCount } from "@/lib/jump";

const KINDS = ["lesson", "review", "story", "placement", "game", "jump"] as const;
/** Finishing the same kind of activity again within this window earns nothing (stops XP farming). */
const COOLDOWN_SECONDS = 45;
/** Sessions finished offline longer ago than this count as finished now. */
const MAX_OFFLINE_MS = 7 * 864e5;

/**
 * Called when a lesson, review, story, placement test or game is finished: bonus XP, crowns, hearts, badges,
 * gems and (for a perfect lesson) a short double-XP boost. `legendary: true` with a lesson = the hard run of a
 * mastered lesson. The server doesn't trust the browser's results: it checks the attempts saved during the session.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await readJson(req);
  if (!body || !KINDS.includes(body.kind as (typeof KINDS)[number])) {
    return NextResponse.json({ error: "Unknown activity" }, { status: 400 });
  }
  const kind = oneOf(body.kind, KINDS, "lesson");
  const day = safeDay(body.day);
  const seconds = int(body.seconds, 0, 3 * 3600, 0);
  const hour = typeof body.hour === "number" ? int(body.hour, 0, 23, 0) : null;
  const clientScores = Array.isArray(body.scores) ? body.scores.map((s) => int(s, 0, 100, 0)).slice(0, 200) : [];

  const now = Date.now();
  // Finished offline and sent now (outbox.ts): the cooldown compares when sessions really ended, not when they arrive.
  const queuedAt = typeof body.queuedAt === "number" && body.queuedAt > now - MAX_OFFLINE_MS && body.queuedAt < now ? body.queuedAt : null;
  const endedAt = queuedAt ?? now;
  // The wallet is read up front, alongside the cooldown check: a running boost doubles this bonus inside
  // record_activity, so the reply needs it to show the real XP. (Before migration 0004 the read just fails.)
  const [{ count: recentSessions }, { data: walletBefore }] = await Promise.all([
    supabase
      .from("sessions")
      .select("*", { count: "exact", head: true })
      .eq("kind", kind)
      .gte("started_at", new Date(endedAt - COOLDOWN_SECONDS * 1000).toISOString())
      .lte("started_at", new Date(endedAt + COOLDOWN_SECONDS * 1000).toISOString()),
    supabase.from("wallets").select("xp_boost_until").maybeSingle(),
  ]);
  if ((recentSessions ?? 0) > 0) {
    // A queued one would hit the same cooldown every time it is retried, so it gets a final "no" (409).
    return NextResponse.json({ error: "Already counted. Take a breath." }, { status: queuedAt ? 409 : 429 });
  }

  // Answers saved during this session (with a little slack for slow saves). Game answers (mode "game")
  // don't count: games aren't checked, so they mustn't unlock lesson crowns, placement or review rewards.
  const windowStart = new Date(now - Math.min(seconds + 120, 3 * 3600) * 1000).toISOString();
  const { data: recent } = await supabase
    .from("attempts")
    .select("target, score")
    .gte("created_at", windowStart)
    .neq("mode", "game")
    .limit(500);
  const attempts = (recent ?? []) as { target: string; score: number }[];

  let xp = 0;
  let crowns: number | null = null;
  let perfect = false;
  let gems = 0;
  let boostMinutes = 0;
  let legendary = false;
  const extra: string[] = [];

  if (kind === "lesson") {
    const slug = str(body.slug, 80);
    const lesson = slug ? await getLesson(supabase, slug) : null;
    if (!lesson) return NextResponse.json({ error: "Unknown lesson" }, { status: 404 });
    const targets = new Set(lesson.items.map((i) => i.es));
    const mine = attempts.filter((a) => targets.has(a.target));
    if (mine.length < Math.min(3, lesson.items.length)) {
      return NextResponse.json({ error: "No answers were saved for this lesson." }, { status: 400 });
    }
    perfect = clientScores.length > 0 && clientScores.every((s) => s >= PASS_SCORE) && mine.every((a) => a.score >= PASS_SCORE);

    if (body.legendary === true) {
      const result = await finishLegendary(supabase, lesson.slug, lesson.items.length, mine);
      if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
      legendary = true;
      crowns = LEGENDARY_CROWNS;
      xp = LEGENDARY_XP_BONUS;
      // Only the first legendary pass pays gems; later ones are for fun (and XP).
      gems = result.first ? GEMS.legendary : 0;
    } else {
      const best = Math.round(mine.reduce((s, a) => s + a.score, 0) / mine.length);
      xp = XP.lessonBonus + (perfect ? XP.perfectBonus : 0);
      gems = GEMS.lesson + (perfect ? GEMS.perfectLesson : 0);
      boostMinutes = perfect ? PERFECT_BOOST_MINUTES : 0;
      crowns = await addCrown(supabase, lesson.slug, best, false);
    }
  } else if (kind === "story") {
    const story = STORIES.find((s) => s.id === body.slug);
    if (!story) return NextResponse.json({ error: "Unknown story" }, { status: 404 });
    const best = clientScores.length ? Math.round(clientScores.reduce((a, b) => a + b, 0) / clientScores.length) : 0;
    xp = XP.storyBonus;
    gems = GEMS.story;
    crowns = await addCrown(supabase, `story:${story.id}`, best, false);
    extra.push("first_story");
  } else if (kind === "review") {
    if (attempts.length === 0) return NextResponse.json({ error: "No answers were saved for this review." }, { status: 400 });
    xp = XP.reviewBonus;
    gems = GEMS.review;
    await supabase.rpc("change_hearts", { p_delta: 1 }); // reviewing earns a heart back
  } else if (kind === "jump") {
    // Jump test: checked against the saved answers on the units it skips, then those lessons count as done.
    const result = await finishJump(supabase, int(body.unit, 0, UNITS.length - 1, -1), attempts);
    if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
    xp = XP.placementBonus;
  } else if (kind === "game") {
    // Games run in the browser, so there's nothing to verify: a small bonus, and the cooldown above
    // stops farming it.
    xp = XP.gameBonus;
    gems = GEMS.game;
    extra.push("first_game");
  } else {
    // Placement: one question per unit ("unit:<index>"). Units count as done in path order, up to the
    // first one that wasn't claimed or whose question wasn't really answered correctly.
    xp = XP.placementBonus;
    extra.push("placement");
    const claimed = new Set(Array.isArray(body.passedSlugs) ? body.passedSlugs.filter((s): s is string => typeof s === "string") : []);
    const passedTargets = new Set(attempts.filter((a) => a.score >= PASS_SCORE).map((a) => a.target));
    for (let i = 0; i < UNITS.length; i++) {
      if (!claimed.has(`unit:${i}`)) break;
      const slugs = UNITS[i].slugs;
      const right = LESSONS.filter((l) => slugs.includes(l.slug)).some((l) => l.items.some((it) => passedTargets.has(it.es)));
      if (!right) break;
      await Promise.all(slugs.map((s) => addCrown(supabase, s, 100, true)));
    }
  }

  const multiplier = xpMultiplier(walletBefore?.xp_boost_until ?? null, now);

  const [froze] = await Promise.all([
    recordActivity(supabase, day, xp, seconds, kind === "lesson" ? 1 : 0),
    supabase.from("sessions").insert({ user_id: user.id, kind, seconds, started_at: new Date(endedAt).toISOString() }),
  ]);
  // After record_activity, so a boost started by this finish doesn't double its own bonus.
  const wallet = gems > 0 || boostMinutes > 0 ? await rewardWallet(supabase, gems, boostMinutes) : null;
  const [{ badges, streak }, { data: profile }, { data: todayRow }] = await Promise.all([
    checkBadges(supabase, user.id, { day, perfect, hour, extra }),
    supabase.from("profiles").select("xp, daily_goal_xp").maybeSingle(),
    supabase.from("daily_activity").select("xp").eq("day", day).maybeSingle(),
  ]);

  // The after-state (total XP, today's XP, goal) lets the browser celebrate what's new: level up, goal reached.
  return NextResponse.json({
    xp: xp * multiplier,
    perfect,
    legendary,
    gems: wallet ? gems : 0,
    gemsTotal: wallet?.gems ?? null,
    boostMinutes: wallet ? boostMinutes : 0,
    boostUntil: wallet?.xp_boost_until ?? null,
    crowns,
    streak,
    froze,
    badges,
    totalXp: profile?.xp ?? null,
    todayXp: todayRow?.xp ?? null,
    goal: profile?.daily_goal_xp ?? null,
  });
}

type Supabase = Awaited<ReturnType<typeof getUser>>["supabase"];

/**
 * Checks a legendary run and marks the lesson legendary. The lesson must be mastered (5 crowns), and the saved
 * answers must cover every phrase with at most LEGENDARY_MAX_MISSES misses. `first` = not legendary before.
 */
async function finishLegendary(
  supabase: Supabase,
  slug: string,
  phraseCount: number,
  answers: { score: number }[],
): Promise<{ first: boolean } | { error: string }> {
  const { data: progress } = await supabase.from("lesson_progress").select("crowns, legendary").eq("lesson_slug", slug).maybeSingle();
  if (!progress || progress.crowns < LEGENDARY_CROWNS) return { error: "Master this lesson first (5 crowns)." };
  if (answers.length < phraseCount) return { error: "Not every phrase was answered." };
  const misses = answers.filter((a) => a.score < PASS_SCORE).length;
  if (misses > LEGENDARY_MAX_MISSES) return { error: "Too many misses for legendary." };

  const { error } = await supabase.from("lesson_progress").update({ legendary: true }).eq("lesson_slug", slug);
  if (error) return { error: "Couldn't save the legendary result." };
  return { first: !progress.legendary };
}

/**
 * Checks a jump test and marks the skipped lessons done. The jump must still be allowed from where the learner
 * is now, the saved answers must cover enough of the skipped phrases, with at most JUMP_MAX_MISSES misses.
 */
async function finishJump(
  supabase: Supabase,
  unit: number,
  answers: { target: string; score: number }[],
): Promise<{ done: number } | { error: string }> {
  const { data: progress } = await supabase.from("lesson_progress").select("lesson_slug").gt("crowns", 0);
  const plan = jumpPlan((progress ?? []).map((p) => p.lesson_slug as string), unit);
  if (!plan) return { error: "You can't jump there from where you are." };

  const skipped = new Set(plan.slugs);
  const targets = new Set(LESSONS.filter((l) => skipped.has(l.slug)).flatMap((l) => l.items.map((i) => i.es)));
  const mine = answers.filter((a) => targets.has(a.target));
  if (mine.length < jumpQuestionCount(plan.slugs)) return { error: "Not every question was answered." };
  const misses = mine.filter((a) => a.score < PASS_SCORE).length;
  if (misses > JUMP_MAX_MISSES) return { error: "Too many misses to jump." };

  await Promise.all(plan.slugs.map((slug) => addCrown(supabase, slug, 100, true)));
  return { done: plan.slugs.length };
}

/** Gems and boost minutes in one locked call. Null when it failed (e.g. migration 0004 not run yet). */
async function rewardWallet(supabase: Supabase, gems: number, boostMinutes: number) {
  const { data, error } = await supabase.rpc("wallet_reward", { p_gems: gems, p_boost_minutes: boostMinutes });
  if (error || !Array.isArray(data) || !data[0]) return null;
  return data[0] as { gems: number; xp_boost_until: string | null };
}

/** Adds a crown (max 5) in one locked DB call, or just marks the lesson done (placement). */
async function addCrown(supabase: Supabase, slug: string, score: number, atLeastOne: boolean) {
  const { data } = await supabase.rpc("add_crown", { p_slug: slug, p_score: score, p_at_least_one: atLeastOne });
  return typeof data === "number" ? data : null;
}
