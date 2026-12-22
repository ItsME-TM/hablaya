import Link from "next/link";
import { getUser } from "@/lib/supabase/server";
import { SettingsForm } from "@/components/SettingsForm";
import { isAdminEmail } from "@/lib/jobRuns";

export default async function SettingsPage() {
  const { supabase, user } = await getUser();
  const [{ data: profile }, { data: privacy }] = await Promise.all([
    supabase.from("profiles").select("daily_goal_xp, spanish_variety, voice_rate, sass, display_name").maybeSingle(),
    // On its own: before migration 0016 there's no such column, and only this read fails.
    supabase.from("profiles").select("hidden").maybeSingle(),
  ]);

  return (
    <div>
      <header className="flex items-center gap-3">
        <Link href="/" className="text-muted">
          ← Home
        </Link>
      </header>
      <h1 className="mt-2 text-2xl font-bold">Settings</h1>
      <p className="text-sm text-muted">{user?.email}</p>
      <SettingsForm
        initial={{
          daily_goal_xp: profile?.daily_goal_xp ?? 30,
          spanish_variety: profile?.spanish_variety ?? "es-MX",
          voice_rate: profile?.voice_rate ?? 0.9,
          sass: profile?.sass ?? "spicy",
          display_name: profile?.display_name ?? "",
          hidden: privacy ? privacy.hidden === true : null,
        }}
      />
      {isAdminEmail(user?.email) && (
        <Link href="/admin/runs" className="card mt-4 block p-4 font-semibold">
          Automation runs →<span className="block text-xs font-normal text-muted">How the daily learning job and reminders went (only you see this)</span>
        </Link>
      )}
    </div>
  );
}
