import { NextResponse } from "next/server";
import { geminiChat, hasGemini } from "@/lib/gemini";
import { chat, extractJson } from "@/lib/openrouter";
import { getUser } from "@/lib/supabase/server";
import { countAiRequest } from "@/lib/aiLimit";
import { readJson, str } from "@/lib/validate";
import { MAX_SENTENCE, parseWordReply, wordPrompt, type WordReply } from "@/lib/wordAi";
import { MAX_WORD_LENGTH } from "@/lib/wordLookup";

const TIMEOUT_MS = 10_000;
/** Words already looked up by this server process: everyone reads the same news, so most words are asked once. */
const answers = new Map<string, WordReply>();
const MAX_ANSWERS = 2000;

/**
 * What a word means in its sentence, for words the app's own lists don't know (mostly from the news).
 * Body: word, sentence. Gemini first, then OpenRouter, like Talk.
 */
export async function POST(req: Request) {
  const { supabase, user } = await getUser();
  if (!user) return NextResponse.json({ error: "Not signed in" }, { status: 401 });

  const body = await readJson(req);
  const word = str(body?.word, MAX_WORD_LENGTH);
  const sentence = str(body?.sentence, MAX_SENTENCE);
  if (!word || !sentence || !/^\p{L}[\p{L}\p{M}]*$/u.test(word) || !sentence.includes(word)) {
    return NextResponse.json({ error: "word and its sentence are required" }, { status: 400 });
  }

  const key = `${word}\n${sentence}`;
  const known = answers.get(key);
  if (known) return NextResponse.json(known);

  const ai = await countAiRequest(supabase, user);
  if (!ai.allowed) return NextResponse.json({ error: ai.error }, { status: 429 });

  const { system, user: prompt } = wordPrompt(word, sentence);
  const messages = [
    { role: "system" as const, content: system },
    { role: "user" as const, content: prompt },
  ];
  const askers = [
    ...(hasGemini() ? [() => geminiChat(messages, { maxTokens: 200, timeoutMs: TIMEOUT_MS, json: true })] : []),
    () => chat(messages, { maxTokens: 200, json: true }),
  ];
  for (const ask of askers) {
    try {
      const reply = parseWordReply(extractJson(await ask()), word);
      if (!reply) continue;
      if (answers.size >= MAX_ANSWERS) answers.clear();
      answers.set(key, reply);
      return NextResponse.json(reply);
    } catch (err) {
      console.error("[word] lookup failed:", err);
    }
  }
  return NextResponse.json({ error: "Couldn't look that up. Try again in a moment." }, { status: 502 });
}
