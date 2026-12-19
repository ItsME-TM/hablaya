import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");
const kit = css.slice(css.indexOf("/* ---------- Motion kit"));

/** The text of every `@media (prefers-reduced-motion: reduce) { … }` block in a piece of CSS. */
function reducedBlocks(source: string): string {
  let out = "";
  let at = source.indexOf("@media (prefers-reduced-motion: reduce)");
  while (at !== -1) {
    let depth = 0;
    let i = source.indexOf("{", at);
    const start = i;
    for (; i < source.length; i++) {
      if (source[i] === "{") depth++;
      else if (source[i] === "}" && --depth === 0) break;
    }
    out += source.slice(start, i + 1);
    at = source.indexOf("@media (prefers-reduced-motion: reduce)", i);
  }
  return out;
}

test("motion kit: every animated class has a still version under Reduce Motion", () => {
  assert.ok(kit.length > 0, "the Motion kit block is in globals.css");
  const reduced = reducedBlocks(kit);
  const animated = new Set<string>();
  // Classes whose own rule starts an animation or a transition.
  for (const rule of kit.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (!/\b(animation|transition)\s*:/.test(rule[2])) continue;
    if (rule[1].includes("@keyframes") || /^\s*(from|to|\d+%)/.test(rule[1])) continue;
    for (const cls of rule[1].matchAll(/\.([a-z][\w-]*)/g)) animated.add(cls[1]);
  }
  for (const cls of ["anim-swap-in", "anim-icon-swap", "draw-mark", "anim-num-land", "toast", "anim-text-reveal", "shimmer-text", "anim-error-shake", "input-dissolve", "more-arrow"]) {
    assert.ok(animated.has(cls), `${cls} is animated in the kit`);
  }
  for (const cls of animated) {
    if (cls === "more-link") continue; // only a hook for .more-arrow
    assert.ok(reduced.includes(`.${cls}`), `.${cls} is stilled under prefers-reduced-motion`);
  }
});

test("motion kit: animations only move transform / opacity / filter / a stroke (smooth on phones)", () => {
  for (const frames of kit.matchAll(/@keyframes\s+([\w-]+)\s*\{([\s\S]*?)\n\}/g)) {
    const props = [...frames[2].matchAll(/([a-z-]+)\s*:/g)].map((m) => m[1]);
    const allowed = new Set(["transform", "opacity", "filter", "stroke-dashoffset", "background-position"]);
    for (const prop of props) assert.ok(allowed.has(prop), `@keyframes ${frames[1]} animates ${prop}`);
  }
});

test("hover-only effects are kept to devices that really hover, with a press version for phones", () => {
  assert.match(kit, /@media \(hover: hover\) and \(pointer: fine\)\s*\{\s*\.more-link:hover \.more-arrow/, "hover sits inside a hover media query");
  assert.equal(kit.match(/:hover/g)?.length, 1, "no other hover rule in the kit");
  assert.match(kit, /\.more-link:active \.more-arrow/, "phones get the nudge while pressing");
});

test("skeletons sweep a light with transform, and stand still under Reduce Motion", () => {
  assert.match(css, /\.skeleton::after\s*\{[^}]*animation:\s*skeleton-sweep/);
  assert.match(reducedBlocks(css), /\.skeleton::after\s*\{\s*display:\s*none/);
});
