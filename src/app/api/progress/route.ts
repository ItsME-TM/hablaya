import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { PASS_SCORE } from "@/lib/score";
import { XP } from "@/lib/progress";
import { checkBadges, recordActivity, safeDay } from "@/lib/awards";
import { getLesson } from "@/lib/lessonSource";
import { LESSONS, UNITS } from "@/data/lessons";
import { STORIES } from "@/data/stories";
import { int, oneOf, readJson, str } from "@/lib/validate";

const KINDS = ["lesson", "review", "story", "placement", "game"] as const;
/** Finishing the same kind of activity again within this window earns nothing (stops XP farming). */
const COOLDOWN_SECONDS = 45;

/**
 * Called when a lesson, review, story, placement test or game is finished: bonus XP, crowns, hearts, badges.
 * The server doesn't trust the browser's results: it checks the attempts saved during the session.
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
  const { count: recentSessions } = await supabase
    .from("sessions")
    .select("*", { count: "exact", head: true })
    .eq("kind", kind)
    .gte("started_at", new Date(now - COOLDOWN_SECONDS * 1000).toISOString());
  if ((recentSessions ?? 0) > 0) return NextResponse.json({ error: "Already counted. Take a breath." }, { status: 429 });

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
    const best = Math.round(mine.reduce((s, a) => s + a.score, 0) / mine.length);
    xp = XP.lessonBonus + (perfect ? XP.perfectBonus : 0);
    crowns = await addCrown(supabase, lesson.slug, best, false);
  } else if (kind === "story") {
    const story = STORIES.find((s) => s.id === body.slug);
    if (!story) return NextResponse.json({ error: "Unknown story" }, { status: 404 });
    const best = clientScores.length ? Math.round(clientScores.reduce((a, b) => a + b, 0) / clientScores.length) : 0;
    xp = XP.storyBonus;
    crowns = await addCrown(supabase, `story:${story.id}`, best, false);
    extra.push("first_story");
  } else if (kind === "review") {
    if (attempts.length === 0) return NextResponse.json({ error: "No answers were saved for this review." }, { status: 400 });
    xp = XP.reviewBonus;
    await supabase.rpc("change_hearts", { p_delta: 1 }); // reviewing earns a heart back
  } else if (kind === "game") {
    // Games run in the browser, so there's nothing to verify: a small bonus, and the cooldown above
    // stops farming it.
    xp = XP.gameBonus;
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

  const [froze] = await Promise.all([
    recordActivity(supabase, day, xp, seconds, kind === "lesson" ? 1 : 0),
    supabase.from("sessions").insert({ user_id: user.id, kind, seconds }),
  ]);
  const [{ badges, streak }, { data: profile }, { data: todayRow }] = await Promise.all([
    checkBadges(supabase, user.id, { day, perfect, hour, extra }),
    supabase.from("profiles").select("xp, daily_goal_xp").maybeSingle(),
    supabase.from("daily_activity").select("xp").eq("day", day).maybeSingle(),
  ]);

  // The after-state (total XP, today's XP, goal) lets the browser celebrate what's new: level up, goal reached.
  return NextResponse.json({
    xp,
    perfect,
    crowns,
    streak,
    froze,
    badges,
    totalXp: profile?.xp ?? null,
    todayXp: todayRow?.xp ?? null,
    goal: profile?.daily_goal_xp ?? null,
  });
}

/** Adds a crown (max 5) in one locked DB call, or just marks the lesson done (placement). */
async function addCrown(supabase: Awaited<ReturnType<typeof getUser>>["supabase"], slug: string, score: number, atLeastOne: boolean) {
  const { data } = await supabase.rpc("add_crown", { p_slug: slug, p_score: score, p_at_least_one: atLeastOne });
  return typeof data === "number" ? data : null;
}
