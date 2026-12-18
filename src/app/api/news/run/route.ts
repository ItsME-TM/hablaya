import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import { geminiChat, hasGemini } from "@/lib/gemini";
import { chat, extractJson } from "@/lib/openrouter";
import { errorText, finishRun, jobSecret, logRejected, runOrigin, startRun } from "@/lib/jobRuns";
import {
  KEEP_DAYS,
  STORIES_PER_EDITION,
  adminUserIds,
  candidates,
  editionAt,
  feedsFrom,
  notificationFor,
  parseFeed,
  pickPrompt,
  storiesFrom,
  type Feed,
  type FeedItem,
  type Story,
} from "@/lib/news";

export const maxDuration = 60;

const FEED_TIMEOUT_MS = 8_000;
const MAX_FEED_BYTES = 1_500_000;
/** Push services answer 404 / 410 for subscriptions that are gone (app removed, permission revoked). */
const GONE_STATUSES = [404, 410];

/**
 * Spanish news, twice a day. Called by Supabase's timers (migration 0014: 7:00 AM and 9:00 PM Colombo) with the
 * X-News-Token header the migration made, or with `Authorization: Bearer <ADAPTIVE_CRON_SECRET>` (Run now on
 * /admin/runs, or any other scheduler). Public path in middleware; the token or secret is the lock.
 *
 * Each call: deletes saved news older than 30 days, reads the feeds, has the AI pick 3 stories and retell them in
 * simple Spanish, saves them (news_items) and sends the headlines to the ADMIN_EMAILS devices that turned on
 * notifications in Settings. A scheduled call makes each edition once a day; Run now always makes a fresh one.
 */
export async function POST(req: Request) {
  const admin = createAdminClient();
  const origin = runOrigin(req.headers);
  if (!admin) return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY isn't set." }, { status: 503 });
  if (!(await allowed(req, admin))) {
    await logRejected(admin, "news", origin);
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }
  const logged = await startRun(admin, "news", origin);
  try {
    const res = await run(admin, origin.trigger !== "admin");
    const body = (await res.clone().json().catch(() => ({}))) as Record<string, unknown>;
    await finishRun(admin, logged, { ok: res.ok, httpStatus: res.status, summary: body, error: typeof body.error === "string" ? body.error : null });
    return res;
  } catch (err) {
    console.error("[news] run failed:", err);
    await finishRun(admin, logged, { ok: false, httpStatus: 500, error: errorText(err) });
    return NextResponse.json({ error: errorText(err) }, { status: 500 });
  }
}

async function allowed(req: Request, admin: SupabaseClient): Promise<boolean> {
  const secret = jobSecret("news", process.env);
  if (secret && same(req.headers.get("authorization") ?? "", `Bearer ${secret}`)) return true;
  const token = req.headers.get("x-news-token");
  if (!token) return false;
  const { data } = await admin.from("news_settings").select("cron_token").eq("id", 1).maybeSingle();
  const saved = (data as { cron_token?: string } | null)?.cron_token;
  return !!saved && saved.length >= 32 && same(token, saved);
}

function same(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

async function run(admin: SupabaseClient, scheduled: boolean): Promise<Response> {
  const now = new Date();
  const cleared = await clearOld(admin, now);
  const { edition, day } = editionAt(now, process.env.NEWS_TIME_ZONE || "Asia/Colombo");

  if (scheduled) {
    const { data: done, error } = await admin
      .from("news_items")
      .select("id")
      .eq("edition_day", day)
      .eq("edition", edition)
      .eq("scheduled", true)
      .limit(1);
    if (error) return NextResponse.json({ error: `news_items: ${error.message}. Run migration 0014_news_digest.sql.` }, { status: 500 });
    if (done?.length) return NextResponse.json({ edition, day, skipped: "already sent", cleared });
  }

  // Stories sent in the last 3 days aren't offered again.
  const { data: recent } = await admin
    .from("news_items")
    .select("url, original_title")
    .gte("created_at", new Date(now.getTime() - 3 * 86_400_000).toISOString());
  const recentRows = (recent ?? []) as { url: string | null; original_title: string | null }[];

  const feeds = feedsFrom(process.env.NEWS_FEEDS);
  const read = await Promise.all(feeds.map(readFeed));
  const feedsOk = read.filter((r) => r.items.length).length;
  const list = candidates(
    read.map((r) => r.items),
    { now, seenUrls: recentRows.map((r) => r.url ?? ""), seenTitles: recentRows.map((r) => r.original_title ?? "") },
  );
  if (list.length < STORIES_PER_EDITION) {
    const failed = read.filter((r) => r.error).map((r) => `${r.feed.source}: ${r.error}`);
    return NextResponse.json({ error: `Only ${list.length} new stories in the feeds.`, feeds_ok: feedsOk, failed, cleared }, { status: 502 });
  }

  const { stories, model } = await pick(list, edition);
  if (stories.length < STORIES_PER_EDITION) {
    return NextResponse.json({ error: "The AI didn't give 3 usable stories. Nothing was sent.", feeds_ok: feedsOk, candidates: list.length, cleared }, { status: 502 });
  }

  const batch = crypto.randomUUID();
  const rows = stories.map((s, i) => ({
    batch_id: batch,
    edition,
    edition_day: day,
    scheduled,
    position: i + 1,
    title_es: s.title,
    summary_es: s.summary,
    source: s.item.source.slice(0, 100),
    url: s.item.url,
    original_title: s.item.title.slice(0, 400),
    published_at: s.item.publishedAt,
  }));
  const { error: saveError } = await admin.from("news_items").insert(rows);
  if (saveError) {
    // Another call saved this edition a moment ago (unique slot): don't send it twice.
    if (scheduled && saveError.code === "23505") return NextResponse.json({ edition, day, skipped: "already sent", cleared });
    return NextResponse.json({ error: `news_items: ${saveError.message}` }, { status: 500 });
  }

  const push = await sendPush(admin, notificationFor(edition, stories));
  return NextResponse.json({
    edition,
    day,
    saved: rows.length,
    ...push,
    feeds_ok: feedsOk,
    candidates: list.length,
    model,
    cleared,
    headlines: stories.map((s) => s.title),
  });
}

/** Deletes saved news older than 30 days. The Supabase cleanup timer does the same once a day as a backup. */
async function clearOld(admin: SupabaseClient, now: Date): Promise<number> {
  const before = new Date(now.getTime() - KEEP_DAYS * 86_400_000).toISOString();
  const { count, error } = await admin.from("news_items").delete({ count: "exact" }).lt("created_at", before);
  if (error) console.error("[news] cleanup failed:", error.message);
  return count ?? 0;
}

async function readFeed(feed: Feed): Promise<{ feed: Feed; items: FeedItem[]; error?: string }> {
  try {
    const res = await fetch(feed.url, {
      headers: { "User-Agent": "HablaYa news (+https://hablaya-three.vercel.app)", Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" },
      signal: AbortSignal.timeout(FEED_TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) return { feed, items: [], error: `HTTP ${res.status}` };
    const xml = (await res.text()).slice(0, MAX_FEED_BYTES);
    return { feed, items: parseFeed(xml, feed.source) };
  } catch (err) {
    return { feed, items: [], error: errorText(err).slice(0, 120) };
  }
}

/** Gemini's free model first, OpenRouter's free models as the backup. */
async function pick(list: FeedItem[], edition: "morning" | "night"): Promise<{ stories: Story[]; model: string }> {
  const messages = pickPrompt(list, edition);
  if (hasGemini()) {
    try {
      const text = await geminiChat(messages, { maxTokens: 3000, timeoutMs: 25_000, json: true });
      const stories = storiesFrom(extractJson(text), list);
      if (stories.length >= STORIES_PER_EDITION) return { stories, model: "gemini" };
      console.warn("[news] Gemini's answer had too few stories, trying OpenRouter");
    } catch (err) {
      console.warn("[news] Gemini failed, trying OpenRouter:", errorText(err));
    }
  }
  if (!process.env.OPENROUTER_API_KEY) return { stories: [], model: "none" };
  try {
    const text = await chat(messages, { json: true, maxTokens: 3000, timeoutMs: 25_000, attempts: 1 });
    return { stories: storiesFrom(extractJson(text), list), model: "openrouter" };
  } catch (err) {
    console.warn("[news] OpenRouter failed:", errorText(err));
    return { stories: [], model: "none" };
  }
}

type Sub = { endpoint: string; p256dh: string; auth_key: string };

/** Sends the headlines to every device of the ADMIN_EMAILS users that has notifications on. */
async function sendPush(admin: SupabaseClient, message: ReturnType<typeof notificationFor>) {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return { sent: 0, push: "VAPID keys aren't set in Vercel" };

  const { data: users, error: usersError } = await admin.auth.admin.listUsers({ perPage: 1000 });
  if (usersError) return { sent: 0, push: `couldn't read users: ${usersError.message}` };
  const ids = adminUserIds(users.users, process.env.ADMIN_EMAILS ?? "");
  if (!ids.length) return { sent: 0, push: "no ADMIN_EMAILS account found" };

  const { data, error } = await admin.from("push_subscriptions").select("endpoint, p256dh, auth_key").in("user_id", ids);
  if (error) return { sent: 0, push: `push_subscriptions: ${error.message}` };
  const subs = (data ?? []) as Sub[];
  if (!subs.length) return { sent: 0, push: "no device has notifications on (Settings, on the Home Screen app)" };

  webpush.setVapidDetails(subject, publicKey, privateKey);
  let sent = 0;
  let removed = 0;
  let failed = 0;
  for (const sub of subs) {
    try {
      await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth_key } }, JSON.stringify(message), {
        TTL: 6 * 3600,
      });
      sent++;
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode ?? 0;
      if (GONE_STATUSES.includes(status)) {
        await admin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
        removed++;
      } else failed++;
    }
  }
  return { devices: subs.length, sent, removed, failed };
}
