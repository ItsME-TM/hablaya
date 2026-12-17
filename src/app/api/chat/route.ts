import { NextResponse } from "next/server";
import { getUser } from "@/lib/supabase/server";
import { aiErrorMessage, chat, chatStream } from "@/lib/openrouter";
import { geminiChat, geminiStream, hasGemini } from "@/lib/gemini";
import { SCENARIOS, TUTOR } from "@/data/lessons";
import { XP } from "@/lib/progress";
import { awardBadges, recordActivity, safeDay } from "@/lib/awards";
import { int, isUuid, readJson } from "@/lib/validate";
import { TALK_FORMAT_INSTRUCTIONS, finalizeReply, missionInstructions, parseGoals, type TalkReply } from "@/lib/talkFormat";
import { missionFor } from "@/data/missions";
import { adjustLevel, baseTalkLevel, levelRules, type TalkLevel } from "@/lib/talkLevel";

type Turn = { role: "user" | "assistant"; content: string };

const START = "(Start the conversation with a greeting.)";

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
 * Many free models only accept conversations that start with a user turn and alternate roles,
 * so add the hidden opening turn back and merge back-to-back turns from the same side.
 */
function alternate(turns: Turn[]): Turn[] {
  const out: Turn[] = turns[0]?.role === "user" ? [] : [{ role: "user", content: START }];
  for (const t of turns) {
    const prev = out[out.length - 1];
    if (prev && prev.role === t.role) prev.content += `\n${t.content}`;
    else out.push({ ...t });
  }
  return out;
}

/** How many recent turns go to the AI: enough for the scene, short enough to keep replies quick. */
const HISTORY_TURNS = 8;

/**
 * What the prompt needs about the learner. It doesn't change during a conversation, so it's loaded once
 * per conversation (per server process) instead of with 4 database queries on every turn.
 */
type Personal = { weakList: string; mild: boolean; base: TalkLevel; expires: number };
const PERSONAL_FOR_MS = 30 * 60_000;
const personal = new Map<string, Personal>();

async function loadPersonal(supabase: Awaited<ReturnType<typeof getUser>>["supabase"], userId: string, conversationId: string) {
  const key = `${userId}:${conversationId}`;
  const now = Date.now();
  const hit = personal.get(key);
  if (hit && hit.expires > now) return hit;

  const [{ data: weak }, { data: profile }, { count: wordsLearned }, { count: conversations }] = await Promise.all([
    supabase.from("user_words").select("term").eq("user_id", userId).order("times_wrong", { ascending: false }).limit(8),
    supabase.from("profiles").select("sass").eq("id", userId).maybeSingle(),
    supabase.from("user_words").select("*", { count: "exact", head: true }).gte("times_correct", 1),
    supabase.from("conversations").select("*", { count: "exact", head: true }),
  ]);
  const value: Personal = {
    weakList: (weak ?? []).map((w) => w.term).join(", ") || "none yet",
    mild: profile?.sass === "mild",
    base: baseTalkLevel(wordsLearned ?? 0, conversations ?? 0),
    expires: now + PERSONAL_FOR_MS,
  };
  for (const [k, v] of personal) if (v.expires <= now) personal.delete(k); // keep the cache small
  personal.set(key, value);
  return value;
}

/**
 * Talk with Profe Lola. Streams the reply as newline-delimited JSON so the browser can show and speak it
 * while it's being written:
 *   {"t":"d","v":"<text piece>"}   …repeated
 *   {"t":"reset"}                  the stream broke: forget the text so far, a full reply follows in "done"
 *   {"t":"done","reply_es":…,"reply_en":…,"correction":…,"goals"?:[1,3],"level":1-5}   once the reply is complete
 *                                                    (goals only in scenes with a mission: see data/missions)
 *   {"t":"error","error":"…"}      if no reply could be produced
 * Errors before streaming starts (quota, bad request) are normal JSON responses with an error status.
 * The opening turn uses the scene's written opener, so it needs no AI request at all.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await readJson(req);
  if (!body || !isUuid(body.conversationId)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const conversationId = body.conversationId;
  const scenario = SCENARIOS.find((s) => s.id === body.scenarioId) ?? SCENARIOS[0];
  const mission = missionFor(scenario.id);
  const allTurns = cleanTurns(body.messages).slice(-40); // what gets saved
  const history = allTurns.slice(-HISTORY_TURNS); // what the AI sees
  if (history.length === 0) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const day = safeDay(body.day);
  const userId = user.id;

  // Personalise: weakest words to work in, and how hard to talk (overall progress + this conversation so far).
  const { weakList, mild, base } = await loadPersonal(supabase, userId, conversationId);
  const recent = { mistakes: int(body.mistakes, 0, 3, 0), clean: int(body.clean, 0, 3, 0) };
  const level = adjustLevel(base, recent);
  const opening = history.length === 1 && history[0].role === "user" && history[0].content === START;

  // Everything that stays the same for the whole conversation comes first and the level (which can change
  // between turns) last, so providers that cache a repeated prompt start can reuse it and answer sooner.
  const system = `${TUTOR.persona}

Scene: ${scenario.prompt} Play that role, but keep ${TUTOR.name}'s personality.${mild ? " The learner chose MILD mode: keep teasing very light and extra encouraging." : ""}
You are helping a learner practise SPEAKING Spanish.
Always:
- Use Latin American Spanish, stay in the scene and end with a question to keep talking. A little sass in Spanish is welcome if it matches their level.
- If the learner's last message has a mistake, give a one-line correction in English in your voice: a playful jab, the fix, and a hopeful nudge. Otherwise none.
- When natural, reuse these words the learner struggles with: ${weakList}.
- Their messages come from speech recognition: ignore missing accents and punctuation, and if a word looks garbled, guess what they meant and carry on.
${TALK_FORMAT_INSTRUCTIONS}${mission ? `\n\n${missionInstructions(mission)}` : ""}

The learner's level right now is ${level} of 5:
${levelRules(level)}`;
  const messages = [{ role: "system" as const, content: system }, ...alternate(history)];

  // Start streaming. Gemini's free model first when GEMINI_API_KEY is set (free OpenRouter models often go
  // quiet), then OpenRouter. OpenRouter's quota / busy / blocked errors end the turn right away (asking again
  // would only burn quota); anything else falls through to the one non-streaming try below.
  let upstream: ReadableStream<string> | null = null;
  let usedGemini = false;
  if (!opening && hasGemini()) {
    try {
      upstream = await geminiStream(messages, { maxTokens: 1000 });
      usedGemini = true;
    } catch (err) {
      console.error("[chat] Gemini stream did not start:", err);
    }
  }
  if (!opening && !upstream) {
    try {
      upstream = await chatStream(messages);
    } catch (err) {
      const known = aiErrorMessage(err);
      if (known && !hasGemini()) return NextResponse.json({ error: known.error }, { status: known.status });
      console.error("[chat] stream did not start:", err);
    }
  }

  async function save(reply: TalkReply) {
    const messages = [...allTurns, { role: "assistant", content: reply.reply_es }];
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
      let full = opening ? `ES: ${scenario.opener.es}\nEN: ${scenario.opener.en}\nFIX: none` : "";
      try {
        if (upstream) {
          try {
            const reader = upstream.getReader();
            for (;;) {
              const { value, done } = await reader.read();
              if (done) break;
              full += value;
              send({ t: "d", v: value });
            }
          } catch (err) {
            console.error("[chat] stream broke:", err);
            if (full) send({ t: "reset" }); // the browser drops the half reply; the fallback sends a whole one
            full = "";
          }
        }
        // No (usable) streamed reply: one more try without streaming, from the other provider when Gemini
        // was first (else the free router usually picks a different model). At most 2-3 AI requests per turn.
        if (!full.trim()) {
          full = usedGemini
            ? await chat(messages, { maxTokens: 2000, timeoutMs: 15_000, fast: true, attempts: 1 })
            : hasGemini()
              ? await geminiChat(messages, { maxTokens: 1000, timeoutMs: 15_000 })
              : await chat(messages, { maxTokens: 2000, timeoutMs: 15_000, fast: true, attempts: 1 });
        }

        const reply = finalizeReply(full);
        if (!reply.reply_es) throw new Error("Empty reply");
        if (mission) reply.goals = parseGoals(full, mission.length);
        // The reply goes out before the save so the learner isn't kept waiting on the database. The response
        // stays open until the save finishes, so the server still completes it.
        send({ t: "done", ...reply, level });
        try {
          await save(reply);
        } catch (err) {
          console.error("[chat] saving the conversation failed:", err); // the learner already has the reply
        }
      } catch (err) {
        console.error("[chat] no reply:", err);
        send({ t: "error", error: aiErrorMessage(err)?.error ?? "Lola lost her train of thought. Try again." });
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
