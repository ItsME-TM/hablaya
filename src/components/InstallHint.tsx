"use client";
import { useEffect, useState } from "react";

/** iPhone has no install prompt, so show a one-time hint in Safari. */
export function InstallHint() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const nav = window.navigator as Navigator & { standalone?: boolean };
    const ios = /iphone|ipad|ipod/i.test(nav.userAgent);
    const standalone = nav.standalone === true || window.matchMedia("(display-mode: standalone)").matches;
    let dismissed = false;
    try {
      dismissed = localStorage.getItem("hablaya-install-dismissed") === "1";
    } catch {}
    setShow(ios && !standalone && !dismissed);
  }, []);

  if (!show) return null;
  return (
    <div className="fixed inset-x-4 bottom-24 z-30 mx-auto max-w-md card p-4 shadow-lg md:hidden">
      <p className="text-sm">
        <strong>Install HablaYa:</strong> tap the Share button <span aria-hidden>⬆️</span> in Safari, then{" "}
        <strong>Add to Home Screen</strong>.
      </p>
      <button
        className="mt-2 text-sm font-semibold text-terra"
        onClick={() => {
          try {
            localStorage.setItem("hablaya-install-dismissed", "1");
          } catch {}
          setShow(false);
        }}
      >
        Got it
      </button>
    </div>
  );
}
