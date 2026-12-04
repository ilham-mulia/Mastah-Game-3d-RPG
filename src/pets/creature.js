import * as THREE from 'three';
import { craftedMaterial } from '../world/props.js';
import { bodyOf } from './bodies.js';
import { PETS } from './kinds.js';

// A living animal: its body, and how it moves. It can be played like an Animator of kaykit.js.
// Loops: idle, walk, chase. Everything below happens once and takes this many seconds.
const ONCE = { spawn: 0.55, taunt: 0.75, aim: 0.8, attack: 0.75, skill: 1.1, hit: 0.35, hitBig: 0.55, death: 1, happy: 0.9 };
const SPEED = { idle: 0, walk: 0.55, chase: 1, back: 0.5 };

const { sin, cos, abs, max, min, PI } = Math;
const clamp = (x) => max(0, min(1, x));
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
// 0 → 1 → 0 between a and d, staying up from b to c
const hill = (x, a, b, c, d) => smooth((x - a) / (b - a)) * (1 - smooth((x - c) / (d - c)));
const spring = (t) => (t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2);

// How each body moves by itself. b: bones · t: time · go: 0 standing to 1 running
// Returns how far it is off the ground.
const four = (b, t, go, pace, swing) => {
  const step = sin(t * pace) * swing * go;
  b.legA.rotation.x = b.legD.rotation.x = step;
  b.legB.rotation.x = b.legC.rotation.x = -step;
};
const MOVES = {
  kupu(b, t, go) {
    const beat = sin(t * 12);
    b.wingA.rotation.z = 0.42 + beat * 0.72;
    b.wingB.rotation.z = -b.wingA.rotation.z;
    b.body.rotation.x = go * 0.35;
    b.tail.rotation.x = -0.25 - beat * 0.1;
    b.feelA.rotation.x = sin(t * 3) * 0.12;
    b.feelB.rotation.x = cos(t * 2.6) * 0.12;
    return sin(t * 1.9) * 0.12 - beat * 0.05;
  },
  burung(b, t, go) {
    const beat = sin(t * 10);
    b.wingA.rotation.z = 0.12 + beat * 0.75;
    b.wingB.rotation.z = -b.wingA.rotation.z;
    b.wingA.rotation.y = 0.12 * beat;
    b.wingB.rotation.y = -0.12 * beat;
    b.body.rotation.x = 0.12 + go * 0.35;
    b.head.rotation.x = -0.1 - go * 0.25;
    b.tail.rotation.x = beat * 0.14;
    b.legA.rotation.x = b.legB.rotation.x = 0.5 + go * 0.5;
    return sin(t * 2.1) * 0.08 - beat * 0.05;
  },
  naga(b, t, go) {
    const beat = sin(t * 6.4);
    b.wingA.rotation.z = -0.1 + beat * 0.5;
    b.wingB.rotation.z = -b.wingA.rotation.z;
    b.wingA.rotation.y = -0.2 - beat * 0.22;
    b.wingB.rotation.y = -b.wingA.rotation.y;
    b.body.rotation.x = go * 0.3;
    b.head.rotation.x = -go * 0.22 + sin(t * 1.6) * 0.04;
    b.tail.rotation.y = sin(t * 2.2) * 0.28;
    b.tip.rotation.y = sin(t * 2.2 - 0.8) * 0.4;
    b.legA.rotation.x = 0.25 + go * 0.4 + sin(t * 3) * 0.08;
    b.legB.rotation.x = 0.25 + go * 0.4 - sin(t * 3) * 0.08;
    b.armA.rotation.x = b.armB.rotation.x = sin(t * 2.4) * 0.12;
    return sin(t * 6.4 + 2.4) * 0.06 + sin(t * 1.4) * 0.05;
  },
  kelinci(b, t, go) {
    const hop = abs(sin(t * 6.5)) * go, turn = cos(t * 6.5) * (sin(t * 6.5) > 0 ? 1 : -1) * go;
    b.body.rotation.x = -turn * 0.3;
    b.head.rotation.x = turn * 0.2;
    b.earA.rotation.x = b.earB.rotation.x = turn * 0.4 - go * 0.25 + sin(t * 1.7) * 0.05;
    b.earB.rotation.z = -max(0, sin(t * 1.1) - 0.9) * 4;
    b.legA.rotation.x = b.legB.rotation.x = hop * 0.9;
    b.head.rotation.y = (1 - go) * sin(t * 0.7) * 0.25;
    return hop * 0.42;
  },
  rubah(b, t, go) {
    four(b, t, go, 12, 0.75);
    b.tail.rotation.y = sin(t * (2.4 + go * 4)) * 0.32;
    b.tail.rotation.x = go * 0.35;
    b.head.rotation.y = (1 - go) * sin(t * 0.8) * 0.3;
    b.head.rotation.x = go * 0.1 + sin(t * 2) * 0.03;
    b.earA.rotation.z = max(0, sin(t * 1.3) - 0.92) * 4;
    b.body.rotation.z = sin(t * 12) * 0.04 * go;
    return abs(sin(t * 12)) * 0.07 * go;
  },
  kura(b, t, go) {
    four(b, t, go, 7, 0.55);
    b.body.rotation.z = sin(t * 7) * 0.06 * go;
    b.head.rotation.x = sin(t * 1.5) * 0.07;
    b.head.position.z += sin(t * 1.5) * 0.03 + sin(t * 7) * 0.04 * go;
    b.head.rotation.y = (1 - go) * sin(t * 0.6) * 0.3;
    b.sprout.rotation.z = sin(t * 2.6) * 0.14;
    b.sprout.rotation.x = -go * 0.25;
    b.tail.rotation.y = sin(t * 5) * 0.3;
    return 0;
  },
};

export class Creature {
  constructor(id) {
    const { bones, names, geometry } = bodyOf(id);
    this.id = id;
    this.fly = PETS[id].fly ?? 0;
    this.root = new THREE.Group();
    this.bones = {};
    this.rest = {};
    for (const name of names) {
      const [parent, ...at] = bones[name], bone = (this.bones[name] = new THREE.Bone());
      const from = parent ? bones[parent].slice(1) : [0, 0, 0];
      this.rest[name] = new THREE.Vector3(...at.map((v, i) => v - from[i]));
      bone.position.copy(this.rest[name]);
      this.bones[parent]?.add(bone);
    }
    this.mesh = new THREE.SkinnedMesh(geometry, craftedMaterial.clone());
    this.mesh.boundingSphere = geometry.boundingSphere;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.add(this.bones[names[0]]);
    this.mesh.updateMatrixWorld(true);
    this.mesh.bind(new THREE.Skeleton(names.map((name) => this.bones[name])));
    this.root.add(this.mesh);
    this.time = Math.random() * 10;
    this.go = 0;
    this.state = 'idle';
    this.age = 0;
  }

  // Loops keep going if already active; the others always start again.
  play(state) {
    if (state === this.state && !(state in ONCE)) return;
    this.state = state;
    this.age = 0;
  }

  get duration() {
    return ONCE[this.state] ?? 1;
  }

  get progress() {
    return min(1, this.age / this.duration);
  }

  get done() {
    return this.state in ONCE && this.age >= this.duration;
  }

  // Where its breath and sparks come from.
  get mouth() {
    const head = this.bones.head.getWorldPosition(new THREE.Vector3()), turn = this.root.rotation.y, size = this.root.scale.x;
    return head.add(new THREE.Vector3(sin(turn) * 0.6, 0.25, cos(turn) * 0.6).multiplyScalar(size));
  }

  update(dt) {
    this.age += dt;
    const speed = SPEED[this.state] ?? 0;
    this.go += (speed - this.go) * (1 - Math.exp(-dt * 9));
    this.time += dt;
    const { bones: b, mesh, time, state, id, fly } = this, p = this.progress;
    for (const name in b) {
      b[name].rotation.set(0, 0, 0);
      b[name].position.copy(this.rest[name]);
      b[name].scale.setScalar(1);
    }
    mesh.rotation.set(0, 0, 0);
    mesh.position.set(0, fly + MOVES[id](b, time, this.go), 0);
    let wide = 1, tall = 1;
    const breath = sin(time * 2.4) * 0.018 * (1 - this.go);
    tall += breath;
    wide -= breath * 0.5;

    if (state === 'spawn') wide = tall = max(0.001, spring(p));
    else if (state === 'taunt') {
      mesh.position.y += abs(sin(p * PI * 2)) * 0.4 * (1 - p * 0.5);
      mesh.rotation.z = sin(p * 26) * 0.1 * (1 - p);
    } else if (state === 'aim') { // draws breath
      b.body.rotation.x -= smooth(p * 1.6) * 0.4;
      b.head.rotation.x -= smooth(p * 1.6) * 0.3;
      wide += smooth(p) * 0.08;
    } else if (state === 'attack') {
      const back = hill(p, 0, 0.3, 0.38, 0.52), strike = hill(p, 0.4, 0.54, 0.62, 1);
      b.body.rotation.x += strike * 0.6 - back * 0.45;
      b.head.rotation.x += strike * 0.1 - back * 0.25;
      mesh.position.z = strike * 0.75 - back * 0.3;
      mesh.position.y += strike * 0.12;
      if (b.jaw) b.jaw.rotation.x = strike * 0.7;
    } else if (state === 'skill') this.perform(p);
    else if (state === 'hit' || state === 'hitBig') {
      const hurt = (1 - p) * (state === 'hit' ? 1 : 1.7);
      mesh.rotation.x = -hurt * 0.3;
      mesh.rotation.z = sin(p * 18) * 0.12 * hurt;
      mesh.position.z = -hurt * 0.2;
      tall -= hurt * 0.1;
      wide += hurt * 0.07;
    } else if (state === 'happy') {
      mesh.position.y += abs(sin(p * PI * 2)) * 0.7;
      mesh.rotation.y = smooth(p) * PI * 2;
    } else if (state === 'death') { // spins, and is gone in a puff
      mesh.rotation.y = p * p * 14;
      mesh.position.y += smooth(p * 1.4) * 0.7;
      wide = tall = max(0.001, p < 0.35 ? 1 + p * 0.4 : 1.14 * (1 - smooth((p - 0.35) / 0.6)));
    }
    mesh.scale.set(wide, tall, wide);
  }

  // Its own skill as a pet.
  perform(p) {
    const { bones: b, mesh, id } = this, back = hill(p, 0, 0.25, 0.35, 0.45), out = hill(p, 0.38, 0.48, 0.8, 1);
    if (id === 'kura') { // hides in its shell, leaps, spins and comes down hard
      const inside = hill(p, 0.02, 0.16, 0.84, 0.98);
      for (const part of ['head', 'legA', 'legB', 'legC', 'legD', 'tail']) b[part].scale.setScalar(max(0.01, 1 - inside));
      mesh.position.y += sin(clamp((p - 0.1) / 0.62) * PI) * 2.6;
      mesh.rotation.y = smooth((p - 0.1) / 0.62) * PI * 6;
    } else if (id === 'burung' || id === 'kupu') {
      mesh.position.y += hill(p, 0, 0.35, 0.7, 1) * 0.9;
      mesh.rotation.y = smooth(p / 0.6) * PI * 4;
      if (id === 'burung') b.wingA.rotation.z = -(b.wingB.rotation.z = 0.25);
    } else if (id === 'kelinci') {
      mesh.position.y += hill(p, 0.02, 0.28, 0.32, 0.48) * 1.5;
      mesh.rotation.x = smooth(p / 0.46) * PI * 2;
      b.earA.rotation.z = -out * 0.5;
      b.earB.rotation.z = out * 0.5;
    } else {
      b.body.rotation.x += out * 0.35 - back * 0.55;
      b.head.rotation.x += out * 0.05 - back * 0.4;
      mesh.position.z = out * 0.25 - back * 0.25;
      if (b.jaw) b.jaw.rotation.x = out * 0.8;
      if (id === 'rubah') {
        b.tail.rotation.x = -back * 0.7 + out * 0.4;
        mesh.position.x = sin(p * 80) * 0.03 * back;
      }
    }
  }

  dispose() {
    this.root.removeFromParent();
    this.mesh.skeleton.dispose();
    this.mesh.material.dispose();
  }
}
