import type { CSSProperties, ReactNode } from "react";
import { DEFAULT_LOOK, type AvatarLook, type AvatarSlot } from "@/lib/avatar";
import { AvatarEffect, effectTint } from "@/components/AvatarEffect";

/*
 * A learner's avatar: a round portrait built from layers (background scene, body + outfit, head, face parts, hair,
 * face item, hat), a frame ring around it and an optional pet. Plain SVG + CSS with no hooks, so it renders in
 * server and client components alike, and no SVG gradient ids (they break when two avatars share a page).
 *
 * Everything (pet included) stays inside the `size` × `size` box, so an avatar never pushes the page sideways.
 */

const INK = "#2b2118";

const SKIN: Record<string, string> = {
  skin_porcelain: "#f8dcc8",
  skin_peach: "#f1c39b",
  skin_tan: "#d9a066",
  skin_bronze: "#b57b4c",
  skin_brown: "#8d5a3b",
  skin_deep: "#5e3b26",
};

const HAIR_COLOR: Record<string, string> = {
  hc_black: "#2b2118",
  hc_brown: "#6b4226",
  hc_blonde: "#e3b864",
  hc_red: "#b5482b",
  hc_gray: "#b9bcc4",
  hc_pink: "#ff7eb6",
  hc_blue: "#3d8fd9",
  hc_green: "#8fd14f",
  hc_purple: "#8a5cf6",
  hc_fire: "#ff6a2b",
  hc_white: "#f4f4f6",
};

const EYE_COLOR: Record<string, string> = {
  ec_brown: "#6b4226",
  ec_hazel: "#9a7b2f",
  ec_blue: "#3d8fd9",
  ec_green: "#3f9d55",
  ec_gray: "#7d8794",
  ec_violet: "#8a5cf6",
  ec_gold: "#e0a93a",
};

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

/** How a pet moves (CSS classes .pet-*). */
type PetMotion = "bob" | "hop" | "float" | "sway";
/** Each pet: an emoji, or "phoenix" for the hand-drawn one. */
const PET: Record<string, { art: string; motion: PetMotion }> = {
  pet_turtle: { art: "🐢", motion: "bob" },
  pet_dog: { art: "🐶", motion: "hop" },
  pet_cat: { art: "🐱", motion: "bob" },
  pet_owl: { art: "🦉", motion: "sway" },
  pet_parrot: { art: "🦜", motion: "float" },
  pet_llama: { art: "🦙", motion: "bob" },
  pet_dragon: { art: "🐉", motion: "float" },
  pet_frog: { art: "🐸", motion: "hop" },
  pet_hamster: { art: "🐹", motion: "hop" },
  pet_bunny: { art: "🐰", motion: "hop" },
  pet_chick: { art: "🐥", motion: "hop" },
  pet_good_boy: { art: "🐕", motion: "hop" },
  pet_poodle: { art: "🐩", motion: "bob" },
  pet_penguin: { art: "🐧", motion: "sway" },
  pet_sloth: { art: "🦥", motion: "sway" },
  pet_koala: { art: "🐨", motion: "bob" },
  pet_panda: { art: "🐼", motion: "bob" },
  pet_fox: { art: "🦊", motion: "bob" },
  pet_otter: { art: "🦦", motion: "float" },
  pet_ghost: { art: "👻", motion: "float" },
  pet_octopus: { art: "🐙", motion: "sway" },
  pet_robot: { art: "🤖", motion: "bob" },
  pet_wolf: { art: "🐺", motion: "bob" },
  pet_trex: { art: "🦖", motion: "hop" },
  pet_unicorn: { art: "🦄", motion: "float" },
  pet_phoenix: { art: "phoenix", motion: "float" },
};

/** Share of the avatar's width taken by the frame ring on each side. */
const RING_SHARE = 0.07;
/** Pet size as a share of the avatar's width. */
const PET_SHARE = 0.38;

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
  /** Breathing and blinking (the wardrobe's big preview). */
  alive?: boolean;
  highlight?: AvatarHighlight;
  /** Show the look's animated effect over the avatar (bigger avatars: Profile, wardrobe cards). */
  effect?: boolean;
}) {
  const frame = FRAME[look.frame];
  const ring = frame ? Math.max(2, Math.round(size * RING_SHARE)) : Math.max(1, Math.round(size * 0.025));
  const pet = PET[look.pet];
  const skin = SKIN[look.skin] ?? SKIN.skin_peach;
  const hairColor = HAIR_COLOR[look.hairColor] ?? HAIR_COLOR.hc_brown;
  const eyeColor = EYE_COLOR[look.eyeColor] ?? EYE_COLOR.ec_brown;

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
  const petSize = Math.round(size * PET_SHARE);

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
            <g className={alive ? "avatar-breathe" : undefined}>
              <g key={layer(["outfit", "skin"]).key} className={layer(["outfit", "skin"]).className}>
                <Body outfit={look.outfit} skin={skin} />
              </g>
              <g key={layer(["hair", "hairColor"]).key} className={layer(["hair", "hairColor"]).className}>
                <HairBack hair={look.hair} color={hairColor} />
              </g>
              <g key={layer(["faceShape", "skin"]).key} className={layer(["faceShape", "skin"]).className}>
                <Head skin={skin} shape={look.faceShape} />
              </g>
              <g key={layer(["cheeks"]).key} className={layer(["cheeks"]).className}>
                <Cheeks cheeks={look.cheeks} />
              </g>
              <g key={layer(["beard", "hairColor"]).key} className={layer(["beard", "hairColor"]).className}>
                <Beard beard={look.beard} color={hairColor} />
              </g>
              <g key={layer(["nose"]).key} className={layer(["nose"]).className}>
                <Nose nose={look.nose} />
              </g>
              <g key={layer(["mouth"]).key} className={layer(["mouth"]).className}>
                <Mouth mouth={look.mouth} />
              </g>
              <g key={layer(["eyes", "eyeColor"]).key} className={layer(["eyes", "eyeColor"]).className}>
                <g className={alive ? "avatar-blink" : undefined}>
                  <Eyes eyes={look.eyes} color={eyeColor} />
                </g>
              </g>
              <g key={layer(["brows", "hairColor"]).key} className={layer(["brows", "hairColor"]).className}>
                <Brows brows={look.brows} color={hairColor} />
              </g>
              <g key={layer(["hair", "hairColor"]).key} className={layer(["hair", "hairColor"]).className}>
                <HairFront hair={look.hair} color={hairColor} />
              </g>
              <g key={layer(["face"]).key} className={layer(["face"]).className}>
                <FaceItem face={look.face} />
              </g>
              <g key={layer(["hat"], "avatar-hat-in").key} className={layer(["hat"], "avatar-hat-in").className}>
                <Hat hat={look.hat} />
              </g>
            </g>
          </svg>
        </span>
      </span>
      {effect && <AvatarEffect key={layer(["effect"]).key} effect={look.effect} size={size} layer="front" className="rounded-full" />}
      {pet && (
        // Inside the box (bottom-right corner), so the avatar never overflows its own size.
        <span
          aria-hidden
          key={layer(["pet"]).key}
          className={`absolute bottom-0 right-0 flex items-end justify-center ${highlight?.slot === "pet" ? "avatar-pet-in" : ""}`}
          style={{ width: petSize, height: petSize }}
        >
          <span className={`block leading-none drop-shadow pet-${pet.motion}`} style={{ fontSize: Math.round(petSize * 0.86) }}>
            {pet.art === "phoenix" ? <Phoenix size={petSize} /> : pet.art}
          </span>
        </span>
      )}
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

/* ---------- Body and outfits ---------- */

const SHOULDERS = "M12 104 C13 82 30 72 50 72 C70 72 87 82 88 104 Z";

function Body({ outfit, skin }: { outfit: string; skin: string }) {
  return (
    <>
      {outfit === "outfit_hero" && <path d="M18 104 L26 70 Q50 62 74 70 L82 104 Z" fill="#d23b3b" />}
      <rect x="44" y="58" width="12" height="16" rx="4" fill={skin} />
      <Outfit outfit={outfit} skin={skin} />
    </>
  );
}

function Outfit({ outfit, skin }: { outfit: string; skin: string }) {
  const neck = <path d="M43 72 Q50 80 57 72" fill={skin} />;
  switch (outfit) {
    case "outfit_tee_coral":
      return <Shirt color="#e2604f">{neck}</Shirt>;
    case "outfit_hoodie":
      return (
        <Shirt color="#7d8ca3">
          <path d="M36 74 Q50 62 64 74 Q50 84 36 74 Z" fill="#6b7a90" />
          <line x1="46" y1="80" x2="45" y2="92" stroke="#e8edf3" strokeWidth="1.5" strokeLinecap="round" />
          <line x1="54" y1="80" x2="55" y2="92" stroke="#e8edf3" strokeWidth="1.5" strokeLinecap="round" />
          <rect x="38" y="92" width="24" height="9" rx="3" fill="#6b7a90" />
        </Shirt>
      );
    case "outfit_jersey":
      return (
        <Shirt color="#ffffff">
          {[24, 36, 58, 70].map((x) => (
            <rect key={x} x={x} y="76" width="6" height="28" fill="#3d8fd9" />
          ))}
          <path d="M42 72 Q50 80 58 72" fill="none" stroke="#3d8fd9" strokeWidth="3" />
          <text x="50" y="96" textAnchor="middle" fontSize="10" fontWeight="700" fill="#e2604f">10</text>
        </Shirt>
      );
    case "outfit_overalls":
      return (
        <Shirt color="#f6e6c8">
          {neck}
          <rect x="36" y="80" width="28" height="24" rx="3" fill="#3d6fb6" />
          <line x1="38" y1="80" x2="34" y2="73" stroke="#3d6fb6" strokeWidth="4" />
          <line x1="62" y1="80" x2="66" y2="73" stroke="#3d6fb6" strokeWidth="4" />
          <circle cx="40" cy="83" r="1.6" fill="#f2c14e" />
          <circle cx="60" cy="83" r="1.6" fill="#f2c14e" />
          <rect x="44" y="88" width="12" height="8" rx="1.5" fill="none" stroke="#2d5799" strokeWidth="1" />
        </Shirt>
      );
    case "outfit_chef":
      return (
        <Shirt color="#fbfbfb">
          <path d="M43 72 L50 82 L57 72 Z" fill="#e2604f" />
          {[84, 91, 98].map((y) => (
            <g key={y}>
              <circle cx="44" cy={y} r="1.5" fill="#9aa6b8" />
              <circle cx="56" cy={y} r="1.5" fill="#9aa6b8" />
            </g>
          ))}
        </Shirt>
      );
    case "outfit_poncho":
      return (
        <Shirt color="#f2c14e">
          {neck}
          <rect x="10" y="82" width="80" height="4" fill="#e2604f" />
          <rect x="10" y="89" width="80" height="4" fill="#1f9d75" />
          <rect x="10" y="96" width="80" height="4" fill="#3d8fd9" />
          {[22, 34, 46, 58, 70].map((x) => (
            <path key={x} d={`M${x} 86 l3 3 l3 -3`} fill="none" stroke="#7262e8" strokeWidth="1" />
          ))}
        </Shirt>
      );
    case "outfit_tuxedo":
      return (
        <Shirt color="#1f2330">
          <path d="M42 72 L50 96 L58 72 Z" fill="#ffffff" />
          <path d="M44 75 L50 79 L56 75 L56 81 L50 79 L44 81 Z" fill="#d23b3b" />
          <circle cx="50" cy="86" r="1.2" fill="#1f2330" />
          <circle cx="50" cy="91" r="1.2" fill="#1f2330" />
        </Shirt>
      );
    case "outfit_flamenco":
      return (
        <Shirt color="#d8283f">
          {neck}
          {[
            [28, 86],
            [40, 92],
            [60, 92],
            [72, 86],
            [50, 98],
            [34, 98],
            [66, 98],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="2.2" fill="#ffffff" />
          ))}
          {[24, 31, 38, 62, 69, 76].map((x, i) => (
            <circle key={x} cx={x} cy={78 + Math.abs(i - 2.5) * 1.5} r="4" fill="#ff5168" />
          ))}
          <circle cx="50" cy="80" r="3" fill="#f2c14e" />
        </Shirt>
      );
    case "outfit_charro":
      return (
        <Shirt color="#1c1c22">
          <path d="M42 72 L50 84 L58 72 Z" fill="#ffffff" />
          <path d="M44 76 Q50 81 56 76 Q50 86 44 76 Z" fill="#d23b3b" />
          {[82, 88, 94, 100].map((y) => (
            <g key={y}>
              <circle cx="38" cy={y} r="1.6" fill="#f2c14e" />
              <circle cx="62" cy={y} r="1.6" fill="#f2c14e" />
            </g>
          ))}
          <path d="M22 88 q4 -6 8 0 q4 6 8 0" fill="none" stroke="#f2c14e" strokeWidth="1.2" />
          <path d="M62 88 q4 -6 8 0 q4 6 8 0" fill="none" stroke="#f2c14e" strokeWidth="1.2" />
        </Shirt>
      );
    case "outfit_astronaut":
      return (
        <Shirt color="#eef1f6">
          <ellipse cx="50" cy="73" rx="14" ry="5" fill="#b9c2d0" />
          <rect x="38" y="84" width="24" height="14" rx="3" fill="#cfd6e2" />
          <circle cx="43" cy="91" r="2" fill="#e2604f" />
          <circle cx="50" cy="91" r="2" fill="#1f9d75" />
          <circle cx="57" cy="91" r="2" fill="#3d8fd9" />
          <rect x="20" y="86" width="8" height="4" fill="#3d8fd9" />
        </Shirt>
      );
    case "outfit_hero":
      return (
        <Shirt color="#2f5fd0">
          {neck}
          <path d="M50 80 l3 6 l6.5 0.8 l-4.8 4.4 l1.3 6.4 l-6 -3.2 l-6 3.2 l1.3 -6.4 l-4.8 -4.4 l6.5 -0.8 z" fill="#f2c14e" />
          <rect x="14" y="98" width="72" height="4" fill="#f2c14e" />
        </Shirt>
      );
    default: // outfit_tee
      return <Shirt color="#3d8fd9">{neck}</Shirt>;
  }
}

function Shirt({ color, children }: { color: string; children?: ReactNode }) {
  return (
    <>
      <path d={SHOULDERS} fill={color} />
      {children}
    </>
  );
}

/* ---------- Head and face parts ---------- */

/** Half the head's width for each face shape (ears sit just outside it). */
const HEAD_HALF_WIDTH: Record<string, number> = { shape_round: 19, shape_oval: 17, shape_square: 19, shape_heart: 19, shape_long: 16 };

function Head({ skin, shape }: { skin: string; shape: string }) {
  const half = HEAD_HALF_WIDTH[shape] ?? 19;
  return (
    <>
      <circle cx={50 - half - 0.5} cy="47" r="4" fill={skin} />
      <circle cx={50 + half + 0.5} cy="47" r="4" fill={skin} />
      <HeadShape skin={skin} shape={shape} />
    </>
  );
}

function HeadShape({ skin, shape }: { skin: string; shape: string }) {
  switch (shape) {
    case "shape_oval":
      return <ellipse cx="50" cy="45" rx="17" ry="21" fill={skin} />;
    case "shape_square":
      return <rect x="31" y="26" width="38" height="38" rx="11" fill={skin} />;
    case "shape_heart":
      return <path d="M31 40 Q31 25 50 25 Q69 25 69 40 Q69 55 50 65 Q31 55 31 40 Z" fill={skin} />;
    case "shape_long":
      return <ellipse cx="50" cy="45" rx="16" ry="22" fill={skin} />;
    default:
      return <circle cx="50" cy="45" r="19" fill={skin} />;
  }
}

/** A round eye: iris in the eye colour, dark pupil and a highlight. */
function Iris({ x, y, color, r = 2.6 }: { x: number; y: number; color: string; r?: number }) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill={color} />
      <circle cx={x} cy={y} r={r * 0.52} fill={INK} />
      <circle cx={x + r * 0.35} cy={y - r * 0.35} r={r * 0.25} fill="#ffffff" />
    </>
  );
}

function Eyes({ eyes, color }: { eyes: string; color: string }) {
  switch (eyes) {
    case "eyes_big":
      return (
        <>
          {[43, 57].map((x) => (
            <g key={x}>
              <circle cx={x} cy="46" r="4.2" fill="#ffffff" stroke={INK} strokeWidth="0.8" />
              <Iris x={x} y={46.4} color={color} r={2.7} />
            </g>
          ))}
        </>
      );
    case "eyes_happy":
      return (
        <>
          <path d="M40 47 Q43 43 46 47" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <path d="M54 47 Q57 43 60 47" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case "eyes_sleepy":
      return (
        <>
          <path d="M40 46 Q43 48.5 46 46" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
          <path d="M54 46 Q57 48.5 60 46" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case "eyes_lashes":
      return (
        <>
          <Iris x={43} y={46} color={color} />
          <Iris x={57} y={46} color={color} />
          <path d="M40.2 44 l-1.8 -1.4 M41.2 43.2 l-1 -1.8 M59.8 44 l1.8 -1.4 M58.8 43.2 l1 -1.8" stroke={INK} strokeWidth="0.9" strokeLinecap="round" />
        </>
      );
    case "eyes_wink":
      return (
        <>
          <Iris x={43} y={46} color={color} />
          <path d="M54 47 Q57 43.5 60 47" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />
        </>
      );
    case "eyes_anime":
      return (
        <>
          {[43, 57].map((x) => (
            <g key={x}>
              <ellipse cx={x} cy="46" rx="3.2" ry="4.4" fill={color} stroke={INK} strokeWidth="0.8" />
              <ellipse cx={x} cy="46.8" rx="1.6" ry="2.4" fill={INK} />
              <circle cx={x + 1} cy="44.4" r="1.1" fill="#ffffff" />
              <circle cx={x - 1} cy="48" r="0.6" fill="#ffffff" />
            </g>
          ))}
        </>
      );
    case "eyes_sparkle":
      return (
        <>
          {[43, 57].map((x) => (
            <g key={x}>
              <circle cx={x} cy="46" r="4" fill={color} stroke={INK} strokeWidth="0.8" />
              <circle cx={x} cy="46" r="1.8" fill={INK} />
              <Star x={x + 1.2} y={44.6} radius={1.8} fill="#ffffff" stroke="none" />
            </g>
          ))}
        </>
      );
    case "eyes_hearts":
      return (
        <>
          <Heart x={43} y={46.4} scale={0.75} />
          <Heart x={57} y={46.4} scale={0.75} />
        </>
      );
    default: // eyes_dot
      return (
        <>
          <Iris x={43} y={46} color={color} r={2.4} />
          <Iris x={57} y={46} color={color} r={2.4} />
        </>
      );
  }
}

function Brows({ brows, color }: { brows: string; color: string }) {
  const stroke = { fill: "none", stroke: color, strokeLinecap: "round" as const };
  switch (brows) {
    case "brows_thick":
      return (
        <>
          <path d="M39 40.5 Q43 38.5 47 40" strokeWidth="3" {...stroke} />
          <path d="M53 40 Q57 38.5 61 40.5" strokeWidth="3" {...stroke} />
        </>
      );
    case "brows_arched":
      return (
        <>
          <path d="M39 41 Q42 36.5 47 39.5" strokeWidth="1.8" {...stroke} />
          <path d="M53 39.5 Q58 36.5 61 41" strokeWidth="1.8" {...stroke} />
        </>
      );
    case "brows_straight":
      return (
        <>
          <path d="M39 40 H47" strokeWidth="2" {...stroke} />
          <path d="M53 40 H61" strokeWidth="2" {...stroke} />
        </>
      );
    case "brows_none":
      return null;
    default: // brows_soft
      return (
        <>
          <path d="M39.5 40.5 Q43 38.5 46.5 40" strokeWidth="1.6" {...stroke} />
          <path d="M53.5 40 Q57 38.5 60.5 40.5" strokeWidth="1.6" {...stroke} />
        </>
      );
  }
}

const SHADE = "rgba(60, 30, 20, 0.28)";

function Nose({ nose }: { nose: string }) {
  switch (nose) {
    case "nose_round":
      return <path d="M47.5 49 Q50 52.5 52.5 49" fill="none" stroke={SHADE} strokeWidth="1.6" strokeLinecap="round" />;
    case "nose_pointy":
      return <path d="M50.5 45.5 L48 51 H51.5" fill="none" stroke={SHADE} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />;
    case "nose_none":
      return null;
    default: // nose_button
      return <ellipse cx="50" cy="50.4" rx="1.8" ry="1.3" fill={SHADE} />;
  }
}

function Mouth({ mouth }: { mouth: string }) {
  const smile = <path d="M44 54 Q50 59.5 56 54" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />;
  switch (mouth) {
    case "mouth_grin":
      return (
        <>
          <path d="M43 53 Q50 62 57 53 Z" fill={INK} />
          <path d="M44.6 53.6 H55.4 L54.8 55.4 H45.2 Z" fill="#ffffff" />
        </>
      );
    case "mouth_laugh":
      return (
        <>
          <path d="M43 52.5 Q50 64 57 52.5 Z" fill="#7a1f2b" />
          <ellipse cx="50" cy="58.4" rx="3.6" ry="2" fill="#ff7b8a" />
        </>
      );
    case "mouth_smirk":
      return <path d="M45 56 Q51 58 56 53.5" fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />;
    case "mouth_o":
      return <ellipse cx="50" cy="56" rx="2.6" ry="3.2" fill={INK} />;
    case "mouth_tongue":
      return (
        <>
          <path d="M47.5 56.5 Q50 61.5 52.5 56.5 Z" fill="#ff6f86" />
          {smile}
        </>
      );
    case "mouth_lipstick":
      return (
        <>
          <path d="M44 54.5 Q47 52.5 50 54 Q53 52.5 56 54.5 Q50 60 44 54.5 Z" fill="#d1203a" />
          <path d="M45 54.8 Q50 56.4 55 54.8" fill="none" stroke="#8f1426" strokeWidth="0.7" />
        </>
      );
    case "mouth_vampire":
      return (
        <>
          {smile}
          <path d="M46.2 55.3 L47.2 58.3 L48 55.9 Z M52 55.9 L52.8 58.3 L53.8 55.3 Z" fill="#ffffff" />
        </>
      );
    default:
      return smile;
  }
}

function Cheeks({ cheeks }: { cheeks: string }) {
  switch (cheeks) {
    case "cheeks_none":
      return null;
    case "cheeks_freckles":
      return (
        <>
          {[
            [37, 51],
            [39.5, 53],
            [36, 53.5],
            [63, 51],
            [60.5, 53],
            [64, 53.5],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="0.7" fill="rgba(120, 60, 30, 0.55)" />
          ))}
        </>
      );
    case "cheeks_mole":
      return (
        <>
          <Blush />
          <circle cx="58.5" cy="57.5" r="0.9" fill={INK} />
        </>
      );
    case "cheeks_hearts":
      return (
        <>
          <Heart x={37.5} y={52.5} scale={0.38} />
          <Heart x={62.5} y={52.5} scale={0.38} />
        </>
      );
    case "cheeks_glitter":
      return (
        <>
          <Blush />
          <Star x={37} y={51.5} radius={1.6} fill="#ffd23b" stroke="none" />
          <Star x={63} y={51.5} radius={1.6} fill="#ffd23b" stroke="none" />
          <circle cx="40" cy="54" r="0.6" fill="#ffffff" />
          <circle cx="60" cy="54" r="0.6" fill="#ffffff" />
        </>
      );
    default: // cheeks_blush
      return <Blush />;
  }
}

function Blush() {
  return (
    <>
      <circle cx="38.5" cy="52" r="3" fill="#e8907a" opacity="0.45" />
      <circle cx="61.5" cy="52" r="3" fill="#e8907a" opacity="0.45" />
    </>
  );
}

/** Facial hair, drawn under the nose and mouth so they stay visible. */
function Beard({ beard, color }: { beard: string; color: string }) {
  switch (beard) {
    case "beard_stubble":
      return <path d="M33 50 Q35 66 50 66 Q65 66 67 50 Q62 60 50 60 Q38 60 33 50 Z" fill={color} opacity="0.3" />;
    case "beard_goatee":
      return (
        <>
          <path d="M45.5 58.5 Q50 67 54.5 58.5 Q50 60.5 45.5 58.5 Z" fill={color} />
          <path d="M44 53 Q50 50.6 56 53 Q50 52 44 53 Z" fill={color} />
        </>
      );
    case "beard_full":
      return <path d="M31 45 Q31 70 50 70 Q69 70 69 45 Q66 56 58 57 Q50 53.5 42 57 Q34 56 31 45 Z" fill={color} />;
    case "beard_chinstrap":
      return <path d="M31.5 46 Q33 66 50 66 Q67 66 68.5 46" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" />;
    default:
      return null;
  }
}

function HairBack({ hair, color }: { hair: string; color: string }) {
  switch (hair) {
    case "hair_long":
      return <path d="M29 44 Q29 22 50 22 Q71 22 71 44 L73 76 Q66 80 60 76 L60 50 L40 50 L40 76 Q34 80 27 76 Z" fill={color} />;
    case "hair_bob":
      return <path d="M29 44 Q29 21 50 21 Q71 21 71 44 L71 60 Q66 63 62 60 L62 46 L38 46 L38 60 Q34 63 29 60 Z" fill={color} />;
    case "hair_ponytail":
      return <ellipse cx="72" cy="52" rx="7" ry="15" fill={color} transform="rotate(-15 72 52)" />;
    case "hair_bun":
      return <circle cx="50" cy="22" r="9" fill={color} />;
    case "hair_space_buns":
      return (
        <>
          <circle cx="33" cy="24" r="8" fill={color} />
          <circle cx="67" cy="24" r="8" fill={color} />
        </>
      );
    case "hair_afro":
      return <circle cx="50" cy="38" r="27" fill={color} />;
    case "hair_braids":
      return (
        <>
          {[52, 58, 64, 70, 76].map((y) => (
            <g key={y}>
              <circle cx="30" cy={y} r="3.6" fill={color} />
              <circle cx="70" cy={y} r="3.6" fill={color} />
            </g>
          ))}
        </>
      );
    case "hair_curly":
      return (
        <>
          {[
            [30, 46],
            [70, 46],
            [31, 56],
            [69, 56],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="6" fill={color} />
          ))}
        </>
      );
    default:
      return null;
  }
}

/** Bangs / top of the hair (hats are drawn over it). */
function HairFront({ hair, color }: { hair: string; color: string }) {
  switch (hair) {
    case "hair_bald":
      return <ellipse cx="44" cy="31" rx="5" ry="2.5" fill="#ffffff" opacity="0.25" />;
    case "hair_buzz":
      return <path d="M32 41 Q34 26 50 26 Q66 26 68 41 Q60 35 50 35 Q40 35 32 41 Z" fill={color} opacity="0.85" />;
    case "hair_curly":
      return (
        <>
          {[
            [33, 38],
            [39, 30],
            [50, 27],
            [61, 30],
            [67, 38],
            [45, 33],
            [56, 33],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="6.5" fill={color} />
          ))}
        </>
      );
    case "hair_short":
      return <path d="M31 44 Q31 24 50 24 Q69 24 69 44 Q63 34 50 34 Q37 34 31 44 Z" fill={color} />;
    case "hair_bob":
      return <path d="M31 43 Q31 23 50 23 Q69 23 69 43 Q50 35 31 43 Z" fill={color} />;
    case "hair_afro":
      return <path d="M32 40 Q34 29 50 29 Q66 29 68 40 Q60 35 50 35 Q40 35 32 40 Z" fill={color} />;
    case "hair_spiky":
      return <path d="M31 42 L33 27 L38 33 L41 21 L46 30 L50 17 L54 30 L59 21 L62 33 L67 27 L69 42 Q50 34 31 42 Z" fill={color} />;
    case "hair_mohawk":
      return (
        <>
          <path d="M32 41 Q34 27 50 27 Q66 27 68 41 Q60 35 50 35 Q40 35 32 41 Z" fill={color} opacity="0.35" />
          <path d="M45 38 L43.5 15 Q50 7 56.5 15 L55 38 Q50 35 45 38 Z" fill={color} />
        </>
      );
    case "hair_braids":
      return <path d="M31 44 Q31 24 50 24 Q69 24 69 44 Q62 32 50 30 Q38 32 31 44 Z" fill={color} />;
    default:
      // long, ponytail, bun, space buns: side-swept fringe
      return <path d="M31 46 Q30 24 50 24 Q70 24 69 46 Q66 36 56 33 Q46 40 31 46 Z" fill={color} />;
  }
}

/* ---------- Pets ---------- */

/** The hand-drawn Phoenix: a fiery bird whose tail flickers and wings flap (CSS .phoenix-*). */
function Phoenix({ size }: { size: number }) {
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden className="block overflow-visible">
      <g className="phoenix-flame">
        <path d="M14 26 Q4 30 2 38 Q9 33 13 33 Q8 37 9 40 Q14 34 18 31 Z" fill="#ff3d2e" />
        <path d="M15 27 Q8 31 7 37 Q12 33 16 31 Z" fill="#ffb03b" />
      </g>
      <ellipse cx="22" cy="24" rx="9" ry="7" fill="#ff6a2e" />
      <ellipse cx="23" cy="26" rx="5" ry="3.6" fill="#ffd23b" />
      <g className="phoenix-wing">
        <path d="M20 21 Q14 8 24 4 Q22 12 28 10 Q26 16 30 16 Q26 22 20 21 Z" fill="#ff3d2e" />
        <path d="M21 20 Q18 11 24 8 Q23 14 27 13 Q25 18 21 20 Z" fill="#ffb03b" />
      </g>
      <circle cx="30" cy="16" r="5" fill="#ff6a2e" />
      <path d="M29 11 Q30 5 33 8 Q31 9 32 12 Z" fill="#ffd23b" />
      <circle cx="31.5" cy="15.2" r="1.1" fill={INK} />
      <circle cx="31.9" cy="14.8" r="0.35" fill="#ffffff" />
      <path d="M34.5 16 L38.5 17.2 L34.5 18.4 Z" fill="#f2c14e" />
    </svg>
  );
}

function Heart({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  const w = 5.5 * scale;
  return (
    <path
      d={`M${x} ${y + 4.5 * scale} L${x - w} ${y - 0.5 * scale} A${3 * scale} ${3 * scale} 0 0 1 ${x} ${y - 3 * scale} A${3 * scale} ${3 * scale} 0 0 1 ${x + w} ${y - 0.5 * scale} Z`}
      fill="#ff4f8b"
    />
  );
}

function Star({
  x,
  y,
  radius = 6.5,
  fill = "#ffd23b",
  stroke = "#d99a1e",
}: {
  x: number;
  y: number;
  radius?: number;
  fill?: string;
  stroke?: string;
}) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 === 0 ? radius : radius * 0.46;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    return `${(x + r * Math.cos(angle)).toFixed(2)},${(y + r * Math.sin(angle)).toFixed(2)}`;
  }).join(" ");
  return <polygon points={points} fill={fill} stroke={stroke} strokeWidth="0.8" />;
}

/* ---------- Face items (glasses and more) ---------- */

function FaceItem({ face }: { face: string }) {
  switch (face) {
    case "face_shades":
      return (
        <>
          <rect x="36" y="42" width="12" height="8" rx="3" fill="#1d1d24" />
          <rect x="52" y="42" width="12" height="8" rx="3" fill="#1d1d24" />
          <line x1="48" y1="45" x2="52" y2="45" stroke="#1d1d24" strokeWidth="2" />
          <line x1="38" y1="44" x2="42" y2="44" stroke="#ffffff" strokeWidth="1" opacity="0.7" />
        </>
      );
    case "face_round":
      return (
        <>
          <circle cx="43" cy="46" r="5.5" fill="none" stroke="#3a2a1e" strokeWidth="1.8" />
          <circle cx="57" cy="46" r="5.5" fill="none" stroke="#3a2a1e" strokeWidth="1.8" />
          <line x1="48.5" y1="46" x2="51.5" y2="46" stroke="#3a2a1e" strokeWidth="1.8" />
        </>
      );
    case "face_hearts":
      return (
        <>
          <Heart x={43} y={46} />
          <Heart x={57} y={46} />
          <line x1="48.5" y1="45" x2="51.5" y2="45" stroke="#c2185b" strokeWidth="1.8" />
        </>
      );
    case "face_stars":
      return (
        <>
          <Star x={43} y={46} />
          <Star x={57} y={46} />
          <line x1="48.5" y1="45" x2="51.5" y2="45" stroke="#d99a1e" strokeWidth="1.8" />
        </>
      );
    case "face_mustache":
      return <path d="M41 52.5 Q45.5 48.5 50 51.5 Q54.5 48.5 59 52.5 Q54.5 55 50 53 Q45.5 55 41 52.5 Z" fill="#3a2a1e" />;
    case "face_paint":
      return (
        <>
          <circle cx="37" cy="52" r="1.6" fill="#e2604f" />
          <circle cx="40" cy="55" r="1.2" fill="#3d8fd9" />
          <circle cx="63" cy="52" r="1.6" fill="#1f9d75" />
          <circle cx="60" cy="55" r="1.2" fill="#f2c14e" />
          <path d="M50 31 l1.5 3 l3.2 0.4 l-2.4 2.2 l0.6 3.2 l-2.9 -1.6 l-2.9 1.6 l0.6 -3.2 l-2.4 -2.2 l3.2 -0.4 z" fill="#7262e8" />
        </>
      );
    default:
      return null;
  }
}

/* ---------- Hats ---------- */

function Hat({ hat }: { hat: string }) {
  switch (hat) {
    case "hat_beanie":
      return (
        <>
          <path d="M30 40 Q30 18 50 18 Q70 18 70 40 Z" fill="#e2604f" />
          <rect x="29" y="35" width="42" height="8" rx="3" fill="#c94a3a" />
          <circle cx="50" cy="16" r="5" fill="#ffffff" />
        </>
      );
    case "hat_cap":
      return (
        <>
          <path d="M31 39 Q31 20 50 20 Q69 20 69 39 Z" fill="#3d8fd9" />
          <path d="M50 37 H78 Q81 41 75 42 H50 Z" fill="#2d6fb0" />
          <circle cx="50" cy="20" r="2" fill="#2d6fb0" />
        </>
      );
    case "hat_party":
      return (
        <>
          <path d="M50 4 L38 32 L62 32 Z" fill="#7262e8" />
          <path d="M44 18 L56 18 M41 25 L59 25" stroke="#ffd23b" strokeWidth="2" />
          <circle cx="50" cy="4" r="3.5" fill="#ff7eb6" />
        </>
      );
    case "hat_beret":
      return (
        <>
          <ellipse cx="46" cy="29" rx="22" ry="8" fill="#b5332b" transform="rotate(-8 46 29)" />
          <rect x="44" y="18" width="3" height="5" rx="1" fill="#8f2620" />
        </>
      );
    case "hat_headphones":
      return (
        <>
          <path d="M29 46 Q29 18 50 18 Q71 18 71 46" fill="none" stroke="#2b2f3a" strokeWidth="4" />
          <rect x="24" y="40" width="9" height="14" rx="4" fill="#e2604f" />
          <rect x="67" y="40" width="9" height="14" rx="4" fill="#e2604f" />
        </>
      );
    case "hat_flowers":
      return (
        <>
          <path d="M31 34 Q50 24 69 34" fill="none" stroke="#3f9d55" strokeWidth="2.5" />
          {[
            [33, 33, "#ff7eb6"],
            [41, 28, "#ffd23b"],
            [50, 26, "#e2604f"],
            [59, 28, "#7262e8"],
            [67, 33, "#ff7eb6"],
          ].map(([x, y, color]) => (
            <g key={`${x}`}>
              <circle cx={x as number} cy={y as number} r="4.2" fill={color as string} />
              <circle cx={x as number} cy={y as number} r="1.5" fill="#fff6c2" />
            </g>
          ))}
        </>
      );
    case "hat_sombrero":
      return (
        <>
          <ellipse cx="50" cy="31" rx="42" ry="8" fill="#e8b45c" />
          <path d="M37 31 Q37 9 50 9 Q63 9 63 31 Z" fill="#e8b45c" />
          <path d="M37 27 L41 23 L45 27 L49 23 L53 27 L57 23 L61 27" fill="none" stroke="#d23b3b" strokeWidth="2" />
          <ellipse cx="50" cy="31" rx="42" ry="8" fill="none" stroke="#c98d34" strokeWidth="1.5" />
        </>
      );
    case "hat_grad":
      return (
        <>
          <path d="M34 30 Q34 22 50 22 Q66 22 66 30 L66 34 Q50 30 34 34 Z" fill="#1f2330" />
          <path d="M24 22 L50 12 L76 22 L50 32 Z" fill="#2b2f3a" />
          <path d="M50 22 L72 26 L72 36" fill="none" stroke="#f2c14e" strokeWidth="1.5" />
          <circle cx="72" cy="37" r="2" fill="#f2c14e" />
        </>
      );
    case "hat_wizard":
      return (
        <>
          <path d="M54 -6 L32 32 L68 32 Z" fill="#5b45c9" />
          <ellipse cx="50" cy="32" rx="24" ry="5" fill="#4a37a8" />
          <circle cx="50" cy="18" r="1.8" fill="#ffd23b" />
          <circle cx="56" cy="8" r="1.3" fill="#ffd23b" />
          <circle cx="45" cy="26" r="1.3" fill="#ffd23b" />
        </>
      );
    case "hat_crown":
      return (
        <>
          <path d="M32 32 L32 14 L41 23 L50 9 L59 23 L68 14 L68 32 Z" fill="#f2c14e" stroke="#c9962b" strokeWidth="1.5" />
          <circle cx="50" cy="25" r="2.6" fill="#e2604f" />
          <circle cx="39" cy="27" r="2" fill="#3d8fd9" />
          <circle cx="61" cy="27" r="2" fill="#1f9d75" />
        </>
      );
    default:
      return null;
  }
}
