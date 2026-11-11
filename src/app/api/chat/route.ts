import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { chatStream } from "@/lib/openrouter";
import { SCENARIOS, TUTOR } from "@/data/lessons";
import { XP } from "@/lib/progress";
import { awardBadges, recordActivity, safeDay } from "@/lib/awards";
import { isUuid, readJson } from "@/lib/validate";
import { TALK_FORMAT_INSTRUCTIONS, finalizeReply, type TalkReply } from "@/lib/talkFormat";

type Turn = { role: "user" | "assistant"; content: string };

/** Keeps only well-formed turns, trimmed to a sane length (they go straight into the AI prompt). */
function cleanTurns(v: unknown): Turn[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter(
      (t): t is Turn =>
        !!t && (t.role === "user" || t.role === "assistant") && typeof t.content === "string" && t.content.trim().length > 0,
    )
    .map((t) => ({ role: t.role, content: t.content.slice(0, 1000) }));
}

/**
 * Talk with Profe Lola. Streams the reply as newline-delimited JSON so the browser can show and speak it
 * while it's being written:
 *   {"t":"d","v":"<text piece>"}   …repeated
 *   {"t":"done","reply_es":…,"reply_en":…,"correction":…}   once the reply is complete and saved
 *   {"t":"error","error":"…"}      if the AI stops halfway
 * Errors before streaming starts (quota, bad request) are normal JSON responses with an error status.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await readJson(req);
  if (!body || !isUuid(body.conversationId)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const conversationId = body.conversationId;
  const scenario = SCENARIOS.find((s) => s.id === body.scenarioId) ?? SCENARIOS[0];
  const history = cleanTurns(body.messages).slice(-12);
  if (history.length === 0) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const day = safeDay(body.day);
  const userId = user.id;

  // Personalise: pass the learner's weakest words so the AI works them in.
  const [{ data: weak }, { data: profile }] = await Promise.all([
    supabase.from("user_words").select("term").eq("user_id", user.id).order("times_wrong", { ascending: false }).limit(8),
    supabase.from("profiles").select("sass").eq("id", user.id).maybeSingle(),
  ]);
  const weakList = (weak ?? []).map((w) => w.term).join(", ") || "none yet";
  const mild = profile?.sass === "mild";

  const system = `${TUTOR.persona}

Scene: ${scenario.prompt} Play that role, but keep ${TUTOR.name}'s personality.${mild ? " The learner chose MILD mode: keep teasing very light and extra encouraging." : ""}
You are helping a beginner (CEFR A1) practise SPEAKING Spanish. Rules:
- Reply in short, simple Latin American Spanish (max 2 sentences), then ask one easy question to keep talking. A little sass in Spanish is welcome if it stays simple.
- If the learner's last message has a mistake, give a one-line correction in English in your voice: a playful jab, the fix, and a hopeful nudge. Otherwise none.
- When natural, reuse these words the learner struggles with: ${weakList}.
- Their messages come from speech recognition, so ignore missing accents and punctuation.
${TALK_FORMAT_INSTRUCTIONS}`;

  let upstream: ReadableStream<string>;
  try {
    upstream = await chatStream([{ role: "system", content: system }, ...history]);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "AI error";
    if (msg === "RATE_LIMIT") {
      return NextResponse.json(
        { error: "The free AI quota is used up for now. Drills and review still work — try conversation later." },
        { status: 429 },
      );
    }
    return NextResponse.json({ error: "The AI didn't answer. Try again in a moment." }, { status: 502 });
  }

  async function save(reply: TalkReply) {
    const messages = [...history, { role: "assistant", content: reply.reply_es }];
    const { data: existing } = await supabase.from("conversations").select("corrections").eq("id", conversationId).maybeSingle();
    const corrections = [...((existing?.corrections as string[]) ?? []), ...(reply.correction ? [reply.correction] : [])];
    await supabase.from("conversations").upsert({
      id: conversationId,
      user_id: userId,
      scenario: scenario.id,
      messages,
      corrections,
      updated_at: new Date().toISOString(),
    });
    // XP for each learner reply (not for the hidden opening message), and a badge for the first conversation.
    const userTurns = history.filter((t) => t.role === "user" && !t.content.startsWith("(Start")).length;
    if (userTurns > 0) await Promise.all([recordActivity(supabase, day, XP.talkTurn), awardBadges(supabase, userId, ["first_talk"])]);
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: object) => controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      let full = "";
      try {
        const reader = upstream.getReader();
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          full += value;
          send({ t: "d", v: value });
        }
        const reply = finalizeReply(full);
        if (!reply.reply_es) throw new Error("Empty reply");
        await save(reply);
        send({ t: "done", ...reply });
      } catch {
        send({ t: "error", error: "Lola lost her train of thought. Try again." });
      }
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      // no-transform stops proxies/compression from buffering the stream.
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    },
  });
}
