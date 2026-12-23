import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { countAiRequest } from "@/lib/aiLimit";
import { aiErrorMessage, chat, extractJson } from "@/lib/openrouter";
import { awardBadges } from "@/lib/awards";
import { readJson } from "@/lib/validate";
import { loadLearnerContext } from "@/lib/learnerContext";

type Generated = { title: string; emoji?: string; items: { es: string; en: string; note?: string }[] };

/** Writes a short A1 lesson on the learner's topic with the AI and saves it to lessons / lesson_items. */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await readJson(req);
  const clean = typeof body?.topic === "string" ? body.topic.trim().slice(0, 60) : "";
  if (!clean) return NextResponse.json({ error: "Give Lola a topic first." }, { status: 400 });

  const ai = await countAiRequest(supabase, user);
  if (!ai.allowed) return NextResponse.json({ error: ai.error }, { status: 429 });

  // Work in a couple of the words the learner is practising (from the daily learning job, or their weakest).
  const focus = await loadLearnerContext(supabase, user.id).catch(() => null);
  const practising = focus?.weakTerms.length
    ? `\nIf it fits the topic naturally, use one or two of these words the learner is practising: ${focus.weakTerms.slice(0, 6).join(", ")}.`
    : "";

  const system = `You write short Spanish lessons for a beginner (CEFR A1), Latin American Spanish.
Make 6 to 8 short, useful phrases (2-6 words each) about the topic. Natural, everyday, correct accents and punctuation.${practising}
Respond ONLY with JSON: {"title": string (English, max 4 words), "emoji": string (one emoji), "items": [{"es": string, "en": string, "note": string (optional short tip)}]}`;

  let lesson: Generated | null = null;
  try {
    const text = await chat(
      [
        { role: "system", content: system },
        { role: "user", content: `Topic: ${clean}` },
      ],
      { json: true },
    );
    lesson = extractJson<Generated>(text);
  } catch (err) {
    const known = aiErrorMessage(err);
    if (known) return NextResponse.json({ error: known.error }, { status: known.status });
    return NextResponse.json({ error: "Lola didn't answer. Try again in a moment." }, { status: 502 });
  }

  const items = (lesson?.items ?? [])
    .filter((i) => typeof i?.es === "string" && typeof i?.en === "string" && i.es.trim() && i.en.trim())
    .slice(0, 8);
  if (!lesson?.title || items.length < 3) {
    return NextResponse.json({ error: "Lola wrote nonsense. Try a different topic." }, { status: 502 });
  }

  const base = lesson.title.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "lesson";
  const slug = `ai-${base}-${Math.random().toString(36).slice(2, 6)}`;

  const { data: row, error } = await supabase
    .from("lessons")
    .insert({ user_id: user.id, slug, title: lesson.title.slice(0, 60), theme: clean, emoji: (lesson.emoji || "✨").slice(0, 8), source: "ai" })
    .select("id")
    .single();
  if (error || !row) return NextResponse.json({ error: error?.message ?? "Couldn't save the lesson" }, { status: 500 });

  const { error: itemsError } = await supabase.from("lesson_items").insert(
    items.map((i, position) => ({
      lesson_id: row.id,
      position,
      es: i.es.trim(),
      en: i.en.trim(),
      note: typeof i.note === "string" && i.note.trim() ? i.note.trim() : null,
    })),
  );
  if (itemsError) return NextResponse.json({ error: itemsError.message }, { status: 500 });

  await awardBadges(supabase, user.id, ["ai_lesson"]);
  return NextResponse.json({ slug });
}
