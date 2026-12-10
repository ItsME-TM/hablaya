import { test } from "node:test";
import assert from "node:assert/strict";
import {
  HUMANOID_MOVES,
  resolveHumanoidKeys,
  sampleHumanoidMove,
  type HumanoidMove,
} from "../src/data/humanoidMoves.ts";
import { FIDGET_MOVES, REACTION_MOVES, SLEEP_MOVE } from "../src/data/creatureMoves.ts";
import { HERO_SHOWCASES } from "../src/data/heroShowcase.ts";

/** The KayKit heroes have huge heads: past these, a bow hides the face and a tip back shows under the hat. */
const MAX_HEAD_DOWN = 22;
const MAX_HEAD_UP = 26;
const FRAME_STEP = 1 / 60;

function eachSample(move: HumanoidMove, check: (sample: ReturnType<typeof sampleHumanoidMove>, time: number) => void) {
  const frames = resolveHumanoidKeys(move);
  for (let time = 0; time <= move.seconds; time += FRAME_STEP) check(sampleHumanoidMove(move, frames, time), time);
}

test("adventurer moves: every hero can cheer, react, sleep and fidget, with no duplicate names", () => {
  const needed = ["Cheer", REACTION_MOVES.happy, REACTION_MOVES.sad, SLEEP_MOVE, ...FIDGET_MOVES];
  for (const [heroId, moves] of Object.entries(HUMANOID_MOVES)) {
    const names = moves.map((move) => move.name);
    for (const name of needed) assert.ok(names.includes(name), `${heroId} has no ${name}`);
    assert.equal(new Set(names).size, names.length, `${heroId} repeats a move`);
    for (const name of names) assert.doesNotMatch(name, /idle/i, `${heroId}: ${name} would be taken for the idle`);
  }
});

test("adventurer moves: the head never bows out of sight nor tips back past the hat", () => {
  for (const [heroId, moves] of Object.entries(HUMANOID_MOVES)) {
    for (const move of moves) {
      eachSample(move, (sample, time) => {
        const pitch = sample.spinePitch + sample.chestPitch + sample.headPitch;
        assert.ok(pitch <= MAX_HEAD_DOWN, `${heroId} ${move.name} bows ${pitch.toFixed(0)}° at ${time.toFixed(2)}s`);
        assert.ok(pitch >= -MAX_HEAD_UP, `${heroId} ${move.name} tips back ${pitch.toFixed(0)}° at ${time.toFixed(2)}s`);
        assert.ok(Math.abs(sample.headTurn) <= 45, `${heroId} ${move.name} turns its head too far`);
      });
    }
  }
});

test("adventurer moves: elbows only bend the natural way, nobody sinks into the floor", () => {
  for (const moves of Object.values(HUMANOID_MOVES)) {
    for (const move of moves) {
      eachSample(move, (sample, time) => {
        assert.ok(sample.rElbow >= -0.5 && sample.lElbow >= -0.5, `${move.name} bends an elbow backwards at ${time.toFixed(2)}s`);
        assert.ok(sample.bodyLift >= -1e-6, `${move.name} sinks at ${time.toFixed(2)}s`);
        assert.ok(sample.crouch >= -0.5, `${move.name} over-straightens the knees at ${time.toFixed(2)}s`);
      });
    }
  }
});

test("adventurer moves: one-shot moves start and end in the idle pose; loops join up", () => {
  for (const moves of Object.values(HUMANOID_MOVES)) {
    for (const move of moves) {
      const frames = resolveHumanoidKeys(move);
      const start = sampleHumanoidMove(move, frames, 0);
      const end = sampleHumanoidMove(move, frames, move.seconds);
      for (const channel of Object.keys(start) as (keyof typeof start)[]) {
        if (channel === "breathPhase") continue;
        if (move.loop) assert.ok(Math.abs(start[channel] - end[channel]) < 0.01, `${move.name} ${channel} jumps at the loop`);
        else {
          assert.ok(Math.abs(start[channel]) < 0.01, `${move.name} ${channel} starts away from idle`);
          assert.ok(Math.abs(end[channel]) < 0.01, `${move.name} ${channel} ends away from idle`);
        }
      }
    }
  }
});

test("adventurer shows play their own move", () => {
  for (const [heroId, moves] of Object.entries(HUMANOID_MOVES)) {
    const show = HERO_SHOWCASES[heroId];
    assert.ok(show, `${heroId} has no show`);
    assert.ok(
      show.clips?.some((step) => step.clip.test(moves[0].name)),
      `${heroId}'s show doesn't use ${moves[0].name}`,
    );
  }
});
