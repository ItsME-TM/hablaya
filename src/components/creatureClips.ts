import * as THREE from "three";
import { resolveMoveKeys, sampleMove, type CreatureMove, type MoveSample } from "@/data/creatureMoves";

/*
 * Turns the body choreography in src/data/creatureMoves.ts into three.js animation clips on a creature's own bones
 * (hips, chest, neck, head, wings, tail, legs). Built once when the model loads, from its rest pose, so the clips
 * play through the normal AnimationMixer with smooth cross-fades like any hand-made clip.
 *
 * Every turn is given in the model's own space (pitch = X, turn = Y, roll = Z) and converted to each bone's local
 * space, so the same recipe works whatever way the bones were authored.
 */

/** Samples per second baked into each clip (the mixer interpolates between them). */
const SAMPLE_RATE = 30;
/** How far each wing / tail segment lags behind the one before it in a beat or wave (radians of the cycle). */
const SEGMENT_LAG = 0.8;
/** Wing tips flap this much of the main wing beat. */
const TIP_BEAT_SHARE = 0.6;
/** Extra phase offset between the kitsune's tails, so they ripple instead of moving as one. */
const FAN_LAG = 0.55;
const DEGREES = Math.PI / 180;

type BoneRole =
  | { kind: "body" }
  | { kind: "chest" }
  | { kind: "neck"; share: number }
  | { kind: "head" }
  | { kind: "wing"; side: number; tip: boolean; segment: number }
  | { kind: "tail"; segment: number; offset: number }
  | { kind: "leg"; front: boolean; knee: boolean };

type RiggedBone = {
  bone: THREE.Object3D;
  role: BoneRole;
  /** Rest local rotation / position / scale. */
  restQuaternion: THREE.Quaternion;
  restPosition: THREE.Vector3;
  restScale: THREE.Vector3;
  /** The parent's rest rotation in model space (to turn model-space rotations into local ones). */
  parentQuaternion: THREE.Quaternion;
  parentInverse: THREE.Quaternion;
};

/** Works out what each bone of the creature does from its name (the creature rigs share one naming scheme). */
function roleFor(bone: THREE.Object3D, neckCount: number): BoneRole | null {
  const name = bone.name;
  if (name === "hips") return { kind: "body" };
  if (name === "chest") return { kind: "chest" };
  if (/^neck\d*$/.test(name)) return { kind: "neck", share: 1 / neckCount };
  if (name === "head") return { kind: "head" };
  const wing = /^wing(\d+)[LR]$/.exec(name);
  if (wing) {
    const side = Math.sign(bone.getWorldPosition(new THREE.Vector3()).x) || (name.endsWith("L") ? 1 : -1);
    const segment = Number(wing[1]) - 1;
    return { kind: "wing", side, tip: segment > 0, segment };
  }
  const tail = /^tail(\d+)$/.exec(name);
  if (tail) return { kind: "tail", segment: Number(tail[1]) - 1, offset: 0 };
  const fan = /^fan(\d+)(b?)$/.exec(name);
  if (fan) return { kind: "tail", segment: fan[2] ? 1 : 0, offset: Number(fan[1]) * FAN_LAG };
  const leg = /^leg([FB])[LR](\d)$/.exec(name);
  if (leg) return { kind: "leg", front: leg[1] === "F", knee: leg[2] !== "1" };
  return null;
}

function collectBones(root: THREE.Object3D): RiggedBone[] {
  root.updateMatrixWorld(true);
  const rootInverse = root.getWorldQuaternion(new THREE.Quaternion()).invert();
  let neckCount = 0;
  root.traverse((node) => {
    if (/^neck\d*$/.test(node.name)) neckCount += 1;
  });
  const bones: RiggedBone[] = [];
  root.traverse((node) => {
    if (!(node as THREE.Bone).isBone) return;
    const role = roleFor(node, Math.max(1, neckCount));
    if (!role) return;
    const parentQuaternion = new THREE.Quaternion();
    if (node.parent) node.parent.getWorldQuaternion(parentQuaternion);
    parentQuaternion.premultiply(rootInverse);
    bones.push({
      bone: node,
      role,
      restQuaternion: node.quaternion.clone(),
      restPosition: node.position.clone(),
      restScale: node.scale.clone(),
      parentQuaternion,
      parentInverse: parentQuaternion.clone().invert(),
    });
  });
  return bones;
}

/** The model-space turn (degrees: pitch, turn, roll) a bone gets from one sample of a move. */
function boneTurn(role: BoneRole, sample: MoveSample): [pitch: number, turn: number, roll: number] {
  switch (role.kind) {
    case "body":
      return [sample.bodyPitch, sample.bodyTurn, sample.bodyRoll];
    case "chest":
      return [sample.chestPitch, sample.chestTurn, 0];
    case "neck":
      return [sample.neckPitch * role.share, sample.neckTurn * role.share, 0];
    case "head":
      return [sample.headPitch, sample.headTurn, sample.headTilt];
    case "wing": {
      const lag = role.segment * SEGMENT_LAG;
      const beatShare = role.tip ? TIP_BEAT_SHARE : 1;
      const spread = (role.tip ? sample.wingTipSpread : sample.wingSpread) + sample.beat * beatShare * Math.sin(sample.beatPhase - lag);
      const sweep = role.tip ? 0 : sample.wingSweep;
      // Mirrored: the same numbers lift (and sweep) both wings, whichever side of the body they are on.
      return [0, -role.side * sweep, role.side * spread];
    }
    case "tail": {
      const wave = sample.wave * Math.sin(sample.wavePhase - role.segment * SEGMENT_LAG - role.offset);
      // tailCurl > 0 lifts the tip (a negative pitch for a tail that points backwards).
      return [-sample.tailCurl, sample.tailSwing + wave, 0];
    }
    case "leg":
      if (role.front) return [role.knee ? sample.frontKnees : sample.frontLegs, 0, 0];
      return [role.knee ? sample.backKnees : sample.backLegs, 0, 0];
  }
}

/** Builds one clip from a move for the bones found on this creature. */
function buildClip(move: CreatureMove, bones: RiggedBone[], height: number): THREE.AnimationClip {
  const frames = resolveMoveKeys(move);
  const sampleCount = Math.max(2, Math.ceil(move.seconds * SAMPLE_RATE) + 1);
  const times = new Float32Array(sampleCount);
  const rotations = bones.map(() => new Float32Array(sampleCount * 4));
  const positions = bones.map(() => new Float32Array(sampleCount * 3));
  const scales = bones.map(() => new Float32Array(sampleCount * 3));

  const euler = new THREE.Euler(0, 0, 0, "YXZ");
  const turn = new THREE.Quaternion();
  const local = new THREE.Quaternion();
  const offset = new THREE.Vector3();

  for (let index = 0; index < sampleCount; index += 1) {
    const time = Math.min(move.seconds, index / SAMPLE_RATE);
    times[index] = time;
    const sample = sampleMove(move, frames, time);
    const chestGrowth = 1 + sample.chestSwell + sample.breath * Math.sin(sample.breathPhase);

    bones.forEach((rigged, boneIndex) => {
      const [pitch, yaw, roll] = boneTurn(rigged.role, sample);
      euler.set(pitch * DEGREES, yaw * DEGREES, roll * DEGREES);
      turn.setFromEuler(euler);
      // local = parent⁻¹ · turn · parent · rest: the turn happens in model space, on top of the rest pose.
      local.copy(rigged.parentInverse).multiply(turn).multiply(rigged.parentQuaternion).multiply(rigged.restQuaternion);
      local.toArray(rotations[boneIndex], index * 4);

      offset.set(0, 0, 0);
      if (rigged.role.kind === "body") {
        offset.set(0, sample.bodyLift * height, sample.bodyForward * height).applyQuaternion(rigged.parentInverse);
        offset.divide(rigged.bone.parent?.getWorldScale(new THREE.Vector3()) ?? new THREE.Vector3(1, 1, 1));
      }
      offset.add(rigged.restPosition).toArray(positions[boneIndex], index * 3);

      // The chest swells when it breathes; the neck shrinks back so the head keeps its size.
      let growth = 1;
      if (rigged.role.kind === "chest") growth = chestGrowth;
      else if (rigged.role.kind === "neck" && rigged.role.share === 1) growth = 1 / chestGrowth;
      offset.copy(rigged.restScale).multiplyScalar(growth).toArray(scales[boneIndex], index * 3);
    });
  }

  const tracks: THREE.KeyframeTrack[] = [];
  bones.forEach((rigged, boneIndex) => {
    const name = rigged.bone.name;
    tracks.push(new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, times, rotations[boneIndex]));
    if (rigged.role.kind === "body") tracks.push(new THREE.VectorKeyframeTrack(`${name}.position`, times, positions[boneIndex]));
    if (rigged.role.kind === "chest" || rigged.role.kind === "neck") {
      tracks.push(new THREE.VectorKeyframeTrack(`${name}.scale`, times, scales[boneIndex]));
    }
  });
  return new THREE.AnimationClip(move.name, move.seconds, tracks);
}

/**
 * The creature's choreographed clips (an empty list when it has no matching bones). Call it right after loading,
 * while the bones are still in their rest pose and before any animation has played.
 */
export function buildCreatureClips(root: THREE.Object3D, moves: CreatureMove[]): THREE.AnimationClip[] {
  if (moves.length === 0) return [];
  const bones = collectBones(root);
  if (!bones.some((rigged) => rigged.role.kind === "body" || rigged.role.kind === "chest")) return [];
  const height = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3()).y || 1;
  return moves.map((move) => buildClip(move, bones, height));
}
