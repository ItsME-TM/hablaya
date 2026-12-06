import { displayWord, findHooks, type HookKind } from "@/lib/hooks";

const KIND_LOOK: Record<HookKind, { icon: string; className: string }> = {
  cognate: { icon: "🔗", className: "text-sky" },
  hook: { icon: "🪝", className: "text-lavender" },
  falseFriend: { icon: "⚠️", className: "text-terra" },
};

/**
 * "Hook it to what you know": links between a Spanish phrase and English words the learner already knows.
 * Renders nothing when the phrase has no hooks. No hooks (React), so it works in server components too.
 */
export function MemoryHooks({ item, className = "" }: { item: { es: string; en: string }; className?: string }) {
  const hooks = findHooks(item);
  if (hooks.length === 0) return null;
  return (
    <ul className={`flex flex-col gap-1 text-sm ${className}`} aria-label="Memory hooks">
      {hooks.map((hook) => {
        const look = KIND_LOOK[hook.kind];
        return (
          <li key={hook.word} className="min-w-0">
            <span aria-hidden>{look.icon}</span>{" "}
            <span className={`font-bold ${look.className}`}>{displayWord(item.es, hook.word)}</span>{" "}
            <span className="text-muted">{hook.kind === "falseFriend" ? "≠ trap: " : ""}{hook.text}</span>
          </li>
        );
      })}
    </ul>
  );
}
