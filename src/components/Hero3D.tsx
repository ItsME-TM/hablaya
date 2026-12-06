"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { SHARED_ANIMATION_FILES, heroModel } from "@/data/heroes";
import { createDresser, type HeroDress } from "@/components/heroDressing";

/*
 * One 3D hero, drawn with plain three.js (no React renderer). Loaded only in the browser through HeroStage
 * (next/dynamic), so three.js never weighs down other pages.
 * - The model is fitted to the box automatically, whatever size it was made at.
 * - It plays an "idle" clip if it has one (or one from SHARED_ANIMATION_FILES); tapping plays a happy clip.
 * - Drag sideways to turn it; it drifts back to face you.
 * - `dress` (gear, colours, hat / cape) is applied to the hero on screen, so changing it never reloads the model.
 * - Drawing stops while the box is off screen or the tab is hidden, and everything is freed on unmount.
 */

type Status = "loading" | "ready" | "missing";

/** Clip names to look for (the packs name them differently). */
const IDLE_CLIPS = [/^idle_a$/i, /^flying_idle$/i, /idle/i];
/** Tap reactions, best first (KayKit: Jump_Full_Short / Interact, Quaternius: Yes). */
const HAPPY_CLIPS = [/cheer/i, /wave/i, /^yes$/i, /victory/i, /jump_full_short/i, /interact/i, /jump/i];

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
const FRAME_MARGIN = 1.25;
/** How far a drag turns the model (radians per pixel), and how quickly it drifts back. */
const DRAG_TURN = 0.012;
const RETURN_SPEED = 2.5;
/** A press that moves less than this many pixels is a tap. */
const TAP_SLOP = 6;
/** Gentle side-to-side turn when nobody is touching it. */
const IDLE_SWAY = 0.35;

const loader = new GLTFLoader();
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
  fallback,
  className = "",
}: {
  heroId: string;
  /** Gear, colour theme and parts (pieces of the look). */
  dress?: HeroDress;
  height?: number;
  /** Change this number to make the hero cheer (e.g. after buying or saving). */
  cheerKey?: number;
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
  const [status, setStatus] = useState<Status>("loading");
  const file = heroModel(heroId)?.file;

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
    const camera = new THREE.PerspectiveCamera(FIELD_OF_VIEW, 1, 0.01, 100);

    const clock = new THREE.Clock();
    let mixer: THREE.AnimationMixer | null = null;
    let idleAction: THREE.AnimationAction | null = null;
    let happyAction: THREE.AnimationAction | null = null;
    let model: THREE.Object3D | null = null;
    let dresser: ReturnType<typeof createDresser> | null = null;
    let modelHeight = 1;
    let elapsed = 0;

    // Dragging state (kept in plain variables: no allocations in the frame loop).
    let dragging = false;
    let dragStartX = 0;
    let lastX = 0;
    let turn = 0;

    function resize() {
      const width = box!.clientWidth || 1;
      const boxHeight = box!.clientHeight || 1;
      renderer.setSize(width, boxHeight, false);
      camera.aspect = width / boxHeight;
      camera.updateProjectionMatrix();
    }

    function frame() {
      const delta = Math.min(clock.getDelta(), 0.1);
      elapsed += delta;
      mixer?.update(delta);
      dresser?.update(delta);
      if (model) {
        if (!dragging) {
          const target = reduceMotion ? 0 : Math.sin(elapsed * 0.6) * IDLE_SWAY;
          turn += (target - turn) * Math.min(1, delta * RETURN_SPEED);
        }
        model.rotation.y = turn;
        // No idle clip: a gentle bounce so the hero still feels alive.
        if (!idleAction && !reduceMotion) model.position.y = Math.abs(Math.sin(elapsed * 2.2)) * modelHeight * 0.025;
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
      if (!happyAction || !idleAction) return;
      happyAction.reset().setLoop(THREE.LoopOnce, 1).fadeIn(0.2).play();
      idleAction.fadeOut(0.2);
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

    Promise.all([loader.loadAsync(file), loadSharedClips()])
      .then(([gltf, shared]) => {
        if (cancelled) {
          disposeScene(gltf.scene);
          return;
        }
        model = gltf.scene;
        dresser = createDresser(gltf.scene, loader);
        dressRef.current = (options) => dresser?.dress(options);
        if (dressValue.current) dresser.dress(dressValue.current);
        // Fit (before gear is attached, so a long staff doesn't shrink the hero): feet on the floor, centred, camera far enough back to see all of it.
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        model.position.set(-center.x, -bounds.min.y, -center.z);
        const pivot = new THREE.Group();
        pivot.add(model);
        model = pivot;
        modelHeight = size.y;
        scene.add(pivot);
        scene.add(makeShadow(Math.max(size.x, size.z) * 1.6));
        const fitHeight = Math.max(size.y, size.x / camera.aspect) * FRAME_MARGIN;
        const distance = fitHeight / 2 / Math.tan(THREE.MathUtils.degToRad(FIELD_OF_VIEW / 2));
        camera.position.set(0, size.y * 0.55, distance + size.z / 2);
        camera.lookAt(0, size.y * 0.5, 0);

        const clips = gltf.animations.length > 0 ? gltf.animations : shared;
        if (clips.length > 0) {
          mixer = new THREE.AnimationMixer(gltf.scene);
          const idleClip = pickClip(clips, IDLE_CLIPS) ?? clips[0];
          const happyClip = pickClip(clips, HAPPY_CLIPS);
          idleAction = mixer.clipAction(idleClip).play();
          if (happyClip && happyClip !== idleClip) {
            happyAction = mixer.clipAction(happyClip);
            happyAction.clampWhenFinished = true;
            mixer.addEventListener("finished", () => {
              idleAction?.reset().fadeIn(0.25).play();
              happyAction?.fadeOut(0.25);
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
  }, [file]);

  useEffect(() => {
    if (cheerKey > 0) cheerRef.current();
  }, [cheerKey]);

  // Re-dress when a piece changes (compared by value, so a new object with the same pieces does nothing).
  const dressKey = dress ? `${dress.gearRight}|${dress.gearLeft}|${dress.tint}|${dress.headgear}|${dress.cape}` : "";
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
