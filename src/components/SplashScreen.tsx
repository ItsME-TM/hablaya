"use client";

import { useEffect, useState } from "react";
import { REDUCED_MOTION_MS, SPLASH_MS } from "@/lib/splash";

const YA = ["¡", "Y", "a", "!"];
const WORD = ["H", "a", "b", "l", "a", "Y", "a"];
const CHIPS = [
  { text: "¡Hola!", className: "hy-splash-chip hy-splash-chip-1" },
  { text: "¿Qué tal?", className: "hy-splash-chip hy-splash-chip-2" },
  { text: "¡Vamos!", className: "hy-splash-chip hy-splash-chip-3" },
];

/**
 * Animated intro shown over the app while it loads. It is server-rendered and driven by CSS, so it
 * starts on the very first frame (before React loads) and the app keeps loading underneath it.
 * Its first frame matches the iPhone launch image: the empty white bubble, centred on coral.
 * Then the bubble "speaks" ¡Ya!, voice rings spread, and the name rises in. Tap anywhere to skip.
 * With Reduce Motion on, it is a short, still fade.
 */
export function SplashScreen() {
  const [state, setState] = useState<"playing" | "leaving" | "gone">("playing");

  useEffect(() => {
    const alreadySeen = document.documentElement.getAttribute("data-splash") === "off";
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const delay = alreadySeen ? 0 : reduced ? REDUCED_MOTION_MS : SPLASH_MS;
    const timer = window.setTimeout(() => setState("gone"), delay);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (state !== "leaving") return;
    const timer = window.setTimeout(() => setState("gone"), 260);
    return () => window.clearTimeout(timer);
  }, [state]);

  if (state === "gone") return null;

  return (
    <div
      id="hy-splash"
      className="hy-splash"
      data-leaving={state === "leaving" ? "" : undefined}
      aria-hidden="true"
      onPointerDown={() => setState((current) => (current === "playing" ? "leaving" : current))}
    >
      <div className="hy-splash-glow" />
      {CHIPS.map((chip) => (
        <span key={chip.text} className={chip.className}>
          {chip.text}
        </span>
      ))}
      <div className="hy-splash-group">
        <div className="hy-splash-mark">
          <span className="hy-splash-ring" />
          <span className="hy-splash-ring hy-splash-ring-2" />
          <svg viewBox="0 0 336 344" width="128" height="131" className="hy-splash-bubble">
            <rect x="0" y="0" width="336" height="284" rx="60" fill="#fff" />
            <path d="M72 270 L62 342 L137 284 L137 270 Z" fill="#fff" />
          </svg>
          <div className="hy-splash-ya">
            {YA.map((char, index) => (
              <span key={index} className="hy-splash-ya-char" style={{ animationDelay: `${200 + index * 60}ms` }}>
                {char}
              </span>
            ))}
          </div>
        </div>
        <div className="hy-splash-word">
          {WORD.map((letter, index) => (
            <span
              key={index}
              className={index >= 5 ? "hy-splash-letter hy-splash-accent" : "hy-splash-letter"}
              style={{ animationDelay: `${580 + index * 40}ms` }}
            >
              {letter}
            </span>
          ))}
        </div>
        <p className="hy-splash-tagline">Speak Spanish out loud</p>
      </div>
    </div>
  );
}
