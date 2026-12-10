"use client";
import { supabaseClient } from "@/lib/supabase/lazy";
import { isIosStandalone } from "@/lib/speech";
import { DEFAULT_REMINDER_HOUR } from "@/lib/reminderSchedule";

/** Why reminders can't be turned on here, or "ok". */
export type ReminderSupport = "ok" | "not-configured" | "unsupported" | "install-first" | "dev";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";
/** `serviceWorker.ready` never settles if the worker failed to register: give up after this long. */
const WORKER_READY_TIMEOUT_MS = 5000;

/** The active service worker registration, or null if there isn't one within a few seconds. */
async function workerRegistration(): Promise<ServiceWorkerRegistration | null> {
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), WORKER_READY_TIMEOUT_MS));
  return Promise.race([navigator.serviceWorker.ready, timeout]);
}

export function reminderSupport(): ReminderSupport {
  if (process.env.NODE_ENV !== "production") return "dev"; // the service worker only runs in production builds
  if (!VAPID_PUBLIC_KEY) return "not-configured";
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  // iPhone only allows web push for apps added to the Home Screen.
  if (ios && !isIosStandalone()) return "install-first";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  return "ok";
}

/** The reminder hour saved for this device, or null when reminders are off here. */
export async function currentReminderHour(): Promise<number | null> {
  const registration = await workerRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return null;
  const { data } = await (await supabaseClient())
    .from("push_subscriptions")
    .select("reminder_hour")
    .eq("endpoint", subscription.endpoint)
    .maybeSingle();
  return data?.reminder_hour ?? null;
}

/** Turns reminders on (or changes the hour). Returns an error message, or null when it worked. */
export async function enableReminders(hour = DEFAULT_REMINDER_HOUR): Promise<string | null> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return "Notifications are blocked. Allow them for HablaYa in your settings.";

  const registration = await workerRegistration();
  if (!registration) return "The app's background worker isn't running. Close and reopen the app, then try again.";
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToBytes(VAPID_PUBLIC_KEY) }));
  const json = subscription.toJSON();
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) return "This browser gave an incomplete subscription.";

  const supabase = await supabaseClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return "Sign in first.";
  const { error } = await supabase.from("push_subscriptions").upsert({
    endpoint: json.endpoint,
    user_id: auth.user.id,
    p256dh: json.keys.p256dh,
    auth_key: json.keys.auth,
    reminder_hour: hour,
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
  });
  return error ? "Couldn't save the reminder. Try again." : null;
}

export async function disableReminders(): Promise<void> {
  const registration = await workerRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;
  await (await supabaseClient()).from("push_subscriptions").delete().eq("endpoint", subscription.endpoint);
  await subscription.unsubscribe();
}

/** VAPID keys are URL-safe base64; the browser wants raw bytes. */
function urlBase64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const padded = (base64 + "=".repeat((4 - (base64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
  return bytes;
}
