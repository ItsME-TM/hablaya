import * as THREE from "three";
import type { ShowFx } from "@/data/heroShowcase";

/*
 * Particle effects for the hero showcases (fire breath, sparkles, feathers, smoke, ...), browser only.
 * One fixed pool of points drawn in a single call, plus a few expanding rings for shockwaves.
 * Particles live in world space, so a flame stream trails behind a moving dragon.
 * Sizes and speeds are given in "model heights" (`unit`), so the same effect fits a tiny fox or a huge dragon.
 * Normal (not additive) blending: the canvas is transparent over a light card, where additive glows would vanish.
 */

const MAX_PARTICLES = 900;
const MAX_RINGS = 6;

/** 0 soft disc, 1 four-point twinkle, 2 leaf / feather (an ellipse that tumbles). */
const SHAPE_DISC = 0;
const SHAPE_STAR = 1;
const SHAPE_LEAF = 2;

type Spawn = {
  life: number;
  speed: number;
  /** Random spread around the direction (radians). */
  spread: number;
  size: [number, number];
  colors: [THREE.ColorRepresentation, THREE.ColorRepresentation][];
  alpha?: number;
  gravity?: number;
  drag?: number;
  shape?: number;
  spin?: number;
  /** Start this far from the anchor in a random direction (model heights). */
  jitter?: number;
  /** Sideways sway (feathers, leaves). */
  sway?: number;
  /** Circle the anchor: radius (model heights) and turns per second. */
  orbit?: { radius: number; turns: number; rise: number };
  /** Ignore `dir`: fly out in every direction / along the floor / straight up. */
  mode?: "dir" | "all" | "floor" | "up";
};

type FxRecipe = { spawn: Spawn; /** Particles per second while emitting. */ rate: number; /** Particles in one burst. */ count: number };

const FIRE_COLORS: Spawn["colors"] = [
  ["#fff6b0", "#ff5a1f"],
  ["#ffd34d", "#d42a10"],
  ["#ffb02e", "#a3170b"],
];
const GOLD_COLORS: Spawn["colors"] = [
  ["#fffbe6", "#ffd54a"],
  ["#ffe680", "#f0a81e"],
  ["#ffffff", "#ffd1f0"],
];

const FX: Record<Exclude<ShowFx, "shockwave">, FxRecipe> = {
  fire: {
    rate: 150,
    count: 60,
    spawn: { life: 0.55, speed: 2.3, spread: 0.15, size: [0.045, 0.3], colors: [["#ffffff", "#ffb02e"], ...FIRE_COLORS], gravity: -0.7, drag: 1.4, jitter: 0.015 },
  },
  embers: {
    rate: 40,
    count: 30,
    spawn: { life: 1.3, speed: 0.35, spread: Math.PI, size: [0.035, 0.01], colors: [["#ffe27a", "#ff4d1a"]], gravity: -0.5, drag: 0.8, jitter: 0.15, mode: "up" },
  },
  flameColumn: {
    rate: 110,
    count: 60,
    spawn: { life: 0.8, speed: 0.9, spread: 0.25, size: [0.14, 0.03], colors: FIRE_COLORS, gravity: -0.4, drag: 0.6, jitter: 0.22, mode: "up" },
  },
  fireball: {
    rate: 200,
    count: 90,
    spawn: { life: 0.75, speed: 1.3, spread: Math.PI, size: [0.12, 0.38], colors: FIRE_COLORS, gravity: -0.3, drag: 2.4, mode: "all" },
  },
  sparkles: {
    rate: 60,
    count: 40,
    spawn: { life: 0.9, speed: 0.95, spread: Math.PI, size: [0.09, 0.02], colors: GOLD_COLORS, gravity: 0.25, drag: 2, shape: SHAPE_STAR, spin: 3, mode: "all" },
  },
  rainbow: {
    rate: 70,
    count: 40,
    spawn: {
      life: 1.4,
      speed: 0,
      spread: 0,
      size: [0.07, 0.02],
      colors: [["#ff5e5e", "#ffb35e"], ["#ffe95e", "#6ee07a"], ["#5ec8ff", "#8a6bff"], ["#ff5ed2", "#ffffff"]],
      shape: SHAPE_STAR,
      spin: 2,
      orbit: { radius: 0.45, turns: 0.8, rise: 0.75 },
    },
  },
  leaves: {
    rate: 40,
    count: 26,
    spawn: { life: 1.8, speed: 1.1, spread: 0.9, size: [0.08, 0.06], colors: [["#8fd14f", "#4f9a2f"], ["#b9e36b", "#6aa83a"]], gravity: 1.1, drag: 1.6, shape: SHAPE_LEAF, spin: 4, sway: 0.5, mode: "up" },
  },
  petals: {
    rate: 30,
    count: 24,
    spawn: { life: 2, speed: 0.8, spread: 1.2, size: [0.06, 0.05], colors: [["#ffd1e6", "#ff8fbf"], ["#ffffff", "#ffd8ea"]], gravity: 0.7, drag: 1.8, shape: SHAPE_LEAF, spin: 3, sway: 0.6, mode: "up" },
  },
  feathers: {
    rate: 14,
    count: 12,
    spawn: { life: 2.4, speed: 0.1, spread: Math.PI, size: [0.1, 0.09], colors: [["#ffe9a8", "#e3a63a"], ["#ffffff", "#f3dfb0"]], gravity: 0.3, drag: 2.5, shape: SHAPE_LEAF, spin: 2, sway: 0.7, jitter: 0.55 },
  },
  ash: {
    rate: 40,
    count: 50,
    spawn: { life: 1.8, speed: 0.7, spread: Math.PI, size: [0.05, 0.035], colors: [["#8d8a86", "#5b5855"], ["#b9b4ad", "#77736e"], ["#3f3c3a", "#6e6a66"]], gravity: 0.45, drag: 2.2, shape: SHAPE_LEAF, spin: 3, sway: 0.4, jitter: 0.1, mode: "all" },
  },
  smoke: {
    rate: 40,
    count: 30,
    spawn: { life: 0.9, speed: 0.55, spread: Math.PI, size: [0.18, 0.55], colors: [["#d9d9e0", "#9a9aa6"], ["#c4c4cc", "#f0f0f4"]], alpha: 0.75, gravity: -0.2, drag: 2.5, jitter: 0.12, mode: "all" },
  },
  shadow: {
    rate: 40,
    count: 34,
    spawn: { life: 1, speed: 0.6, spread: Math.PI, size: [0.2, 0.6], colors: [["#3b2d55", "#120d1f"], ["#5a3d7a", "#1b1428"]], alpha: 0.8, gravity: -0.3, drag: 2.2, jitter: 0.12, mode: "all" },
  },
  dust: {
    rate: 45,
    count: 30,
    spawn: { life: 0.8, speed: 0.9, spread: 0.2, size: [0.08, 0.26], colors: [["#d8c7a6", "#efe5d1"], ["#c7b38f", "#e9dfcc"]], alpha: 0.7, gravity: -0.15, drag: 3, mode: "floor" },
  },
  foxfire: {
    rate: 22,
    count: 9,
    spawn: {
      life: 1.4,
      speed: 0,
      spread: 0,
      size: [0.2, 0.08],
      colors: [["#ffffff", "#7fd6ff"], ["#fff0f6", "#ff6fae"], ["#e8fbff", "#4fa8ff"]],
      orbit: { radius: 0.6, turns: 0.9, rise: 0.25 },
    },
  },
  magic: {
    rate: 70,
    count: 40,
    spawn: {
      life: 1.1,
      speed: 0.2,
      spread: Math.PI,
      size: [0.08, 0.02],
      colors: [["#f3e8ff", "#9b6bff"], ["#ffffff", "#6d8bff"], ["#ffd6ff", "#c04bff"]],
      shape: SHAPE_STAR,
      spin: 3,
      orbit: { radius: 0.18, turns: 1.4, rise: 0.6 },
    },
  },
  wisps: {
    rate: 34,
    count: 24,
    spawn: { life: 1.6, speed: 0.1, spread: Math.PI, size: [0.12, 0.03], colors: [["#e6fff0", "#5cf2a0"], ["#ccffe6", "#2bbf7a"]], alpha: 0.85, orbit: { radius: 0.4, turns: 0.7, rise: 0.6 } },
  },
  sparks: {
    rate: 80,
    count: 40,
    spawn: { life: 0.45, speed: 1.6, spread: Math.PI, size: [0.05, 0.01], colors: [["#ffffff", "#5ad1ff"], ["#e8fbff", "#2b8cff"]], gravity: 2.2, drag: 1, shape: SHAPE_STAR, spin: 8, mode: "all" },
  },
  bones: {
    rate: 30,
    count: 22,
    spawn: { life: 1, speed: 1.1, spread: 0.9, size: [0.06, 0.05], colors: [["#f4efe1", "#d8cfb8"]], gravity: 2.6, drag: 0.6, shape: SHAPE_LEAF, spin: 7, jitter: 0.08, mode: "up" },
  },
  arrow: {
    rate: 120,
    count: 40,
    spawn: { life: 0.5, speed: 3.2, spread: 0.03, size: [0.07, 0.01], colors: GOLD_COLORS, drag: 0.3, shape: SHAPE_STAR, spin: 1 },
  },
  notes: {
    rate: 18,
    count: 12,
    spawn: { life: 1.3, speed: 0.7, spread: 0.8, size: [0.07, 0.06], colors: [["#ff6fae", "#ff6fae"], ["#ffd34d", "#ffd34d"], ["#5ec8ff", "#5ec8ff"], ["#6ee07a", "#6ee07a"]], gravity: 0.5, drag: 1.2, shape: SHAPE_LEAF, spin: 5, sway: 0.4, mode: "up" },
  },
};

const VERTEX = /* glsl */ `
  attribute float size;
  attribute float alpha;
  attribute float shape;
  attribute float angle;
  attribute vec3 tint;
  uniform float pixelScale;
  varying float vAlpha;
  varying float vShape;
  varying float vAngle;
  varying vec3 vTint;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = size * pixelScale / max(0.001, -mv.z);
    vAlpha = alpha;
    vShape = shape;
    vAngle = angle;
    vTint = tint;
  }
`;

const FRAGMENT = /* glsl */ `
  varying float vAlpha;
  varying float vShape;
  varying float vAngle;
  varying vec3 vTint;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float c = cos(vAngle), s = sin(vAngle);
    p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
    float a;
    if (vShape < 0.5) {
      a = smoothstep(0.5, 0.12, length(p));
    } else if (vShape < 1.5) {
      // Twinkle: a bright core with two thin crossed rays.
      float core = smoothstep(0.22, 0.0, length(p));
      float rays = max(smoothstep(0.07, 0.0, abs(p.x)) * smoothstep(0.5, 0.0, abs(p.y)),
                       smoothstep(0.07, 0.0, abs(p.y)) * smoothstep(0.5, 0.0, abs(p.x)));
      a = max(core, rays);
    } else {
      // Leaf / feather: a narrow ellipse.
      a = smoothstep(0.5, 0.38, length(vec2(p.x * 2.4, p.y)));
    }
    a *= vAlpha;
    if (a < 0.01) discard;
    gl_FragColor = vec4(vTint, a);
  }
`;

type Particle = {
  alive: boolean;
  age: number;
  life: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  size0: number;
  size1: number;
  c0: THREE.Color;
  c1: THREE.Color;
  alpha: number;
  gravity: number;
  drag: number;
  shape: number;
  angle: number;
  spin: number;
  sway: number;
  swayPhase: number;
  orbit: { center: THREE.Vector3; radius: number; turns: number; rise: number; phase: number } | null;
};

type Ring = { mesh: THREE.Mesh; age: number; life: number; size: number };

export type ParticleSystem = {
  /** Spawn an effect at a world position. `dir` is a world direction; `rate` mode emits for `delta` seconds. */
  emit(fx: ShowFx, at: THREE.Vector3, dir: THREE.Vector3, options: { burst: boolean; delta?: number; amount?: number }): void;
  update(delta: number): void;
  /** Call when the canvas size changes (point sizes are in pixels). */
  resize(drawingBufferHeight: number, fieldOfView: number): void;
  setUnit(unit: number): void;
  clear(): void;
  dispose(): void;
};

export function createParticles(scene: THREE.Scene): ParticleSystem {
  let unit = 1;
  const particles: Particle[] = Array.from({ length: MAX_PARTICLES }, () => ({
    alive: false,
    age: 0,
    life: 1,
    pos: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    size0: 0,
    size1: 0,
    c0: new THREE.Color(),
    c1: new THREE.Color(),
    alpha: 1,
    gravity: 0,
    drag: 0,
    shape: 0,
    angle: 0,
    spin: 0,
    sway: 0,
    swayPhase: 0,
    orbit: null,
  }));
  let cursor = 0;
  let liveCount = 0;
  /** Size of the burst being spawned, so orbiting particles can spread evenly round the circle. */
  let burstSize = 1;
  const carry = new Map<ShowFx, number>(); // fractional particles owed between frames

  const positions = new Float32Array(MAX_PARTICLES * 3);
  const tints = new Float32Array(MAX_PARTICLES * 3);
  const sizes = new Float32Array(MAX_PARTICLES);
  const alphas = new Float32Array(MAX_PARTICLES);
  const shapes = new Float32Array(MAX_PARTICLES);
  const angles = new Float32Array(MAX_PARTICLES);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("tint", new THREE.BufferAttribute(tints, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("size", new THREE.BufferAttribute(sizes, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("alpha", new THREE.BufferAttribute(alphas, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("shape", new THREE.BufferAttribute(shapes, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute("angle", new THREE.BufferAttribute(angles, 1).setUsage(THREE.DynamicDrawUsage));
  geometry.setDrawRange(0, 0);
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: { pixelScale: { value: 300 } },
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 2;
  scene.add(points);

  const ringGeometry = new THREE.RingGeometry(0.82, 1, 48);
  const rings: Ring[] = Array.from({ length: MAX_RINGS }, () => {
    const mesh = new THREE.Mesh(
      ringGeometry,
      new THREE.MeshBasicMaterial({ color: 0xffc857, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
    );
    mesh.visible = false;
    mesh.renderOrder = 1;
    scene.add(mesh);
    return { mesh, age: 0, life: 0.6, size: 1 };
  });

  const tmpDir = new THREE.Vector3();
  const tmpSide = new THREE.Vector3();
  const tmpUp = new THREE.Vector3();
  const worldUp = new THREE.Vector3(0, 1, 0);

  /** A random direction within `spread` radians of `dir`. */
  function scatter(dir: THREE.Vector3, spread: number, out: THREE.Vector3) {
    if (spread >= Math.PI) return out.randomDirection();
    tmpSide.set(1, 0, 0);
    if (Math.abs(dir.x) > 0.9) tmpSide.set(0, 1, 0);
    tmpSide.cross(dir).normalize();
    tmpUp.crossVectors(dir, tmpSide);
    const theta = Math.random() * spread;
    const phi = Math.random() * Math.PI * 2;
    return out
      .copy(dir)
      .multiplyScalar(Math.cos(theta))
      .addScaledVector(tmpSide, Math.sin(theta) * Math.cos(phi))
      .addScaledVector(tmpUp, Math.sin(theta) * Math.sin(phi))
      .normalize();
  }

  function spawnOne(spec: Spawn, at: THREE.Vector3, dir: THREE.Vector3, index: number) {
    const p = particles[cursor];
    cursor = (cursor + 1) % MAX_PARTICLES;
    p.alive = true;
    p.age = 0;
    p.life = spec.life * (0.75 + Math.random() * 0.5);
    p.pos.copy(at);
    if (spec.jitter) p.pos.addScaledVector(tmpDir.randomDirection(), spec.jitter * unit * Math.random());

    const mode = spec.mode ?? "dir";
    if (mode === "all") tmpDir.randomDirection();
    else if (mode === "up") scatter(worldUp, spec.spread, tmpDir);
    else if (mode === "floor") {
      const a = Math.random() * Math.PI * 2;
      tmpDir.set(Math.cos(a), 0.15 + Math.random() * 0.25, Math.sin(a)).normalize();
    } else scatter(dir, spec.spread, tmpDir);
    p.vel.copy(tmpDir).multiplyScalar(spec.speed * unit * (0.7 + Math.random() * 0.6));

    const [from, to] = spec.colors[Math.floor(Math.random() * spec.colors.length)];
    p.c0.set(from);
    p.c1.set(to);
    p.size0 = spec.size[0] * unit * (0.8 + Math.random() * 0.4);
    p.size1 = spec.size[1] * unit * (0.8 + Math.random() * 0.4);
    p.alpha = spec.alpha ?? 1;
    p.gravity = (spec.gravity ?? 0) * unit;
    p.drag = spec.drag ?? 0;
    p.shape = spec.shape ?? SHAPE_DISC;
    p.angle = Math.random() * Math.PI * 2;
    p.spin = (spec.spin ?? 0) * (Math.random() < 0.5 ? -1 : 1);
    p.sway = (spec.sway ?? 0) * unit;
    p.swayPhase = Math.random() * Math.PI * 2;
    if (spec.orbit) {
      p.orbit = {
        center: (p.orbit?.center ?? new THREE.Vector3()).copy(at),
        radius: spec.orbit.radius * unit * (0.75 + Math.random() * 0.5),
        turns: spec.orbit.turns * (0.85 + Math.random() * 0.3),
        rise: spec.orbit.rise * unit * (0.7 + Math.random() * 0.6),
        // Evenly spread when bursting (foxfire orbs form a ring), random otherwise.
        phase: index >= 0 ? (index / Math.max(1, burstSize)) * Math.PI * 2 : Math.random() * Math.PI * 2,
      };
    } else p.orbit = null;
  }
  function shockwave(at: THREE.Vector3, facing: THREE.Vector3 | null, amount: number) {
    const ring = rings.find((r) => !r.mesh.visible) ?? rings[0];
    ring.mesh.visible = true;
    ring.age = 0;
    ring.life = 0.65;
    ring.size = unit * (facing ? 0.3 : 0.75) * amount; // a roar ring is smaller than a ground slam
    ring.mesh.position.copy(at);
    if (facing) ring.mesh.lookAt(tmpDir.copy(at).add(facing));
    else ring.mesh.rotation.set(-Math.PI / 2, 0, 0);
    ring.mesh.position.y += facing ? 0 : unit * 0.01;
  }

  return {
    emit(fx, at, dir, { burst, delta = 0, amount = 1 }) {
      if (fx === "shockwave") {
        shockwave(at, dir.lengthSq() > 0 ? dir : null, amount);
        return;
      }
      const recipe = FX[fx];
      let count: number;
      if (burst) {
        count = Math.round(recipe.count * amount);
        burstSize = count;
      } else {
        const owed = (carry.get(fx) ?? 0) + recipe.rate * amount * delta;
        count = Math.floor(owed);
        carry.set(fx, owed - count);
      }
      for (let i = 0; i < count; i++) spawnOne(recipe.spawn, at, dir, burst ? i : -1);
    },

    update(delta) {
      let n = 0;
      for (const p of particles) {
        if (!p.alive) continue;
        p.age += delta;
        if (p.age >= p.life) {
          p.alive = false;
          continue;
        }
        const t = p.age / p.life;
        if (p.orbit) {
          const o = p.orbit;
          const a = o.phase + p.age * o.turns * Math.PI * 2;
          const r = o.radius * (0.6 + 0.4 * Math.min(1, t * 3));
          p.pos.set(o.center.x + Math.cos(a) * r, o.center.y + o.rise * t + Math.sin(p.age * 9 + o.phase) * unit * 0.015, o.center.z + Math.sin(a) * r);
        } else {
          p.vel.y -= p.gravity * delta;
          p.vel.multiplyScalar(Math.max(0, 1 - p.drag * delta));
          p.pos.addScaledVector(p.vel, delta);
          if (p.sway) p.pos.x += Math.cos(p.age * 3 + p.swayPhase) * p.sway * delta;
        }
        p.angle += p.spin * delta;

        // Fade in fast, fade out over the last 40% (eased, so it melts away instead of switching off).
        const tail = Math.min(1, (1 - t) / 0.4);
        const fade = Math.min(1, t / 0.08) * tail * tail * (3 - 2 * tail);
        // Colour shifts fastest at birth (a spark is hottest and cools quickest at first), size eases between its ends.
        const ct = 1 - (1 - t) * (1 - t);
        const st = t * t * (3 - 2 * t);
        positions[n * 3] = p.pos.x;
        positions[n * 3 + 1] = p.pos.y;
        positions[n * 3 + 2] = p.pos.z;
        tints[n * 3] = p.c0.r + (p.c1.r - p.c0.r) * ct;
        tints[n * 3 + 1] = p.c0.g + (p.c1.g - p.c0.g) * ct;
        tints[n * 3 + 2] = p.c0.b + (p.c1.b - p.c0.b) * ct;
        sizes[n] = p.size0 + (p.size1 - p.size0) * st;
        alphas[n] = p.alpha * fade;
        shapes[n] = p.shape;
        angles[n] = p.angle;
        n += 1;
      }
      if (n > 0 || liveCount > 0) {
        for (const name of ["position", "tint", "size", "alpha", "shape", "angle"]) geometry.getAttribute(name).needsUpdate = true;
      }
      liveCount = n;
      geometry.setDrawRange(0, n);

      for (const ring of rings) {
        if (!ring.mesh.visible) continue;
        ring.age += delta;
        const t = ring.age / ring.life;
        if (t >= 1) {
          ring.mesh.visible = false;
          continue;
        }
        const scale = ring.size * (0.15 + 1.25 * (1 - (1 - t) * (1 - t)));
        ring.mesh.scale.setScalar(scale);
        (ring.mesh.material as THREE.MeshBasicMaterial).opacity = 0.85 * (1 - t);
      }
    },

    resize(drawingBufferHeight, fieldOfView) {
      material.uniforms.pixelScale.value = drawingBufferHeight / (2 * Math.tan(THREE.MathUtils.degToRad(fieldOfView / 2)));
    },

    setUnit(value) {
      unit = value;
    },

    clear() {
      for (const p of particles) p.alive = false;
      for (const ring of rings) ring.mesh.visible = false;
      carry.clear();
      geometry.setDrawRange(0, 0);
    },

    dispose() {
      scene.remove(points);
      geometry.dispose();
      material.dispose();
      ringGeometry.dispose();
      for (const ring of rings) {
        scene.remove(ring.mesh);
        (ring.mesh.material as THREE.Material).dispose();
      }
    },
  };
}
