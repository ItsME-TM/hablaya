import * as THREE from "three";
import type { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CAPE_MESH, GEAR, HAND_BONES, HEADGEAR_MESH, TINTS, UNTINTED_MESH } from "@/data/heroes";

/*
 * Dressing a loaded 3D hero (browser only, used by Hero3D): hand-held gear on the hand bones, back gear/wings
 * on the chest bone, hat / cape on or off, and a colour theme (a hue / saturation / brightness shader on the
 * coloured parts). Applied to the hero already on screen, so changing an option never reloads the model.
 */

export type HeroDress = {
  gearRight: string;
  gearLeft: string;
  back?: string;
  tint: string;
  headgear: string;
  cape: string;
};

export type HeroCapabilities = {
  hasHands: boolean;
  hasBack: boolean;
  hasHeadgear: boolean;
  hasCape: boolean;
};

type AttachSlot = keyof typeof HAND_BONES;

/** Shader uniforms of one tinted material. */
type TintUniforms = {
  uHue: { value: number };
  uStrength: { value: number };
  uSaturation: { value: number };
  uBrightness: { value: number };
};

/*
 * Recolours the colourful pixels to one target hue (0-1), so a theme looks the same on every hero. Grey metal,
 * white and dark pixels have little saturation and keep their look. Then saturation / brightness for all.
 */
const TINT_SHADER_HEAD = /* glsl */ `
uniform float uHue;
uniform float uStrength;
uniform float uSaturation;
uniform float uBrightness;
vec3 heroRgbToHsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}
vec3 heroHsvToRgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}
vec3 heroTint(vec3 color) {
  vec3 hsv = heroRgbToHsv(color);
  float weight = uStrength * smoothstep(0.15, 0.4, hsv.y);
  color = mix(color, heroHsvToRgb(vec3(uHue, hsv.y, hsv.z)), weight);
  float gray = dot(color, vec3(0.299, 0.587, 0.114));
  return mix(vec3(gray), color, uSaturation) * uBrightness;
}
`;

/** Gives a mesh its own copy of its material with the tint shader (once), and returns its uniforms. */
function tintUniforms(mesh: THREE.Mesh): TintUniforms | null {
  if (mesh.userData.tint) return mesh.userData.tint as TintUniforms;
  const original = mesh.material;
  if (Array.isArray(original) || !original) return null;
  const material = original.clone();
  const uniforms: TintUniforms = { uHue: { value: 0 }, uStrength: { value: 0 }, uSaturation: { value: 1 }, uBrightness: { value: 1 } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    // Hook after <color_fragment> so both texture maps and vertex/base colors are tinted consistently.
    shader.fragmentShader = TINT_SHADER_HEAD + shader.fragmentShader.replace(
      "#include <color_fragment>",
      "#include <color_fragment>\n  diffuseColor.rgb = heroTint(diffuseColor.rgb);",
    );
    // Keep a vertex patch the mesh already has (creature body movement, see creatureFlex.ts).
    (mesh.userData.vertexPatch as ((s: typeof shader) => void) | undefined)?.(shader);
  };
  material.customProgramCacheKey = () => (mesh.userData.vertexPatch ? "hero-tint-flex" : "hero-tint");
  mesh.material = material;
  mesh.userData.tint = uniforms;
  return uniforms;
}

/** Everything needed to dress one hero. */
export function createDresser(hero: THREE.Object3D, loader: GLTFLoader) {
  const meshes: THREE.Mesh[] = [];
  hero.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) meshes.push(node as THREE.Mesh);
  });
  // Meshes are named after their glTF node; a skinned mesh's parent can carry the name instead.
  const nameOf = (mesh: THREE.Mesh) => `${mesh.name} ${mesh.parent?.name ?? ""}`;
  const tinted = meshes.filter((mesh) => !UNTINTED_MESH.test(mesh.name) && !UNTINTED_MESH.test(mesh.parent?.name ?? ""));
  const hasHeadgear = meshes.some((mesh) => HEADGEAR_MESH.test(nameOf(mesh)));
  const hasCape = meshes.some((mesh) => CAPE_MESH.test(nameOf(mesh)));

  const bones: Record<AttachSlot, THREE.Object3D | undefined> = {
    gearRight: HAND_BONES.gearRight.map((name) => hero.getObjectByName(name)).find(Boolean),
    gearLeft: HAND_BONES.gearLeft.map((name) => hero.getObjectByName(name)).find(Boolean),
    back: HAND_BONES.back.map((name) => hero.getObjectByName(name)).find(Boolean),
  };
  const gearCache = new Map<string, Promise<THREE.Object3D | null>>();
  const held: Record<AttachSlot, { id: string; object: THREE.Object3D | null }> = {
    gearRight: { id: "", object: null },
    gearLeft: { id: "", object: null },
    back: { id: "", object: null },
  };
  let cycle = 0; // turns per second for the rainbow theme
  let hue = 0; // 0-1

  function loadGear(id: string): Promise<THREE.Object3D | null> {
    const file = GEAR[id]?.file;
    if (!file) return Promise.resolve(null);
    if (!gearCache.has(id)) {
      gearCache.set(
        id,
        loader.loadAsync(file).then(
          (gltf) => gltf.scene,
          () => null,
        ),
      );
    }
    return gearCache.get(id)!;
  }

  function hold(slot: AttachSlot, id: string) {
    const bone = bones[slot];
    if (!bone || held[slot].id === id) return;
    held[slot].object?.removeFromParent();
    held[slot] = { id, object: null };
    const spec = GEAR[id];
    loadGear(id).then((object) => {
      if (!object || held[slot].id !== id) return; // changed again while loading
      const holder = new THREE.Group();
      if (spec?.pos) holder.position.set(...spec.pos);
      if (spec?.rot) holder.rotation.set(...spec.rot);
      if (spec?.scale !== undefined) holder.scale.setScalar(spec.scale);
      holder.add(object.clone());
      bone.add(holder);
      held[slot].object = holder;
    });
  }

  function setTint(id: string) {
    const tint = TINTS[id] ?? TINTS.tint_none;
    hue = tint.hue / 360;
    cycle = (tint.cycle ?? 0) / 360;
    for (const mesh of tinted) {
      const uniforms = tintUniforms(mesh);
      if (!uniforms) continue;
      uniforms.uHue.value = hue;
      uniforms.uStrength.value = tint.strength;
      uniforms.uSaturation.value = tint.saturation;
      uniforms.uBrightness.value = tint.brightness;
    }
  }

  const hasHands = Boolean(bones.gearRight || bones.gearLeft);
  const hasBack = Boolean(hasHands && bones.back);

  return {
    /** Wears this outfit (gear loads in the background). */
    dress(options: HeroDress) {
      const backId = options.back ?? "back_none";
      hold("gearRight", options.gearRight);
      hold("gearLeft", options.gearLeft);
      if (hasBack) hold("back", backId);
      for (const mesh of meshes) {
        const name = nameOf(mesh);
        if (HEADGEAR_MESH.test(name)) mesh.visible = options.headgear !== "headgear_off";
        if (CAPE_MESH.test(name)) mesh.visible = options.cape !== "cape_off";
        if (/_quiver/i.test(name)) mesh.visible = backId === "back_none";
      }
      setTint(options.tint);
    },
    /** Per frame: turns the rainbow theme's colours. No allocations. */
    update(delta: number) {
      if (cycle === 0) return;
      hue = (hue + cycle * delta) % 1;
      for (const mesh of tinted) {
        const uniforms = mesh.userData.tint as TintUniforms | undefined;
        if (uniforms) uniforms.uHue.value = hue;
      }
    },
    capabilities: { hasHands, hasBack, hasHeadgear, hasCape } satisfies HeroCapabilities,
    /** The gear models, so the caller can free them with the scene. */
    gearModels(): Promise<(THREE.Object3D | null)[]> {
      return Promise.all(gearCache.values());
    },
  };
}
