import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { SCENARIOS, TUTOR } from "@/data/lessons";
import { missionFor } from "@/data/missions";
import { baseTalkLevel } from "@/lib/talkLevel";
import { CALL_DEFAULTS, buildCallInstructions, buildCallSession } from "@/lib/callConfig";
import { readJson } from "@/lib/validate";

/**
 * Starts a live call (test): makes a short-lived OpenAI key with Lola's session already set up, and returns it
 * to the browser, which then connects to OpenAI directly over WebRTC. The real API key never leaves the server,
 * and no audio goes through this function, so Vercel's time limits don't matter for the call itself.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    return NextResponse.json({ error: "Live calls need OPENAI_API_KEY in Vercel. Add it, then redeploy." }, { status: 501 });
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
  const model = process.env.OPENAI_REALTIME_MODEL || CALL_DEFAULTS.model;
  const voice = process.env.OPENAI_REALTIME_VOICE || CALL_DEFAULTS.voice;

  const res = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      // A stable, hashed user id, so OpenAI can tell users apart for abuse checks without seeing who they are.
      "OpenAI-Safety-Identifier": createHash("sha256").update(user.id).digest("hex"),
    },
    body: JSON.stringify({ session: buildCallSession({ model, voice, instructions }) }),
    signal: AbortSignal.timeout(15_000),
  }).catch((err: unknown) => {
    console.error("[call] client secret request failed:", err);
    return null;
  });

  if (!res) return NextResponse.json({ error: "Couldn't reach OpenAI. Try again." }, { status: 502 });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.error(`[call] OpenAI ${res.status}: ${text.slice(0, 500)}`);
    const why =
      res.status === 401
        ? "OpenAI didn't accept the API key."
        : res.status === 429
          ? "OpenAI's limit or credit balance is used up."
          : `OpenAI said no (${res.status}).`;
    return NextResponse.json({ error: `${why} The call couldn't start.` }, { status: 502 });
  }

  const data = await res.json();
  const value: unknown = data?.value;
  if (typeof value !== "string") return NextResponse.json({ error: "OpenAI sent no call key." }, { status: 502 });

  return NextResponse.json({
    value,
    model,
    level,
    transcribeModel: process.env.OPENAI_TRANSCRIBE_MODEL || CALL_DEFAULTS.transcribeModel,
  });
}
