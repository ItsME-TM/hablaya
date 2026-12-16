import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { SCENARIOS, TUTOR } from "@/data/lessons";
import { missionFor } from "@/data/missions";
import { baseTalkLevel } from "@/lib/talkLevel";
import { CALL_DEFAULTS, GEMINI_TOKEN_URL, buildCallInstructions, buildCallSetup, buildTokenRequest, liveSocketUrl } from "@/lib/callConfig";
import { readJson } from "@/lib/validate";

/**
 * Starts a live call (test): makes a single-use Gemini token with Lola's session locked in, and returns the
 * WebSocket address to the browser, which then talks to Gemini directly. The real API key never leaves the
 * server, and no audio goes through this function, so Vercel's time limits don't matter for the call itself.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "Live calls need GEMINI_API_KEY in Vercel. Add it, then redeploy." }, { status: 501 });
  }

  const body = await readJson(req);
  const scenario = SCENARIOS.find((s) => s.id === body?.scenarioId) ?? SCENARIOS[0];

  // Same personalisation as Talk: weakest words, sass setting and a level from overall progress.
  const [{ data: weak }, { data: profile }, { count: wordsLearned }, { count: conversations }] = await Promise.all([
    supabase.from("user_words").select("term").eq("user_id", user.id).order("times_wrong", { ascending: false }).limit(8),
    supabase.from("profiles").select("sass").eq("id", user.id).maybeSingle(),
    supabase.from("user_words").select("*", { count: "exact", head: true }).gte("times_correct", 1),
    supabase.from("conversations").select("*", { count: "exact", head: true }),
  ]);
  const level = baseTalkLevel(wordsLearned ?? 0, conversations ?? 0);

  const instructions = buildCallInstructions({
    persona: TUTOR.persona,
    tutorName: TUTOR.name,
    scene: scenario,
    level,
    mild: profile?.sass === "mild",
    weakList: (weak ?? []).map((w) => w.term).join(", ") || "none yet",
    mission: missionFor(scenario.id),
  });
  const model = process.env.GEMINI_LIVE_MODEL || CALL_DEFAULTS.model;
  const voice = process.env.GEMINI_LIVE_VOICE || CALL_DEFAULTS.voice;
  const setup = buildCallSetup({ model, voice, instructions });

  const res = await fetch(GEMINI_TOKEN_URL, {
    method: "POST",
    headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify(buildTokenRequest(setup)),
    signal: AbortSignal.timeout(15_000),
  }).catch((err: unknown) => {
    console.error("[call] token request failed:", err);
    return null;
  });

  if (!res) return NextResponse.json({ error: "Couldn't reach Gemini. Try again." }, { status: 502 });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.error(`[call] Gemini ${res.status}: ${text.slice(0, 500)}`);
    const why =
      res.status === 400 || res.status === 401 || res.status === 403
        ? "Gemini didn't accept the API key or the call settings."
        : res.status === 429
          ? "Gemini's free limit is used up for now."
          : `Gemini said no (${res.status}).`;
    return NextResponse.json({ error: `${why} The call couldn't start.` }, { status: 502 });
  }

  const data = await res.json().catch(() => null);
  const token: unknown = data?.name;
  if (typeof token !== "string") return NextResponse.json({ error: "Gemini sent no call token." }, { status: 502 });

  return NextResponse.json({ url: liveSocketUrl(token), model: setup.model, level });
}
