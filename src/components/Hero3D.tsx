"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import { SHARED_ANIMATION_FILES, heroGrowth, heroModel, type HeroGlow } from "@/data/heroes";
import { createDresser, type HeroCapabilities, type HeroDress } from "@/components/heroDressing";
import { createParticles } from "@/components/heroParticles";
import { buildCreatureClips } from "@/components/creatureClips";
import { buildHumanoidClips } from "@/components/humanoidClips";
import { FIDGET_MOVES, REACTION_MOVES, SLEEP_MOVE, creatureMoves } from "@/data/creatureMoves";
import { humanoidMoves } from "@/data/humanoidMoves";
import { DEFAULT_ANCHORS, REST_POSE, heroShowcase, resolveKeys, showPoseAt, type HeroShowcase } from "@/data/heroShowcase";
import { creatureSfx } from "@/lib/sfx";
import { breath as breathCurve, flicker, glowPulse, hopPose, organicWave, sighPose, springStep, volumeWidth } from "@/lib/animPrinciples";

/*
 * One 3D hero, drawn with plain three.js (no React renderer). Loaded only in the browser through HeroStage
 * (next/dynamic), so three.js never weighs down other pages.
 * - The model is fitted to the box automatically, whatever size it was made at. Each model file is loaded once per
 *   page and cloned for every view, so reopening a hero is instant.
 * - It plays an "idle" clip if it has one (or one from SHARED_ANIMATION_FILES); tapping plays a happy clip.
 * - Rigged creatures (dragons, phoenix, griffin, kitsune) get body clips built from src/data/creatureMoves.ts: they
 *   breathe, look around, fidget now and then (yawn, shake, stretch), and tapping one plays its showcase.
 * - `reaction` + `reactionKey` make it react (a happy hop, a sad sigh), e.g. to right and wrong answers in a lesson.
 * - `mood` "sleepy" curls it up asleep; "celebrate" plays its showcase once it appears.
 * - `level` sets how grown-up it looks (see heroGrowth). Its head follows the mouse / your finger.
 * - Changing `showKey` plays the hero's own performance (src/data/heroShowcase.ts), with firelight and sounds.
 * - Drag sideways to turn it; it drifts back to face you (heroes also sway a little; creatures keep still and let
 *   their own bodies move).
 * - `dress` (gear, wings/back, colours, hat / cape) is applied live, so changing it never reloads the model.
 * - Drawing stops while the box is off screen or the tab is hidden, is capped at 60 fps (120 Hz phones would
 *   otherwise draw twice as often for no visible gain), drops to 30 fps while nothing much happens, and everything
 *   is freed on unmount.
 */

type Status = "loading" | "ready" | "missing";
export type HeroReaction = "happy" | "sad";
export type HeroMood = "calm" | "sleepy" | "celebrate";

/** Clip names to look for (the packs name them differently). */
const IDLE_CLIPS = [/^idle_a$/i, /^flying_idle$/i, /_idle$/i, /^idle$/i, /idle/i];
/** Tap reactions, best first (KayKit: Jump_Full_Short / Interact, Quaternius: Hello / Dance / Jump / Yes). */
const HAPPY_CLIPS = [/cheer/i, /wave/i, /^hello$/i, /^yes$/i, /dance/i, /victory/i, /jump_full_short/i, /interact/i, /jump/i];
/** Sad reactions (KayKit: Hit_A, Quaternius: No). */
const SAD_CLIPS = [/^sad/i, /^no$/i, /hit_a/i, /hit/i];

/** The first clip matching the earliest pattern in the list. */
function pickClip(clips: THREE.AnimationClip[], patterns: RegExp[]): THREE.AnimationClip | undefined {
  for (const pattern of patterns) {
    const found = clips.find((clip) => pattern.test(clip.name));
    if (found) return found;
  }
  return undefined;
}
/** Camera field of view, and how much room to leave around the model. */
const FIELD_OF_VIEW = 30;
const FRAME_MARGIN = 1.32;
/** How far a drag turns the model (radians per pixel), and how quickly it drifts back. */
const DRAG_TURN = 0.012;
const RETURN_SPEED = 2.5;
/** A press that moves less than this many pixels is a tap. */
const TAP_SLOP = 6;
/** Gentle side-to-side turn when nobody is touching it. */
const IDLE_SWAY = 0.35;
/** Procedural cheer / droop duration (seconds) for models without a matching animation clip. */
const CREATURE_CHEER_SECONDS = 0.8; // room for the crouch before the hop and the settle after it
const CREATURE_DROOP_SECONDS = 1.1;
/** Wing-beat speed (radians per second) and size (fraction of the model's height) while a showcase flies. */
const FLUTTER_SPEED = 28;
const FLUTTER_SIZE = 0.025;
/** Ground-shake size (fraction of the model's height). */
const SHAKE_SIZE = 0.012;
/** Follow-through on leans (bows, rear-ups, banks): spring speed (Hz) and damping (1 = no overshoot). */
const LEAN_SPRING_HZ = 2.6;
const LEAN_SPRING_DAMPING = 0.6;
/** Glow during a showcase (times normal) and how quickly it ramps there and back (per second). */
const SHOW_GLOW_BOOST = 1.6;
const GLOW_RAMP = 4;
/** Firelight colour: hot (just lit) to cool (dying embers). Hot things go white-yellow, then orange, then red. */
const FIRE_HOT = new THREE.Color(0xffd27a);
const FIRE_COOL = new THREE.Color(0xff3a12);
/** Cross-fade between clips (s). */
const CLIP_FADE = 0.2;
/** Seconds between random fidgets (a random time in this range). */
const FIDGET_MIN_GAP = 10;
const FIDGET_MAX_GAP = 20;
/** How far the head turns toward the pointer (radians) and how quickly it follows. */
const LOOK_TURN = 0.5;
const LOOK_PITCH = 0.3;
const LOOK_SPEED = 5;
/** After a touch, the head keeps looking at that spot this long (s). */
const TOUCH_LOOK_SECONDS = 1.5;
/** A celebrating hero starts its show this long after it appears (s). */
const CELEBRATE_DELAY = 0.8;
/** Effects that light the hero up orange, and how fast that light fades (per second). */
const FIRE_FX = new Set(["fire", "fireball", "flameColumn"]);
const FIRELIGHT_FADE = 5;
/** Seconds after the last particle before the hero counts as calm (particles live up to ~3 s). */
const PARTICLE_SETTLE_SECONDS = 3;
/** Most 3D views alive at once per page (browsers allow only ~16 WebGL contexts); extra views show `fallback`. */
const MAX_LIVE_VIEWS = 4;
/** Boxes this short (or slow devices) draw at a lower pixel ratio: the detail can't be seen anyway. */
const SMALL_BOX = 160;
/** Shortest time between two drawn frames (ms): 60 fps while something happens, 30 fps while calm. */
const ACTIVE_FRAME_MS = 1000 / 60;
const CALM_FRAME_MS = 1000 / 30;
/** Display refresh jitter allowed for, so a 60 Hz screen still draws every frame while active. */
const FRAME_SLACK_MS = 3;

const draco = new DRACOLoader();
draco.setDecoderPath("/draco/");
const loader = new GLTFLoader();
loader.setDRACOLoader(draco); // the rigged creatures
loader.setMeshoptDecoder(MeshoptDecoder); // heroes, gear and clip packs (packed by scripts/optimize-models.mjs)

/** Each model file is fetched and parsed once per page; every view clones it. */
const modelCache = new Map<string, Promise<GLTF>>();
function loadModel(file: string): Promise<GLTF> {
  let model = modelCache.get(file);
  if (!model) {
    model = loader.loadAsync(file);
    model.catch(() => modelCache.delete(file)); // a failed download can be retried later
    modelCache.set(file, model);
  }
  return model;
}
/** Built body clips per hero (they only depend on its bone names and rest pose). */
const bodyClipCache = new Map<string, THREE.AnimationClip[]>();

/** The shared animation clips: the first pack (idles, hits) before showing, the rest in the background. */
let firstClips: Promise<THREE.AnimationClip[]> | null = null;
let otherClips: Promise<THREE.AnimationClip[]> | null = null;
function clipsFrom(file: string): Promise<THREE.AnimationClip[]> {
  return loadModel(file).then(
    (gltf) => gltf.animations,
    () => [],
  );
}
function loadSharedClips() {
  if (!firstClips || !otherClips) {
    const [first, ...others] = SHARED_ANIMATION_FILES;
    firstClips = first ? clipsFrom(first) : Promise.resolve([]);
    otherClips = Promise.all(others.map(clipsFrom)).then((lists) => lists.flat());
  }
  return { first: firstClips, others: otherClips };
}

let liveViews = 0;

/** Weaker devices (few cores or little memory) get a lighter pixel ratio. */
function isLowEndDevice(): boolean {
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  return (navigator.hardwareConcurrency ?? 8) <= 4 || (memory !== undefined && memory <= 4);
}

/** A soft round shadow under the hero (a gradient on a flat square). */
function makeShadow(width: number): THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const context = canvas.getContext("2d")!;
  const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(0,0,0,0.35)");
  gradient.addColorStop(1, "rgba(0,0,0,0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, 64, 64);
  const material = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(width, width), material);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.001;
  return shadow;
}

/**
 * A hero's glow (see HeroModel.glow): its own texture lights up a little, so flames and magic look alive.
 * Applied to the materials as they are now; heroDressing's tint copies them, glow included.
 */
function applyGlow(hero: THREE.Object3D, look: HeroGlow | undefined) {
  if (!look) return null;
  const materials: THREE.MeshStandardMaterial[] = [];
  const only = look.materials ? new RegExp(look.materials, "i") : null;
  hero.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const standard = material as THREE.MeshStandardMaterial;
      if (!standard.isMeshStandardMaterial) continue;
      if (only && !only.test(standard.name)) continue;
      standard.emissive = new THREE.Color(look.color);
      standard.emissiveMap = look.fromTexture ? standard.map : null;
      if (look.roughness !== undefined) standard.roughness = look.roughness;
      if (look.metalness !== undefined) standard.metalness = look.metalness;
      standard.needsUpdate = true;
      materials.push(standard);
    }
  });
  return { materials, strength: look.strength, pulse: look.pulse ?? 0 };
}

/** A view's own copy of a cached model: shared meshes and textures, its own skeleton and materials. */
function cloneModel(gltf: GLTF): THREE.Object3D {
  const hero = cloneSkinned(gltf.scene);
  hero.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map((material) => material.clone()) : mesh.material.clone();
  });
  return hero;
}

/**
 * Frees the GPU memory of everything in a scene. The cached model keeps its data in memory, so a later view simply
 * uploads it again.
 */
function disposeScene(scene: THREE.Object3D) {
  scene.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const material of materials) {
      if (!material) continue;
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}

export default function Hero3D({
  heroId,
  height = 280,
  cheerKey = 0,
  showKey = 0,
  reaction,
  reactionKey = 0,
  mood = "calm",
  level,
  interactive = true,
  dress,
  onCapabilities,
  fallback,
  className = "",
}: {
  heroId: string;
  /** Gear, back wings/packs, colour theme and parts (pieces of the look). */
  dress?: HeroDress;
  height?: number;
  /** Change this number to make the hero cheer (e.g. after buying or saving). */
  cheerKey?: number;
  /** Change this number to play the hero's showcase performance (e.g. right after buying it). */
  showKey?: number;
  /** How to react when `reactionKey` changes (e.g. to a right or wrong answer). */
  reaction?: HeroReaction;
  reactionKey?: number;
  /** "sleepy": curled up asleep. "celebrate": plays its showcase once it appears. */
  mood?: HeroMood;
  /** The learner's level: young pets are drawn a little smaller and grow (see heroGrowth). */
  level?: number;
  /** False for a small decorative buddy: no dragging, tapping or head-following. */
  interactive?: boolean;
  /** Reports which customization slots the loaded 3D rig supports. */
  onCapabilities?: (caps: HeroCapabilities) => void;
  /** Shown when the hero's model file isn't there (or too many 3D views are open). */
  fallback?: ReactNode;
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const cheerRef = useRef<() => void>(() => {});
  const showRef = useRef<() => void>(() => {});
  const reactRef = useRef<(how: HeroReaction) => void>(() => {});
  const showcaseRef = useRef<HeroShowcase | undefined>(undefined);
  showcaseRef.current = heroShowcase(heroId);
  /** Applies a dress to the loaded hero (a no-op until it has loaded). */
  const dressRef = useRef<(options: HeroDress) => void>(() => {});
  const dressValue = useRef(dress);
  dressValue.current = dress;
  const capabilitiesRef = useRef(onCapabilities);
  capabilitiesRef.current = onCapabilities;
  const reactionRef = useRef(reaction);
  reactionRef.current = reaction;
  const [status, setStatus] = useState<Status>("loading");
  const meta = heroModel(heroId);
  const heroMeta = useRef(meta);
  heroMeta.current = meta;
  const file = meta?.file;
  const isCreature = Boolean(meta?.creature);
  const isHover = Boolean(meta?.hover);
  const flyLift = meta?.flying ?? 0;
  const growth = heroGrowth(level);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || !file) {
      setStatus("missing");
      return;
    }
    if (liveViews >= MAX_LIVE_VIEWS) {
      setStatus("missing");
      return;
    }
    liveViews += 1;
    setStatus("loading");
    let cancelled = false;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const heroKey = heroMeta.current?.id ?? "";

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    const maxPixelRatio = height <= SMALL_BOX || isLowEndDevice() ? 1.5 : 2;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, maxPixelRatio));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.touchAction = "pan-y"; // vertical swipes still scroll the page
    renderer.domElement.className = "block h-full w-full";
    if (!interactive) renderer.domElement.style.pointerEvents = "none";
    box.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    // Warm key, cool fill, cool rim (colour stylists' rule): forms read rounder than under flat white light, and the
    // rim light outlines the silhouette so the hero stands off the background.
    scene.add(new THREE.HemisphereLight(0xe6efff, 0x9a8f86, 2.3));
    const sun = new THREE.DirectionalLight(0xfff0db, 2.3);
    sun.position.set(3, 5, 4);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0xbfd9ff, 1.4);
    rim.position.set(-3, 3, -4);
    scene.add(rim);
    // Always in the scene (lights added later would make every material recompile): dark until fire flares.
    const fireLight = new THREE.PointLight(0xff7a2a, 0, 0, 2);
    scene.add(fireLight);
    const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.01, 200);
    const particles = createParticles(scene);
    const drawingSize = new THREE.Vector2();

    const clock = new THREE.Clock();
    let mixer: THREE.AnimationMixer | null = null;
    /** The looping clip it falls back to (idle, or sleep when sleepy). */
    let baseAction: THREE.AnimationAction | null = null;
    /** A one-off clip playing on top (a reaction, a fidget, a tap cheer). */
    let onceAction: THREE.AnimationAction | null = null;
    let happyClip: THREE.AnimationClip | undefined;
    let model: THREE.Object3D | null = null;
    let hero: THREE.Object3D | null = null;
    let shadow: ReturnType<typeof makeShadow> | null = null;
    let headBone: THREE.Object3D | null = null;
    /**
     * The head's pose before the pointer turn was added. The mixer only rewrites a bone when its animated value
     * changes, so without putting this back first the turn would pile up frame after frame and spin the head round.
     */
    const headBeforeLook = new THREE.Quaternion();
    let headLooked = false;
    let dresser: ReturnType<typeof createDresser> | null = null;
    let glow: { materials: THREE.MeshStandardMaterial[]; strength: number; pulse: number } | null = null;
    let modelSize: THREE.Vector3 | null = null;
    let elapsed = 0;
    let creatureCheer = 0;
    let creatureDroop = 0;
    let allClips: THREE.AnimationClip[] = [];
    let fidgetClips: THREE.AnimationClip[] = [];
    let nextFidgetAt = 0;
    let fireGlow = 0;
    /** Showcase glow boost, eased toward its target so the glow swells instead of jumping. */
    let glowBoost = 1;
    /** Body lean that chases the pose with a spring (follow through: lags, overshoots a little, settles). */
    const leanX = { x: 0, v: 0 };
    const leanZ = { x: 0, v: 0 };
    let lastEmitAt = -Infinity;
    let lastDrawAt = -Infinity;
    const isSleepy = mood === "sleepy";
    let celebrateAt = mood === "celebrate" ? CELEBRATE_DELAY : -1;

    // Showcase state: time into the show (< 0 = not playing), its eased key frames, and the clip playing now.
    let show: HeroShowcase | undefined;
    let showFrames: ReturnType<typeof resolveKeys> = [];
    let showTime = -1;
    let showPending = false;
    let showSound = false;
    let showAction: THREE.AnimationAction | null = null;
    let cameraZoom = 1;
    const pose = { ...REST_POSE };
    const anchorPoint = new THREE.Vector3();
    const anchorDir = new THREE.Vector3();
    const anchorTurn = new THREE.Quaternion();
    const anchorOffset = new THREE.Vector3();
    /** Anchors pinned to a bone ({ bone, at }): the rest offset from the bone, and the bone's rest turn (inverted). */
    const pinnedAnchors = new Map<string, { bone: THREE.Object3D; offset: THREE.Vector3; restInverse: THREE.Quaternion }>();
    /** Bones found by name for string anchors (looked up once, not every frame). */
    const anchorBones = new Map<string, THREE.Object3D | null>();

    // Head-following state (plain numbers and reused objects: no allocations in the frame loop).
    let lookYawTarget = 0;
    let lookPitchTarget = 0;
    let lookYaw = 0;
    let lookPitch = 0;
    let touchLookUntil = -1;
    const lookEuler = new THREE.Euler(0, 0, 0, "YXZ");
    const lookTurn = new THREE.Quaternion();
    const parentTurn = new THREE.Quaternion();

    // Dragging state.
    let dragging = false;
    let dragStartX = 0;
    let lastX = 0;
    let turn = 0;

    function fitCamera() {
      if (!modelSize) return;
      const fitHeight = Math.max(modelSize.y, modelSize.x / Math.max(0.5, camera.aspect)) * FRAME_MARGIN;
      const distance = (fitHeight / 2 / Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2))) * cameraZoom;
      // Zoomed out for a flight: look a little higher, where the hero is flying.
      const lookY = modelSize.y * (0.5 + (cameraZoom - 1) * 0.5);
      camera.position.set(0, lookY + modelSize.y * 0.05, distance + modelSize.z / 2);
      camera.lookAt(0, lookY, 0);
      // Keep the whole model (and a flight's zoomed-out view) inside the drawing range, whatever units it uses.
      const reach = distance + Math.max(modelSize.x, modelSize.y, modelSize.z) * 4;
      if (camera.far < reach || camera.near > reach / 2000) {
        camera.far = reach;
        camera.near = reach / 2000;
        camera.updateProjectionMatrix();
      }
    }

    function resize() {
      const width = box!.clientWidth || 1;
      const boxHeight = box!.clientHeight || 1;
      renderer.setSize(width, boxHeight, false);
      camera.aspect = width / boxHeight;
      camera.updateProjectionMatrix();
      renderer.getDrawingBufferSize(drawingSize);
      particles.resize(drawingSize.y, FIELD_OF_VIEW);
      fitCamera();
    }

    /** Records where each bone-pinned anchor sits on its bone, while the model is still in its rest pose. */
    function pinAnchors(target: THREE.Object3D, pivot: THREE.Object3D, size: THREE.Vector3) {
      pivot.updateMatrixWorld(true);
      for (const [name, anchor] of Object.entries(showcaseRef.current?.anchors ?? {})) {
        if (typeof anchor === "string" || Array.isArray(anchor)) continue;
        const bone = target.getObjectByName(anchor.bone);
        if (!bone) continue;
        const point = pivot.localToWorld(new THREE.Vector3(anchor.at[0] * size.x, anchor.at[1] * size.y, anchor.at[2] * size.z));
        const offset = point.sub(bone.getWorldPosition(new THREE.Vector3()));
        pinnedAnchors.set(name, { bone, offset, restInverse: bone.getWorldQuaternion(new THREE.Quaternion()).invert() });
      }
    }

    /**
     * World position of a showcase anchor: a bone, a point pinned to a bone, or a point in the model's box that moves
     * with it. Returns true when the point follows a bone; `anchorTurn` then holds how far that bone has turned.
     */
    function anchorAt(name: string, out: THREE.Vector3): boolean {
      if (!model || !modelSize) {
        out.set(0, 0, 0);
        return false;
      }
      if (name === "feet") {
        out.set(model.position.x, 0, model.position.z); // always on the floor
        return false;
      }
      const pinned = pinnedAnchors.get(name);
      if (pinned) {
        pinned.bone.getWorldQuaternion(anchorTurn).multiply(pinned.restInverse);
        anchorOffset.copy(pinned.offset).multiplyScalar(model.scale.x).applyQuaternion(anchorTurn);
        pinned.bone.getWorldPosition(out).add(anchorOffset);
        return true;
      }
      const anchor = show?.anchors?.[name] ?? DEFAULT_ANCHORS[name] ?? DEFAULT_ANCHORS.center;
      if (typeof anchor === "string") {
        if (!anchorBones.has(anchor)) anchorBones.set(anchor, model.getObjectByName(anchor) ?? null);
        const bone = anchorBones.get(anchor);
        if (bone) {
          bone.getWorldPosition(out);
          return false;
        }
        return anchorAt("center", out);
      }
      const at = Array.isArray(anchor) ? anchor : anchor.at; // a pinned anchor whose bone is missing stays in the box
      model.localToWorld(out.set(at[0] * modelSize.x, at[1] * modelSize.y, at[2] * modelSize.z));
      return false;
    }

    /** Plays a clip once over the looping one, then eases back to it. */
    function playOnce(clip: THREE.AnimationClip) {
      if (!mixer) return;
      const action = mixer.clipAction(clip);
      const previous = onceAction ?? baseAction;
      action.reset().setLoop(THREE.LoopOnce, 1).setEffectiveWeight(1);
      action.clampWhenFinished = true;
      action.play();
      if (previous && previous !== action) previous.crossFadeTo(action, CLIP_FADE, false);
      onceAction = action;
    }

    function backToBase(from: THREE.AnimationAction, fade: number) {
      if (!baseAction || from === baseAction) return;
      baseAction.reset().setEffectiveWeight(1).play();
      from.crossFadeTo(baseAction, fade, false);
    }

    /** Starts the hero's showcase (or waits for the model to load first). `withSound` only for a tap or a buy. */
    function startShow(withSound = true) {
      show = showcaseRef.current;
      if (!show || reduceMotion) return;
      showSound = withSound;
      if (!model) {
        showPending = true;
        return;
      }
      showPending = false;
      particles.clear();
      creatureCheer = 0;
      creatureDroop = 0;
      showFrames = resolveKeys(show);
      showTime = 0;
      runShow(-1e-6, 0, 0);
    }

    /** Clips, particles, light and sounds that fall between two moments of the show. */
    function runShow(from: number, to: number, delta: number) {
      if (!show || !model) return;
      for (const step of show.clips ?? []) {
        if (!(from < step.from && step.from <= to) || !mixer) continue;
        const clip = pickClip(allClips, [step.clip]);
        if (!clip) continue;
        const action = mixer.clipAction(clip);
        const previous = showAction ?? onceAction ?? baseAction;
        action.reset().setEffectiveWeight(1);
        if (step.loop) {
          // A cycle (wing beats, a trot) keeps its own speed and repeats until the next step.
          action.setLoop(THREE.LoopRepeat, Infinity);
          action.timeScale = 1;
        } else {
          action.setLoop(THREE.LoopOnce, 1);
          action.clampWhenFinished = true;
          action.timeScale = clip.duration / Math.max(0.1, step.to - step.from);
        }
        action.play();
        if (previous && previous !== action) previous.crossFadeTo(action, CLIP_FADE, false);
        if (baseAction && baseAction !== previous && baseAction !== action) baseAction.fadeOut(CLIP_FADE);
        onceAction = null;
        showAction = action;
      }
      for (const burst of show.bursts) {
        const from_ = burst.from ?? "center";
        const starts = from < burst.at && burst.at <= to;
        if (burst.for === undefined) {
          if (!starts) continue;
        } else if (to < burst.at || from > burst.at + burst.for) continue;
        const followsBone = anchorAt(from_, anchorPoint);
        if (burst.fx === "shockwave" && from_ === "feet" && !burst.dir) anchorDir.set(0, 0, 0);
        else {
          if (burst.dir) anchorDir.set(...burst.dir);
          else anchorDir.set(0, 0, 1);
          // A bone's turn already includes the whole model's turn (it was measured with the model facing forward).
          if (followsBone) anchorDir.applyQuaternion(anchorTurn).normalize();
          else anchorDir.transformDirection(model.matrixWorld);
        }
        const window_ = burst.for === undefined ? 0 : Math.min(to, burst.at + burst.for) - Math.max(from, burst.at);
        particles.emit(burst.fx, anchorPoint, anchorDir, {
          burst: burst.for === undefined,
          delta: Math.max(0, window_ || delta),
          amount: burst.amount,
        });
        lastEmitAt = elapsed;
        if (FIRE_FX.has(burst.fx)) {
          fireLight.position.copy(anchorPoint);
          fireGlow = 1;
        }
        if (starts && showSound) {
          const sound = burst.fx === "shockwave" && from_ !== "feet" ? "roar" : burst.fx;
          creatureSfx[sound]?.();
        }
      }
    }

    function endShow() {
      showTime = -1;
      if (showAction) backToBase(showAction, 0.3);
      showAction = null;
    }

    /** A right or wrong answer: its own Happy / Sad move, a matching clip, or a little hop / droop. */
    function react(how: HeroReaction) {
      if (showTime >= 0 || reduceMotion) return;
      const named = pickClip(allClips, [new RegExp(`^${REACTION_MOVES[how]}$`)]);
      const clip = named ?? (how === "happy" ? happyClip : pickClip(allClips, SAD_CLIPS));
      if (clip && clip !== baseAction?.getClip()) {
        playOnce(clip);
        return;
      }
      if (how === "happy") creatureCheer = 1;
      else creatureDroop = 1;
    }

    /** Turns the head toward the pointer, on top of whatever the animation is doing. */
    function followPointer(delta: number) {
      if (!headBone?.parent || !interactive) return;
      const looking = showTime < 0 && !isSleepy && !dragging;
      const touchDone = touchLookUntil >= 0 && elapsed > touchLookUntil;
      if (touchDone) {
        touchLookUntil = -1;
        lookYawTarget = 0;
        lookPitchTarget = 0;
      }
      const follow = Math.min(1, delta * LOOK_SPEED);
      lookYaw += ((looking ? lookYawTarget : 0) - lookYaw) * follow;
      lookPitch += ((looking ? lookPitchTarget : 0) - lookPitch) * follow;
      if (Math.abs(lookYaw) + Math.abs(lookPitch) < 1e-3) return;
      headBeforeLook.copy(headBone.quaternion);
      headLooked = true;
      // Screen-space turn (the camera looks straight at the hero): yaw about world up, pitch about world sideways.
      headBone.parent.updateWorldMatrix(true, false);
      headBone.parent.getWorldQuaternion(parentTurn);
      lookEuler.set(lookPitch, lookYaw, 0);
      lookTurn.setFromEuler(lookEuler);
      // local = parent⁻¹ · turn · parent · local
      headBone.quaternion.premultiply(parentTurn).premultiply(lookTurn).premultiply(parentTurn.invert());
    }

    /** Nothing much is moving: draw at the calm frame rate. */
    function isCalm(): boolean {
      return showTime < 0 && !dragging && creatureCheer === 0 && creatureDroop === 0 && fireGlow < 0.01 && elapsed - lastEmitAt > PARTICLE_SETTLE_SECONDS &&
        Math.abs(leanX.v) + Math.abs(leanZ.v) + Math.abs(leanX.x) + Math.abs(leanZ.x) < 1e-3 && Math.abs(glowBoost - 1) < 0.01;
    }

    function frame(now: number) {
      // Skipped frames don't touch the clock, so the next drawn frame catches up smoothly.
      if (now - lastDrawAt < (isCalm() ? CALM_FRAME_MS : ACTIVE_FRAME_MS) - FRAME_SLACK_MS) return;
      lastDrawAt = now;
      const delta = Math.min(clock.getDelta(), 0.1);
      elapsed += delta;
      if (headLooked && headBone) {
        headBone.quaternion.copy(headBeforeLook); // undo last frame's pointer turn before animating
        headLooked = false;
      }
      mixer?.update(delta);
      followPointer(delta);
      dresser?.update(delta);
      const showFrom = showTime;
      if (showTime >= 0) {
        showTime += delta;
        showPoseAt(showFrames, showTime, pose);
      } else Object.assign(pose, REST_POSE);
      if (celebrateAt >= 0 && elapsed >= celebrateAt && model) {
        celebrateAt = -1;
        startShow(false); // no sound: the page just opened, nobody tapped
      }
      if (model && modelSize) {
        const h = modelSize.y;
        if (!dragging) {
          // Creatures don't sway as one solid block: their own body clips keep them alive.
          const target = reduceMotion || isCreature ? 0 : organicWave(elapsed * 0.6) * IDLE_SWAY;
          turn += (target - turn) * Math.min(1, delta * RETURN_SPEED);
        }
        let hopY = 0;
        let squash = 1;
        if (creatureCheer > 0) {
          creatureCheer = Math.max(0, creatureCheer - delta / CREATURE_CHEER_SECONDS);
          // Crouch, spring up, hang, fall, squash on landing and settle (see hopPose).
          const hop = hopPose(1 - creatureCheer);
          hopY = hop.y * h * 0.18;
          squash = hop.sy;
        }
        let droopTilt = 0;
        if (creatureDroop > 0) {
          creatureDroop = Math.max(0, creatureDroop - delta / CREATURE_DROOP_SECONDS);
          const sigh = sighPose(1 - creatureDroop); // a breath in, then a slow sink and bow
          squash *= sigh.sy;
          droopTilt = sigh.tilt * 0.12;
        }

        // Idle life for static models: flyers hover, the rest breathe.
        let idleY = 0;
        let idleTilt = 0;
        let breath = 1;
        if (!baseAction && !reduceMotion) {
          if (isHover) {
            idleY = (Math.sin(elapsed * 2.1) * 0.5 + 0.5) * h * 0.045;
            idleTilt = Math.sin(elapsed * 2.1 - 0.9) * 0.04; // the tilt trails the bob (overlapping action)
          } else breath = 1 + breathCurve(elapsed, isSleepy ? 0.2 : 0.4) * 0.022; // quick in, slow out
        }

        // Random fidgets while calm and awake.
        if (fidgetClips.length > 0 && !isSleepy && !reduceMotion && showTime < 0 && !onceAction && elapsed >= nextFidgetAt) {
          playOnce(fidgetClips[Math.floor(Math.random() * fidgetClips.length)]);
          nextFidgetAt = elapsed + FIDGET_MIN_GAP + Math.random() * (FIDGET_MAX_GAP - FIDGET_MIN_GAP);
        }

        // The showcase pose (all rest values when no show is playing).
        const shake = pose.shake * h * SHAKE_SIZE;
        const flutterY = pose.flutter * Math.sin(elapsed * FLUTTER_SPEED) * h * FLUTTER_SIZE;
        const size = pose.s * growth;
        if (reduceMotion) {
          leanX.x = pose.rx;
          leanZ.x = pose.rz;
        } else {
          springStep(leanX, pose.rx, delta, LEAN_SPRING_HZ, LEAN_SPRING_DAMPING);
          springStep(leanZ, pose.rz, delta, LEAN_SPRING_HZ, LEAN_SPRING_DAMPING);
        }
        model.rotation.set(idleTilt + droopTilt + leanX.x, turn + pose.ry, leanZ.x);
        model.position.set(
          pose.x * modelSize.x + (shake ? (Math.random() - 0.5) * shake : 0),
          hopY + idleY + pose.y * h + flutterY + (isSleepy ? 0 : flyLift * h), // a flyer stays in the air, no landing
          pose.z * modelSize.z + (shake ? (Math.random() - 0.5) * shake : 0),
        );
        // Squash and stretch keep the volume: taller is thinner, shorter is wider.
        const stretch = pose.sy * breath * squash;
        const width = size * volumeWidth(stretch);
        model.scale.set(width, size * stretch, width);

        // The shadow stays on the floor under the hero, smaller and fainter the higher it flies.
        if (shadow) {
          const lift = Math.max(0, model.position.y) / h;
          const shrink = 1 / (1 + lift * 1.2);
          shadow.position.x = model.position.x;
          shadow.position.z = model.position.z;
          shadow.scale.setScalar(shrink * Math.max(0.05, size));
          shadow.material.opacity = 1 / (1 + lift * 2);
        }
        if (glow) {
          const levelBoost = 0.8 + growth * 0.2;
          glowBoost += ((showTime >= 0 ? SHOW_GLOW_BOOST : 1) - glowBoost) * Math.min(1, delta * GLOW_RAMP);
          // Breathes (quicker swell than fade) instead of an even sine; -1..1 like before.
          const pulse = reduceMotion ? 0 : glowPulse(elapsed, 0.38) * 2 - 1;
          const level_ = glow.strength * levelBoost * (1 + glow.pulse * pulse) * glowBoost;
          for (const material of glow.materials) material.emissiveIntensity = level_;
        }
        if (fireGlow > 0.001) {
          fireGlow *= Math.exp(-delta * FIRELIGHT_FADE);
          fireLight.intensity = fireGlow * 4 * h * h * flicker(elapsed); // wavers like a flame
          fireLight.color.copy(FIRE_COOL).lerp(FIRE_HOT, fireGlow); // cools from yellow-white to red as it dies
          fireLight.distance = h * 3;
        } else fireLight.intensity = 0;
        if (Math.abs(pose.zoom - cameraZoom) > 1e-4) {
          cameraZoom = pose.zoom;
          fitCamera();
        }

        if (showTime >= 0) {
          model.updateMatrixWorld(true);
          runShow(showFrom, showTime, delta);
          if (show && showTime >= show.seconds) endShow();
        }
      }
      particles.update(delta);
      renderer.render(scene, camera);
    }

    // Draw only while visible.
    let onScreen = true;
    function updateLoop() {
      const shouldRun = onScreen && !document.hidden;
      renderer.setAnimationLoop(shouldRun ? frame : null);
      if (shouldRun) clock.getDelta(); // don't jump ahead after a pause
    }
    const visibility = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      updateLoop();
    });
    visibility.observe(box);
    document.addEventListener("visibilitychange", updateLoop);
    const sizeWatcher = new ResizeObserver(resize);
    sizeWatcher.observe(box);
    resize();

    showRef.current = () => startShow(true);
    reactRef.current = react;
    cheerRef.current = () => {
      if (showTime >= 0) return; // let the show finish
      if (happyClip && baseAction) {
        playOnce(happyClip);
        return;
      }
      if (reduceMotion) return;
      // Creatures without a happy clip (dragons, phoenix, griffin, ...) play their own showcase instead.
      if (showcaseRef.current) {
        startShow(true);
        return;
      }
      creatureCheer = 1;
    };

    /** Where the pointer is over the box, as head turns (-1..1 of the look range). */
    function aimAt(event: PointerEvent) {
      const rect = canvas.getBoundingClientRect();
      const x = ((event.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const y = ((event.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
      lookYawTarget = THREE.MathUtils.clamp(x, -1, 1) * LOOK_TURN;
      lookPitchTarget = THREE.MathUtils.clamp(y, -1, 1) * LOOK_PITCH;
    }
    function onPointerDown(event: PointerEvent) {
      dragging = true;
      dragStartX = lastX = event.clientX;
      renderer.domElement.setPointerCapture(event.pointerId);
      if (event.pointerType !== "mouse") {
        aimAt(event);
        touchLookUntil = elapsed + TOUCH_LOOK_SECONDS;
      }
    }
    function onPointerMove(event: PointerEvent) {
      if (!dragging) {
        if (event.pointerType === "mouse") aimAt(event);
        return;
      }
      turn += (event.clientX - lastX) * DRAG_TURN;
      lastX = event.clientX;
    }
    function onPointerUp(event: PointerEvent) {
      if (!dragging) return;
      dragging = false;
      if (Math.abs(event.clientX - dragStartX) < TAP_SLOP) cheerRef.current();
    }
    function onPointerLeave() {
      if (touchLookUntil >= 0) return;
      lookYawTarget = 0;
      lookPitchTarget = 0;
    }
    const canvas = renderer.domElement;
    if (interactive) {
      canvas.addEventListener("pointerdown", onPointerDown);
      canvas.addEventListener("pointermove", onPointerMove);
      canvas.addEventListener("pointerup", onPointerUp);
      canvas.addEventListener("pointercancel", onPointerUp);
      canvas.addEventListener("pointerleave", onPointerLeave);
    }

    const shared = isCreature ? null : loadSharedClips();
    Promise.all([loadModel(file), shared ? shared.first : Promise.resolve([])])
      .then(([gltf, firstShared]) => {
        if (cancelled) return;
        hero = cloneModel(gltf);
        // Built (or taken from the cache) while the bones are still in their rest pose.
        let bodyClips = bodyClipCache.get(heroKey);
        if (!bodyClips) {
          bodyClips = isCreature
            ? buildCreatureClips(hero, creatureMoves(heroKey))
            : buildHumanoidClips(hero, humanoidMoves(heroKey), pickClip(firstShared, IDLE_CLIPS));
          bodyClipCache.set(heroKey, bodyClips);
        }
        dresser = createDresser(hero, loader);
        capabilitiesRef.current?.(dresser.capabilities);
        dressRef.current = (options) => dresser?.dress(options);
        if (dressValue.current) dresser.dress(dressValue.current);
        glow = applyGlow(hero, heroMeta.current?.glow);
        // Fit (before async gear attaches, so a long staff doesn't shrink the hero): feet on the floor, centred.
        // A skinned mesh is measured through its bones, so pose them first: a fresh clone's bone matrices are still
        // unset, and a rig with a scaled armature (the fox and T-rex are exported at 100x) would measure 100x too big.
        hero.updateMatrixWorld(true);
        hero.traverse((node) => (node as THREE.SkinnedMesh).skeleton?.update());
        const bounds = new THREE.Box3().setFromObject(hero);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        hero.position.set(-center.x, -bounds.min.y, -center.z);
        const pivot = new THREE.Group();
        pivot.rotation.order = "YXZ"; // turn first, then pitch: a showcase "rear back" tips the hero's own head back
        pivot.add(hero);
        model = pivot;
        modelSize = size;
        particles.setUnit(size.y);
        scene.add(pivot);
        shadow = makeShadow(Math.max(size.x, size.z) * 1.45);
        scene.add(shadow);
        pinAnchors(hero, pivot, size);
        headBone = hero.getObjectByName("head") ?? hero.getObjectByName("Head") ?? null;
        fitCamera();

        // The built body clips come first, so their "Idle" wins over the model's own stiffer one.
        allClips = [...bodyClips, ...(gltf.animations.length > 0 ? gltf.animations : firstShared)];
        if (allClips.length > 0) {
          mixer = new THREE.AnimationMixer(hero);
          const sleepClip = isSleepy ? pickClip(allClips, [new RegExp(`^${SLEEP_MOVE}$`)]) : undefined;
          const idleClip = sleepClip ?? pickClip(allClips, IDLE_CLIPS) ?? allClips[0];
          baseAction = mixer.clipAction(idleClip).play();
          if (isSleepy && !sleepClip) baseAction.timeScale = 0.4; // no sleep move: a slow, drowsy idle
          happyClip = pickClip(allClips, HAPPY_CLIPS);
          if (happyClip === idleClip) happyClip = undefined;
          // A flyer (the phoenix) just floats: no yawns or shakes interrupting its hover.
          fidgetClips = flyLift
            ? []
            : FIDGET_MOVES.map((name) => bodyClips.find((clip) => clip.name === name)).filter(
                (clip): clip is THREE.AnimationClip => Boolean(clip),
              );
          nextFidgetAt = FIDGET_MIN_GAP * 0.5 + Math.random() * FIDGET_MIN_GAP;
          mixer.addEventListener("finished", (event) => {
            if (event.action !== onceAction || showTime >= 0) return;
            onceAction = null;
            backToBase(event.action, 0.3);
          });
        }
        // The other shared clip packs (jumps for the tap cheer) arrive in the background.
        shared?.others.then((more) => {
          if (cancelled || more.length === 0) return;
          allClips = [...allClips, ...more];
          happyClip = pickClip(allClips, HAPPY_CLIPS);
          if (happyClip === baseAction?.getClip()) happyClip = undefined;
        });
        setStatus("ready");
        updateLoop();
        if (showPending) startShow(showSound);
      })
      .catch(() => {
        if (!cancelled) setStatus("missing");
      });

    return () => {
      cancelled = true;
      liveViews -= 1;
      renderer.setAnimationLoop(null);
      visibility.disconnect();
      sizeWatcher.disconnect();
      document.removeEventListener("visibilitychange", updateLoop);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("pointerleave", onPointerLeave);
      mixer?.stopAllAction();
      if (hero) mixer?.uncacheRoot(hero);
      particles.dispose();
      showRef.current = () => {};
      reactRef.current = () => {};
      dressRef.current = () => {};
      // Gear that isn't held right now isn't in the scene: free it too.
      dresser?.gearModels().then((models) => models.forEach((gear) => gear && disposeScene(gear)));
      disposeScene(scene);
      renderer.dispose();
      renderer.forceContextLoss(); // give the WebGL context back now, not whenever the browser collects it
      canvas.remove();
    };
    // mood, interactive, height and growth (the learner's level) change how the view is built: rebuild it.
  }, [file, isCreature, isHover, flyLift, mood, interactive, height, growth]);

  useEffect(() => {
    if (cheerKey > 0) cheerRef.current();
  }, [cheerKey]);

  useEffect(() => {
    if (showKey > 0) showRef.current();
  }, [showKey]);

  useEffect(() => {
    if (reactionKey > 0 && reactionRef.current) reactRef.current(reactionRef.current);
  }, [reactionKey]);

  // Re-dress when a piece changes (compared by value, so a new object with the same pieces does nothing).
  const dressKey = dress
    ? `${dress.gearRight}|${dress.gearLeft}|${dress.back ?? "back_none"}|${dress.tint}|${dress.headgear}|${dress.cape}`
    : "";
  useEffect(() => {
    if (dressValue.current) dressRef.current(dressValue.current);
  }, [dressKey]);

  return (
    <div className={`relative w-full ${className}`} style={{ height }}>
      <div
        ref={boxRef}
        role="img"
        aria-label={`${heroModel(heroId)?.emoji ?? ""} 3D hero.${interactive ? " Drag to turn, tap to cheer." : ""}`}
        className={`absolute inset-0 transition-opacity duration-500 ${status === "ready" ? "opacity-100" : "opacity-0"}`}
      />
      {status === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`${height <= SMALL_BOX ? "text-2xl" : "text-5xl"} anim-avatar-spin`} aria-hidden>
            {heroModel(heroId)?.emoji ?? "✨"}
          </span>
        </div>
      )}
      {status === "missing" && <div className="absolute inset-0 flex items-center justify-center">{fallback}</div>}
    </div>
  );
}
