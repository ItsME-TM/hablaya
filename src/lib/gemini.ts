/**
 * Gemini's free text models for Talk's typed chat, on the same GEMINI_API_KEY as the live call.
 * Free OpenRouter models often go quiet or time out ("Lola lost her train of thought"); Gemini answers in
 * about a second, so Talk asks Gemini first and keeps OpenRouter as the backup.
 *
 * No imports, so the unit tests (plain Node) can load this file.
 */

type Msg = { role: "system" | "user" | "assistant"; content: string };

/**
 * Google's text models to try, in order. Google stops offering older models to new API keys (on Dec 17 the
 * key got "gemini-2.5-flash-lite is no longer available to new users", a 404), so a model that answers 404
 * is skipped for the rest of this server process and the next one is tried.
 * gemini-3.1-flash-lite: Google's stable fast model; it thinks only minimally by default, so replies start quickly.
 */
export const GEMINI_TEXT_MODELS = ["gemini-3.1-flash-lite", "gemini-3.5-flash", "gemini-2.5-flash-lite"] as const;
export const GEMINI_CHAT_DEFAULT = GEMINI_TEXT_MODELS[0];
const API = "https://generativelanguage.googleapis.com/v1beta/models";
/** How long to wait for the first piece of text, and between pieces after that. */
const FIRST_TEXT_MS = 8_000;
const IDLE_MS = 8_000;

export const hasGemini = () => !!process.env.GEMINI_API_KEY;

/** Models that answered "not found" in this server process. */
const gone = new Set<string>();

/** The models to try: the env override first (if set), then the defaults, minus any that answered 404. */
export function modelsToTry(override?: string, skip: ReadonlySet<string> = gone): string[] {
  const list = [...new Set([override?.trim(), ...GEMINI_TEXT_MODELS].filter((m): m is string => !!m))];
  const usable = list.filter((m) => !skip.has(m));
  return usable.length ? usable : list; // if all were skipped, try them again rather than give up
}

/** True for the answer Google gives when a model doesn't exist (any more) for this key. */
export const isModelGone = (status: number, text: string) =>
  status === 404 || (status === 400 && /model.*(not found|not supported|no longer available)/i.test(text));

/** Gemini 3 models want the default temperature (Google: lower values can make them loop). */
const isGemini3 = (model: string) => /^gemini-3/.test(model);

/** Chat messages -> Gemini's request: the system text separate, "assistant" turns as "model" turns. */
export function toGeminiRequest(
  messages: readonly Msg[],
  opts: { maxTokens?: number; temperature?: number; model?: string; json?: boolean } = {},
) {
  const system = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n");
  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({ role: m.role === "assistant" ? "model" : "user", parts: [{ text: m.content }] }));
  return {
    ...(system ? { systemInstruction: { parts: [{ text: system }] } } : {}),
    contents,
    generationConfig: {
      ...(opts.model && isGemini3(opts.model) ? {} : { temperature: opts.temperature ?? 0.6 }),
      maxOutputTokens: opts.maxTokens ?? 1000,
      ...(opts.json ? { responseMimeType: "application/json" } : {}),
    },
  };
}

/** The answer text in one response (or one streamed piece), leaving out any "thought" parts. */
export function geminiText(data: unknown): string {
  const parts = (data as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] })?.candidates?.[0]?.content
    ?.parts;
  return (parts ?? [])
    .filter((p) => !p.thought && typeof p.text === "string")
    .map((p) => p.text)
    .join("");
}

/**
 * Sends the request to the first model that exists for this key: a 404 (model gone) moves on to the next one,
 * any other answer is returned as it is. `body` is built per model, because the settings differ a little.
 */
export async function gemini(
  path: string,
  body: (model: string) => object,
  signal: AbortSignal,
  override = process.env.GEMINI_CHAT_MODEL,
): Promise<Response> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  let last: Error | null = null;
  for (const model of modelsToTry(override)) {
    const res = await fetch(`${API}/${encodeURIComponent(model)}:${path}`, {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify(body(model)),
      signal,
    });
    if (res.ok) return res;
    const text = await res.text().catch(() => "");
    if (!isModelGone(res.status, text)) return new Response(text, { status: res.status });
    console.error(`[gemini] ${model} is not available to this key, trying the next model`);
    gone.add(model);
    last = new Error(`Gemini ${res.status}: ${text.slice(0, 300)}`);
  }
  throw last ?? new Error("No Gemini model to try");
}

async function failure(res: Response): Promise<Error> {
  const text = await res.text().catch(() => "");
  return new Error(`Gemini ${res.status}: ${text.slice(0, 300)}`);
}

/** One reply, not streamed. */
export async function geminiChat(messages: readonly Msg[], opts: { maxTokens?: number; timeoutMs?: number; json?: boolean } = {}): Promise<string> {
  const res = await gemini("generateContent", (model) => toGeminiRequest(messages, { ...opts, model }), AbortSignal.timeout(opts.timeoutMs ?? 15_000));
  if (!res.ok) throw await failure(res);
  const text = geminiText(await res.json());
  if (!text.trim()) throw new Error("Empty response from Gemini");
  return text;
}

/**
 * Streamed reply, same contract as chatStream() in openrouter.ts: resolves once Gemini accepts the request,
 * then yields text pieces, and errors if it goes quiet (no text for 8 s), so the caller can fall back.
 */
export async function geminiStream(messages: readonly Msg[], opts: { maxTokens?: number } = {}): Promise<ReadableStream<string>> {
  const abort = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = (ms: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => abort.abort(), ms);
  };
  const finish = () => clearTimeout(timer);

  deadline(FIRST_TEXT_MS);
  let res: Response;
  try {
    res = await gemini("streamGenerateContent?alt=sse", (model) => toGeminiRequest(messages, { ...opts, model }), abort.signal);
    if (!res.ok || !res.body) throw await failure(res);
  } catch (err) {
    finish();
    throw abort.signal.aborted ? new Error("Gemini took too long to start") : err;
  }

  // Server-sent events: `data: {...}` lines, one response piece each; the stream ends when Gemini is done.
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  return new ReadableStream<string>({
    async pull(controller) {
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) {
            finish();
            const last = buffer.trim();
            if (last.startsWith("data:")) {
              const piece = safeText(last.slice(5));
              if (piece) controller.enqueue(piece);
            }
            controller.close();
            return;
          }
          buffer += value;
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          let pushed = false;
          for (const raw of lines) {
            const line = raw.trim();
            if (!line.startsWith("data:")) continue;
            const piece = safeText(line.slice(5));
            if (piece) {
              controller.enqueue(piece);
              pushed = true;
            }
          }
          if (pushed) {
            deadline(IDLE_MS);
            return;
          }
        }
      } catch (err) {
        finish();
        controller.error(abort.signal.aborted ? new Error("Gemini went quiet") : err);
      }
    },
    cancel() {
      finish();
      reader.cancel().catch(() => {});
    },
  });
}

function safeText(json: string): string {
  try {
    return geminiText(JSON.parse(json));
  } catch {
    return "";
  }
}
