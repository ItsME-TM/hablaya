"use client";

/**
 * Offline-safe POSTs. A request that fails because of the network (or a server/rate-limit error)
 * is retried once, then kept on this device and sent later, in order, when the app is back online.
 * Requests the server rejects as invalid (4xx) are not kept, because retrying wouldn't help.
 */

type Item = { url: string; body: unknown; ts: number };
export type SendStatus = "sent" | "queued" | "rejected";

const KEY = "hablaya-outbox";
const MAX_ITEMS = 200;
const RETRY_DELAY_MS = 800;

function read(): Item[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function write(items: Item[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(items.slice(-MAX_ITEMS)));
  } catch {}
}

/** Worth trying again later: network failure, server error, timeout, rate limit. */
const retryable = (status: number) => status >= 500 || status === 408 || status === 429;

async function post(url: string, body: unknown) {
  return fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    keepalive: true,
    body: JSON.stringify(body),
  });
}

/**
 * Sends now if possible; otherwise queues it. `keepRateLimited: false` drops a request the server refuses as too soon
 * (429) instead of queueing it. Resolves with the outcome and, when sent, the JSON reply.
 */
export async function sendOrQueue<T = unknown>(
  url: string,
  body: unknown,
  { keepRateLimited = true }: { keepRateLimited?: boolean } = {},
): Promise<{ status: SendStatus; data: T | null }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await post(url, body);
      if (res.ok) return { status: "sent", data: (await res.json().catch(() => null)) as T | null };
      if (!retryable(res.status) || (res.status === 429 && !keepRateLimited)) return { status: "rejected", data: (await res.json().catch(() => null)) as T | null };
    } catch {
      // network error: fall through to retry / queue
    }
    if (attempt === 0) await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
  }
  write([...read(), { url, body, ts: Date.now() }]);
  return { status: "queued", data: null };
}

let flushing: Promise<void> | null = null;

/** Sends queued requests in order. Stops at the first one that still can't get through. */
export function flushOutbox(): Promise<void> {
  if (flushing) return flushing;
  flushing = (async () => {
    let items = read();
    while (items.length) {
      try {
        // queuedAt = when it really happened, so api/progress can tell separate offline sessions apart.
        const res = await post(items[0].url, { ...(items[0].body as object), queuedAt: items[0].ts });
        if (!res.ok && retryable(res.status)) break;
      } catch {
        break;
      }
      items = items.slice(1); // sent, or rejected for good
      write(items);
    }
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

export const pendingCount = () => read().length;

/** Phrases answered on this device whose answers haven't been sent yet. */
export function unsentAnswers(): Set<string> {
  const terms = read()
    .filter((item) => item.url === "/api/attempts")
    .map((item) => (item.body as { term?: unknown }).term);
  return new Set(terms.filter((term): term is string => typeof term === "string"));
}

/** Flushes now and whenever the connection comes back. Returns a cleanup function. */
export function startOutboxSync(): () => void {
  const onOnline = () => void flushOutbox();
  window.addEventListener("online", onOnline);
  void flushOutbox();
  return () => window.removeEventListener("online", onOnline);
}
