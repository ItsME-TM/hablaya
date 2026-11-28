"use client";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { CELEBRATE_EVENT } from "@/lib/celebrate";
import { addDays, localDay, type Celebration } from "@/lib/progress";
import { badgeById } from "@/lib/badges";
import { GEMS, leagueTier } from "@/lib/rewards";
import { haptic } from "@/lib/haptics";
import { sfx } from "@/lib/sfx";
import { Lola } from "@/components/Lola";

const CONFETTI_COLORS = ["var(--color-terra)", "var(--color-saffron)", "var(--color-olive)", "var(--color-sky)", "var(--color-lavender)"];

/**
 * Full-screen celebrations after a finish (Duolingo-style), one after another: streak, daily goal,
 * level up, new badges, mastered lesson. Each has its own animation, sound and haptic.
 * Mounted once in the layout; `celebrateFinish()` (lib/celebrate.ts) sends them here.
 */
export function Celebrations() {
  const [queue, setQueue] = useState<{ id: number; c: Celebration }[]>([]);
  const nextId = useRef(0);
  const item = queue[0];
  const current = item?.c;

  useEffect(() => {
    const onCelebrate = (e: Event) => {
      const list = (e as CustomEvent<Celebration[]>).detail;
      if (Array.isArray(list) && list.length) setQueue((q) => [...q, ...list.map((c) => ({ id: ++nextId.current, c }))]);
    };
    window.addEventListener(CELEBRATE_EVENT, onCelebrate);
    return () => window.removeEventListener(CELEBRATE_EVENT, onCelebrate);
  }, []);

  // Sound + haptic as each screen appears.
  useEffect(() => {
    if (!current) return;
    const t = setTimeout(() => {
      if (current.kind === "streak") {
        sfx.streak();
        haptic("streak");
      } else if (current.kind === "league" && current.moved < 0) {
        haptic("nudge"); // moving down isn't a party
      } else {
        sfx.fanfare();
        haptic(current.kind === "goal" ? "goal" : current.kind === "level" ? "levelUp" : current.kind === "mastered" ? "crown" : "badge");
      }
    }, 250);
    return () => clearTimeout(t);
  }, [current]);

  // Enter / Space / Escape continues on desktop.
  useEffect(() => {
    if (!current) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " " || e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        setQueue((q) => q.slice(1));
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [current]);

  if (!current) return null;
  return (
    <div
      key={item.id}
      role="dialog"
      aria-modal="true"
      aria-live="assertive"
      className="anim-celebrate-in fixed inset-0 z-[60] flex flex-col items-center justify-between overflow-hidden bg-paper px-6 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-[calc(env(safe-area-inset-top)+2rem)] text-center"
    >
      <div className="flex w-full max-w-sm flex-1 flex-col items-center justify-center">
        {current.kind === "streak" && <StreakScreen streak={current.streak} milestone={current.milestone} />}
        {current.kind === "goal" && <GoalScreen goal={current.goal} todayXp={current.todayXp} />}
        {current.kind === "level" && <LevelScreen level={current.level} />}
        {current.kind === "badge" && <BadgeScreen id={current.id} />}
        {current.kind === "mastered" && <MasteredScreen />}
        {current.kind === "reward" && <RewardScreen emoji={current.emoji} title={current.title} detail={current.detail} gems={current.gems} />}
        {current.kind === "league" && <LeagueScreen tier={current.tier} moved={current.moved} />}
      </div>
      <button
        onClick={() => setQueue((q) => q.slice(1))}
        className="btn-3d anim-rise w-full max-w-sm rounded-2xl bg-terra py-3.5 text-lg font-bold text-white"
        style={{ animationDelay: "0.9s" }}
        autoFocus
      >
        Continue
      </button>
      {current.kind !== "streak" && !(current.kind === "league" && current.moved < 0) && <Confetti />}
    </div>
  );
}

/* ---------- Screens ---------- */

function StreakScreen({ streak, milestone }: { streak: number; milestone: boolean }) {
  const today = localDay();
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const lit = Math.min(streak, 7); // a streak means the last `streak` days were all active
  return (
    <>
      <Hero rays="var(--color-saffron)">
        <span className="anim-flame relative inline-block text-[120px] leading-none" style={{ transformOrigin: "50% 85%" }}>
          🔥
        </span>
        <Burst color="var(--color-saffron)" />
      </Hero>
      <NumberRoll from={streak - 1} to={streak} className="text-7xl text-saffron" />
      <p className="anim-rise text-2xl font-bold" style={{ animationDelay: "0.5s" }}>
        day streak!
      </p>
      <p className="anim-rise mt-1 text-muted" style={{ animationDelay: "0.6s" }}>
        {milestone
          ? `🎉 ${streak}-day milestone. ¡Increíble!`
          : streak === 1
            ? "A new streak starts today. Come back tomorrow!"
            : "Practise every day to keep it growing."}
      </p>
      <ul className="card anim-rise mt-6 flex w-full justify-between p-3" style={{ animationDelay: "0.7s" }}>
        {week.map((day, i) => {
          const on = i >= 7 - lit;
          const isToday = i === 6;
          return (
            <li key={day} className="flex flex-col items-center gap-1">
              <span className={`text-xs ${isToday ? "font-bold text-terra" : "text-muted"}`}>
                {"SMTWTFS"[new Date(`${day}T00:00:00Z`).getUTCDay()]}
              </span>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full text-sm ${on ? "bg-saffron/35" : "bg-line"} ${
                  isToday ? "anim-dot-light ring-2 ring-terra" : ""
                }`}
                style={isToday ? { animationDelay: "1s" } : undefined}
              >
                {on ? "🔥" : ""}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function GoalScreen({ goal, todayXp }: { goal: number; todayXp: number }) {
  const [filled, setFilled] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setFilled(true), 150);
    return () => clearTimeout(t);
  }, []);
  const r = 64;
  const c = 2 * Math.PI * r;
  return (
    <>
      <Hero rays="var(--color-olive)">
        <svg width="170" height="170" viewBox="0 0 170 170" className="relative">
          <circle cx="85" cy="85" r={r} fill="var(--color-card)" stroke="var(--color-line)" strokeWidth="14" />
          <circle
            cx="85"
            cy="85"
            r={r}
            fill="none"
            stroke="var(--color-olive)"
            strokeWidth="14"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={filled ? 0 : c}
            transform="rotate(-90 85 85)"
            style={{ transition: "stroke-dashoffset 1s cubic-bezier(0.4, 0, 0.2, 1)" }}
          />
        </svg>
        <span className="anim-pop absolute text-6xl font-bold text-olive" style={{ animationDelay: "1s", animationFillMode: "both" }}>
          ✓
        </span>
        <Burst color="var(--color-olive)" delay={1} />
      </Hero>
      <p className="anim-rise text-3xl font-bold" style={{ animationDelay: "0.4s" }}>
        Daily goal reached!
      </p>
      <p className="anim-rise mt-1 text-muted" style={{ animationDelay: "0.5s" }}>
        {todayXp} / {goal} XP today. Even Profe Lola is impressed.
      </p>
      <Lola mood="happy" size={72} className="anim-rise mx-auto mt-4" />
    </>
  );
}

function LevelScreen({ level }: { level: number }) {
  return (
    <>
      <Hero rays="var(--color-terra)">
        <span className="anim-flip-in relative inline-block text-[110px] leading-none">⭐</span>
        <Burst color="var(--color-saffron)" count={18} />
      </Hero>
      <p className="anim-rise text-sm font-bold uppercase tracking-widest text-terra" style={{ animationDelay: "0.3s" }}>
        Level up!
      </p>
      <NumberRoll from={level - 1} to={level} className="text-8xl text-terra" />
      <p className="anim-rise mt-1 text-muted" style={{ animationDelay: "0.6s" }}>
        Your Spanish keeps growing. ¡Sigue así!
      </p>
    </>
  );
}

function BadgeScreen({ id }: { id: string }) {
  const badge = badgeById(id);
  if (!badge) return null;
  return (
    <>
      <Hero rays="var(--color-saffron)">
        <span className="anim-flip-in relative flex h-36 w-36 items-center justify-center rounded-full border-4 border-saffron bg-saffron/25 text-7xl shadow-lg">
          {badge.emoji}
        </span>
        <Burst color="var(--color-terra)" delay={0.5} />
      </Hero>
      <p className="anim-rise text-sm font-bold uppercase tracking-widest text-terra" style={{ animationDelay: "0.4s" }}>
        New badge
      </p>
      <p className="anim-rise text-3xl font-bold" style={{ animationDelay: "0.5s" }}>
        {badge.title}
      </p>
      <p className="anim-rise mt-1 text-muted" style={{ animationDelay: "0.6s" }}>
        {badge.desc}
      </p>
    </>
  );
}

function MasteredScreen() {
  return (
    <>
      <Hero rays="var(--color-saffron)">
        <span className="anim-drop-in relative inline-block text-[110px] leading-none">👑</span>
        <Burst color="var(--color-saffron)" delay={0.5} />
      </Hero>
      <p className="anim-rise text-3xl font-bold" style={{ animationDelay: "0.4s" }}>
        Lesson mastered!
      </p>
      <ul className="mt-3 flex justify-center gap-2 text-3xl">
        {Array.from({ length: 5 }, (_, i) => (
          <li key={i} className="anim-dot-light" style={{ animationDelay: `${0.6 + i * 0.12}s` }}>
            👑
          </li>
        ))}
      </ul>
      <p className="anim-rise mt-2 text-muted" style={{ animationDelay: "1.2s" }}>
        5 of 5 crowns. You know this one inside out.
      </p>
    </>
  );
}

/** Gems from a chest / goal / challenge / friend quest: the prize pops, then the gems count up. */
function RewardScreen({ emoji, title, detail, gems }: { emoji: string; title: string; detail: string; gems: number }) {
  return (
    <>
      <Hero rays="var(--color-lavender)">
        <span className="anim-drop-in relative inline-block text-[110px] leading-none">{emoji}</span>
        <Burst color="var(--color-lavender)" delay={0.5} />
      </Hero>
      <p className="anim-rise text-3xl font-bold" style={{ animationDelay: "0.4s" }}>
        {title}
      </p>
      <NumberRoll from={0} to={gems} className="mt-2 text-6xl text-lavender" />
      <p className="anim-rise text-xl font-bold text-lavender" style={{ animationDelay: "0.6s" }}>
        💎 gems
      </p>
      <p className="anim-rise mt-2 text-muted" style={{ animationDelay: "0.7s" }}>
        {detail}
      </p>
    </>
  );
}

/** New league week: promoted (medal drops in, +gems) or moved down (gentle, no confetti). */
function LeagueScreen({ tier, moved }: { tier: number; moved: 1 | -1 }) {
  const league = leagueTier(tier);
  const up = moved > 0;
  return (
    <>
      <Hero rays={league.color}>
        <span className={`${up ? "anim-drop-in" : "anim-pop"} relative inline-block text-[110px] leading-none`}>{league.emoji}</span>
        {up && <Burst color={league.color} delay={0.5} />}
      </Hero>
      <p className="anim-rise text-sm font-bold uppercase tracking-widest text-muted" style={{ animationDelay: "0.3s" }}>
        {up ? "Promoted!" : "New week"}
      </p>
      <p className="anim-rise text-3xl font-bold" style={{ animationDelay: "0.4s" }}>
        {league.name} League
      </p>
      <p className="anim-rise mt-2 text-muted" style={{ animationDelay: "0.6s" }}>
        {up
          ? `Top 3 last week. ¡Olé! +${GEMS.leaguePromotion} 💎`
          : "You moved down a league. One good week puts you straight back."}
      </p>
    </>
  );
}

/* ---------- Pieces ---------- */

/** The big icon area: slowly turning light rays and a soft glow behind it. */
function Hero({ rays, children }: { rays: string; children: React.ReactNode }) {
  const mask = "radial-gradient(circle, #000 25%, transparent 68%)";
  return (
    <div className="relative mb-4 flex h-60 w-60 items-center justify-center">
      <div
        className="anim-rays absolute inset-0 rounded-full opacity-60"
        style={{
          background: `repeating-conic-gradient(from 0deg, color-mix(in srgb, ${rays} 45%, transparent) 0deg 9deg, transparent 9deg 24deg)`,
          maskImage: mask,
          WebkitMaskImage: mask,
        }}
      />
      <div className="anim-glow absolute h-36 w-36 rounded-full blur-2xl" style={{ background: `color-mix(in srgb, ${rays} 45%, transparent)` }} />
      {children}
    </div>
  );
}

/** Sparks flying out from the middle. */
function Burst({ color, count = 14, delay = 0.35 }: { color: string; count?: number; delay?: number }) {
  const sparks = useMemo(
    () => Array.from({ length: count }, (_, i) => ({ a: (i * 360) / count + Math.random() * 10, d: 95 + Math.random() * 35, s: 6 + Math.random() * 6 })),
    [count],
  );
  return (
    <>
      {sparks.map((p, i) => (
        <span
          key={i}
          className="anim-burst pointer-events-none absolute left-1/2 top-1/2 rounded-full"
          style={
            {
              width: p.s,
              height: p.s,
              marginLeft: -p.s / 2,
              marginTop: -p.s / 2,
              background: i % 3 === 0 ? "var(--color-terra)" : color,
              "--a": `${p.a}deg`,
              "--d": `${p.d}px`,
              animationDelay: `${delay}s`,
            } as CSSProperties
          }
        />
      ))}
    </>
  );
}

/** Shows the old number, then the new one rolls in from below. */
function NumberRoll({ from, to, className = "" }: { from: number; to: number; className?: string }) {
  const [now, setNow] = useState(from > 0 ? from : to);
  useEffect(() => {
    if (from <= 0) return;
    const t = setTimeout(() => setNow(to), 650);
    return () => clearTimeout(t);
  }, [from, to]);
  return (
    <p className={`relative h-[1.1em] overflow-hidden font-bold leading-none tabular-nums ${className}`}>
      <span key={now} className="anim-num-roll inline-block">
        {now}
      </span>
    </p>
  );
}

function Confetti() {
  const pieces = useMemo(
    () => Array.from({ length: 36 }, (_, i) => ({ left: Math.random() * 100, delay: 0.3 + Math.random() * 0.7, color: CONFETTI_COLORS[i % CONFETTI_COLORS.length] })),
    [],
  );
  return (
    <>
      {pieces.map((p, i) => (
        <span key={i} className="confetti" style={{ left: `${p.left}%`, background: p.color, animationDelay: `${p.delay}s`, zIndex: 61 }} />
      ))}
    </>
  );
}
