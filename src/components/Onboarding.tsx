"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/lib/supabase/lazy";
import { DAILY_GOALS } from "@/lib/progress";
import { unlockSpeech } from "@/lib/speech";
import { sfx } from "@/lib/sfx";
import { useFocusMode } from "@/lib/focusMode";
import { Lola } from "@/components/Lola";

const REASONS = [
  { value: "travel", label: "✈️ Travel" },
  { value: "family", label: "❤️ Family & friends" },
  { value: "work", label: "💼 Work" },
  { value: "culture", label: "🎬 Films, music, books" },
  { value: "brain", label: "🧠 Keep my brain busy" },
  { value: "school", label: "🎓 School" },
];
const DEFAULT_GOAL_XP = 30;
const STEPS = 3;

/**
 * First visit: why you're learning, a daily goal, and where to start (first lesson or placement test).
 * Saved on the profile with onboarded = true, so Home doesn't send the learner here again.
 */
export function Onboarding({ firstLessonSlug }: { firstLessonSlug: string }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [reason, setReason] = useState<string | null>(null);
  const [goal, setGoal] = useState(DEFAULT_GOAL_XP);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // No tab bar until the learner has picked a starting point.
  useFocusMode(true);

  function next() {
    sfx.tap();
    setStep((s) => s + 1);
  }

  async function finish(start: "new" | "placement") {
    unlockSpeech(); // the first lesson speaks straight away
    setSaving(true);
    const supabase = await supabaseClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      router.push("/login");
      return;
    }
    const { error: saveError } = await supabase
      .from("profiles")
      .update({ learning_reason: reason, daily_goal_xp: goal, onboarded: true })
      .eq("id", data.user.id);
    if (saveError) {
      setSaving(false);
      setError("Couldn't save. Check your connection and try again.");
      return;
    }
    router.push(start === "new" ? `/learn/${firstLessonSlug}` : "/learn/placement");
  }

  return (
    <div className="mx-auto max-w-md pt-4">
      <div className="flex items-center gap-2" aria-label={`Step ${step + 1} of ${STEPS}`}>
        {Array.from({ length: STEPS }, (_, i) => (
          <span key={i} className={`h-2 flex-1 rounded-full transition-colors ${i <= step ? "bg-olive" : "bg-line"}`} />
        ))}
      </div>

      <div key={step} className="anim-card-in mt-6">
        {step === 0 && (
          <>
            <Bubble text="¡Hola! Soy Lola, your Spanish teacher. Why are you learning Spanish?" mood="happy" />
            <div className="mt-5 grid grid-cols-2 gap-3">
              {REASONS.map((r) => (
                <Choice key={r.value} active={reason === r.value} onClick={() => setReason(r.value)}>
                  {r.label}
                </Choice>
              ))}
            </div>
            <NextButton disabled={!reason} onClick={next} />
          </>
        )}

        {step === 1 && (
          <>
            <Bubble text="Bien. How much a day? Be honest, I'll check." mood="smug" />
            <div className="mt-5 grid gap-3">
              {DAILY_GOALS.map((g) => (
                <Choice key={g.xp} active={goal === g.xp} onClick={() => setGoal(g.xp)}>
                  <span className="font-semibold">{g.label}</span>
                  <span className="text-sm text-muted"> · {g.xp} XP a day</span>
                </Choice>
              ))}
            </div>
            <NextButton onClick={next} />
          </>
        )}

        {step === 2 && (
          <>
            <Bubble text="Last thing: how much Spanish do you know already?" mood="thinking" />
            <div className="mt-5 grid gap-3">
              <button
                onClick={() => finish("new")}
                disabled={saving}
                className="btn-3d card flex items-center gap-3 p-4 text-left disabled:opacity-50"
              >
                <span className="text-3xl">🌱</span>
                <span>
                  <span className="block font-semibold">I&apos;m new to Spanish</span>
                  <span className="text-sm text-muted">Start with the very first lesson</span>
                </span>
              </button>
              <button
                onClick={() => finish("placement")}
                disabled={saving}
                className="btn-3d card flex items-center gap-3 p-4 text-left disabled:opacity-50"
              >
                <span className="text-3xl">🎯</span>
                <span>
                  <span className="block font-semibold">I know some</span>
                  <span className="text-sm text-muted">Take a 5-minute placement test and skip ahead</span>
                </span>
              </button>
            </div>
            {error && <p className="mt-3 text-center text-sm text-terra">{error}</p>}
          </>
        )}
      </div>
    </div>
  );
}

function Bubble({ text, mood }: { text: string; mood: "happy" | "smug" | "thinking" }) {
  return (
    <div className="flex items-end gap-3">
      <Lola mood={mood} size={72} className="shrink-0" />
      <p className="card anim-pop relative p-4 text-lg font-semibold">{text}</p>
    </div>
  );
}

function Choice({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={() => {
        sfx.tap();
        onClick();
      }}
      className={`btn-3d rounded-2xl border-2 bg-card p-4 text-left ${active ? "border-olive bg-olive/10" : "border-line"}`}
    >
      {children}
    </button>
  );
}

function NextButton({ disabled = false, onClick }: { disabled?: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="btn-3d mt-6 w-full rounded-2xl bg-olive py-3 text-lg font-bold text-white disabled:opacity-40"
    >
      Continue
    </button>
  );
}
