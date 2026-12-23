"use client";
import { useEffect, useState } from "react";
import { currentReminderHour, disableReminders, enableReminders, reminderSupport, type ReminderSupport } from "@/lib/reminders";
import { DEFAULT_REMINDER_HOUR } from "@/lib/reminderSchedule";

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const hourLabel = (hour: number) => new Date(2000, 0, 1, hour).toLocaleTimeString(undefined, { hour: "numeric" });

const SUPPORT_NOTE: Record<Exclude<ReminderSupport, "ok">, string> = {
  dev: "Reminders work in the installed app (production build) only.",
  "not-configured": "Reminders aren't set up on this server yet (see README → Practice reminders).",
  unsupported: "This browser can't show reminders.",
  "install-first": "On iPhone, add HablaYa to your Home Screen first (Share → Add to Home Screen), then turn reminders on there.",
};

/** Daily practice reminder: on / off and the hour (this device). Skipped on days you've already practised. */
export function ReminderSettings() {
  const [support, setSupport] = useState<ReminderSupport | null>(null);
  /** Saved hour, or null when off. undefined = still loading. */
  const [hour, setHour] = useState<number | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    const s = reminderSupport();
    setSupport(s);
    if (s === "ok") currentReminderHour().then(setHour).catch(() => setHour(null));
  }, []);

  if (!support) return null;
  if (support !== "ok") return <p className="text-sm text-muted">{SUPPORT_NOTE[support]}</p>;

  async function turnOn(at: number) {
    setBusy(true);
    const error = await enableReminders(at);
    setBusy(false);
    setMessage(error);
    if (!error) setHour(at);
  }

  async function turnOff() {
    setBusy(true);
    await disableReminders().catch(() => {});
    setBusy(false);
    setHour(null);
    setMessage(null);
  }

  const on = typeof hour === "number";
  return (
    <div className="card p-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm">{on ? `🔔 Every day around ${hourLabel(hour)}, if you haven't practised yet.` : "🔕 Off"}</p>
        <button
          onClick={() => (on ? turnOff() : turnOn(DEFAULT_REMINDER_HOUR))}
          disabled={busy || hour === undefined}
          className={`btn-3d shrink-0 rounded-full px-4 py-2 text-sm font-semibold disabled:opacity-50 ${on ? "border border-line bg-card" : "bg-terra text-white"}`}
        >
          {busy ? "…" : on ? "Turn off" : "Turn on"}
        </button>
      </div>
      {on && (
        <label className="mt-3 flex items-center justify-between gap-3 text-sm">
          <span className="text-muted">Remind me at</span>
          <select
            value={hour}
            onChange={(e) => turnOn(Number(e.target.value))}
            disabled={busy}
            className="rounded-xl border-2 border-line bg-card px-3 py-1.5"
          >
            {HOURS.map((h) => (
              <option key={h} value={h}>
                {hourLabel(h)}
              </option>
            ))}
          </select>
        </label>
      )}
      {message && <p className="mt-2 text-xs text-terra">{message}</p>}
    </div>
  );
}
