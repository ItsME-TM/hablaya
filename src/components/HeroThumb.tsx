import { heroModel } from "@/data/heroes";

/** A light 2D card for a 3D hero (emoji on the hero's colours), for shelves where many 3D views would be too heavy. */
export function HeroThumb({ heroId, size = 72, dim = false }: { heroId: string; size?: number; dim?: boolean }) {
  const hero = heroModel(heroId);
  const [light, dark] = hero?.colors ?? ["#e3e8f1", "#9aa3b5"];
  return (
    <span
      aria-hidden
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full align-middle ${dim ? "grayscale" : ""}`}
      style={{ width: size, height: size, background: `radial-gradient(circle at 35% 30%, ${light}, ${dark})` }}
    >
      <span className="drop-shadow" style={{ fontSize: Math.round(size * 0.5), lineHeight: 1 }}>
        {hero?.emoji ?? "✨"}
      </span>
    </span>
  );
}
