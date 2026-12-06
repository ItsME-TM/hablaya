"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { SHARED_ANIMATION_FILES, heroModel } from "@/data/heroes";
import { createDresser, type HeroCapabilities, type HeroDress } from "@/components/heroDressing";

/*
 * One 3D hero, drawn with plain three.js (no React renderer). Loaded only in the browser through HeroStage
 * (next/dynamic), so three.js never weighs down other pages.
 * - The model is fitted to the box automatically, whatever size it was made at.
 * - It plays an "idle" clip if it has one (or one from SHARED_ANIMATION_FILES); tapping plays a happy clip.
 * - Static creatures breathe or gently hover and hop joyfully when tapped.
 * - Drag sideways to turn it; it drifts back to face you.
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
  /** Reports which customization slots the loaded 3D rig supports. */
  onCapabilities?: (caps: HeroCapabilities) => void;
  /** Shown when the hero's model file isn't there. */
  fallback?: ReactNode;
  className?: string;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const cheerRef = useRef<() => void>(() => {});
  /** Applies a dress to the loaded hero (a no-op until it has loaded). */
  const dressRef = useRef<(options: HeroDress) => void>(() => {});
  const dressValue = useRef(dress);
  dressValue.current = dress;
  const capabilitiesRef = useRef(onCapabilities);
  capabilitiesRef.current = onCapabilities;
  const [status, setStatus] = useState<Status>("loading");
  const meta = heroModel(heroId);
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

    const clock = new THREE.Clock();
    let mixer: THREE.AnimationMixer | null = null;
    let idleAction: THREE.AnimationAction | null = null;
    let happyAction: THREE.AnimationAction | null = null;
    let model: THREE.Object3D | null = null;
    let dresser: ReturnType<typeof createDresser> | null = null;
    let modelSize: THREE.Vector3 | null = null;
    let elapsed = 0;
    let creatureCheer = 0;

    // Dragging state (kept in plain variables: no allocations in the frame loop).
    let dragging = false;
    let dragStartX = 0;
    let lastX = 0;
    let turn = 0;

    function fitCamera() {
      if (!modelSize) return;
      const fitHeight = Math.max(modelSize.y, modelSize.x / Math.max(0.5, camera.aspect)) * FRAME_MARGIN;
      const distance = fitHeight / 2 / Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));
      camera.position.set(0, modelSize.y * 0.55, distance + modelSize.z / 2);
      camera.lookAt(0, modelSize.y * 0.5, 0);
    }

    function resize() {
      const width = box!.clientWidth || 1;
      const boxHeight = box!.clientHeight || 1;
      renderer.setSize(width, boxHeight, false);
      camera.aspect = width / boxHeight;
      camera.updateProjectionMatrix();
      fitCamera();
    }

    function frame() {
      const delta = Math.min(clock.getDelta(), 0.1);
      elapsed += delta;
      mixer?.update(delta);
      dresser?.update(delta);
      if (model && modelSize) {
        if (!dragging) {
          const target = reduceMotion ? 0 : Math.sin(elapsed * 0.6) * IDLE_SWAY;
          turn += (target - turn) * Math.min(1, delta * RETURN_SPEED);
        }
        let spinOffset = 0;
        let hopY = 0;
        if (creatureCheer > 0) {
          creatureCheer = Math.max(0, creatureCheer - delta / CREATURE_CHEER_SECONDS);
          const progress = 1 - creatureCheer;
          hopY = Math.sin(progress * Math.PI) * modelSize.y * 0.16;
          spinOffset = Math.sin(progress * Math.PI * 0.5) * Math.PI * 2;
        }
        model.rotation.y = turn + spinOffset;

        if (!idleAction && !reduceMotion) {
          if (isHover) {
            model.position.y = hopY + (Math.sin(elapsed * 2.1) * 0.5 + 0.5) * modelSize.y * 0.045;
            model.rotation.x = Math.sin(elapsed * 2.1) * 0.04;
          } else {
            model.position.y = hopY;
            model.scale.y = 1 + Math.sin(elapsed * 2.5) * 0.015;
          }
        } else {
          model.position.y = hopY;
        }
      }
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

    cheerRef.current = () => {
      if (happyAction && idleAction) {
        happyAction.stop();
        happyAction.reset().setLoop(THREE.LoopOnce, 1).setEffectiveWeight(1).play();
        idleAction.crossFadeTo(happyAction, 0.15, false);
        return;
      }
      if (!reduceMotion) creatureCheer = 1;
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
        dresser = createDresser(gltf.scene, loader);
        capabilitiesRef.current?.(dresser.capabilities);
        dressRef.current = (options) => dresser?.dress(options);
        if (dressValue.current) dresser.dress(dressValue.current);
        // Fit (before async gear attaches, so a long staff doesn't shrink the hero): feet on the floor, centred.
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        model.position.set(-center.x, -bounds.min.y, -center.z);
        const pivot = new THREE.Group();
        pivot.add(model);
        model = pivot;
        modelSize = size;
        scene.add(pivot);
        scene.add(makeShadow(Math.max(size.x, size.z) * 1.45));
        fitCamera();

        const clips = gltf.animations.length > 0 ? gltf.animations : shared;
        if (clips.length > 0) {
          mixer = new THREE.AnimationMixer(gltf.scene);
          const idleClip = pickClip(clips, IDLE_CLIPS) ?? clips[0];
          const happyClip = pickClip(clips, HAPPY_CLIPS);
          idleAction = mixer.clipAction(idleClip).play();
          if (happyClip && happyClip !== idleClip) {
            happyAction = mixer.clipAction(happyClip);
            happyAction.clampWhenFinished = true;
            mixer.addEventListener("finished", (event) => {
              if (event.action !== happyAction || !idleAction) return;
              idleAction.reset().setEffectiveWeight(1).play();
              happyAction.crossFadeTo(idleAction, 0.25, false);
            });
          }
        }
        setStatus("ready");
        updateLoop();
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
