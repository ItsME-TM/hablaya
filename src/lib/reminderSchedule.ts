/**
 * Practice reminders: when one is due and what it says. Pure, so the hourly sender and the tests share it.
 */

export const DEFAULT_REMINDER_HOUR = 19;

export type ReminderSubscription = { reminder_hour: number; time_zone: string; last_sent_day: string | null };
export type LocalClock = { hour: number; day: string };

/** The hour (0–23) and day (YYYY-MM-DD) in a time zone. Unknown zones fall back to UTC. */
export function localClock(timeZone: string, now = new Date()): LocalClock {
  let parts: Intl.DateTimeFormatPart[];
  try {
    parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
    }).formatToParts(now);
  } catch {
    return localClock("UTC", now);
  }
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "00";
  return { hour: Number(get("hour")) % 24, day: `${get("year")}-${get("month")}-${get("day")}` };
}

/** A reminder goes out once a day, in the chosen local hour, and only if the learner hasn't practised yet. */
export function isReminderDue(sub: ReminderSubscription, clock: LocalClock, practisedToday: boolean): boolean {
  if (practisedToday) return false;
  if (sub.last_sent_day === clock.day) return false;
  return clock.hour === sub.reminder_hour;
}

const NO_STREAK_LINES = [
  "¡Hola! Five minutes of Spanish? Lola is waiting.",
  "Your phrases miss you. A quick lesson?",
  "Un poquito de español hoy. Just one lesson!",
];

/** What the reminder says: about the streak when there is one to keep, otherwise a friendly nudge. */
export function reminderMessage(streak: number, day: string): { title: string; body: string } {
  if (streak > 0) {
    return {
      title: `🔥 Keep your ${streak}-day streak`,
      body: "One quick lesson today keeps it going. ¡Vamos!",
    };
  }
  const dayNumber = Number(day.slice(8, 10)) || 0;
  return { title: "HablaYa", body: NO_STREAK_LINES[dayNumber % NO_STREAK_LINES.length] };
}
