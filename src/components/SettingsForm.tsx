"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabaseClient } from "@/lib/supabase/lazy";
import { getPrefs, savePrefs, speak, useSpanishVoices } from "@/lib/speech";
import { clearDeviceCopies } from "@/lib/practiceStore";
import { DAILY_GOALS } from "@/lib/progress";
import { haptic, hapticsEnabled, hapticsSupported, setHapticsEnabled } from "@/lib/haptics";
import { Lola } from "@/components/Lola";
import { THEME_CHOICES, getTheme, setTheme, type ThemeChoice } from "@/lib/theme";
import { TEXT_SIZES, getTextSize, setTextSize, type TextSize } from "@/lib/textSize";
import { ReminderSettings } from "@/components/ReminderSettings";
import { Toast } from "@/components/Motion";

type Settings = { daily_goal_xp: number; spanish_variety: string; voice_rate: number; sass: string; display_name: string; /** Null before migration 0016: the choice isn't shown. */ hidden: boolean | null };

/** Longest name shown to others. */
const MAX_NAME_LENGTH = 24;

const VARIETIES = [
  { value: "es-MX", label: "🇲🇽 Latin America" },
  { value: "es-ES", label: "🇪🇸 Spain" },
];
const SPEEDS = [
  { value: 0.7, label: "🐢 Slow" },
  { value: 0.9, label: "Normal" },
  { value: 1.05, label: "🐇 Fast" },
];
const SASS = [
  { value: "mild", label: "😇 Mild", desc: "Gentle teasing" },
  { value: "spicy", label: "🌶️ Spicy", desc: "Full Profe Lola" },
];

/** Profile settings. Voice settings are also saved on this device so speech uses them right away. */
export function SettingsForm({ initial }: { initial: Settings }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "error">("idle");
  /** Goes up with every finished save, so each one opens its own toast (the save line sits far down the page). */
  const [saveCount, setSaveCount] = useState(0);
  const voices = useSpanishVoices(s.spanish_variety);
  /** Chosen voice (voiceURI, "" = automatic). Saved on this device only: each device has its own voices. */
  const [voice, setVoice] = useState("");
  useEffect(() => setVoice(getPrefs().voice), []);
  /** Vibration on/off and whether this device can vibrate at all. Saved on this device only. */
  const [buzz, setBuzz] = useState<{ on: boolean; supported: boolean } | null>(null);
  useEffect(() => setBuzz({ on: hapticsEnabled(), supported: hapticsSupported() }), []);
  /** Light / dark choice, saved on this device only. Null until read after mount. */
  const [theme, setThemeChoice] = useState<ThemeChoice | null>(null);
  useEffect(() => setThemeChoice(getTheme()), []);

  /** Text size, saved on this device only. Null until read after mount. */
  const [textSize, setTextChoice] = useState<TextSize | null>(null);
  useEffect(() => setTextChoice(getTextSize()), []);

  function chooseTheme(choice: ThemeChoice) {
    setTheme(choice);
    setThemeChoice(choice);
  }

  function chooseBuzz(on: boolean) {
    setHapticsEnabled(on);
    setBuzz((b) => (b ? { ...b, on } : b));
    if (on) haptic("correct");
  }

  function chooseVoice(uri: string) {
    setVoice(uri);
    savePrefs({ voice: uri });
    speak("Hola, soy Lola. ¿Cómo estás?");
  }

  async function update(patch: Partial<Settings>) {
    const next = { ...s, ...patch };
    setS(next);
    setStatus("saving");
    savePrefs({ lang: next.spanish_variety, rate: next.voice_rate });
    const supabase = await supabaseClient();
    const { data } = await supabase.auth.getUser();
    if (!data.user) {
      setStatus("error");
      setSaveCount((n) => n + 1);
      return;
    }
    const { error } = await supabase.from("profiles").update(patch).eq("id", data.user.id);
    setStatus(error ? "error" : "saved");
    setSaveCount((n) => n + 1);
    if (!error) router.refresh(); // cached Home shows the new goal straight away
  }

  async function signOut() {
    clearDeviceCopies();
    await (await supabaseClient()).auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="mt-5 grid grid-cols-1 gap-5">
      <Group title="Daily goal">
        <div className="grid grid-cols-2 gap-2">
          {DAILY_GOALS.map((g) => (
            <Chip key={g.xp} active={s.daily_goal_xp === g.xp} onClick={() => update({ daily_goal_xp: g.xp })}>
              <span className="font-semibold">{g.label}</span>
              <span className="text-xs text-muted"> · {g.xp} XP/day</span>
            </Chip>
          ))}
        </div>
      </Group>

      <Group title="Spanish variety">
        <div className="grid grid-cols-2 gap-2">
          {VARIETIES.map((v) => (
            <Chip key={v.value} active={s.spanish_variety === v.value} onClick={() => update({ spanish_variety: v.value })}>
              {v.label}
            </Chip>
          ))}
        </div>
      </Group>

      <Group title="Voice speed">
        <div className="grid grid-cols-3 gap-2">
          {SPEEDS.map((v) => (
            <Chip
              key={v.value}
              active={s.voice_rate === v.value}
              onClick={async () => {
                await update({ voice_rate: v.value });
                speak("Hola, ¿cómo estás?");
              }}
            >
              {v.label}
            </Chip>
          ))}
        </div>
      </Group>

      <Group title="Profe Lola's voice">
        {voices.length === 0 ? (
          <p className="text-sm text-muted">No Spanish voices found on this device yet.</p>
        ) : (
          <div className="grid max-h-80 gap-2 overflow-y-auto sm:grid-cols-2">
            <Chip active={voice === "" || !voices.some((v) => v.voiceURI === voice)} onClick={() => chooseVoice("")}>
              <span className="block font-semibold">✨ Automatic</span>
              <span className="text-xs text-muted">Best match for your variety</span>
            </Chip>
            {voices.map((v) => (
              <Chip key={v.voiceURI} active={voice === v.voiceURI} onClick={() => chooseVoice(v.voiceURI)}>
                <span className="block font-semibold">{v.name.replace(/^(Microsoft|Google|Apple)\s+/i, "")}</span>
                <span className="text-xs text-muted">
                  {v.lang}
                  {v.localService ? "" : " · online"}
                </span>
              </Chip>
            ))}
          </div>
        )}
        <p className="mt-2 text-xs text-muted">
          Tap a voice to hear it. These are the voices on this device; the choice is saved here only.
        </p>
      </Group>

      <Group title="Vibration">
        <div className="grid grid-cols-2 gap-2">
          <Chip active={!!buzz?.on} onClick={() => chooseBuzz(true)}>
            <span className="block font-semibold">📳 On</span>
            <span className="text-xs text-muted">Feel taps, right & wrong</span>
          </Chip>
          <Chip active={buzz !== null && !buzz.on} onClick={() => chooseBuzz(false)}>
            <span className="block font-semibold">🔕 Off</span>
            <span className="text-xs text-muted">No vibration</span>
          </Chip>
        </div>
        <p className="mt-2 text-xs text-muted">
          {buzz && !buzz.supported
            ? "This device or browser can't vibrate."
            : "Saved on this device. iPhone needs iOS 18 or later, with System Haptics on."}
        </p>
      </Group>

      <Group title="Appearance">
        <div className="grid grid-cols-3 gap-2">
          {THEME_CHOICES.map((t) => (
            <Chip key={t.value} active={theme === t.value} onClick={() => chooseTheme(t.value)}>
              <span className="font-semibold">{t.label}</span>
            </Chip>
          ))}
        </div>
        <p className="mt-1 text-xs text-muted">Saved on this device.</p>
      </Group>

      <Group title="Text size">
        <div className="flex flex-wrap gap-2">
          {TEXT_SIZES.map((size) => (
            <Chip
              key={size.value}
              active={textSize === size.value}
              onClick={() => {
                setTextSize(size.value);
                setTextChoice(size.value);
              }}
            >
              {size.label}
            </Chip>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">Saved on this device. You can also pinch any page to zoom in.</p>
      </Group>

      <Group title="Practice reminder">
        <ReminderSettings />
      </Group>

      <Group title="Name others see">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update({ display_name: s.display_name.trim().slice(0, MAX_NAME_LENGTH) });
          }}
        >
          <input
            value={s.display_name}
            onChange={(e) => setS({ ...s, display_name: e.target.value })}
            maxLength={MAX_NAME_LENGTH}
            placeholder="Learner"
            autoComplete="nickname"
            className="min-w-0 flex-1 rounded-2xl border-2 border-line bg-card px-3 py-2.5 outline-none focus:border-terra"
          />
          <button className="btn-3d rounded-2xl bg-terra px-4 font-semibold text-white">Save</button>
        </form>
        <p className="mt-1 text-xs text-muted">Every learner sees this name on the rank board and on your public profile, with your XP, streak, badges, models and purchases. Your email is never shown.</p>
      </Group>

      {s.hidden !== null && (
        <Group title="Public profile">
          <div className="flex flex-wrap gap-2">
            <Chip active={!s.hidden} onClick={() => update({ hidden: false })}>
              👀 Everyone
            </Chip>
            <Chip active={s.hidden} onClick={() => update({ hidden: true })}>
              🙈 Hide me
            </Chip>
          </div>
          <p className="mt-2 text-xs text-muted">
            Hidden: you&apos;re not on the rank board and only friends can open your profile. Your weekly league still shows your name.
          </p>
        </Group>
      )}

      <Group title="Profe Lola's attitude">
        <div className="flex items-center gap-3">
          <Lola mood={s.sass === "mild" ? "happy" : "smug"} size={56} />
          <div className="grid flex-1 grid-cols-2 gap-2">
            {SASS.map((v) => (
              <Chip key={v.value} active={s.sass === v.value} onClick={() => update({ sass: v.value })}>
                <span className="block font-semibold">{v.label}</span>
                <span className="text-xs text-muted">{v.desc}</span>
              </Chip>
            ))}
          </div>
        </div>
      </Group>

      <p className="h-5 text-center text-sm text-muted">{status === "saving" && <span className="shimmer-text">Saving…</span>}</p>
      <Toast
        id={saveCount}
        text={status === "error" ? "Couldn't save. Try again." : status === "saved" ? "Saved" : ""}
        tone={status === "error" ? "error" : "ok"}
      />

      <button onClick={signOut} className="btn-3d rounded-2xl border border-line bg-card py-3 font-semibold text-terra">
        Sign out
      </button>
    </div>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-muted">{title}</h2>
      {children}
    </section>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      className={`btn-3d rounded-2xl border-2 bg-card px-3 py-3 text-left text-sm ${active ? "border-terra" : "border-line"}`}
    >
      {children}
    </button>
  );
}
