import { test } from "node:test";
import assert from "node:assert/strict";
import { CREATURE_MOVES, MOVE_CHANNELS, REST_MOVE_POSE, resolveMoveKeys, sampleMove } from "../src/data/creatureMoves.ts";
import { HERO_MODELS } from "../src/data/heroes.ts";
import { HERO_SHOWCASES } from "../src/data/heroShowcase.ts";

const HAPPY_CLIP = /cheer|wave|^hello$|^yes$|dance|victory|jump|interact/i; // Hero3D's tap-reaction patterns
const EPSILON = 1e-6;

function keyedChannels(sample: Record<string, number>) {
  return Object.fromEntries(MOVE_CHANNELS.map((channel) => [channel, sample[channel]]));
}

test("creature moves: belong to real creatures, each with a looping idle, and never pass for a tap reaction", () => {
  for (const [heroId, moves] of Object.entries(CREATURE_MOVES)) {
    const hero = HERO_MODELS.find((model) => model.id === heroId);
    assert.ok(hero?.creature, `${heroId} is not a creature`);
    const idle = moves.find((move) => move.name === "Idle");
    assert.ok(idle?.loop, `${heroId} has no looping Idle`);
    for (const move of moves) {
      assert.ok(!HAPPY_CLIP.test(move.name), `${heroId}: ${move.name} would be picked as the tap clip`);
      let last = -1;
      for (const [time, pose] of move.keys) {
        assert.ok(time > last && time >= 0 && time < move.seconds, `${heroId} ${move.name}: key at ${time}`);
        last = time;
        for (const channel of Object.keys(pose)) assert.ok((MOVE_CHANNELS as readonly string[]).includes(channel), channel);
      }
    }
    // Its showcase plays its own big move from start to end.
    const show = HERO_SHOWCASES[heroId];
    const showMove = moves.find((move) => !move.loop);
    assert.ok(showMove && show.clips?.some((step) => step.clip.test(showMove.name)), `${heroId}: showcase skips its move`);
  }
});

test("creature moves: one-shot moves start and end at rest; idles wrap around seamlessly", () => {
  for (const [heroId, moves] of Object.entries(CREATURE_MOVES)) {
    for (const move of moves) {
      const frames = resolveMoveKeys(move);
      const start = sampleMove(move, frames, 0);
      const end = sampleMove(move, frames, move.seconds);
      if (!move.loop) {
        if (!move.holdEnd) {
          assert.deepEqual(keyedChannels(start), REST_MOVE_POSE, `${heroId} ${move.name} jumps at the start`);
          assert.deepEqual(keyedChannels(end), REST_MOVE_POSE, `${heroId} ${move.name} ends off rest`);
        } else {
          // It blends in from and back out to the idle, so it must start and end on the idle's opening pose.
          const idle = moves.find((other) => other.loop && other.name === "Idle");
          assert.ok(idle, `${heroId} ${move.name} holds its end but has no idle`);
          const idleStart = keyedChannels(sampleMove(idle, resolveMoveKeys(idle), 0));
          assert.deepEqual(keyedChannels(start), idleStart, `${heroId} ${move.name} doesn't start on the idle pose`);
          assert.deepEqual(keyedChannels(end), idleStart, `${heroId} ${move.name} doesn't end on the idle pose`);
        }
        continue;
      }
      for (const channel of MOVE_CHANNELS) {
        assert.ok(Math.abs(start[channel] - end[channel]) < EPSILON, `${heroId} ${move.name}: ${channel} hitches`);
      }
      // Whole cycles of beats / waves / breaths, so the wrap is invisible.
      for (const phase of ["beatPhase", "wavePhase", "breathPhase"] as const) {
        assert.ok(Math.abs(Math.sin(end[phase]) - Math.sin(start[phase])) < EPSILON, `${heroId} ${move.name}: ${phase}`);
      }
    }
  }
});

test("creature moves: motion is smooth (no sudden jumps between frames)", () => {
  const STEP = 1 / 60;
  const MAX_DEGREES_PER_STEP = 8; // fast enough for the phoenix bursting its wings open, not for a snap
  for (const [heroId, moves] of Object.entries(CREATURE_MOVES)) {
    for (const move of moves) {
      const frames = resolveMoveKeys(move);
      let previous = sampleMove(move, frames, 0);
      for (let time = STEP; time <= move.seconds; time += STEP) {
        const sample = sampleMove(move, frames, time);
        for (const channel of MOVE_CHANNELS) {
          const jump = Math.abs(sample[channel] - previous[channel]);
          assert.ok(jump < MAX_DEGREES_PER_STEP, `${heroId} ${move.name}: ${channel} jumps ${jump.toFixed(2)} at ${time.toFixed(2)}s`);
        }
        previous = sample;
      }
    }
  }
});

test("creature moves: a peak key is held exactly (the spline settles on it)", () => {
  const move = { name: "Test", seconds: 3, keys: [[1, { neckPitch: -30 }], [2, { neckPitch: 0 }]] as [number, { neckPitch: number }][] };
  const frames = resolveMoveKeys(move);
  assert.equal(sampleMove(move, frames, 1).neckPitch, -30);
  const nearPeak = sampleMove(move, frames, 1.02).neckPitch;
  assert.ok(nearPeak <= -29.9 && nearPeak >= -30, `${nearPeak}`);
});

test("creature moves: the face stays visible and the feet never sink through the floor", () => {
  // Body, chest, neck and head turns add up down the chain: past this the head looks at the sky or the floor.
  const MAX_HEAD_PITCH = 35;
  const STEP = 1 / 30;
  for (const [heroId, moves] of Object.entries(CREATURE_MOVES)) {
    for (const move of moves) {
      const frames = resolveMoveKeys(move);
      for (let time = 0; time <= move.seconds; time += STEP) {
        const sample = sampleMove(move, frames, time);
        const headPitch = sample.bodyPitch + sample.chestPitch + sample.neckPitch + sample.headPitch;
        const at = `${heroId} ${move.name} at ${time.toFixed(2)}s`;
        assert.ok(Math.abs(headPitch) <= MAX_HEAD_PITCH, `${at}: head pitched ${headPitch.toFixed(1)}°`);
        assert.ok(sample.bodyLift >= -EPSILON, `${at}: body sinks (${sample.bodyLift.toFixed(3)})`);
      }
    }
  }
});
