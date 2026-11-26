import type { Mood } from "@/lib/lola";

/** Profe Lola: a small SVG character whose face changes with her mood. */
export function Lola({ mood = "happy", size = 48, className = "" }: { mood?: Mood; size?: number; className?: string }) {
  const ink = "#2b2118";
  const eyes = (() => {
    switch (mood) {
      case "shocked":
        return (
          <>
            <circle cx="38" cy="50" r="5" fill="#fff" stroke={ink} strokeWidth="2" />
            <circle cx="62" cy="50" r="5" fill="#fff" stroke={ink} strokeWidth="2" />
            <circle cx="38" cy="50" r="2" fill={ink} />
            <circle cx="62" cy="50" r="2" fill={ink} />
          </>
        );
      case "smug":
        return (
          <>
            <path d="M33 51 h10" stroke={ink} strokeWidth="3" strokeLinecap="round" />
            <path d="M57 51 h10" stroke={ink} strokeWidth="3" strokeLinecap="round" />
          </>
        );
      case "proud":
      case "happy":
        return (
          <>
            <path d="M33 52 q5 -6 10 0" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" />
            <path d="M57 52 q5 -6 10 0" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" />
          </>
        );
      default:
        return (
          <>
            <circle cx="38" cy="51" r="3" fill={ink} />
            <circle cx="62" cy="51" r="3" fill={ink} />
          </>
        );
    }
  })();

  const brows =
    mood === "annoyed" ? (
      <>
        <path d="M32 41 l11 4" stroke={ink} strokeWidth="3" strokeLinecap="round" />
        <path d="M68 41 l-11 4" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      </>
    ) : mood === "sad" ? (
      <>
        <path d="M32 45 l11 -4" stroke={ink} strokeWidth="3" strokeLinecap="round" />
        <path d="M68 45 l-11 -4" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      </>
    ) : mood === "smug" || mood === "thinking" ? (
      <>
        <path d="M32 42 q6 -4 11 0" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" />
        <path d="M57 39 q6 -4 11 0" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" />
      </>
    ) : null;

  const mouth = (() => {
    switch (mood) {
      case "shocked":
        return <ellipse cx="50" cy="68" rx="5" ry="6" fill={ink} />;
      case "sad":
        return <path d="M41 71 q9 -7 18 0" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" />;
      case "annoyed":
      case "thinking":
        return <path d="M42 68 h16" stroke={ink} strokeWidth="3" strokeLinecap="round" />;
      case "smug":
        return <path d="M42 67 q10 4 17 -3" fill="none" stroke={ink} strokeWidth="3" strokeLinecap="round" />;
      default:
        return <path d="M40 64 q10 10 20 0 z" fill={ink} />;
    }
  })();

  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={className} role="img" aria-label={`Profe Lola looks ${mood}`}>
      {/* bun */}
      <circle cx="50" cy="14" r="12" fill={ink} />
      {/* hair back */}
      <circle cx="50" cy="52" r="36" fill={ink} />
      {/* face */}
      <circle cx="50" cy="56" r="29" fill="#f1c39b" />
      {/* bangs */}
      <path d="M21 50 q8 -26 29 -26 q21 0 29 26 q-14 -12 -29 -10 q-15 -2 -29 10 z" fill={ink} />
      {/* hoop earrings */}
      <circle cx="21" cy="66" r="5" fill="none" stroke="#f2a541" strokeWidth="2.5" />
      <circle cx="79" cy="66" r="5" fill="none" stroke="#f2a541" strokeWidth="2.5" />
      {/* cheeks */}
      <circle cx="33" cy="62" r="4" fill="#e8907a" opacity="0.6" />
      <circle cx="67" cy="62" r="4" fill="#e8907a" opacity="0.6" />
      {/* flower */}
      <circle cx="74" cy="30" r="6" fill="var(--color-terra)" />
      <circle cx="74" cy="30" r="2" fill="#f2a541" />
      {brows}
      {eyes}
      {mouth}
    </svg>
  );
}
