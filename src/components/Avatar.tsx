import type { CSSProperties } from "react";
import { DEFAULT_LOOK, type AvatarLook, type AvatarSlot } from "@/lib/avatar";
import { heroModel, heroPortrait } from "@/data/heroes";
import { AvatarEffect, effectTint } from "@/components/AvatarEffect";

/*
 * A learner's small avatar (lists, header, cards): the 3D hero's pre-rendered portrait on the chosen background,
 * with the frame ring around it and, on bigger avatars, the animated effect. The full 3D hero (with gear and
 * colours) is Hero3D. No hooks, so it renders in server and client components alike, and no SVG gradient ids
 * (they break when two avatars share a page).
 *
 * Everything stays inside the `size` × `size` box, so an avatar never pushes the page sideways.
 */

const BACKGROUND: Record<string, string> = {
  bg_plain: "linear-gradient(180deg, #cfe6fb, #eef6fd)",
  bg_sunset: "linear-gradient(180deg, #ff8a6b, #ffc66b 55%, #ffe9b0)",
  bg_mountains: "linear-gradient(180deg, #8fd0ff, #d8f0ff)",
  bg_beach: "linear-gradient(180deg, #7fd3ff, #c9eeff 55%)",
  bg_city: "linear-gradient(180deg, #121a3a, #2d2f6b)",
  bg_fiesta: "linear-gradient(180deg, #ffd36b, #ff9d6b)",
  bg_space: "radial-gradient(circle at 30% 30%, #3b2a8a, #0d0b24 70%)",
};

/** Ring colours; `spin` turns the ring slowly (CSS .anim-avatar-spin). */
const FRAME: Record<string, { ring: string; glow?: string; spin?: boolean }> = {
  frame_leaf: { ring: "conic-gradient(#1f9d75, #8fd14f, #1f9d75, #6cc070, #1f9d75)" },
  frame_gold: { ring: "linear-gradient(135deg, #fff1a8, #e0a93a 40%, #fff1a8 60%, #b9821f)", glow: "#f2c14e" },
  frame_ice: { ring: "linear-gradient(135deg, #ffffff, #8fd8ff 45%, #e8f8ff 60%, #4bb3e8)", glow: "#8fd8ff" },
  frame_flame: { ring: "conic-gradient(#ff3d2e, #ffb03b, #ff6a2e, #ffd23b, #ff3d2e)", glow: "#ff7a3b", spin: true },
  frame_rainbow: { ring: "conic-gradient(#ff5e5e, #ffb35e, #ffe95e, #6ee07a, #5ec8ff, #8a6bff, #ff5ed2, #ff5e5e)", spin: true },
  frame_galaxy: { ring: "conic-gradient(#1d1452, #7262e8, #e25fd0, #5ec8ff, #1d1452)", glow: "#9b7bff", spin: true },
};

/** Share of the avatar's width taken by the frame ring on each side. */
const RING_SHARE = 0.07;

/** A slot that just changed (wardrobe try-on): its layer pops in. `key` restarts the animation on every change. */
export type AvatarHighlight = { slot: AvatarSlot; key: number };

export function Avatar({
  look = DEFAULT_LOOK,
  size = 64,
  className = "",
  label = "Avatar",
  alive = false,
  highlight,
  effect = false,
}: {
  look?: AvatarLook;
  size?: number;
  className?: string;
  label?: string;
  /** Gentle breathing (bigger previews). */
  alive?: boolean;
  highlight?: AvatarHighlight;
  /** Show the look's animated effect over the avatar (bigger avatars: Profile, wardrobe cards). */
  effect?: boolean;
}) {
  const frame = FRAME[look.frame];
  const ring = frame ? Math.max(2, Math.round(size * RING_SHARE)) : Math.max(1, Math.round(size * 0.025));
  const hero = heroModel(look.hero);

  /** Props for a layer drawn from these slots: remounted with a pop animation when one of them just changed. */
  const layer = (slots: AvatarSlot[], animation = "avatar-layer-in") =>
    highlight && slots.includes(highlight.slot) ? { key: `${slots[0]}-${highlight.key}`, className: animation } : { key: slots[0] };

  // A glowing frame wins; otherwise the effect's colour gives a soft halo (its back layer would hide behind the circle).
  const tint = effect ? effectTint(look.effect) : null;
  const glow = frame?.glow ?? tint;
  const outer: CSSProperties = {
    width: size,
    height: size,
    padding: ring,
    boxShadow: glow ? `0 0 ${Math.round(size * 0.12)}px ${glow}66` : undefined,
  };

  return (
    <span role="img" aria-label={label} className={`relative inline-block shrink-0 align-middle ${className}`} style={{ width: size, height: size }}>
      <span className="relative block overflow-hidden rounded-full bg-line [isolation:isolate]" style={outer}>
        {frame && (
          <span
            aria-hidden
            key={layer(["frame"]).key}
            className={`absolute -inset-1/4 block ${frame.spin ? "anim-avatar-spin" : ""} ${highlight?.slot === "frame" ? "avatar-ring-in" : ""}`}
            style={{ background: frame.ring }}
          />
        )}
        <span
          key={layer(["bg"]).key}
          className={`relative block h-full w-full overflow-hidden rounded-full ${highlight?.slot === "bg" ? "avatar-bg-in" : ""}`}
          style={{ background: BACKGROUND[look.bg] ?? BACKGROUND.bg_plain }}
        >
          <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden className="block">
            <Scene bg={look.bg} />
          </svg>
          {/* eslint-disable-next-line @next/next/no-img-element -- a small static PNG; next/image adds nothing here */}
          <img
            key={layer(["hero"]).key}
            src={heroPortrait(hero?.id ?? DEFAULT_LOOK.hero)}
            alt=""
            draggable={false}
            loading="lazy"
            className={`absolute inset-x-0 bottom-0 mx-auto block h-[92%] w-[92%] object-contain object-bottom ${alive ? "avatar-breathe" : ""} ${layer(["hero"]).className ?? ""}`}
          />
        </span>
      </span>
      {effect && <AvatarEffect key={layer(["effect"]).key} effect={look.effect} size={size} layer="front" className="rounded-full" />}
    </span>
  );
}

/* ---------- Background scenery (drawn behind the body) ---------- */

function Scene({ bg }: { bg: string }) {
  switch (bg) {
    case "bg_sunset":
      return <circle cx="50" cy="78" r="26" fill="#fff3b0" opacity="0.8" />;
    case "bg_mountains":
      return (
        <>
          <path d="M-5 80 L22 46 L42 72 L62 40 L105 82 V100 H-5 Z" fill="#6aa8c8" />
          <path d="M22 46 L28 54 L18 54 Z M62 40 L70 50 L55 50 Z" fill="#ffffff" />
          <path d="M-5 88 Q30 76 60 86 T105 84 V100 H-5 Z" fill="#5fbf7a" />
        </>
      );
    case "bg_beach":
      return (
        <>
          <circle cx="80" cy="20" r="9" fill="#ffe36b" />
          <rect x="0" y="64" width="100" height="16" fill="#3fa9e0" />
          <path d="M0 80 Q50 72 100 80 V100 H0 Z" fill="#f3d9a0" />
        </>
      );
    case "bg_city":
      return (
        <>
          <circle cx="78" cy="20" r="7" fill="#fff6d0" />
          {[8, 22, 70, 84].map((x, i) => (
            <rect key={x} x={x} y={46 + (i % 2) * 10} width="13" height="60" fill="#1b1f45" />
          ))}
          {[11, 15, 25, 29, 73, 77, 87, 91].map((x, i) => (
            <rect key={x} x={x} y={52 + (i % 3) * 8} width="3" height="3" fill="#ffd66b" />
          ))}
        </>
      );
    case "bg_fiesta":
      return (
        <>
          <path d="M-5 10 Q50 26 105 10" fill="none" stroke="#7a4b2a" strokeWidth="1" />
          {["#e2604f", "#1f9d75", "#3d8fd9", "#7262e8", "#f2c14e", "#ff7eb6", "#e2604f"].map((color, i) => {
            const x = 4 + i * 14;
            const y = 13 + Math.sin((i / 6) * Math.PI) * 5;
            return <path key={i} d={`M${x} ${y} h11 l-5.5 9 z`} fill={color} />;
          })}
        </>
      );
    case "bg_space":
      return (
        <>
          {[
            [12, 14],
            [30, 8],
            [70, 12],
            [88, 30],
            [8, 44],
            [92, 60],
            [20, 66],
            [80, 82],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="1.1" fill="#ffffff" />
          ))}
          <circle cx="82" cy="20" r="7" fill="#e2604f" />
          <ellipse cx="82" cy="20" rx="12" ry="2.5" fill="none" stroke="#ffd66b" strokeWidth="1.2" />
        </>
      );
    default:
      return null;
  }
}
