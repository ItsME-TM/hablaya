"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { TALK_ENABLED } from "@/lib/features";

const ALL_TABS = [
  { href: "/", label: "Home", icon: "🏠" },
  { href: "/learn", label: "Learn", icon: "📚" },
  { href: "/review", label: "Review", icon: "🔁" },
  { href: "/talk", label: "Talk", icon: "💬" },
  { href: "/games", label: "Games", icon: "🎮" },
];
/** Talk is hidden while it's switched off (see features.ts); its page still exists. */
const TABS = ALL_TABS.filter((t) => TALK_ENABLED || t.href !== "/talk");
/** Extra sidebar entries on wider screens (phones reach these from Home). */
const SIDEBAR_EXTRA = [
  { href: "/method", label: "My method", icon: "🧠" },
  { href: "/leagues", label: "Leagues", icon: "🏆" },
  { href: "/ranks", label: "Rank board", icon: "🏅" },
  { href: "/friends", label: "Friends", icon: "👯" },
  { href: "/shop", label: "Shop", icon: "💎" },
  { href: "/avatar", label: "Wardrobe", icon: "👗" },
  { href: "/profile", label: "Profile", icon: "👤" },
];

export function Nav() {
  const path = usePathname();
  if (path.startsWith("/login")) return null;
  return (
    // Phones: tab bar at the bottom. Tablets and desktops (md+): sidebar on the left.
    // z-40 + isolate: above anything in the page (game cards, their tap labels, popovers at z-20/z-30), so page
    // content can never cover the tabs; still below sheets (z-50) and celebrations (z-60).
    <nav
      data-nav
      className="fixed inset-x-0 bottom-0 isolate z-40 border-t border-line bg-card md:inset-y-0 md:right-auto md:w-56 md:border-r md:border-t-0"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <Link href="/" className="hidden px-6 pb-6 pt-8 text-2xl font-bold md:block">
        🗣️ Habla<span className="text-terra">Ya</span>
      </Link>
      <ul className="mx-auto flex max-w-md justify-around md:mx-0 md:max-w-none md:flex-col md:gap-1 md:px-3">
        {[...TABS, ...SIDEBAR_EXTRA].map((t) => {
          const active = t.href === "/" ? path === "/" : path.startsWith(t.href);
          const sidebarOnly = SIDEBAR_EXTRA.includes(t);
          return (
            <li key={t.href} className={sidebarOnly ? "hidden md:block" : "flex-1 md:flex-none"}>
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
