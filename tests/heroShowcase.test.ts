import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { HERO_MODELS, SHARED_ANIMATION_FILES } from "../src/data/heroes.ts";
import { DEFAULT_ANCHORS, HERO_SHOWCASES, REST_POSE, SHOW_FX, resolveKeys, showPoseAt } from "../src/data/heroShowcase.ts";

/** Animation clip names inside a .glb (read from its JSON chunk). */
function clipNames(servedPath: string): string[] {
  const file = readFileSync(new URL(`../public${servedPath}`, import.meta.url));
  const length = file.readUInt32LE(12);
  const json = JSON.parse(file.subarray(20, 20 + length).toString("utf8")) as { animations?: { name: string }[] };
  return (json.animations ?? []).map((clip) => clip.name);
}

test("showcase: every hero has its own purchase performance", () => {
  const captions = new Set<string>();
  for (const hero of HERO_MODELS) {
    const show = HERO_SHOWCASES[hero.id];
    assert.ok(show, `${hero.id} has no showcase`);
    assert.ok(show.caption.length > 5, hero.id);
    assert.ok(!captions.has(show.caption), `${hero.id} reuses a caption`);
    captions.add(show.caption);
    assert.ok(show.bursts.length > 0, `${hero.id} has no effects`);
  }
  assert.deepEqual(new Set(Object.keys(HERO_SHOWCASES)), new Set(HERO_MODELS.map((h) => h.id)));
});

test("showcase: keys, bursts and clips fit inside the show and use known effects and anchors", () => {
  for (const [id, show] of Object.entries(HERO_SHOWCASES)) {
    let last = -1;
    for (const [time] of show.keys) {
      assert.ok(time >= last && time >= 0 && time < show.seconds, `${id}: key at ${time}`);
      last = time;
    }
    for (const burst of show.bursts) {
      assert.ok((SHOW_FX as readonly string[]).includes(burst.fx), `${id}: ${burst.fx}`);
      assert.ok(burst.at >= 0 && burst.at + (burst.for ?? 0) <= show.seconds, `${id}: ${burst.fx} at ${burst.at}`);
      const anchor = burst.from ?? "center";
      assert.ok(anchor in DEFAULT_ANCHORS || anchor in (show.anchors ?? {}), `${id}: unknown anchor ${anchor}`);
    }
    for (const clip of show.clips ?? []) assert.ok(clip.from < clip.to && clip.to <= show.seconds, `${id}: ${clip.clip}`);
  }
});

test("showcase: every clip a show asks for exists for that hero", () => {
  const shared = SHARED_ANIMATION_FILES.flatMap(clipNames);
  for (const hero of HERO_MODELS) {
    const show = HERO_SHOWCASES[hero.id];
    if (!show.clips) continue;
    const own = clipNames(hero.file);
    const available = own.length > 0 ? own : hero.creature ? [] : shared; // same rule as Hero3D
    for (const { clip } of show.clips) assert.ok(available.some((name) => clip.test(name)), `${hero.id}: no clip ${clip}`);
  }
});

test("showcase: the body always settles back to its normal pose", () => {
  for (const [id, show] of Object.entries(HERO_SHOWCASES)) {
    const frames = resolveKeys(show);
    assert.deepEqual(showPoseAt(frames, show.seconds), REST_POSE, `${id} ends off its rest pose`);
    assert.deepEqual(showPoseAt(frames, show.seconds + 5), REST_POSE, id);
    if (!show.keys.some(([time]) => time <= 0)) assert.deepEqual(showPoseAt(frames, 0), REST_POSE, `${id} jumps at the start`);
  }
  // Halfway between two keys is halfway between their values (eased), and keys carry forward what they leave out.
  const frames = resolveKeys({ caption: "x", seconds: 3, bursts: [], keys: [[1, { y: 1, rx: 0.5 }], [2, { y: 0 }]] });
  assert.equal(showPoseAt(frames, 1.5).y, 0.5);
  assert.equal(showPoseAt(frames, 2).rx, 0.5);
});

test("body movement: every creature without its own clips has a flex recipe, so none stands like a statue", () => {
  for (const hero of HERO_MODELS) {
    if (!hero.creature || clipNames(hero.file).length > 0) continue;
    const flex = hero.flex;
    assert.ok(flex && (flex.wings || flex.head || flex.tail), `${hero.id} has no body movement`);
    if (flex.wings) assert.ok(flex.wings.start < flex.wings.full, hero.id);
    if (flex.head) assert.ok(flex.head.minY < flex.head.fullY, hero.id);
    if (flex.tail) assert.ok(flex.tail.start > flex.tail.end, hero.id);
  }
});
