type Msg = { role: "system" | "user" | "assistant"; content: string };

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";
/**
 * Talk replies are a few short lines, but "thinking" models spend tokens on hidden reasoning first,
 * so the cap has to leave room for that or the reply comes back empty.
 */
const TALK_MAX_TOKENS = 2000;
/** Streaming: how long to wait for the first piece of text, and between pieces after that. */
const FIRST_TEXT_MS = 8_000;
const IDLE_MS = 8_000;
/** A model that is visibly thinking gets this long in total to say its first word. */
const THINKING_MAX_MS = 12_000;

/**
 * OpenRouter's free router: picks a free text model that your account's guardrails allow.
 * Set OPENROUTER_MODEL to one model id (or a few, comma-separated, tried in order) to use specific models.
 */
const FREE_ROUTER = "openrouter/free";

/**
 * Errors callers can tell apart (as `Error.message`):
 * - "RATE_LIMIT": the daily free-model quota is used up;
 * - "BUSY": too many requests this minute, or the free model's provider is overloaded (try again shortly);
 * - "BLOCKED": the account's guardrails / privacy settings don't allow the requested model.
 */
export const AI_ERRORS = { quota: "RATE_LIMIT", busy: "BUSY", blocked: "BLOCKED" } as const;

/** Models (from OPENROUTER_MODEL) that just answered with nothing are skipped for a while, per server process. */
const BAD_FOR_MS = 30 * 60_000;
const badModels = new Map<string, number>();
function markBad(id: unknown) {
  if (typeof id === "string" && id && id !== FREE_ROUTER) badModels.set(id, Date.now() + BAD_FOR_MS);
}
const isBad = (id: string) => (badModels.get(id) ?? 0) > Date.now();

/**
 * Free models the router picked that started talking quickly, per server process: Talk asks for them
 * first (with the free router as the fallback), so turns stop being a lottery of fast and slow models.
 */
export type Speed = { ms: number; at: number };
const FAST_FOR_MS = 30 * 60_000;
const FAST_ENOUGH_MS = 6_000;
const speeds = new Map<string, Speed>();
function recordSpeed(id: string, ms: number) {
  if (!id || id === FREE_ROUTER || id === "unknown model") return;
  const prev = speeds.get(id);
  speeds.set(id, { ms: prev ? Math.round((prev.ms + ms) / 2) : ms, at: Date.now() });
}

/** Up to `max` recently seen models that started quickly, fastest first. */
export function pickFast(entries: Iterable<[string, Speed]>, now: number, skip: (id: string) => boolean = () => false, max = 2): string[] {
  return [...entries]
    .filter(([id, s]) => now - s.at < FAST_FOR_MS && s.ms <= FAST_ENOUGH_MS && !skip(id))
    .sort((a, b) => a[1].ms - b[1].ms)
    .slice(0, max)
    .map(([id]) => id);
}

type ChatOpts = {
  json?: boolean;
  /** Cap on the reply length. */
  maxTokens?: number;
  /** Give up on one attempt after this long (default 45 s). */
  timeoutMs?: number;
  /** How many times to try (default 2). Every try counts against the free quota. */
  attempts?: number;
  /** Ask "thinking" models to think as little as possible (Talk). */
  fast?: boolean;
};

const FAST = { reasoning: { effort: "low" } };

function post(body: object, signal: AbortSignal) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");
  return fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
      "X-Title": "HablaYa",
    },
    body: JSON.stringify(body),
    signal,
  });
}

/** Turns a failed response into one of AI_ERRORS, or a plain error with OpenRouter's message. */
async function failure(res: Response): Promise<Error> {
  const text = await res.text().catch(() => "");
  if (res.status === 429) {
    console.warn(`[openrouter] 429: ${text.slice(0, 300)}`);
    return new Error(/per[-_ ]?day|daily/i.test(text) ? AI_ERRORS.quota : AI_ERRORS.busy);
  }
  if (res.status === 404 && /guardrail|data policy|privacy/i.test(text)) {
    console.warn(`[openrouter] blocked by account guardrails: ${text.slice(0, 300)}`);
    return new Error(AI_ERRORS.blocked);
  }
  return new Error(`OpenRouter ${res.status}: ${text}`);
}
const isAiError = (e: Error) => (Object.values(AI_ERRORS) as string[]).includes(e.message);

/** A learner-facing message (and HTTP status) for one of AI_ERRORS; null for any other error. */
export function aiErrorMessage(err: unknown): { error: string; status: number } | null {
  const msg = err instanceof Error ? err.message : "";
  if (msg === AI_ERRORS.quota) {
    return { error: "Today's free AI limit is used up. Lessons, review and stories still work — try this again tomorrow.", status: 429 };
  }
  if (msg === AI_ERRORS.busy) {
    return { error: "The free AI models are busy right now. Wait a few seconds and try again.", status: 503 };
  }
  if (msg === AI_ERRORS.blocked) {
    return { error: "OpenRouter blocked the AI model (check Guardrails in your OpenRouter settings). Try again.", status: 502 };
  }
  return null;
}

/**
 * Which model(s) to ask: the ones in OPENROUTER_MODEL that haven't just failed, else the free router
 * (with the recently fast free models in front of it).
 */
function models(): { model: string } | { models: string[] } {
  const own = (process.env.OPENROUTER_MODEL || "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const usable = own.filter((m) => m === FREE_ROUTER || !isBad(m)).slice(0, 3);
  if (usable.length === 0 || (usable.length === 1 && usable[0] === FREE_ROUTER)) {
    const fast = pickFast(speeds, Date.now(), isBad);
    return fast.length ? { models: [...fast, FREE_ROUTER] } : { model: FREE_ROUTER };
  }
  return usable.length === 1 ? { model: usable[0] } : { models: usable };
}

/**
 * Calls OpenRouter (free models: 20 requests/min, and 50 or 1,000/day), so callers should keep AI use to
 * conversation and feedback only. Retries when the model is slow, fails or answers with nothing
 * (the free router picks again, usually a different model). Throws one of AI_ERRORS when retrying can't help.
 */
export async function chat(messages: Msg[], opts: ChatOpts = {}): Promise<string> {
  const base = { messages, temperature: 0.6, ...(opts.json ? { response_format: { type: "json_object" } } : {}) };
  const attempts = opts.attempts ?? 2;
  let lastError: Error = new Error("Empty response from model");

  for (let attempt = 0; attempt < attempts; attempt++) {
    // The retry goes out without the length cap and reasoning hint, in case those caused an empty reply.
    const body =
      attempt === 0
        ? { ...base, ...models(), ...(opts.maxTokens ? { max_tokens: opts.maxTokens } : {}), ...(opts.fast ? FAST : {}) }
        : { ...base, ...models() };
    try {
      const res = await post(body, AbortSignal.timeout((opts.timeoutMs ?? 45_000) * (attempt === 0 ? 1 : 2)));
      if (!res.ok) {
        lastError = await failure(res);
        if (isAiError(lastError) || res.status < 500) throw lastError; // retrying right away won't help
        continue;
      }
      const data = await res.json();
      const text: string | undefined = data?.choices?.[0]?.message?.content;
      if (text && text.trim()) return text;
      const choice = data?.choices?.[0];
      markBad(data?.model);
      // Say which model answered with nothing and why, so a bad one can be avoided via OPENROUTER_MODEL.
      console.warn(
        `[openrouter] empty reply from ${data?.model ?? "unknown model"} (finish: ${choice?.finish_reason ?? "?"}, ` +
          `had reasoning: ${!!choice?.message?.reasoning}, error: ${JSON.stringify(data?.error ?? choice?.error ?? null)})`,
      );
      lastError = new Error("Empty response from model");
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err));
      const timedOut = e.name === "TimeoutError" || e.name === "AbortError";
      const network = e instanceof TypeError; // fetch failed
      if (!timedOut && !network) throw e;
      lastError = timedOut ? new Error("The model took too long") : e;
    }
  }
  throw lastError;
}

/**
 * Streaming version of chat() for Talk: resolves once OpenRouter accepts the request (so quota and
 * guardrail errors still throw one of AI_ERRORS up front), then yields the reply text piece by piece.
 * One request, no retries here: the caller falls back to chat() if the stream fails.
 * The stream errors if the model goes quiet (no first text within 8 s, or 12 s while it's visibly
 * thinking, or 8 s between pieces), so the caller can fall back instead of hanging.
 */
export async function chatStream(messages: Msg[]): Promise<ReadableStream<string>> {
  const body = { ...models(), messages, temperature: 0.6, stream: true, max_tokens: TALK_MAX_TOKENS, ...FAST };
  const startedAt = Date.now();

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
    res = await post(body, abort.signal);
    if (!res.ok || !res.body) throw await failure(res);
  } catch (err) {
    finish();
    throw abort.signal.aborted ? new Error("The model took too long to start") : err;
  }

  // Server-sent events: lines like `data: {...}`, comment lines starting with ":", and `data: [DONE]`.
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  let gotText = false;
  let usedModel = "unknown model";
  let finishReason = "?";
  const end = () => {
    finish();
    if (gotText) return;
    markBad(usedModel);
    console.warn(`[openrouter] stream had no text from ${usedModel} (finish: ${finishReason})`);
  };
  return new ReadableStream<string>({
    async pull(controller) {
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) {
            end();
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
            const data = line.slice(5).trim();
            if (data === "[DONE]") {
              end();
              controller.close();
              reader.cancel().catch(() => {});
              return;
            }
            try {
              const json = JSON.parse(data);
              if (json?.error) {
                finish();
                controller.error(new Error(json.error.message || "AI error"));
                reader.cancel().catch(() => {});
                return;
              }
              if (typeof json?.model === "string") usedModel = json.model;
              if (json?.choices?.[0]?.finish_reason) finishReason = json.choices[0].finish_reason;
              // A model that is thinking is alive: keep waiting (up to THINKING_MAX_MS in total)
              // instead of dropping it and starting over, which takes even longer.
              const delta = json?.choices?.[0]?.delta;
              if (!gotText && (delta?.reasoning || delta?.reasoning_details)) {
                const left = startedAt + THINKING_MAX_MS - Date.now();
                if (left > 0) deadline(Math.min(IDLE_MS, left));
              }
              const piece = delta?.content;
              if (typeof piece === "string" && piece) {
                if (!gotText) recordSpeed(usedModel, Date.now() - startedAt);
                controller.enqueue(piece);
                pushed = true;
                gotText = true;
              }
            } catch {
              // ignore keep-alive or partial lines
            }
          }
          if (pushed) {
            deadline(IDLE_MS); // only real text resets the clock; keep-alive lines don't
            return;
          }
        }
      } catch (err) {
        finish();
        if (abort.signal.aborted && !gotText) markBad(usedModel); // too slow to be useful right now
        controller.error(abort.signal.aborted ? new Error(`The model went quiet (${usedModel})`) : err);
      }
    },
    cancel() {
      finish();
      reader.cancel().catch(() => {});
    },
  });
}

/** Pulls the first JSON object out of a model reply (free models sometimes wrap it in prose). */
export function extractJson<T>(text: string): T | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]) as T;
  } catch {
    return null;
  }
}
