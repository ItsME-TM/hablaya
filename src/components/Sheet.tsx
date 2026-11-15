"use client";
import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

/**
 * Panel over the page: slides up from the bottom on phones, a centered card on wider screens.
 * Closes on the backdrop, the ✕ button or Escape; the page behind doesn't scroll while it's open.
 */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button aria-label="Close" data-haptic="off" onClick={onClose} className="absolute inset-0 bg-black/40" />
      <div className="anim-slide-up relative max-h-[88vh] w-full max-w-md overflow-y-auto overscroll-contain no-scrollbar rounded-t-[1.5rem] border border-line bg-card px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-3 md:max-w-lg md:rounded-[1.5rem] md:pb-6">
        <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-line md:hidden" />
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="rounded-full p-1.5 text-xl leading-none text-muted">
            ✕
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}
