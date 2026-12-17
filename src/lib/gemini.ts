/**
 * Gemini's free text models for Talk's typed chat, on the same GEMINI_API_KEY as the live call.
 * Free OpenRouter models often go quiet or time out ("Lola lost her train of thought"); Gemini answers in
 * about a second, so Talk asks Gemini first and keeps OpenRouter as the backup.
 *
 * No imports, so the unit tests (plain Node) can load this file.
 */

type Msg = { role: "system" | "user" | "assistant"; content: string };

/** gemini-2.5-flash-lite: fast, free on Google's free tier, no hidden "thinking" by default. */
export const GEMINI_CHAT_DEFAULT = "gemini-2.5-flash-lite";
const API = "https://generativelanguage.googleapis.com/v1beta/models";
/** How long to wait for the first piece of text, and between pieces after that. */
const FIRST_TEXT_MS = 8_000;
const IDLE_MS = 8_000;

export const hasGemini = () => !!process.env.GEMINI_API_KEY;
const model = () => process.env.GEMINI_CHAT_MODEL || GEMINI_CHAT_DEFAULT;

/** Chat messages -> Gemini's request: the system text separate, "assistant" turns as "model" turns. */
export function toGeminiRequest(messages: readonly Msg[], opts: { maxTokens?: number; temperature?: number } = {}) {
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
    generationConfig: { temperature: opts.temperature ?? 0.6, maxOutputTokens: opts.maxTokens ?? 1000 },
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

function post(path: string, body: object, signal: AbortSignal) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  return fetch(`${API}/${encodeURIComponent(model())}:${path}`, {
    method: "POST",
    headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
}

async function failure(res: Response): Promise<Error> {
  const text = await res.text().catch(() => "");
  return new Error(`Gemini ${res.status}: ${text.slice(0, 300)}`);
}

/** One reply, not streamed. */
export async function geminiChat(messages: readonly Msg[], opts: { maxTokens?: number; timeoutMs?: number } = {}): Promise<string> {
  const res = await post("generateContent", toGeminiRequest(messages, opts), AbortSignal.timeout(opts.timeoutMs ?? 15_000));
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
    res = await post("streamGenerateContent?alt=sse", toGeminiRequest(messages, opts), abort.signal);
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
