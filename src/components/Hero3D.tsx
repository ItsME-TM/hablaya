"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { SHARED_ANIMATION_FILES, heroModel, type HeroGlow } from "@/data/heroes";
import { createDresser, type HeroCapabilities, type HeroDress } from "@/components/heroDressing";
import { createParticles } from "@/components/heroParticles";
import { buildCreatureClips } from "@/components/creatureClips";
import { creatureMoves } from "@/data/creatureMoves";
import { DEFAULT_ANCHORS, REST_POSE, heroShowcase, resolveKeys, showPoseAt, type HeroShowcase } from "@/data/heroShowcase";

/*
 * One 3D hero, drawn with plain three.js (no React renderer). Loaded only in the browser through HeroStage
 * (next/dynamic), so three.js never weighs down other pages.
 * - The model is fitted to the box automatically, whatever size it was made at.
 * - It plays an "idle" clip if it has one (or one from SHARED_ANIMATION_FILES); tapping plays a happy clip.
 * - Rigged creatures (dragons, phoenix, griffin, kitsune) get body clips built from src/data/creatureMoves.ts: they
 *   breathe and look around, and tapping one plays its showcase, e.g. the dragon stands up, breathes fire, sits down.
 * - Static creatures breathe or gently hover; tapping one plays its showcase (below).
 * - Changing `showKey` plays the hero's own "It's yours!" performance (src/data/heroShowcase.ts): a dragon takes
 *   flight and breathes fire, a phoenix is reborn in flames, a skeleton falls apart and rebuilds itself...
 * - Drag sideways to turn it; it drifts back to face you (heroes also sway a little; creatures keep still and let
 *   their own bodies move).
 * - `dress` (gear, wings/back, colours, hat / cape) is applied live, so changing it never reloads the model.
 * - Drawing stops while the box is off screen or the tab is hidden, and everything is freed on unmount.
 */

type Status = "loading" | "ready" | "missing";

/** Clip names to look for (the packs name them differently). */
const IDLE_CLIPS = [/^idle_a$/i, /^flying_idle$/i, /_idle$/i, /^idle$/i, /idle/i];
/** Tap reactions, best first (KayKit: Jump_Full_Short / Interact, Quaternius: Hello / Dance / Jump / Yes). */
const HAPPY_CLIPS = [/cheer/i, /wave/i, /^hello$/i, /^yes$/i, /dance/i, /victory/i, /jump_full_short/i, /interact/i, /jump/i];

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
/** Procedural cheer duration (seconds) for models without a happy animation clip. */
const CREATURE_CHEER_SECONDS = 0.65;
/** Wing-beat speed (radians per second) and size (fraction of the model's height) while a showcase flies. */
const FLUTTER_SPEED = 28;
const FLUTTER_SIZE = 0.025;
/** Ground-shake size (fraction of the model's height). */
const SHAKE_SIZE = 0.012;
/** Cross-fade between showcase clips (s). */
const CLIP_FADE = 0.2;

const draco = new DRACOLoader();
draco.setDecoderPath("/draco/");
const loader = new GLTFLoader();
loader.setDRACOLoader(draco);
let sharedClips: Promise<THREE.AnimationClip[]> | null = null;

/** The shared animation clips, loaded once per page (a missing file adds nothing). */
function loadSharedClips(): Promise<THREE.AnimationClip[]> {
  if (!sharedClips) {
    sharedClips = Promise.all(
      SHARED_ANIMATION_FILES.map((file) =>
        loader.loadAsync(file).then(
          (gltf) => gltf.animations,
          () => [],
        ),
      ),
    ).then((lists) => lists.flat());
  }
  return sharedClips;
}

/** A soft round shadow under the hero (a gradient on a flat square). */
function makeShadow(width: number): THREE.Mesh {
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
  hero.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const standard = material as THREE.MeshStandardMaterial;
      if (!standard.isMeshStandardMaterial) continue;
      if (look.materials && !new RegExp(look.materials, "i").test(standard.name)) continue;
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

/** Frees the GPU memory of everything in a scene. */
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
  /** Reports which customization slots the loaded 3D rig supports. */
  onCapabilities?: (caps: HeroCapabilities) => void;
  /** Shown when the hero's model file isn't there. */
  fallback?: ReactNode;
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const cheerRef = useRef<() => void>(() => {});
  const showRef = useRef<() => void>(() => {});
  const showcaseRef = useRef<HeroShowcase | undefined>(undefined);
  showcaseRef.current = heroShowcase(heroId);
  /** Applies a dress to the loaded hero (a no-op until it has loaded). */
  const dressRef = useRef<(options: HeroDress) => void>(() => {});
  const dressValue = useRef(dress);
  dressValue.current = dress;
  const capabilitiesRef = useRef(onCapabilities);
  capabilitiesRef.current = onCapabilities;
  const [status, setStatus] = useState<Status>("loading");
  const meta = heroModel(heroId);
  const heroMeta = useRef(meta);
  heroMeta.current = meta;
  const file = meta?.file;
  const isCreature = Boolean(meta?.creature);
  const isHover = Boolean(meta?.hover);

  useEffect(() => {
    const box = boxRef.current;
    if (!box || !file) {
      setStatus("missing");
      return;
    }
    setStatus("loading");
    let cancelled = false;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.touchAction = "pan-y"; // vertical swipes still scroll the page
    renderer.domElement.className = "block h-full w-full";
    box.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x8a94a8, 2.4));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(3, 5, 4);
    scene.add(sun);
    const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.01, 200);
    const particles = createParticles(scene);
    const drawingSize = new THREE.Vector2();

    const clock = new THREE.Clock();
    let mixer: THREE.AnimationMixer | null = null;
    let idleAction: THREE.AnimationAction | null = null;
    let happyAction: THREE.AnimationAction | null = null;
    let model: THREE.Object3D | null = null;
    let dresser: ReturnType<typeof createDresser> | null = null;
    let glow: { materials: THREE.MeshStandardMaterial[]; strength: number; pulse: number } | null = null;
    let modelSize: THREE.Vector3 | null = null;
    let elapsed = 0;
    let creatureCheer = 0;
    let allClips: THREE.AnimationClip[] = [];

    // Showcase state: time into the show (< 0 = not playing), its eased key frames, and the clip playing now.
    let show: HeroShowcase | undefined;
    let showFrames: ReturnType<typeof resolveKeys> = [];
    let showTime = -1;
    let showPending = false;
    let showAction: THREE.AnimationAction | null = null;
    let cameraZoom = 1;
    const pose = { ...REST_POSE };
    const anchorPoint = new THREE.Vector3();
    const anchorDir = new THREE.Vector3();
    const anchorTurn = new THREE.Quaternion();
    const anchorOffset = new THREE.Vector3();
    /** Anchors pinned to a bone ({ bone, at }): the rest offset from the bone, and the bone's rest turn (inverted). */
    const pinnedAnchors = new Map<string, { bone: THREE.Object3D; offset: THREE.Vector3; restInverse: THREE.Quaternion }>();

    // Dragging state (kept in plain variables: no allocations in the frame loop).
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
    function pinAnchors(hero: THREE.Object3D, pivot: THREE.Object3D, size: THREE.Vector3) {
      pivot.updateMatrixWorld(true);
      for (const [name, anchor] of Object.entries(showcaseRef.current?.anchors ?? {})) {
        if (typeof anchor === "string" || Array.isArray(anchor)) continue;
        const bone = hero.getObjectByName(anchor.bone);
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
        const bone = model.getObjectByName(anchor);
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

    /** Starts the hero's showcase (or waits for the model to load first). */
    function startShow() {
      show = showcaseRef.current;
      if (!show || reduceMotion) return;
      if (!model) {
        showPending = true;
        return;
      }
      showPending = false;
      particles.clear();
      creatureCheer = 0;
      showFrames = resolveKeys(show);
      showTime = 0;
      runShow(-1e-6, 0, 0);
    }

    /** Clips, particles and bursts that fall between two moments of the show. */
    function runShow(from: number, to: number, delta: number) {
      if (!show || !model) return;
      for (const step of show.clips ?? []) {
        if (!(from < step.from && step.from <= to) || !mixer) continue;
        const clip = pickClip(allClips, [step.clip]);
        if (!clip) continue;
        const action = mixer.clipAction(clip);
        const previous = showAction ?? happyAction ?? idleAction;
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
        if (idleAction && idleAction !== previous && idleAction !== action) idleAction.fadeOut(CLIP_FADE);
        showAction = action;
      }
      for (const burst of show.bursts) {
        const from_ = burst.from ?? "center";
        if (burst.for === undefined) {
          if (!(from < burst.at && burst.at <= to)) continue;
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
      }
    }

    function endShow() {
      showTime = -1;
      if (showAction && idleAction && showAction !== idleAction) {
        idleAction.reset().setEffectiveWeight(1).play();
        showAction.crossFadeTo(idleAction, 0.3, false);
      }
      showAction = null;
    }

    function frame() {
      const delta = Math.min(clock.getDelta(), 0.1);
      elapsed += delta;
      mixer?.update(delta);
      dresser?.update(delta);
      const showFrom = showTime;
      if (showTime >= 0) {
        showTime += delta;
        showPoseAt(showFrames, showTime, pose);
      } else Object.assign(pose, REST_POSE);
      if (model && modelSize) {
        const h = modelSize.y;
        if (!dragging) {
          // Creatures don't sway as one solid block: their own body clips keep them alive.
          const target = reduceMotion || isCreature ? 0 : Math.sin(elapsed * 0.6) * IDLE_SWAY;
          turn += (target - turn) * Math.min(1, delta * RETURN_SPEED);
        }
        let hopY = 0;
        let squash = 1;
        if (creatureCheer > 0) {
          creatureCheer = Math.max(0, creatureCheer - delta / CREATURE_CHEER_SECONDS);
          const progress = 1 - creatureCheer;
          hopY = Math.sin(progress * Math.PI) * h * 0.16;
          squash = 1 + Math.sin(progress * Math.PI * 2) * 0.08; // a springy hop (no spin)
        }

        // Idle life for static models: flyers hover, the rest breathe.
        let idleY = 0;
        let idleTilt = 0;
        let breath = 1;
        if (!idleAction && !reduceMotion) {
          if (isHover) {
            idleY = (Math.sin(elapsed * 2.1) * 0.5 + 0.5) * h * 0.045;
            idleTilt = Math.sin(elapsed * 2.1) * 0.04;
          } else breath = 1 + Math.sin(elapsed * 2.5) * 0.015;
        }

        // The showcase pose (all rest values when no show is playing).
        const shake = pose.shake * h * SHAKE_SIZE;
        const flutterY = pose.flutter * Math.sin(elapsed * FLUTTER_SPEED) * h * FLUTTER_SIZE;
        model.rotation.set(idleTilt + pose.rx, turn + pose.ry, pose.rz);
        model.position.set(
          pose.x * modelSize.x + (shake ? (Math.random() - 0.5) * shake : 0),
          hopY + idleY + pose.y * h + flutterY,
          pose.z * modelSize.z + (shake ? (Math.random() - 0.5) * shake : 0),
        );
        model.scale.set(pose.s, pose.s * pose.sy * breath * squash, pose.s);
        if (glow) {
          const level = glow.strength * (1 + glow.pulse * Math.sin(elapsed * 2.4)) * (showTime >= 0 ? 1.6 : 1);
          for (const material of glow.materials) material.emissiveIntensity = level;
        }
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

    showRef.current = startShow;
    cheerRef.current = () => {
      if (showTime >= 0) return; // let the show finish
      if (happyAction && idleAction) {
        happyAction.stop();
        happyAction.reset().setLoop(THREE.LoopOnce, 1).setEffectiveWeight(1).play();
        idleAction.crossFadeTo(happyAction, 0.15, false);
        return;
      }
      if (reduceMotion) return;
      // Creatures without a happy clip (dragons, phoenix, griffin, ...) play their own showcase instead.
      if (showcaseRef.current) {
        startShow();
        return;
      }
      creatureCheer = 1;
    };

    function onPointerDown(event: PointerEvent) {
      dragging = true;
      dragStartX = lastX = event.clientX;
      renderer.domElement.setPointerCapture(event.pointerId);
    }
    function onPointerMove(event: PointerEvent) {
      if (!dragging) return;
      turn += (event.clientX - lastX) * DRAG_TURN;
      lastX = event.clientX;
    }
    function onPointerUp(event: PointerEvent) {
      if (!dragging) return;
      dragging = false;
      if (Math.abs(event.clientX - dragStartX) < TAP_SLOP) cheerRef.current();
    }
    const canvas = renderer.domElement;
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("pointercancel", onPointerUp);

    const clipsPromise = isCreature ? Promise.resolve([]) : loadSharedClips();
    Promise.all([loader.loadAsync(file), clipsPromise])
      .then(([gltf, shared]) => {
        if (cancelled) {
          disposeScene(gltf.scene);
          return;
        }
        model = gltf.scene;
        // Built first, while the bones are still in their rest pose.
        const bodyClips = buildCreatureClips(gltf.scene, creatureMoves(heroMeta.current?.id ?? ""));
        dresser = createDresser(gltf.scene, loader);
        capabilitiesRef.current?.(dresser.capabilities);
        dressRef.current = (options) => dresser?.dress(options);
        if (dressValue.current) dresser.dress(dressValue.current);
        glow = applyGlow(gltf.scene, heroMeta.current?.glow);
        // Fit (before async gear attaches, so a long staff doesn't shrink the hero): feet on the floor, centred.
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        model.position.set(-center.x, -bounds.min.y, -center.z);
        const pivot = new THREE.Group();
        pivot.rotation.order = "YXZ"; // turn first, then pitch: a showcase "rear back" tips the hero's own head back
        pivot.add(model);
        model = pivot;
        modelSize = size;
        particles.setUnit(size.y);
        scene.add(pivot);
        scene.add(makeShadow(Math.max(size.x, size.z) * 1.45));
        pinAnchors(gltf.scene, pivot, size);
        fitCamera();

        // The built body clips come first, so their "Idle" wins over the model's own stiffer one.
        const clips = [...bodyClips, ...(gltf.animations.length > 0 ? gltf.animations : shared)];
        allClips = clips;
        if (clips.length > 0) {
          mixer = new THREE.AnimationMixer(gltf.scene);
          const idleClip = pickClip(clips, IDLE_CLIPS) ?? clips[0];
          const happyClip = pickClip(clips, HAPPY_CLIPS);
          idleAction = mixer.clipAction(idleClip).play();
          if (happyClip && happyClip !== idleClip) {
            happyAction = mixer.clipAction(happyClip);
            happyAction.clampWhenFinished = true;
            mixer.addEventListener("finished", (event) => {
              if (event.action !== happyAction || !idleAction || showTime >= 0) return;
              idleAction.reset().setEffectiveWeight(1).play();
              happyAction.crossFadeTo(idleAction, 0.25, false);
            });
          }
        }
        setStatus("ready");
        updateLoop();
        if (showPending) startShow();
      })
      .catch(() => {
        if (!cancelled) setStatus("missing");
      });

    return () => {
      cancelled = true;
      renderer.setAnimationLoop(null);
      visibility.disconnect();
      sizeWatcher.disconnect();
      document.removeEventListener("visibilitychange", updateLoop);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      mixer?.stopAllAction();
      particles.dispose();
      showRef.current = () => {};
      dressRef.current = () => {};
      // Gear that isn't held right now isn't in the scene: free it too.
      dresser?.gearModels().then((models) => models.forEach((gear) => gear && disposeScene(gear)));
      disposeScene(scene);
      renderer.dispose();
      canvas.remove();
    };
  }, [file, isCreature, isHover]);

  useEffect(() => {
    if (cheerKey > 0) cheerRef.current();
  }, [cheerKey]);

  useEffect(() => {
    if (showKey > 0) showRef.current();
  }, [showKey]);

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
        aria-label={`${heroModel(heroId)?.emoji ?? ""} 3D hero. Drag to turn, tap to cheer.`}
        className={`absolute inset-0 transition-opacity duration-500 ${status === "ready" ? "opacity-100" : "opacity-0"}`}
      />
      {status === "loading" && (
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-5xl anim-avatar-spin" aria-hidden>
            {heroModel(heroId)?.emoji ?? "✨"}
          </span>
        </div>
      )}
      {status === "missing" && <div className="absolute inset-0 flex items-center justify-center">{fallback}</div>}
    </div>
  );
}
