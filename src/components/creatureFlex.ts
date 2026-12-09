import * as THREE from "three";
import type { CreatureFlex } from "@/data/heroes";

/*
 * Body movement for creatures that are one rigid mesh (no skeleton, no clips): wings flap, heads nod and look
 * around, tails sway. Done in the vertex shader, so it costs nothing on the CPU even for 180k-vertex models.
 * Regions are soft (smoothstep weights), so the mesh bends instead of tearing. The shader patch is stored on the
 * mesh (userData.vertexPatch), so the colour-tint material made later by heroDressing keeps it too.
 */

const FLEX_HEAD = /* glsl */ `
uniform vec3 uFlexMin;
uniform vec3 uFlexMax;
uniform float uFlap;
uniform float uNod;
uniform float uTurn;
uniform float uSway;
uniform float uFlexTime;
uniform vec4 uWing;  // start, full, minY, pivotY (0 start & full = no wings)
uniform vec4 uHead;  // minY, fullY, maxX, minZ
uniform vec3 uTail;  // start, end, speed
vec2 flexRotate(vec2 v, float a) {
  float c = cos(a), s = sin(a);
  return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
}
vec3 creatureFlex(vec3 p) {
  vec3 size = max(uFlexMax - uFlexMin, vec3(1e-4));
  vec3 mid = (uFlexMax + uFlexMin) * 0.5;
  float nx = (p.x - mid.x) / (size.x * 0.5);
  float ny = (p.y - uFlexMin.y) / size.y;
  float nz = (p.z - mid.z) / (size.z * 0.5);

  // Wings: bend around a pivot at the shoulder, more towards the tips.
  if (uWing.y > uWing.x) {
    float w = smoothstep(uWing.x, uWing.y, abs(nx)) * smoothstep(uWing.z - 0.1, uWing.z + 0.06, ny);
    float side = nx < 0.0 ? -1.0 : 1.0;
    vec2 pivot = vec2(mid.x + side * uWing.x * size.x * 0.5, uFlexMin.y + uWing.w * size.y);
    p.xy = pivot + flexRotate(p.xy - pivot, side * uFlap * w);
  }

  // Head: nod (around X) and look around (around Y), pivoting at the neck.
  if (uHead.y > uHead.x) {
    float h = smoothstep(uHead.x, uHead.y, ny)
      * (1.0 - smoothstep(uHead.z * 0.8, uHead.z, abs(nx)))
      * smoothstep(uHead.w - 0.25, uHead.w + 0.05, nz);
    vec2 neckYZ = vec2(uFlexMin.y + uHead.x * size.y, mid.z);
    p.yz = neckYZ + flexRotate(p.yz - neckYZ, -uNod * h);
    vec2 neckXZ = vec2(mid.x, mid.z);
    p.xz = neckXZ + flexRotate(p.xz - neckXZ, uTurn * h);
  }

  // Tail: a travelling side-to-side wave, growing towards the tip.
  if (uTail.x > uTail.y) {
    float t = 1.0 - smoothstep(uTail.y, uTail.x, nz);
    float wave = sin(uFlexTime * uTail.z + nz * 2.5);
    p.x += uSway * t * t * wave * size.z * 0.25;
  }
  return p;
}
`;

export type CreatureFlexer = {
  /** Advance the movement. `effort` 0-1 makes wings beat harder and faster (flying), `excited` livens head & tail. */
  update(delta: number, effort: number, excited: number): void;
};

/** Sets up body movement on a loaded creature. Returns null when the hero has no flex recipe. */
export function createCreatureFlex(model: THREE.Object3D, flex: CreatureFlex | undefined, reduceMotion: boolean): CreatureFlexer | null {
  if (!flex || reduceMotion) return null;
  const meshes: THREE.Mesh[] = [];
  model.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) meshes.push(node as THREE.Mesh);
  });
  if (meshes.length === 0) return null;

  // The box in the meshes' own geometry space (these models are single, untransformed nodes).
  const box = new THREE.Box3();
  for (const mesh of meshes) {
    mesh.geometry.computeBoundingBox();
    if (mesh.geometry.boundingBox) box.union(mesh.geometry.boundingBox);
  }

  const wing = flex.wings;
  const head = flex.head;
  const tail = flex.tail;
  const uniforms = {
    uFlexMin: { value: box.min.clone() },
    uFlexMax: { value: box.max.clone() },
    uFlap: { value: 0 },
    uNod: { value: 0 },
    uTurn: { value: 0 },
    uSway: { value: 0 },
    uFlexTime: { value: 0 },
    uWing: { value: new THREE.Vector4(wing?.start ?? 0, wing?.full ?? 0, wing?.minY ?? 0, wing?.pivotY ?? 0) },
    uHead: { value: new THREE.Vector4(head?.minY ?? 0, head?.fullY ?? 0, head?.maxX ?? 1, head?.minZ ?? -1) },
    uTail: { value: new THREE.Vector3(tail?.start ?? 0, tail?.end ?? 0, tail?.speed ?? 0) },
  };

  const patch = (shader: THREE.WebGLProgramParametersWithUniforms) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = FLEX_HEAD + shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n  transformed = creatureFlex(transformed);",
    );
  };

  for (const mesh of meshes) {
    mesh.userData.vertexPatch = patch;
    // The tint material (heroDressing) calls the patch itself; otherwise give the mesh its own patched copy.
    if (mesh.userData.tint || Array.isArray(mesh.material) || !mesh.material) continue;
    const material = mesh.material.clone();
    material.onBeforeCompile = patch;
    material.customProgramCacheKey = () => "hero-flex";
    mesh.material = material;
    // Bent vertices can poke outside the original bounds: don't let three.js cull the mesh too early.
    mesh.frustumCulled = false;
  }

  let wingPhase = 0;
  let time = 0;
  let tailTime = 0;
  return {
    update(delta, effort, excited) {
      time += delta;
      tailTime += delta * (1 + excited); // a livelier wag while performing, without jumping
      uniforms.uFlexTime.value = tailTime;
      if (wing) {
        // Idle: slow, small beats. Flying: fast, big ones. The phase accumulates so speed changes stay smooth.
        wingPhase += delta * (wing.speed + effort * 9);
        uniforms.uFlap.value = Math.sin(wingPhase) * (wing.lift + effort * 0.5) + effort * 0.12;
      }
      if (head) {
        uniforms.uNod.value = Math.sin(time * 1.1) * head.nod * (1 + excited) + Math.sin(time * 3.1) * head.nod * 0.25 * excited;
        uniforms.uTurn.value = Math.sin(time * 0.55) * head.turn + Math.sin(time * 1.7) * head.turn * 0.4 * excited;
      }
      if (tail) uniforms.uSway.value = tail.sway * (1 + excited);
    },
  };
}
