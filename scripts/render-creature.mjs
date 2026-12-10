#!/usr/bin/env node
/**
 * Renders frames of a 3D hero's move (creatures and KayKit adventurers) to a PNG, so a pose can be checked without opening the app.
 *
 *   npm run render:creature -- --hero hero_dragon --move StandBreatheFire --times 0,1,2.4 --view front
 *
 * Options: --hero (id from src/data/heroes.ts), --move (clip name, default the first), --times (seconds, comma
 * separated), --view (34 | front | side), --zoom (2 = twice as close), --embedded (use the model's own clips), --out (folder, default renders/).
 * Needs Google Chrome (or set CHROME_PATH). Starts a private file server on 127.0.0.1 for the run, then stops it.
 */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join, normalize, resolve } from "node:path";
import { parseArgs } from "node:util";
import ts from "typescript";

const ROOT = resolve(import.meta.dirname, "..");
const SERVER_PORT = 8765;
const DEBUG_PORT = 9333;
const WAIT_STEP_MS = 250;
const MAX_WAIT_STEPS = 240;
const PAGE_WIDTH = 1800;

const { values: options } = parseArgs({
  options: {
    hero: { type: "string", default: "hero_dragon" },
    move: { type: "string", default: "" },
    times: { type: "string", default: "0,0.5,1,1.5,2,2.5" },
    view: { type: "string", default: "34" },
    zoom: { type: "string", default: "1" },
    embedded: { type: "boolean", default: false },
    out: { type: "string", default: "renders" },
  },
});

/** The model file name of a hero (read from heroes.ts, so this script needs no build step). */
function modelFileFor(heroId) {
  const source = readFileSync(join(ROOT, "src/data/heroes.ts"), "utf8");
  const entry = new RegExp(`id: "${heroId}",\\s*file: \`\\$\\{HERO_FOLDER\\}/([\\w-]+)\\.glb\``).exec(source);
  if (!entry) throw new Error(`Unknown hero ${heroId}`);
  return entry[1];
}

/** The two choreography modules, as plain browser JavaScript. */
function transpiled(name) {
  const paths = {
    "creatureMoves.js": "src/data/creatureMoves.ts",
    "creatureClips.js": "src/components/creatureClips.ts",
    "humanoidMoves.js": "src/data/humanoidMoves.ts",
    "humanoidClips.js": "src/components/humanoidClips.ts",
  };
  const code = readFileSync(join(ROOT, paths[name]), "utf8")
    .replace('"@/data/creatureMoves"', '"/lib/creatureMoves.js"')
    .replace('"@/data/humanoidMoves"', '"/lib/humanoidMoves.js"')
    .replace('"./creatureMoves.ts"', '"/lib/creatureMoves.js"');
  return ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
}

const CONTENT_TYPES = { ".html": "text/html", ".js": "text/javascript", ".glb": "model/gltf-binary", ".wasm": "application/wasm" };
/** URL prefix -> folder it is served from. */
const FOLDERS = {
  "/three/": "node_modules/three/",
  "/draco/": "public/draco/",
  "/models/": "public/models/heroes/",
};

function serveFile(request, response) {
  const path = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  if (path === "/render.html") return send(response, ".html", readFileSync(join(ROOT, "scripts/render-creature/render.html")));
  if (path.startsWith("/lib/")) return send(response, ".js", transpiled(path.slice("/lib/".length)));
  for (const [prefix, folder] of Object.entries(FOLDERS)) {
    if (!path.startsWith(prefix)) continue;
    const base = join(ROOT, folder);
    const file = normalize(join(base, path.slice(prefix.length)));
    if (file.startsWith(base) && existsSync(file)) return send(response, extname(file), readFileSync(file));
  }
  response.writeHead(404).end();
}

function send(response, extension, body) {
  response.writeHead(200, { "Content-Type": CONTENT_TYPES[extension] ?? "application/octet-stream" }).end(body);
}

function chromePath() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
  ];
  const found = candidates.find((candidate) => existsSync(candidate));
  if (!found) throw new Error("Chrome not found: set CHROME_PATH");
  return found;
}

const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

/** A tiny DevTools-protocol client: send(method, params) -> result. */
async function connectToChrome() {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const targets = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json();
      const page = targets.find((target) => target.type === "page");
      const socket = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((opened) => socket.addEventListener("open", opened));
      let nextId = 0;
      const waiting = new Map();
      socket.addEventListener("message", (event) => {
        const message = JSON.parse(event.data);
        waiting.get(message.id)?.(message.result ?? {});
        waiting.delete(message.id);
      });
      const send = (method, params = {}) =>
        new Promise((answer) => {
          nextId += 1;
          waiting.set(nextId, answer);
          socket.send(JSON.stringify({ id: nextId, method, params }));
        });
      return { send, close: () => socket.close() };
    } catch {
      await sleep(WAIT_STEP_MS);
    }
  }
  throw new Error("Could not connect to Chrome");
}

const server = createServer(serveFile).listen(SERVER_PORT, "127.0.0.1");
const outDir = resolve(ROOT, options.out);
mkdirSync(outDir, { recursive: true });
const chrome = spawn(
  chromePath(),
  [
    "--headless=new",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    `--remote-debugging-port=${DEBUG_PORT}`,
    `--user-data-dir=${join(outDir, ".chrome-profile")}`,
    "about:blank",
  ],
  { stdio: "ignore" },
);

try {
  const browser = await connectToChrome();
  await browser.send("Emulation.setDeviceMetricsOverride", { width: PAGE_WIDTH, height: 700, deviceScaleFactor: 1, mobile: false });
  const query = new URLSearchParams({
    hero: options.hero,
    file: modelFileFor(options.hero),
    move: options.move,
    t: options.times,
    view: options.view,
    zoom: options.zoom,
    ...(options.embedded ? { embedded: "1" } : {}),
  });
  await browser.send("Page.navigate", { url: `http://127.0.0.1:${SERVER_PORT}/render.html?${query}` });

  let title = "";
  for (let step = 0; step < MAX_WAIT_STEPS && title !== "done" && title !== "error"; step += 1) {
    await sleep(WAIT_STEP_MS);
    const answer = await browser.send("Runtime.evaluate", { expression: "document.title", returnByValue: true });
    title = answer.result?.value ?? "";
  }
  if (title !== "done") {
    const errors = await browser.send("Runtime.evaluate", { expression: "document.getElementById('errors').textContent", returnByValue: true });
    throw new Error(`Render failed: ${errors.result?.value || "timed out"}`);
  }
  const pageHeight = await browser.send("Runtime.evaluate", { expression: "document.body.scrollHeight", returnByValue: true });
  await browser.send("Emulation.setDeviceMetricsOverride", { width: PAGE_WIDTH, height: pageHeight.result.value, deviceScaleFactor: 1, mobile: false });
  const shot = await browser.send("Page.captureScreenshot", { format: "png" });
  const outFile = join(outDir, `${options.hero}-${options.move || "default"}-${options.view}.png`);
  writeFileSync(outFile, Buffer.from(shot.data, "base64"));
  console.log(`Saved ${outFile}`);
  browser.close();
} finally {
  chrome.kill();
  server.close();
}
