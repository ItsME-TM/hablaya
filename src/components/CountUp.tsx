"use client";
import { useEffect, useState } from "react";

/** Counts up from 0 to `value` once (ease-out), then the number lands with a small pop. Shows the value straight away under reduced motion. */
export function CountUp({ value, duration = 700 }: { value: number; duration?: number }) {
  const [shown, setShown] = useState(value);
  /** True once a real count-up has finished, to give the number its small "landed" pop. */
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    if (value <= 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / duration);
      setShown(Math.round(value * (1 - (1 - p) ** 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
      else setLanded(true);
    };
    setShown(0);
    setLanded(false);
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, duration]);

  return <span className={landed ? "anim-num-land tabular-nums" : "tabular-nums"}>{shown}</span>;
}
