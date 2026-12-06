import type { CSSProperties, ReactNode } from "react";

/*
 * Animated avatar effects (the "effect" slot): a BACK layer drawn behind the avatar (light rays, glow, fire, rainbow,
 * cosmic swirl, storm) and a FRONT layer of particles over it (sparkles, hearts, snow, flames, orbiting stars, ...).
 * Everything stays inside its `size` × `size` box and animates transform / opacity only. Particle positions come
 * from a fixed formula (not Math.random), so server and browser render the same thing. No hooks.
 */

type Motion = "rise" | "fall" | "twinkle" | "flash";
/** Glyph "bubble" draws a soap bubble and "paper" a confetti strip; anything else is a text character. */
type Particles = { glyphs: string[]; count: number; motion: Motion; colors: string[]; share: number; seconds: number };
type Back = "rays" | "glow" | "fire" | "rainbow" | "cosmic" | "storm";
type EffectDef = { back?: Back; tint: string; particles?: Particles; flames?: boolean; orbit?: { glyph: string; color: string; count: number } };

const TEXT = "︎"; // asks for the text (not emoji) look, so the colour applies
const PARTY = ["#e2604f", "#f2c14e", "#3d8fd9", "#7262e8", "#1f9d75", "#ff7eb6"];

const EFFECTS: Record<string, EffectDef> = {
  effect_light: { back: "rays", tint: "#f2c14e" },
  effect_glow: { back: "glow", tint: "#8fc8ff" },
  effect_sparkles: {
    back: "glow",
    tint: "#ffe27a",
    particles: { glyphs: ["✦", "✧"], count: 10, motion: "twinkle", colors: ["#ffd23b", "#ffffff", "#ff9ed2"], share: 0.11, seconds: 1.8 },
  },
  effect_bubbles: {
    tint: "#8fd8ff",
    particles: { glyphs: ["bubble"], count: 9, motion: "rise", colors: ["#ffffff"], share: 0.1, seconds: 4.2 },
  },
  effect_hearts: {
    back: "glow",
    tint: "#ff9ec4",
    particles: { glyphs: ["♥" + TEXT], count: 8, motion: "rise", colors: ["#ff4f8b", "#ff7eb6", "#e2604f"], share: 0.12, seconds: 3.6 },
  },
  effect_notes: {
    tint: "#b9a8ff",
    particles: { glyphs: ["♪", "♫", "♬"], count: 8, motion: "rise", colors: ["#7262e8", "#3d8fd9", "#e2604f"], share: 0.13, seconds: 3.4 },
  },
  effect_snow: {
    back: "glow",
    tint: "#cfe9ff",
    particles: { glyphs: ["❄" + TEXT, "•"], count: 12, motion: "fall", colors: ["#ffffff"], share: 0.1, seconds: 5 },
  },
  effect_petals: {
    tint: "#ffc4dd",
    particles: { glyphs: ["✿", "❀"], count: 10, motion: "fall", colors: ["#ff9ec4", "#ffc4dd", "#ff7eb6"], share: 0.11, seconds: 5.5 },
  },
  effect_confetti: {
    tint: "#ffd36b",
    particles: { glyphs: ["paper"], count: 16, motion: "fall", colors: PARTY, share: 0.05, seconds: 3.2 },
  },
  effect_flawless: {
    back: "rays",
    tint: "#ffd23b",
    particles: { glyphs: ["✦", "✧", "★"], count: 9, motion: "twinkle", colors: ["#f2c14e", "#fff1a8"], share: 0.12, seconds: 2.2 },
  },
  effect_fire: {
    back: "fire",
    tint: "#ff6a2e",
    flames: true,
    particles: { glyphs: ["•"], count: 10, motion: "rise", colors: ["#ffd23b", "#ff8a3b"], share: 0.08, seconds: 2.4 },
  },
  effect_thunder: {
    back: "storm",
    tint: "#5b6b8f",
    particles: { glyphs: ["⚡" + TEXT], count: 3, motion: "flash", colors: ["#ffe36b"], share: 0.22, seconds: 3 },
  },
  effect_orbit: { back: "glow", tint: "#b9a8ff", orbit: { glyph: "★", color: "#ffd23b", count: 6 } },
  effect_rainbow: {
    back: "rainbow",
    tint: "#ffffff",
    particles: { glyphs: ["✦"], count: 6, motion: "twinkle", colors: ["#ffffff", "#ffe95e"], share: 0.1, seconds: 2 },
  },
  effect_cosmic: {
    back: "cosmic",
    tint: "#7262e8",
    particles: { glyphs: ["✦", "·", "✧"], count: 12, motion: "twinkle", colors: ["#ffffff", "#c9b8ff", "#8fd8ff"], share: 0.1, seconds: 2.4 },
  },
  effect_gems: {
    back: "glow",
    tint: "#b9a8ff",
    particles: { glyphs: ["💎"], count: 8, motion: "fall", colors: ["#ffffff"], share: 0.11, seconds: 3.6 },
  },
};

/** The effect's main colour (null for "no effect"), e.g. for a soft glow around small avatars. */
export function effectTint(effect: string): string | null {
  return EFFECTS[effect]?.tint ?? null;
}

/** A stable number in [0, 1) for particle `index` (different `salt` = a different sequence). */
function noise(index: number, salt: number): number {
  const x = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function AvatarEffect({
  effect,
  size,
  layer,
  className = "",
}: {
  effect: string;
  size: number;
  layer: "back" | "front";
  className?: string;
}) {
  const def = EFFECTS[effect];
  if (!def) return null;
  const content = layer === "back" ? <BackLayer def={def} /> : <FrontLayer def={def} size={size} />;
  if (!content) return null;
  return (
    <span aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {content}
    </span>
  );
}

const RADIAL_MASK = "radial-gradient(circle, black 30%, transparent 70%)";

function BackLayer({ def }: { def: EffectDef }): ReactNode {
  switch (def.back) {
    case "rays":
      return (
        <>
          <Glow color={def.tint} />
          <span
            className="anim-rays absolute -inset-[15%] rounded-full opacity-40"
            style={{
              background: `repeating-conic-gradient(from 0deg, ${def.tint} 0deg 8deg, transparent 8deg 30deg)`,
              maskImage: RADIAL_MASK,
              WebkitMaskImage: RADIAL_MASK,
            }}
          />
        </>
      );
    case "glow":
      return <Glow color={def.tint} />;
    case "fire":
      return (
        <>
          <Glow color="#ff6a2e" />
          <span
            className="fx-flicker absolute inset-x-[10%] bottom-0 h-1/2 rounded-full opacity-60 blur-xl"
            style={{ background: "radial-gradient(circle at 50% 100%, #ffd23b, #ff6a2e 45%, transparent 70%)" }}
          />
        </>
      );
    case "rainbow":
      return (
        <span
          className="stage-glow absolute inset-0"
          style={{
            background:
              "radial-gradient(circle at 50% 75%, transparent 36%, #ff5e5e 36% 40%, #ffb35e 40% 44%, #ffe95e 44% 48%, #6ee07a 48% 52%, #5ec8ff 52% 56%, #8a6bff 56% 60%, transparent 60%)",
          }}
        />
      );
    case "cosmic":
      return (
        <span
          className="anim-avatar-spin absolute -inset-[10%] rounded-full opacity-60"
          style={{
            background: "conic-gradient(from 0deg, #1d1452, #7262e8, #e25fd0, #5ec8ff, #1d1452)",
            maskImage: RADIAL_MASK,
            WebkitMaskImage: RADIAL_MASK,
          }}
        />
      );
    case "storm":
      return (
        <>
          <span className="absolute inset-0 rounded-full opacity-70" style={{ background: "radial-gradient(circle, #5b6b8f 20%, transparent 70%)" }} />
          <span className="fx-storm-flash absolute inset-0 rounded-full" style={{ background: "radial-gradient(circle, #fffbe0 10%, transparent 65%)" }} />
        </>
      );
    default:
      return null;
  }
}

function Glow({ color }: { color: string }) {
  return <span className="stage-glow absolute inset-[12%] rounded-full blur-2xl" style={{ background: color, opacity: 0.6 }} />;
}

function FrontLayer({ def, size }: { def: EffectDef; size: number }): ReactNode {
  if (!def.particles && !def.flames && !def.orbit) return null;
  return (
    <>
      {def.flames && <Flames size={size} />}
      {def.orbit && <Orbit size={size} {...def.orbit} />}
      {def.particles && <ParticleField size={size} particles={def.particles} />}
    </>
  );
}

function ParticleField({ size, particles }: { size: number; particles: Particles }) {
  const { glyphs, count, motion, colors, share, seconds } = particles;
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const glyph = glyphs[i % glyphs.length];
        const color = colors[i % colors.length];
        const fontSize = Math.max(7, Math.round(size * share * (0.7 + noise(i, 4) * 0.6)));
        const duration = seconds * (0.8 + noise(i, 3) * 0.5);
        const style: CSSProperties & Record<string, string | number> = {
          left: `${(6 + noise(i, 1) * 84).toFixed(2)}%`,
          fontSize,
          color,
          animationDuration: `${duration.toFixed(2)}s`,
          // A negative delay starts each particle part-way through, so the effect is already full on first paint.
          animationDelay: `${(-noise(i, 2) * duration).toFixed(2)}s`,
          "--travel": `${Math.round(size * 1.15)}px`,
          "--sway": `${Math.round((noise(i, 5) - 0.5) * size * 0.25)}px`,
        };
        if (motion === "rise") style.top = "100%";
        if (motion === "fall") style.top = `-${fontSize * 1.5}px`;
        if (motion === "twinkle" || motion === "flash") style.top = `${(8 + noise(i, 6) * 78).toFixed(2)}%`;
        return (
          <span key={i} className={`fx-${motion} absolute block leading-none`} style={style}>
            <Glyph glyph={glyph} color={color} fontSize={fontSize} />
          </span>
        );
      })}
    </>
  );
}

function Glyph({ glyph, color, fontSize }: { glyph: string; color: string; fontSize: number }) {
  if (glyph === "bubble") {
    return (
      <span
        className="block rounded-full"
        style={{
          width: fontSize,
          height: fontSize,
          border: `1.5px solid ${color}`,
          background: "radial-gradient(circle at 30% 30%, rgb(255 255 255 / 0.9) 10%, rgb(143 216 255 / 0.25) 40%, transparent 70%)",
        }}
      />
    );
  }
  if (glyph === "paper") {
    return <span className="block rounded-[1px]" style={{ width: fontSize, height: fontSize * 1.8, background: color }} />;
  }
  return <span style={{ textShadow: "0 1px 2px rgb(0 0 0 / 0.25)" }}>{glyph}</span>;
}

/** A row of flames licking up from the bottom edge. */
function Flames({ size }: { size: number }) {
  const count = 7;
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const width = size * (0.14 + noise(i, 7) * 0.08);
        return (
          <span
            key={i}
            className="fx-flicker absolute bottom-[-4%] block"
            style={{
              left: `${((i / (count - 1)) * 88 + 2).toFixed(2)}%`,
              width,
              height: width * 1.7,
              marginLeft: -width / 2,
              borderRadius: "50% 50% 45% 45% / 65% 65% 35% 35%",
              background: "linear-gradient(to top, #ff3d2e, #ff8a3b 55%, #ffd23b)",
              opacity: 0.85,
              animationDuration: `${(0.5 + noise(i, 8) * 0.4).toFixed(2)}s`,
              animationDelay: `${(-noise(i, 9)).toFixed(2)}s`,
            }}
          />
        );
      })}
    </>
  );
}

/** Stars circling the avatar. */
function Orbit({ size, glyph, color, count }: { size: number; glyph: string; color: string; count: number }) {
  const radius = size * 0.42;
  const fontSize = Math.max(8, Math.round(size * 0.1));
  return (
    <span className="fx-orbit absolute inset-0 block">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          className="absolute left-1/2 top-1/2 block leading-none"
          style={{
            fontSize,
            color,
            textShadow: "0 0 6px rgb(255 210 59 / 0.8)",
            transform: `translate(-50%, -50%) rotate(${(360 / count) * i}deg) translateY(${-radius}px)`,
          }}
        >
          {glyph}
        </span>
      ))}
    </span>
  );
}
