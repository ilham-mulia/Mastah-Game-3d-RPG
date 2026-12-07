import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Kalaraksa's body: "Black Dragon" by GadgetHamster, CC-BY-4.0
// (https://sketchfab.com/3d-models/black-dragon-3edfd31e2825488484f10f459e209dac), with smaller
// textures so integrated graphics cope. It answers the way a Creature does — play(state), progress,
// done, mouth, update(dt) — so the dragon's fighting code does not care which body it has.
//
// The file's four animations hold one frame each, so they serve as poses: the body glides from
// pose to pose, and the code moves the wings, tail, neck and jaw on top.
const PATH = '/assets/sketchfab/black-dragon.glb';
const LENGTH = 3.6; // nose to tail, before the dragon's own scale
const FADE = 0.35; // seconds to glide into the next pose

// pose: which frame of the file; flap: wing beats a second (0 = wings still); once: seconds it lasts
const STATES = {
  idle: { pose: 'bd_passive', flap: 0 },
  chase: { pose: 'bd_flying', flap: 1.1 },
  dive: { pose: 'bd_flying', flap: 0, tuck: true },
  taunt: { pose: 'bd_roar2', flap: 0.7, roar: true, once: 1.6 },
  hitBig: { pose: 'bd_roar2', flap: 0.4, roar: true, once: 1 },
  aim: { pose: 'bd_airThreaten', flap: 0.8, once: 0.9 },
  attack: { pose: 'bd_airThreaten', flap: 1, breath: true, once: 1.7 },
};

let gltf;
export const loadDragonBody = async () => (gltf ??= await new GLTFLoader().loadAsync(PATH));

const { sin, min, max, PI } = Math;
const smooth = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const FORWARD = new THREE.Vector3(0, 0, 1), UP = new THREE.Vector3(0, 1, 0), SIDE = new THREE.Vector3(1, 0, 0);
const axis = new THREE.Vector3(), turn = new THREE.Quaternion(), parentTurn = new THREE.Quaternion(), rootTurn = new THREE.Quaternion();
const tmp = new THREE.Vector3();

export class DragonBody {
  constructor() {
    if (!gltf) throw new Error('loadDragonBody() first');
    this.root = new THREE.Group();
    const model = (this.model = gltf.scene); // there is only one Kalaraksa, so the file's own scene will do
    model.rotation.y = PI; // it looks down -Z, the game looks down +Z
    this.root.add(model);
    model.traverse((o) => {
      if (o.isSkinnedMesh && !this.mesh) this.mesh = o;
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        o.frustumCulled = false; // the wings sweep far outside the resting pose
      }
    });
    const bone = (name) => model.getObjectByName(name);
    this.head = bone('head_014');
    this.jaw = bone('jaw_015');
    this.breast = bone('chest_06');
    this.neck = ['neck1_010', 'neck2_011', 'neck3_012', 'neck4_013'].map(bone);
    this.tail = Array.from({ length: 15 }, (_, i) => model.getObjectByName(`tail${i + 1}_0${31 + i}`)).filter(Boolean);
    this.wings = [1, -1].map((side) => {
      const s = side > 0 ? 'L' : 'R';
      const [arm, fore, hand] = side > 0 ? ['wing_upperArmL_024', 'wing_forearmL_025', 'wing_handL_078'] : ['wing_upperArmR_029', 'wing_forearmR_030', 'wing_handR_0116'];
      return { side, name: s, arm: bone(arm), fore: bone(fore), hand: bone(hand) };
    });

    // every pose of the file, read once: position, turn and size of each part
    this.parts = [];
    model.traverse((o) => o !== model && this.parts.push(o));
    const rest = this.parts.map((o) => [o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
    const mixer = new THREE.AnimationMixer(model);
    this.poses = {};
    for (const clip of gltf.animations) {
      this.parts.forEach((o, i) => {
        o.position.copy(rest[i][0]);
        o.quaternion.copy(rest[i][1]);
        o.scale.copy(rest[i][2]);
      });
      mixer.stopAllAction();
      mixer.clipAction(clip).play();
      mixer.update(0);
      this.poses[clip.name.split('|').pop()] = this.parts.map((o) => [o.position.clone(), o.quaternion.clone(), o.scale.clone()]);
    }
    mixer.stopAllAction();
    this.from = this.poses.bd_passive.map(([p, q, s]) => [p.clone(), q.clone(), s.clone()]);
    this.to = this.poses.bd_passive;

    // fit the model to LENGTH, standing on y = 0
    this.apply(1);
    model.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(model);
    const size = box.getSize(new THREE.Vector3());
    const fit = LENGTH / max(size.z, size.x * 0.6);
    model.scale.multiplyScalar(fit);
    model.position.y -= box.min.y * fit;
    this.ground = model.position.y;

    this.state = 'idle';
    this.age = 0;
    this.blend = 1;
    this.time = Math.random() * 10;
    this.beat = 0; // phase of the wing beat
    this.flap = 0; // how hard the wings beat now, eased
  }

  play(state) {
    const def = STATES[state];
    if (!def || state === this.state) return;
    const before = STATES[this.state];
    this.state = state;
    this.age = 0;
    if (before.pose === def.pose) return;
    // glide from wherever the body is now
    this.from.forEach(([p, q, s], i) => {
      const o = this.parts[i];
      p.copy(o.position);
      q.copy(o.quaternion);
      s.copy(o.scale);
    });
    this.to = this.poses[def.pose];
    this.blend = 0;
  }

  get progress() {
    const once = STATES[this.state].once;
    return once ? min(1, this.age / once) : 0;
  }

  get done() {
    return !!STATES[this.state].once && this.age >= STATES[this.state].once;
  }

  // Where his breath comes from: just in front of the jaw.
  get mouth() {
    const at = (this.jaw ?? this.head).getWorldPosition(new THREE.Vector3()), facing = this.root.rotation.y;
    return at.add(tmp.set(sin(facing), 0, Math.cos(facing)).multiplyScalar(0.12 * this.root.scale.x));
  }

  // The middle of his body, for aiming at him.
  get center() {
    return this.breast.getWorldPosition(new THREE.Vector3());
  }

  // Sets every part between the pose it left and the pose it goes to.
  apply(w) {
    this.parts.forEach((o, i) => {
      const [p0, q0, s0] = this.from[i], [p1, q1, s1] = this.to[i];
      o.position.lerpVectors(p0, p1, w);
      o.quaternion.slerpQuaternions(q0, q1, w);
      o.scale.lerpVectors(s0, s1, w);
    });
  }

  // Turns a part by `angle` around an axis given in the dragon's own frame (+Z ahead, +Y up).
  bend(part, along, angle) {
    if (!part || !angle) return;
    part.parent.getWorldQuaternion(parentTurn).invert();
    axis.copy(along).applyQuaternion(rootTurn).applyQuaternion(parentTurn).normalize();
    part.quaternion.premultiply(turn.setFromAxisAngle(axis, angle));
  }

  update(dt) {
    const def = STATES[this.state];
    this.age += dt;
    this.time += dt;
    this.blend = min(1, this.blend + dt / FADE);
    this.apply(smooth(this.blend));
    this.flap += (def.flap - this.flap) * (1 - Math.exp(-dt * 4));
    this.beat += dt * PI * 2 * max(this.flap, 0.35);
    this.model.position.y = this.ground;
    this.root.updateMatrixWorld(true);
    this.root.getWorldQuaternion(rootTurn);

    const t = this.time, b = this.beat, f = this.flap, p = this.progress;
    // wings: a big beat from the shoulder that rolls out to the tip; folded in a dive
    for (const { side, arm, fore, hand } of this.wings) {
      const lift = def.tuck ? -0.55 : 0;
      this.bend(arm, FORWARD, side * (sin(b) * 0.55 * f + lift + (1 - f) * sin(t * 1.3) * 0.04));
      this.bend(fore, FORWARD, side * (sin(b - 0.7) * 0.4 * f + lift * 0.6));
      this.bend(hand, FORWARD, side * sin(b - 1.3) * 0.3 * f);
    }
    // the body rises as the wings come down
    this.model.position.y += -sin(b) * 0.05 * LENGTH * f;
    // tail: a slow wave from root to tip
    this.tail.forEach((part, i) => {
      this.bend(part, UP, sin(t * 1.7 - i * 0.45) * (0.04 + i * 0.006));
      this.bend(part, SIDE, sin(t * 1.1 - i * 0.3) * 0.02);
    });
    // neck: looks around, rears up to roar
    const roar = def.roar ? smooth(p * 3) * (1 - smooth((p - 0.75) * 4)) : 0;
    this.neck.forEach((part, i) => {
      this.bend(part, UP, sin(t * 0.8 - i * 0.5) * 0.05);
      this.bend(part, SIDE, -roar * 0.12 + sin(t * 1.4 - i) * 0.015);
    });
    this.bend(this.head, SIDE, roar * 0.25 + (def.breath ? -0.15 : 0));
    // jaw: wide for a roar, open while he breathes fire, a little breath at rest
    const open = def.roar ? roar * 0.7 : def.breath ? 0.45 + sin(t * 18) * 0.05 : 0.04 + sin(t * 1.5) * 0.03;
    this.bend(this.jaw, SIDE, open);
  }
}
