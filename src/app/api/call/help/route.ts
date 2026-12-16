import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { SCENARIOS, TUTOR } from "@/data/lessons";
import { HELP_DEFAULTS, HELP_MAX_CHARS, buildHelpPrompt, cleanHelpLines, parseHelp, type CallHelp } from "@/lib/callConfig";
import { int, readJson, str } from "@/lib/validate";
import type { TalkLevel } from "@/lib/talkLevel";

/**
 * Help during a live call: the English of Lola's latest line and 3 short replies the learner could say.
 * Uses Gemini's free text model on the same GEMINI_API_KEY as the call, and Groq's free model (GROQ_API_KEY,
 * already used for voice input) if Gemini is busy or missing. Nothing is saved.
 */
export async function POST(req: Request) {
  const { user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await readJson(req);
  const latest = str(body?.latest, HELP_MAX_CHARS);
  if (!latest) return NextResponse.json({ error: "Nothing to translate." }, { status: 400 });
  const scenario = SCENARIOS.find((s) => s.id === body?.scenarioId) ?? SCENARIOS[0];
  const level = int(body?.level, 1, 5, 2) as TalkLevel;
  const { system, user: prompt } = buildHelpPrompt({
    tutorName: TUTOR.name,
    scenePrompt: scenario.prompt,
    level,
    lines: cleanHelpLines(body?.lines),
    latest,
  });

  const help = (await fromGemini(system, prompt)) ?? (await fromGroq(system, prompt));
  if (!help) return NextResponse.json({ error: "No help right now. Try again in a moment." }, { status: 502 });
  return NextResponse.json(help);
}

async function fromGemini(system: string, prompt: string): Promise<CallHelp | null> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_HELP_MODEL || HELP_DEFAULTS.gemini;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.5, maxOutputTokens: 500 },
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      console.error(`[call help] Gemini ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
      return null;
    }
    const data = await res.json();
    const text = (data?.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
    return parseHelp(text);
  } catch (err) {
    console.error("[call help] Gemini failed:", err);
    return null;
  }
}

async function fromGroq(system: string, prompt: string): Promise<CallHelp | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key) return null;
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.GROQ_HELP_MODEL || HELP_DEFAULTS.groq,
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
        response_format: { type: "json_object" },
        temperature: 0.5,
        max_tokens: 500,
      }),
      signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      console.error(`[call help] Groq ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
      return null;
    }
    const data = await res.json();
    return parseHelp(data?.choices?.[0]?.message?.content ?? "");
  } catch (err) {
    console.error("[call help] Groq failed:", err);
    return null;
  }
}
