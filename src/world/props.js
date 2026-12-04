import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Things the asset packs don't have, built from simple shapes with painted corners so they
// match: mushrooms, flowers, lanterns, gravestones, pillars, braziers, the bridge.
export const craftedMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });

const color = new THREE.Color();

// One painted shape. `at`, `turn` and `size` place it inside the finished thing; `top` blends
// to a second colour toward the upper end.
export function part(geometry, hex, { at = [0, 0, 0], turn = [0, 0, 0], size = [1, 1, 1], top } = {}) {
  const geo = geometry.index ? geometry.clone() : geometry.clone().setIndex([...Array(geometry.attributes.position.count).keys()]);
  geo.deleteAttribute('uv');
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const base = new THREE.Color(hex), tip = new THREE.Color(top ?? hex);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    color.lerpColors(base, tip, (pos.getY(i) - min.y) / (max.y - min.y || 1)).toArray(colors, i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...turn)), new THREE.Vector3(...size)));
}
export const join = (...parts) => mergeGeometries(parts);

const box = new THREE.BoxGeometry(1, 1, 1);
const cylinder = (top, bottom, height, sides = 10) => new THREE.CylinderGeometry(top, bottom, height, sides);
const ball = new THREE.SphereGeometry(1, 10, 7);
const ball5 = new THREE.SphereGeometry(1, 5, 4);
const v2 = (x, y) => new THREE.Vector2(x, y);

export function mushroom({ cap = 0xd8372b, dots = 0xfff3dc } = {}) {
  const dome = new THREE.LatheGeometry([v2(0.54, 0.22), v2(0.51, 0.34), v2(0.39, 0.5), v2(0.2, 0.6), v2(0, 0.62)], 14);
  const gills = new THREE.LatheGeometry([v2(0, 0.28), v2(0.14, 0.27), v2(0.46, 0.2), v2(0.54, 0.22)], 14);
  const spots = [[0, 0.61, 0, 0.11], ...[0, 1, 2, 3, 4].map((i) => {
    const a = i * 1.257;
    return [Math.sin(a) * 0.34, 0.47, Math.cos(a) * 0.34, 0.08 + (i % 2) * 0.025];
  })].map(([x, y, z, r]) => part(ball, dots, { at: [x, y, z], size: [r, r * 0.55, r] }));
  return join(
    part(new THREE.LatheGeometry([v2(0.17, 0), v2(0.13, 0.12), v2(0.1, 0.3)], 10), 0xd9c49c, { top: 0xfff2d8 }),
    part(gills, 0xe6cfa6), part(dome, new THREE.Color(cap).multiplyScalar(0.7), { top: cap }), ...spots);
}

export function flower(petal, heart = 0xffd23f) {
  const petals = [0, 1, 2, 3, 4].map((i) => {
    const a = i * 1.257;
    return part(ball, petal, { at: [Math.sin(a) * 0.1, 0.47, Math.cos(a) * 0.1], turn: [0, a, 0], size: [0.065, 0.025, 0.1] });
  });
  return join(part(cylinder(0.012, 0.02, 0.46, 4), 0x4d8a34, { at: [0, 0.23, 0] }),
    part(ball, 0x5d9c3c, { at: [0.07, 0.16, 0], turn: [0, 0, 0.5], size: [0.09, 0.015, 0.04] }),
    part(ball, heart, { at: [0, 0.49, 0], size: [0.05, 0.035, 0.05] }), ...petals);
}

// A tuft of ripe wheat.
export function wheat() {
  const stalks = [[0, 0, 0.05], [0.16, 0.1, 0.16], [-0.15, 0.08, -0.14], [0.05, -0.17, 0.1], [-0.1, -0.12, -0.18]].flatMap(([x, z, lean], i) => {
    const height = 0.95 + (i % 3) * 0.14;
    return [
      part(cylinder(0.012, 0.02, height, 3), 0xa88a2c, { at: [x + lean * 0.3, height / 2, z], turn: [0, 0, -lean], top: 0xe3bb4a }),
      part(ball5, 0xd9a028, { at: [x + lean * 0.85, height + 0.08, z], turn: [0, 0, -lean * 2], size: [0.055, 0.17, 0.055], top: 0xffdf7a }),
    ];
  });
  return join(...stalks);
}

export const lantern = () => join(
  part(cylinder(0.09, 0.13, 2.7, 6), 0x5a3820, { at: [0, 1.35, 0], top: 0x7d5230 }),
  part(box, 0x6b4527, { at: [0.28, 2.55, 0], size: [0.75, 0.1, 0.1] }),
  part(box, 0x6b4527, { at: [0.2, 2.36, 0], turn: [0, 0, 0.7], size: [0.42, 0.07, 0.07] }),
  part(cylinder(0.03, 0.22, 0.14, 6), 0x3a3f4a, { at: [0.56, 2.4, 0] }),
  part(cylinder(0.17, 0.13, 0.06, 6), 0x3a3f4a, { at: [0.56, 2.02, 0] }));
export const LANTERN_GLASS = new THREE.Vector3(0.56, 2.19, 0);

export function gravestone(kind) {
  const stone = [0x6f7480, 0x7b7f86, 0x646b78][kind];
  const body = part(box, stone, { at: [0, 0.55, 0], size: [0.8, 1.1, 0.22], top: 0x9aa0a8 });
  if (kind === 0) return join(body, part(cylinder(0.4, 0.4, 0.22, 14), 0x9aa0a8, { at: [0, 1.1, 0], turn: [Math.PI / 2, 0, 0] }), mound());
  if (kind === 1) return join(part(box, stone, { at: [0, 0.8, 0], size: [0.24, 1.6, 0.22], top: 0x9aa0a8 }), part(box, 0x8d929a, { at: [0, 1.1, 0], size: [0.95, 0.24, 0.22] }), mound());
  return join(part(box, stone, { at: [0, 0.4, 0], turn: [0.12, 0, 0.14], size: [0.85, 0.8, 0.24], top: 0x9aa0a8 }), mound());
}
const mound = () => part(ball, 0x5a4a3a, { at: [0, 0, 0.75], size: [0.55, 0.2, 0.95] });

// Round stone pillar, whole or broken off at `height`.
export function pillar(height) {
  return join(
    part(box, 0x5c616c, { at: [0, 0.22, 0], size: [2, 0.44, 2] }),
    part(cylinder(0.72, 0.82, height, 10), 0x686d79, { at: [0, 0.44 + height / 2, 0], top: 0x9a9fa9 }),
    height > 4
      ? part(box, 0x8b909a, { at: [0, 0.6 + height, 0], size: [1.9, 0.4, 1.9] })
      : part(cylinder(0.3, 0.7, 0.5, 7), 0x90959f, { at: [0.12, 0.6 + height, 0], turn: [0.3, 0, 0.25] }));
}

export const brazier = () => join(
  part(cylinder(0.3, 0.45, 0.3, 8), 0x4a4e59, { at: [0, 0.15, 0] }),
  part(cylinder(0.12, 0.16, 0.9, 8), 0x3c404a, { at: [0, 0.7, 0] }),
  part(cylinder(0.58, 0.28, 0.42, 8), 0x555a66, { at: [0, 1.3, 0] }),
  part(ball, 0x2a1638, { at: [0, 1.48, 0], size: [0.5, 0.12, 0.5] }));

export const campfire = () => join(
  ...[0, 1, 2, 3, 4, 5, 6].map((i) => part(ball, 0x8a8d90, { at: [Math.sin(i * 0.9) * 0.95, 0.12, Math.cos(i * 0.9) * 0.95], size: [0.3, 0.24, 0.26] })),
  ...[0, 1, 2, 3].map((i) => part(cylinder(0.11, 0.13, 1.5, 6), 0x4a2d18, { at: [Math.sin(i * 1.57) * 0.3, 0.38, Math.cos(i * 1.57) * 0.3], turn: [Math.cos(i * 1.57) * -0.9, 0, Math.sin(i * 1.57) * 0.9], top: 0x7a4b28 })));

// A felled trunk to sit on, lying along x.
export const log = () => join(
  part(cylinder(0.3, 0.33, 2.2, 9), 0x5d3d22, { at: [0, 0.28, 0], turn: [0, 0, Math.PI / 2], top: 0x7d5230 }),
  ...[-1.11, 1.11].map((x) => part(cylinder(0.25, 0.25, 0.02, 9), 0xd9b27a, { at: [x, 0.28, 0], turn: [0, 0, Math.PI / 2] })));

// A flower of few corners, for whole meadows.
export function daisy(petal, heart = 0xffc93a) {
  const star = new THREE.CircleGeometry(1, 10), p = star.attributes.position;
  for (let i = 1; i < p.count; i += 2) p.setXY(i, p.getX(i) * 0.5, p.getY(i) * 0.5);
  return join(part(cylinder(0.014, 0.02, 0.4, 3), 0x4d8a34, { at: [0, 0.2, 0] }),
    part(star, petal, { at: [0, 0.4, 0], turn: [-Math.PI / 2 + 0.2, 0, 0], size: [0.17, 0.17, 0.17] }),
    part(ball5, heart, { at: [0, 0.415, 0], size: [0.05, 0.03, 0.05] }));
}

// The wooden gate where the valley ends and the wilds begin.
export const arch = () => join(
  ...[-1, 1].flatMap((side) => [
    part(box, 0x7a7f88, { at: [side * 4.4, 0.35, 0], size: [1.15, 0.7, 1.15], top: 0xa4a9b2 }),
    part(cylinder(0.26, 0.34, 5.2, 8), 0x5a3820, { at: [side * 4.4, 3.1, 0], top: 0x8a5c34 }),
    part(box, 0x6b4527, { at: [side * 3.5, 4.9, 0], turn: [0, 0, side * 0.8], size: [1.9, 0.2, 0.22] }),
    part(ball, 0xe0a52e, { at: [side * 5.5, 5.95, 0], size: [0.2, 0.2, 0.2], top: 0xffe27a }),
  ]),
  part(box, 0x6b4022, { at: [0, 5.75, 0], size: [11, 0.42, 0.5], top: 0x9a6a3c }),
  part(box, 0x5d3d22, { at: [0, 4.95, 0], size: [8.6, 0.24, 0.3], top: 0x7d5230 }),
  ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => part(flag, [0x5cb84a, 0xffc93a, 0xe8483a][i % 3], { at: [-3.6 + i * 0.9, 4.56, 0], size: [0.9, 1.1, 0.2] })));

// The stepped stone the king's sword is stuck in.
export const altar = () => join(
  part(cylinder(3.1, 3.3, 0.22, 8), 0x50545f, { at: [0, 0.11, 0] }),
  part(cylinder(2.2, 2.4, 0.26, 8), 0x686d79, { at: [0, 0.33, 0] }),
  part(cylinder(1.1, 1.3, 0.5, 8), 0x7f848f, { at: [0, 0.7, 0] }));

// Wooden bridge along x, its deck level with the ground.
export function bridge(length, half) {
  const parts = [];
  const planks = Math.round(length / 0.62);
  for (let i = 0; i < planks; i++) {
    const x = -length / 2 + (i + 0.5) * (length / planks);
    const tone = [0x9a6a3c, 0x8c5e33, 0xa87646][(i * 7) % 3];
    parts.push(part(box, tone, { at: [x, -0.03 + ((i * 5) % 3) * 0.008, 0], turn: [0, (((i * 3) % 5) - 2) * 0.006, 0], size: [0.57, 0.12, half * 2 + 0.3] }));
  }
  for (const side of [-1, 1]) {
    const z = side * (half + 0.1);
    parts.push(part(box, 0x5d3d22, { at: [0, -0.24, side * half * 0.7], size: [length, 0.3, 0.3] }));
    parts.push(part(box, 0x7d5230, { at: [0, 1.02, z], size: [length + 0.3, 0.14, 0.16] }), part(box, 0x75492a, { at: [0, 0.58, z], size: [length, 0.1, 0.1] }));
    for (let i = 0; i <= 4; i++) {
      const x = -length / 2 + 0.2 + (i * (length - 0.4)) / 4;
      parts.push(part(box, 0x6b4527, { at: [x, 0.2, z], size: [0.24, 2, 0.24], top: 0x8a5c34 }), part(ball, 0xa87646, { at: [x, 1.25, z], size: [0.17, 0.14, 0.17] }));
    }
  }
  return join(...parts);
}

// Spiked crown for the skeleton king.
export function crown() {
  const spikes = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const a = (i / 7) * Math.PI * 2;
    return part(new THREE.ConeGeometry(0.13, 0.42, 4), 0xe09a1f, { at: [Math.sin(a) * 0.5, 0.3, Math.cos(a) * 0.5], top: 0xffe27a });
  });
  const gems = [0, 1, 2, 3, 4, 5, 6].map((i) => {
    const a = ((i + 0.5) / 7) * Math.PI * 2;
    return part(ball, 0xb02fe0, { at: [Math.sin(a) * 0.53, 0.04, Math.cos(a) * 0.53], size: [0.07, 0.07, 0.07] });
  });
  return join(part(cylinder(0.54, 0.5, 0.24, 14), 0xd9901c, { top: 0xf7c64a }), ...spikes, ...gems);
}

export const pole = () => join(part(cylinder(0.08, 0.12, 4.2, 6), 0x5a3820, { at: [0, 2.1, 0], top: 0x8a5c34 }), part(ball, 0xe0a52e, { at: [0, 4.25, 0], size: [0.16, 0.16, 0.16], top: 0xffe27a }));

// A hanging string of little flags between two points.
export function bunting(from, to) {
  const parts = [], at = new THREE.Vector3(), next = new THREE.Vector3();
  const point = (t, out) => out.lerpVectors(from, to, t).setY(from.y - Math.sin(t * Math.PI) * 0.7);
  const turn = Math.atan2(to.x - from.x, to.z - from.z), n = Math.round(from.distanceTo(to) / 0.75);
  for (let i = 0; i < n; i++) {
    point(i / n, at);
    point((i + 1) / n, next);
    const length = at.distanceTo(next), lean = Math.asin((at.y - next.y) / length);
    at.add(next).multiplyScalar(0.5);
    parts.push(part(box, 0x5a3820, { at: at.toArray(), turn: [lean, turn, 0], size: [0.03, 0.03, length] }),
      part(flag, [0xe8483a, 0xffc93a, 0x3f9be0, 0x5cb84a, 0xff8fb8][i % 5], { at: [at.x, at.y - 0.24, at.z], turn: [0, turn, 0], size: [0.04, 1, 1] }));
  }
  return join(...parts);
}
const flag = new THREE.ConeGeometry(0.24, 0.46, 4).rotateX(Math.PI).rotateY(Math.PI / 4);

// A pointed board; text goes on both sides of it.
export const BOARD = { length: 2.1, height: 0.42 };
const boardShape = new THREE.Shape([[-1.05, -0.21], [0.85, -0.21], [1.15, 0], [0.85, 0.21], [-1.05, 0.21]].map(([x, y]) => v2(x, y)));
export const board = () => part(new THREE.ExtrudeGeometry(boardShape, { depth: 0.26, bevelEnabled: false }).translate(0, 0, -0.13), 0x8a5c34, { top: 0xb98750 });
export const signpost = (boards) => part(cylinder(0.1, 0.14, 1.9 + boards * 0.5, 7), 0x4a2d18, { at: [0, (1.9 + boards * 0.5) / 2, 0], top: 0x7d5230 });

// The hoe Arka digs with. It is held like a sword: the handle runs up along y.
export const hoe = () => join(
  part(cylinder(0.05, 0.06, 1.75, 7), 0x6b4022, { at: [0, 0.45, 0], top: 0xa87646 }),
  part(box, 0x59616f, { at: [0, 1.27, 0.02], size: [0.17, 0.17, 0.2] }),
  part(box, 0x8d97a8, { at: [0, 1.2, 0.33], turn: [0.28, 0, 0], size: [0.42, 0.05, 0.56], top: 0xc3cede })).rotateY(Math.PI / 2);

// The blacksmith's lost hammer.
export const hammer = () => join(
  part(cylinder(0.06, 0.07, 1.1, 8), 0x6b4022, { at: [0, 0.55, 0], top: 0x9a6a3c }),
  part(box, 0x8d97a8, { at: [0, 1.12, 0], size: [0.66, 0.32, 0.32], top: 0xc3cede }),
  part(box, 0xe0a52e, { at: [0, 1.12, 0], size: [0.14, 0.36, 0.36] }));
