"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Home", icon: "🏠" },
  { href: "/learn", label: "Learn", icon: "📚" },
  { href: "/review", label: "Review", icon: "🔁" },
  { href: "/talk", label: "Talk", icon: "💬" },
  { href: "/games", label: "Games", icon: "🎮" },
];

export function Nav() {
  const path = usePathname();
  if (path.startsWith("/login")) return null;
  return (
    // Phones: tab bar at the bottom. Tablets and desktops (md+): sidebar on the left.
    <nav
      data-nav
      className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card/95 backdrop-blur md:inset-y-0 md:right-auto md:w-56 md:border-r md:border-t-0"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <Link href="/" className="hidden px-6 pb-6 pt-8 text-2xl font-bold md:block">
        🗣️ Habla<span className="text-terra">Ya</span>
      </Link>
      <ul className="mx-auto flex max-w-md justify-around md:mx-0 md:max-w-none md:flex-col md:gap-1 md:px-3">
        {TABS.map((t) => {
          const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
          return (
            <li key={t.href} className="flex-1 md:flex-none">
              <Link
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-0.5 px-1 py-2.5 text-xs font-medium md:flex-row md:gap-3 md:rounded-2xl md:px-4 md:py-3 md:text-base ${
                  active ? "text-terra md:bg-terra/10" : "text-muted md:hover:bg-line/50"
                }`}
              >
                <span className="text-xl leading-none">{t.icon}</span>
                {t.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
