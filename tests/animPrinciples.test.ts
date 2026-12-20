import { test } from "node:test";
import assert from "node:assert/strict";
import { breath, easeInCubic, easeOutCubic, flicker, hopPose, organicWave, sighPose, smootherstep, springStep, volumeWidth } from "../src/lib/animPrinciples.ts";

const close = (a: number, b: number, eps = 1e-6) => Math.abs(a - b) < eps;

test("easing: every curve starts at 0 and ends at 1; ease out is ahead early, ease in behind", () => {
  for (const ease of [smootherstep, easeOutCubic, easeInCubic]) {
    assert.ok(close(ease(0), 0) && close(ease(1), 1));
  }
  assert.ok(easeOutCubic(0.25) > 0.25, "ease out starts fast");
  assert.ok(easeInCubic(0.25) < 0.25, "ease in starts slow");
  assert.ok(close(smootherstep(0.5), 0.5), "slow in / slow out is symmetric");
});

test("squash and stretch keep the volume", () => {
  for (const sy of [0.8, 1, 1.15]) {
    const w = volumeWidth(sy);
    assert.ok(close(w * w * sy, 1), `volume changes at sy=${sy}`);
  }
});

test("hop: crouches before it leaves the floor, stretches on take-off, squashes on landing, ends at rest", () => {
  const crouch = hopPose(0.2);
  assert.equal(crouch.y, 0, "still on the floor while crouching");
  assert.ok(crouch.sy < 0.9, "anticipation squashes down");
  assert.ok(hopPose(0.32).sy > 1.1, "take-off stretches tall");
  assert.ok(hopPose(0.52).y > 0.99, "reaches the top");
  assert.ok(hopPose(0.84).sy < 0.85, "landing squashes wide");
  assert.deepEqual(hopPose(1), { y: 0, sy: 1 });
  assert.deepEqual(hopPose(0), { y: 0, sy: 1 });
  // Hang time: near the top it moves slower than on the way up.
  const up = hopPose(0.3).y - hopPose(0.25).y;
  const top = hopPose(0.52).y - hopPose(0.47).y;
  assert.ok(top < up, "slows down near the top");
});

test("sigh: lifts a little first, then sinks and bows, and comes back to rest", () => {
  assert.ok(sighPose(0.15).sy > 1 && sighPose(0.15).tilt < 0, "a breath in first");
  assert.ok(sighPose(0.5).sy < 0.95 && sighPose(0.5).tilt > 0.99);
  assert.deepEqual(sighPose(1), { sy: 1, tilt: 0 });
});

test("breathing: quicker in than out, and loops", () => {
  assert.ok(close(breath(0, 1), 0) && close(breath(0.4, 1), 1));
  assert.ok(breath(0.2, 1) > 1 - breath(0.6, 1), "0.2 s into the inhale it has risen more than it falls 0.2 s into the exhale");
  assert.ok(close(breath(0.3, 1), breath(1.3, 1)));
});

test("idle sway and flicker stay in range and don't repeat like a metronome", () => {
  for (let t = 0; t < 30; t += 0.37) {
    assert.ok(Math.abs(organicWave(t)) <= 1);
    const f = flicker(t);
    assert.ok(f >= 0.7 && f <= 1);
  }
  assert.ok(!close(organicWave(1), organicWave(1 + Math.PI * 2), 1e-3), "not a plain sine");
});

test("spring: lags behind, overshoots a little, then settles on the target", () => {
  const s = { x: 0, v: 0 };
  springStep(s, 1, 1 / 60);
  assert.ok(s.x > 0 && s.x < 0.2, "lags behind");
  let peak = 0;
  for (let i = 0; i < 240; i++) {
    springStep(s, 1, 1 / 60);
    peak = Math.max(peak, s.x);
  }
  assert.ok(peak > 1 && peak < 1.2, "small overshoot");
  assert.ok(close(s.x, 1, 1e-3), "settles");
});
