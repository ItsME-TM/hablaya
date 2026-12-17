import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { SPLASH_DEVICES, appleStartupImages } from "../src/lib/splashDevices.ts";
import { REDUCED_MOTION_MS, SPLASH_HEAD_SCRIPT, SPLASH_MS, SPLASH_SEEN_KEY } from "../src/lib/splash.ts";

const root = new URL("../", import.meta.url);

test("splash: every iPhone launch image exists at its exact pixel size", () => {
  assert.equal(appleStartupImages.length, SPLASH_DEVICES.length);
  assert.equal(new Set(appleStartupImages.map((image) => image.media)).size, SPLASH_DEVICES.length, "no two share a screen");
  for (const [image, [width, height, ratio]] of appleStartupImages.map((image, i) => [image, SPLASH_DEVICES[i]] as const)) {
    const file = new URL(`public${image.url}`, root);
    assert.ok(existsSync(file), `${image.url} is in public/`);
    const png = readFileSync(file);
    assert.equal(png.readUInt32BE(16), width * ratio, `${image.url} width`);
    assert.equal(png.readUInt32BE(20), height * ratio, `${image.url} height`);
    assert.match(image.media, new RegExp(`device-width: ${width}px.*device-height: ${height}px.*pixel-ratio: ${ratio}`));
  }
});

test("splash: the generator script lists the same screens", () => {
  const script = readFileSync(new URL("scripts/generate-splash-images.py", root), "utf8");
  for (const [width, height, ratio] of SPLASH_DEVICES) {
    assert.ok(script.includes(`(${width}, ${height}, ${ratio},`), `${width}x${height}@${ratio} in the script`);
  }
});

test("splash: the CSS timeline ends when the component unmounts", () => {
  const css = readFileSync(new URL("src/app/globals.css", root), "utf8");
  const out = css.match(/\.hy-splash \{[^}]*animation: hy-splash-out (\d+)ms [^)]*\) (\d+)ms/);
  assert.ok(out, "the intro has a timed fade-out");
  assert.equal(Number(out[1]) + Number(out[2]), SPLASH_MS);
  assert.ok(REDUCED_MOTION_MS < SPLASH_MS);
  assert.match(css, /html\[data-splash="off"\] \.hy-splash \{\s*display: none;/);
});

test("splash: the head script plays the intro once per session", () => {
  const store = new Map<string, string>();
  const attrs = new Map<string, string>();
  const run = () =>
    new Function("sessionStorage", "document", SPLASH_HEAD_SCRIPT)(
      { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) },
      { documentElement: { setAttribute: (k: string, v: string) => attrs.set(k, v) } },
    );
  run();
  assert.equal(attrs.get("data-splash"), undefined, "first open plays");
  assert.equal(store.get(SPLASH_SEEN_KEY), "1");
  run();
  assert.equal(attrs.get("data-splash"), "off", "a reload in the same session skips it");
});
