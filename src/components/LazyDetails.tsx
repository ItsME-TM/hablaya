"use client";
import { useState, type ReactNode } from "react";

/**
 * A <details> that only builds its content once it's opened. Finished path sections hold dozens of lesson
 * nodes the learner rarely opens; leaving them out until then keeps the Learn page light to draw and start.
 */
export function LazyDetails({
  open: startOpen = false,
  summary,
  className,
  children,
}: {
  open?: boolean;
  summary: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const [opened, setOpened] = useState(startOpen);
  return (
    <details open={startOpen} className={className} onToggle={(e) => e.currentTarget.open && setOpened(true)}>
      {summary}
      {opened ? children : null}
    </details>
  );
}
