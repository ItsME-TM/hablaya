#!/usr/bin/env node
/*
 * Shrinks the hero and gear models in public/models in place (run after adding or replacing a model):
 *   node scripts/optimize-models.mjs            # every model that isn't compressed yet
 *   node scripts/optimize-models.mjs a.glb ...  # just these files
 *
 * - Shared animation packs (SHARED_ANIMATION_FILES) keep only their skeleton and clips: the mannequin mesh in them
 *   is never drawn (Hero3D only reads their clips).
 * - Clips are resampled (keys that a straight line between neighbours already gives are dropped: no visible change).
 * - Geometry and clips are packed with EXT_meshopt_compression (Hero3D's loader has the decoder). Vertex data is
 *   quantized at high precision; mesh and bone names are kept, so dressing and showcase anchors still find them.
 * - Files that already use Draco (the rigged creatures, rebuilt by their own scripts) or meshopt are skipped, except
 *   Draco creatures with more than MAX_TRIANGLES: those are reduced to SIMPLIFIED_TRIANGLES (rig, clips and textures
 *   stay) and packed with Draco again.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, draco, meshopt, prune, resample, simplify, weld } from "@gltf-transform/functions";
import draco3d from "draco3dgltf";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const ROOT = path.resolve(import.meta.dirname, "..", "public", "models");
const ANIMATION_PACKS = new Set(["animations.glb", "animations-movement.glb"]);
const DRACO = "KHR_draco_mesh_compression";
const MESHOPT = "EXT_meshopt_compression";
/** More triangles than this can't be seen on a phone and only cost battery and frames. */
const MAX_TRIANGLES = 40_000;
const SIMPLIFIED_TRIANGLES = 24_000;
/** How far the surface may move while simplifying (share of the model's size). */
const SIMPLIFY_ERROR = 0.004;

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  "meshopt.decoder": MeshoptDecoder,
  "meshopt.encoder": MeshoptEncoder,
  "draco3d.decoder": await draco3d.createDecoderModule(),
  "draco3d.encoder": await draco3d.createEncoderModule(),
});

const files =
  process.argv.length > 2
    ? process.argv.slice(2).map((file) => path.resolve(file))
    : ["heroes", "gear"].flatMap((folder) =>
        readdirSync(path.join(ROOT, folder))
          .filter((name) => name.endsWith(".glb"))
          .map((name) => path.join(ROOT, folder, name)),
      );

/** What a .glb holds, read from its JSON chunk (without decoding it). */
function describe(file) {
  const data = readFileSync(file);
  const length = data.readUInt32LE(12);
  const json = JSON.parse(data.subarray(20, 20 + length).toString("utf8"));
  const primitives = (json.meshes ?? []).flatMap((mesh) => mesh.primitives);
  return {
    extensions: json.extensionsUsed ?? [],
    triangles: primitives.reduce((sum, p) => sum + (p.indices === undefined ? 0 : json.accessors[p.indices].count / 3), 0),
  };
}

let before = 0;
let after = 0;
for (const file of files) {
  const { extensions, triangles } = describe(file);
  const heavy = extensions.includes(DRACO) && triangles > MAX_TRIANGLES;
  if (extensions.includes(MESHOPT) || (extensions.includes(DRACO) && !heavy)) {
    console.log(`skip  ${path.relative(ROOT, file)} (already compressed)`);
    continue;
  }
  const size = readFileSync(file).byteLength;
  const document = await io.read(file);

  if (ANIMATION_PACKS.has(path.basename(file))) {
    for (const node of document.getRoot().listNodes()) {
      node.setMesh(null);
      node.setSkin(null);
    }
  }
  if (heavy) {
    await document.transform(weld(), simplify({ simplifier: MeshoptSimplifier, ratio: SIMPLIFIED_TRIANGLES / triangles, error: SIMPLIFY_ERROR }));
  }
  await document.transform(
    dedup(),
    resample(),
    // Keep empty leaf nodes: bones and gear sockets with nothing under them are still looked up by name.
    prune({ keepLeaves: true, keepAttributes: true }),
    heavy ? draco() : meshopt({ encoder: MeshoptEncoder, level: "medium" }),
  );
  const bytes = await io.writeBinary(document);
  await io.write(file, document);
  before += size;
  after += bytes.byteLength;
  console.log(`${(size / 1024).toFixed(0).padStart(6)} KB -> ${(bytes.byteLength / 1024).toFixed(0).padStart(5)} KB  ${path.relative(ROOT, file)}`);
}
console.log(`total ${(before / 1024).toFixed(0)} KB -> ${(after / 1024).toFixed(0)} KB`);
