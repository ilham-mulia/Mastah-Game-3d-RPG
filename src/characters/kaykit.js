import * as THREE from 'three';
import { loadGLTF, instance } from '../assets.js';

// Every KayKit character shares one skeleton ("Rig_Medium"), so the animation
// library loads once and drives the hero, NPCs and skeleton enemies alike.
const ANIMATION_FILES = ['General', 'MovementBasic', 'MovementAdvanced', 'CombatMelee', 'CombatRanged', 'Simulation', 'Special', 'Tools']
  .map((set) => `animations/Rig_Medium_${set}.glb`);

let clipLibrary;

// Map of clip name → AnimationClip across all animation sets.
export function loadClips() {
  clipLibrary ??= Promise.all(ANIMATION_FILES.map(loadGLTF)).then((files) => {
    const clips = new Map();
    for (const file of files) {
      for (const clip of file.animations) if (clip.name !== 'T-Pose') clips.set(clip.name, clip);
    }
    return clips;
  });
  return clipLibrary;
}

// GLTFLoader strips dots from node names, so "handslot.r" arrives as "handslotr".
const SLOTS = { right: 'handslotr', left: 'handslotl' };

// Room for every movement. Otherwise three.js measures a character in the pose it is first seen in,
// and leaves it out of the picture once it has climbed out of the ground.
const ROOM = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 2.8);
export function giveRoom(root) {
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    o.boundingSphere = ROOM.clone();
    o.frustumCulled = true;
  });
}

// `path` is relative to the asset root, e.g. 'characters/Knight.glb'.
// `hold` puts weapon/prop models in the hands: { right: 'weapons/sword_1handed.gltf' }.
export async function createCharacter(path, { hold = {} } = {}) {
  const [root, clips] = await Promise.all([instance(path), loadClips()]);
  for (const [hand, item] of Object.entries(hold)) {
    const slot = root.getObjectByName(SLOTS[hand]);
    if (slot && item) slot.add(await instance(item));
  }
  giveRoom(root);
  return { root, clips };
}

// One clip made of pieces of others: [name, from, to, speed], in seconds of the original.
function splice(root, clips, parts) {
  const pieces = parts.map(([name, from, to, speed = 1]) => ({ from, speed, time: (to - from) / speed, tracks: new Map(clips.get(name).tracks.map((t) => [t.name, t])) }));
  const tracks = [];
  for (const name of new Set(pieces.flatMap((piece) => [...piece.tracks.keys()]))) {
    const { nodeName, propertyName } = THREE.PropertyBinding.parseTrackName(name);
    const rest = root.getObjectByName(nodeName)?.[propertyName].toArray();
    if (!rest) continue;
    const times = [], values = [];
    let start = 0, Track;
    for (const { from, speed, time, tracks: own } of pieces) {
      const track = own.get(name), curve = track?.createInterpolant();
      Track ??= track?.constructor;
      const frames = Math.ceil(time * 40);
      for (let i = start ? 1 : 0; i <= frames; i++) {
        const t = (i / frames) * time;
        times.push(start + t);
        values.push(...(curve ? curve.evaluate(from + t * speed) : rest));
      }
      start += time;
    }
    tracks.push(new Track(name, times, values));
  }
  return new THREE.AnimationClip(parts.map(([name]) => name).join(), pieces.reduce((sum, { time }) => sum + time, 0), tracks);
}

// Wraps an AnimationMixer with named states and cross-fades between them.
// states: { name: { clip, loop = true, speed = 1 } }, or { name: { parts } } for a spliced one
export class Animator {
  constructor(root, clips, states) {
    this.mixer = new THREE.AnimationMixer(root);
    this.states = {};
    this.actions = {};
    const used = new Set();
    for (const [state, original] of Object.entries(states)) {
      const def = (this.states[state] = original.parts ? { ...original, loop: false } : original);
      let clip = def.parts ? splice(root, clips, def.parts) : clips.get(def.clip);
      if (!clip) {
        console.warn(`Animation "${def.clip}" not found for state "${state}"`);
        continue;
      }
      if (used.has(clip)) clip = clip.clone(); // the same movement at another speed
      used.add(clip);
      const action = this.mixer.clipAction(clip);
      action.setLoop(def.loop === false ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
      action.clampWhenFinished = true;
      action.timeScale = def.speed ?? 1;
      this.actions[state] = action;
    }
    this.state = null;
  }

  // Loops keep playing if already active; one-shots always restart.
  play(state, fade = 0.15) {
    const def = this.states[state];
    const next = this.actions[state];
    if (!next || (state === this.state && def.loop !== false)) return;
    const prev = this.state ? this.actions[this.state] : null;
    next.reset().setEffectiveWeight(1).fadeIn(fade).play();
    if (prev && prev !== next) prev.fadeOut(fade);
    this.state = state;
  }

  get action() {
    return this.actions[this.state];
  }

  // Seconds the current state takes at its playback speed.
  get duration() {
    return this.action.getClip().duration / Math.abs(this.action.timeScale);
  }

  get progress() {
    const a = this.action;
    return Math.min(1, a.time / a.getClip().duration);
  }

  get done() {
    return this.states[this.state]?.loop === false && this.progress >= 0.999;
  }

  // Real-time length of a state's clip, before it is played.
  durationOf(state) {
    const a = this.actions[state];
    return a ? a.getClip().duration / Math.abs(a.timeScale) : 0;
  }

  update(dt) {
    this.mixer.update(dt);
  }
}
