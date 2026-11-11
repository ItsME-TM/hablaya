type Msg = { role: "system" | "user" | "assistant"; content: string };

/**
 * Calls OpenRouter's free router. Free models are capped (20/min, 50 or 1,000/day),
 * so callers should keep AI use to conversation and feedback only.
 */
export async function chat(messages: Msg[], opts: { json?: boolean } = {}): Promise<string> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");

  const body = {
    model: process.env.OPENROUTER_MODEL || "openrouter/free",
    messages,
    temperature: 0.6,
    ...(opts.json ? { response_format: { type: "json_object" } } : {}),
  };

  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
        "X-Title": "HablaYa",
      },
      body: JSON.stringify(body),
    });

    if (res.status === 429) {
      const err = new Error("RATE_LIMIT");
      if (attempt === 1) throw err;
      await new Promise((r) => setTimeout(r, 1500));
      continue;
    }
    if (!res.ok) throw new Error(`OpenRouter ${res.status}: ${await res.text()}`);

    const data = await res.json();
    const text: string | undefined = data?.choices?.[0]?.message?.content;
    if (text && text.trim()) return text;
  }
  throw new Error("Empty response from model");
}

/**
 * Streaming version of chat(): resolves once OpenRouter accepts the request (so quota errors still
 * throw "RATE_LIMIT" up front), then yields the reply text piece by piece as it's generated.
 */
export async function chatStream(messages: Msg[]): Promise<ReadableStream<string>> {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) throw new Error("OPENROUTER_API_KEY is not set");

  const body = {
    model: process.env.OPENROUTER_MODEL || "openrouter/free",
    messages,
    temperature: 0.6,
    stream: true,
  };

  let res: Response | null = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000",
        "X-Title": "HablaYa",
      },
      body: JSON.stringify(body),
    });
    if (res.status !== 429) break;
    if (attempt === 1) throw new Error("RATE_LIMIT");
    await new Promise((r) => setTimeout(r, 1500));
  }
  if (!res || !res.ok || !res.body) throw new Error(`OpenRouter ${res?.status}: ${res ? await res.text() : "no response"}`);

  // Server-sent events: lines like `data: {...}`, comment lines starting with ":", and `data: [DONE]`.
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = "";
  return new ReadableStream<string>({
    async pull(controller) {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) {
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
            controller.close();
            reader.cancel().catch(() => {});
            return;
          }
          try {
            const json = JSON.parse(data);
            if (json?.error) {
              controller.error(new Error(json.error.message || "AI error"));
              return;
            }
            const piece = json?.choices?.[0]?.delta?.content;
            if (typeof piece === "string" && piece) {
              controller.enqueue(piece);
              pushed = true;
            }
          } catch {
            // ignore keep-alive or partial lines
          }
        }
        if (pushed) return;
      }
    },
    cancel() {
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
