"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";

/**
 * The "Continue" link on finish screens. Home, Learn and the lists are kept in the client cache, and
 * the learner can tap Continue before the progress save is done, which would show the old page.
 * So it waits for the save, then goes there and refreshes it from the server.
 */
export function FinishLink({
  href,
  waitFor,
  className,
  children,
}: {
  href: string;
  /** Returns the progress save in flight (read at tap time, so it can be a ref that fills in later). */
  waitFor?: () => Promise<unknown> | null | undefined;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  return (
    <Link
      href={href}
      prefetch={false}
      className={className}
      onClick={async (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return; // new tab: let the browser handle it
        e.preventDefault();
        await waitFor?.()?.catch(() => {});
        router.push(href);
        router.refresh();
      }}
    >
      {children}
    </Link>
  );
}
