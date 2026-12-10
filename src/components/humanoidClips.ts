import * as THREE from "three";
import {
  resolveHumanoidKeys,
  sampleHumanoidMove,
  type HumanoidMove,
  type HumanoidSample,
} from "@/data/humanoidMoves";

/*
 * Turns the moves in src/data/humanoidMoves.ts into three.js clips on a KayKit Rig_Medium skeleton (hips, spine,
 * chest, head, arms, legs). Every move is an offset from the hero's standing idle pose, which is read from the
 * shared idle clip, so the hero starts and ends each move exactly where its idle is and cross-fades cleanly.
 *
 * Turns are given in the hero's own space (pitch = X, turn = Y, roll = Z) and converted to each bone's local space.
 * Every bone of the rig gets a track (bones a move doesn't use hold the idle pose), so nothing snaps back to the
 * T-pose while the move plays.
 */

const SAMPLE_RATE = 30;
const DEGREES = Math.PI / 180;

type Side = "l" | "r";
type BoneRole =
  | { kind: "body" }
  | { kind: "spine" }
  | { kind: "chest" }
  | { kind: "head" }
  | { kind: "upperArm"; side: Side; mirror: number }
  | { kind: "lowerArm"; side: Side }
  | { kind: "upperLeg" }
  | { kind: "lowerLeg" }
  | { kind: "foot" }
  | { kind: "still" };

type RiggedBone = {
  bone: THREE.Object3D;
  role: BoneRole;
  /** The idle pose (local rotation and position). */
  baseQuaternion: THREE.Quaternion;
  basePosition: THREE.Vector3;
  /** The parent's idle rotation in model space (to turn model-space rotations into local ones). */
  parentQuaternion: THREE.Quaternion;
  parentInverse: THREE.Quaternion;
};

/** three.js drops the "." from bone names ("upperarm.l" becomes "upperarml"), so both spellings are matched. */
function roleFor(bone: THREE.Object3D): BoneRole {
  const name = bone.name.replace(".", "");
  if (name === "hips") return { kind: "body" };
  if (name === "spine") return { kind: "spine" };
  if (name === "chest") return { kind: "chest" };
  if (name === "head") return { kind: "head" };
  const arm = /^(upper|lower)arm([lr])$/.exec(name);
  if (arm) {
    const side = arm[2] as Side;
    if (arm[1] === "lower") return { kind: "lowerArm", side };
    // Which way is "out" for this arm, whichever way the rig was built.
    const mirror = Math.sign(bone.getWorldPosition(new THREE.Vector3()).x) || (side === "l" ? 1 : -1);
    return { kind: "upperArm", side, mirror };
  }
  if (/^upperleg[lr]$/.test(name)) return { kind: "upperLeg" };
  if (/^lowerleg[lr]$/.test(name)) return { kind: "lowerLeg" };
  if (/^foot[lr]$/.test(name)) return { kind: "foot" };
  return { kind: "still" };
}

/** Poses the hero in the idle clip's first frame, reads every bone, then puts the bones back. */
function collectBones(root: THREE.Object3D, idleClip: THREE.AnimationClip): RiggedBone[] {
  const bones: THREE.Object3D[] = [];
  root.traverse((node) => {
    if ((node as THREE.Bone).isBone) bones.push(node);
  });
  const saved = bones.map((bone) => ({ quaternion: bone.quaternion.clone(), position: bone.position.clone() }));

  const mixer = new THREE.AnimationMixer(root);
  mixer.clipAction(idleClip).play();
  mixer.update(0);
  root.updateMatrixWorld(true);
  const rootInverse = root.getWorldQuaternion(new THREE.Quaternion()).invert();

  const rigged = bones.map((bone) => {
    const parentQuaternion = new THREE.Quaternion();
    if (bone.parent) bone.parent.getWorldQuaternion(parentQuaternion);
    parentQuaternion.premultiply(rootInverse);
    return {
      bone,
      role: roleFor(bone),
      baseQuaternion: bone.quaternion.clone(),
      basePosition: bone.position.clone(),
      parentQuaternion,
      parentInverse: parentQuaternion.clone().invert(),
    };
  });

  mixer.stopAllAction();
  mixer.uncacheRoot(root);
  bones.forEach((bone, index) => {
    bone.quaternion.copy(saved[index].quaternion);
    bone.position.copy(saved[index].position);
  });
  root.updateMatrixWorld(true);
  return rigged;
}

/** The model-space turn (degrees: pitch, turn, roll) a bone gets from one sample of a move. */
function boneTurn(role: BoneRole, sample: HumanoidSample): [pitch: number, turn: number, roll: number] {
  switch (role.kind) {
    case "body":
      return [0, sample.bodyTurn, 0];
    case "spine":
      return [sample.spinePitch, sample.spineTurn, sample.spineTilt];
    case "chest":
      return [sample.chestPitch + sample.breath * Math.sin(sample.breathPhase), sample.chestTurn, 0];
    case "head":
      return [sample.headPitch, sample.headTurn, sample.headTilt];
    case "upperArm": {
      const forward = role.side === "r" ? sample.rArmForward : sample.lArmForward;
      const out = role.side === "r" ? sample.rArmOut : sample.lArmOut;
      const across = role.side === "r" ? sample.rArmAcross : sample.lArmAcross;
      // A hanging arm swings forward with a negative pitch; out and across are mirrored per side.
      return [-forward, -role.mirror * across, role.mirror * out];
    }
    case "lowerArm":
      return [-(role.side === "r" ? sample.rElbow : sample.lElbow), 0, 0];
    // A crouch: thighs forward, shins back twice as far, feet back level with the floor.
    case "upperLeg":
      return [-sample.crouch, 0, 0];
    case "lowerLeg":
      return [sample.crouch * 2, 0, 0];
    case "foot":
      return [-sample.crouch, 0, 0];
    case "still":
      return [0, 0, 0];
  }
}

/** Thigh + shin length, so a crouch can lower the hips by exactly what keeps the feet planted. */
function legLength(root: THREE.Object3D): number {
  const point = (name: string) => {
    const bone = root.getObjectByName(name) ?? root.getObjectByName(name.replace(".", ""));
    return bone ? bone.getWorldPosition(new THREE.Vector3()) : null;
  };
  const hip = point("upperleg.l");
  const knee = point("lowerleg.l");
  const ankle = point("foot.l");
  if (!hip || !knee || !ankle) return 0;
  return hip.distanceTo(knee) + knee.distanceTo(ankle);
}

function buildClip(move: HumanoidMove, bones: RiggedBone[], height: number, legs: number): THREE.AnimationClip {
  const frames = resolveHumanoidKeys(move);
  const sampleCount = Math.max(2, Math.ceil(move.seconds * SAMPLE_RATE) + 1);
  const times = new Float32Array(sampleCount);
  const rotations = bones.map(() => new Float32Array(sampleCount * 4));
  const bodyIndex = bones.findIndex((rigged) => rigged.role.kind === "body");
  const bodyPositions = new Float32Array(sampleCount * 3);

  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const turn = new THREE.Quaternion();
  const local = new THREE.Quaternion();
  const offset = new THREE.Vector3();
  const parentScale = new THREE.Vector3();

  for (let index = 0; index < sampleCount; index += 1) {
    const time = Math.min(move.seconds, index / SAMPLE_RATE);
    times[index] = time;
    const sample = sampleHumanoidMove(move, frames, time);

    bones.forEach((rigged, boneIndex) => {
      const [pitch, yaw, roll] = boneTurn(rigged.role, sample);
      euler.set(pitch * DEGREES, yaw * DEGREES, roll * DEGREES);
      turn.setFromEuler(euler);
      // local = parent⁻¹ · turn · parent · idle: the turn happens in model space, on top of the idle pose.
      local.copy(rigged.parentInverse).multiply(turn).multiply(rigged.parentQuaternion).multiply(rigged.baseQuaternion);
      local.toArray(rotations[boneIndex], index * 4);
    });

    if (bodyIndex >= 0) {
      const body = bones[bodyIndex];
      const crouchDrop = legs * (1 - Math.cos(sample.crouch * DEGREES));
      offset.set(0, sample.bodyLift * height - crouchDrop, sample.bodyForward * height).applyQuaternion(body.parentInverse);
      if (body.bone.parent) offset.divide(body.bone.parent.getWorldScale(parentScale));
      offset.add(body.basePosition).toArray(bodyPositions, index * 3);
    }
  }

  const tracks: THREE.KeyframeTrack[] = bones.map(
    (rigged, boneIndex) => new THREE.QuaternionKeyframeTrack(`${rigged.bone.name}.quaternion`, times, rotations[boneIndex]),
  );
  if (bodyIndex >= 0) {
    tracks.push(new THREE.VectorKeyframeTrack(`${bones[bodyIndex].bone.name}.position`, times, bodyPositions));
  }
  return new THREE.AnimationClip(move.name, move.seconds, tracks);
}

/**
 * The hero's moves as clips (an empty list when it isn't a KayKit-rigged hero or there is no idle clip).
 * Call it right after loading, before any animation has played.
 */
export function buildHumanoidClips(
  root: THREE.Object3D,
  moves: HumanoidMove[],
  idleClip: THREE.AnimationClip | undefined,
): THREE.AnimationClip[] {
  if (moves.length === 0 || !idleClip) return [];
  root.updateMatrixWorld(true);
  const bones = collectBones(root, idleClip);
  if (!bones.some((rigged) => rigged.role.kind === "upperArm")) return [];
  const height = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).y || 1;
  const legs = legLength(root);
  return moves.map((move) => buildClip(move, bones, height, legs));
}
