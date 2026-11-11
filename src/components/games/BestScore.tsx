"use client";
import { useEffect, useState } from "react";
import { readBest } from "./GameShell";

/** The best score saved on this device (filled in after mount, so the server HTML stays the same). */
export function BestScore({ id }: { id: string }) {
  const [best, setBest] = useState(0);
  useEffect(() => setBest(readBest(id)), [id]);
  if (!best) return <span className="text-muted">New</span>;
  return <span>🏆 {best}</span>;
}
