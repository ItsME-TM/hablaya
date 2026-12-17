import { NextResponse } from "next/server";
import webpush from "web-push";
import { createAdminClient } from "@/lib/supabase/admin";
import { errorText, finishRun, logRejected, runOrigin, startRun } from "@/lib/jobRuns";
import { addDays, streakFrom } from "@/lib/progress";
import { isReminderDue, localClock, reminderMessage, type ReminderSubscription } from "@/lib/reminderSchedule";

/** Days of activity read per learner to work out the streak in a reminder. */
const STREAK_LOOKBACK_DAYS = 400;
/** Push services answer 404 / 410 for subscriptions that are gone (app removed, permission revoked). */
const GONE_STATUSES = [404, 410];

type Row = ReminderSubscription & { endpoint: string; user_id: string; p256dh: string; auth_key: string };

/**
 * Sends practice reminders. Called every hour by .github/workflows/reminders.yml with
 * `Authorization: Bearer <REMINDER_CRON_SECRET>`. Public path in middleware; the secret is the lock.
 * Needs: SUPABASE_SERVICE_ROLE_KEY, NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT, REMINDER_CRON_SECRET.
 */
export async function POST(req: Request) {
  const secret = process.env.REMINDER_CRON_SECRET;
  const origin = runOrigin(req.headers);
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    const admin = createAdminClient();
    if (admin) await logRejected(admin, "reminders", origin);
    return NextResponse.json({ error: "Not allowed" }, { status: 401 });
  }
  const admin = createAdminClient();
  // Every call goes in the run log (/admin/runs), with what it did or why it failed.
  const logged = admin ? await startRun(admin, "reminders", origin) : null;
  try {
    const res = await send();
    const body = (await res.clone().json().catch(() => ({}))) as Record<string, unknown>;
    if (admin) await finishRun(admin, logged, { ok: res.ok, httpStatus: res.status, summary: body, error: typeof body.error === "string" ? body.error : null });
    return res;
  } catch (err) {
    console.error("[reminders] run failed:", err);
    if (admin) await finishRun(admin, logged, { ok: false, httpStatus: 500, error: errorText(err) });
    return NextResponse.json({ error: errorText(err) }, { status: 500 });
  }
}

async function send() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  const admin = createAdminClient();
  if (!publicKey || !privateKey || !subject || !admin) {
    return NextResponse.json({ error: "Reminders aren't configured on this server." }, { status: 503 });
  }
  webpush.setVapidDetails(subject, publicKey, privateKey);

  const { data, error } = await admin
    .from("push_subscriptions")
    .select("endpoint, user_id, p256dh, auth_key, reminder_hour, time_zone, last_sent_day");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const now = new Date();
  const due = ((data ?? []) as Row[]).map((sub) => ({ sub, clock: localClock(sub.time_zone, now) })).filter(({ sub, clock }) => isReminderDue(sub, clock, false));

  let sent = 0;
  let skipped = 0;
  let removed = 0;
  for (const { sub, clock } of due) {
    const { data: rows } = await admin
      .from("daily_activity")
      .select("day")
      .eq("user_id", sub.user_id)
      .gte("day", addDays(clock.day, -STREAK_LOOKBACK_DAYS))
      .lte("day", clock.day);
    const days = (rows ?? []).map((r) => r.day as string);
    if (days.includes(clock.day)) {
      skipped++; // practised already today
      continue;
    }

    const message = reminderMessage(streakFrom(days, clock.day), clock.day);
    try {
      await webpush.sendNotification(
        { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth_key } },
        JSON.stringify({ ...message, url: "/learn" }),
      );
      await admin.from("push_subscriptions").update({ last_sent_day: clock.day }).eq("endpoint", sub.endpoint);
      sent++;
    } catch (err) {
      const status = (err as { statusCode?: number }).statusCode ?? 0;
      if (GONE_STATUSES.includes(status)) {
        await admin.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
        removed++;
      }
    }
  }

  return NextResponse.json({ checked: data?.length ?? 0, due: due.length, sent, skipped, removed });
}
