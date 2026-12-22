import { Avatar } from "@/components/Avatar";
import { HeroThumb } from "@/components/HeroThumb";
import { GEAR, TINTS } from "@/data/heroes";
import type { AvatarLook, CosmeticItem } from "@/lib/avatar";

/** Card pictures for the hat / cape on-off pieces. */
const PART_EMOJI: Record<string, string> = { headgear_on: "🎩", headgear_off: "🙂", cape_on: "🧣", cape_off: "🙂" };

/** A shelf card's picture: hero portrait, gear emoji, colour swatch, or the small avatar wearing the piece. */
export function PieceThumb({ item, look, size, dim = false }: { item: CosmeticItem; look: AvatarLook; size: number; dim?: boolean }) {
  if (item.slot === "hero") return <HeroThumb heroId={item.id} size={size} dim={dim} />;
  if (item.slot === "effect" || item.slot === "frame" || item.slot === "bg") {
    return <Avatar look={{ ...look, [item.slot]: item.id }} size={size} label={item.title} effect={item.slot === "effect"} />;
  }
  const tint = item.slot === "tint" ? TINTS[item.id] : undefined;
  const emoji = GEAR[item.id]?.emoji ?? PART_EMOJI[item.id] ?? "";
  return (
    <span
      aria-hidden
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full align-middle ${
        item.id.endsWith("_off") || item.id.endsWith("_none") ? "opacity-70" : ""
      }`}
      style={{ width: size, height: size, background: tint?.swatch ?? "radial-gradient(circle at 35% 30%, #f4efe6, #d8cdb8)" }}
    >
      {emoji && (
        <span className="drop-shadow" style={{ fontSize: Math.round(size * 0.5), lineHeight: 1 }}>
          {emoji}
        </span>
      )}
    </span>
  );
}
