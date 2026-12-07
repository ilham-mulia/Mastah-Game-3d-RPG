import * as THREE from 'three';
import { craftedMaterial, part, join, mushroom, hammer, flower } from './world/props.js';
import { PETS, eggOf } from './pets/kinds.js';

// Everything that fits in Arka's bag.
//   heal: share of his HP or MP it gives back · max: how many he can carry
//   color: of its glow and of the "+1" text · quest: belongs to a quest, not to him
//   egg: the pet that hatches from it
const box = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.SphereGeometry(1, 12, 8);
const gem = new THREE.CylinderGeometry(0.16, 0.2, 0.6, 6);
const tip = new THREE.ConeGeometry(0.16, 0.26, 6);

// A six-sided crystal standing at x, z and leaning outwards.
export function crystal(x, z, size, hex, top) {
  const lean = [z * 0.9, 0, -x * 0.9];
  const up = new THREE.Vector3(0, 1, 0).applyEuler(new THREE.Euler(...lean));
  const at = (far) => [x + up.x * far * size, up.y * far * size, z + up.z * far * size];
  return [part(gem, hex, { at: at(0.3), turn: lean, size: [size, size, size], top }), part(tip, top, { at: at(0.73), turn: lean, size: [size, size, size], top: 0xffffff })];
}

// A lump of stone with flat faces. `seed` gives each its own shape.
export function lump(hex, { seed = 1, size = [1, 1, 1], at, top } = {}) {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const bump = Math.sin(v.x * 7 + seed * 3.1) * Math.cos(v.z * 6 + seed) + Math.sin(v.y * 5 + seed * 1.7);
    v.multiplyScalar(0.9 + bump * 0.1).toArray(p.array, i * 3);
  }
  geo.computeVertexNormals();
  return part(geo, hex, { size, at, top });
}

// An egg with spots in a second colour all around.
function egg(hex, spots) {
  const shell = new THREE.SphereGeometry(1, 20, 14), p = shell.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setXYZ(i, p.getX(i) * (1 - p.getY(i) * 0.2), p.getY(i) * 1.18, p.getZ(i) * (1 - p.getY(i) * 0.2));
  shell.computeVertexNormals();
  const base = new THREE.Color(hex);
  const dots = Array.from({ length: 11 }, (_, i) => {
    const up = 0.92 - (i / 10) * 1.6, a = i * 2.4, flat = Math.sqrt(1 - up * up), size = 0.065 + (i % 3) * 0.025;
    const wide = up > 0 ? 1 - up * 0.2 : 1, tall = up > 0 ? 1.18 : 1;
    return part(ball, spots, { at: [Math.sin(a) * flat * wide * 0.34, 0.36 + up * tall * 0.36, Math.cos(a) * flat * wide * 0.34], turn: [Math.acos(up), a, 0], size: [size, 0.02, size] });
  });
  return join(part(shell, base.clone().multiplyScalar(0.62), { at: [0, 0.36, 0], size: [0.34, 0.36, 0.34], top: base.clone().lerp(new THREE.Color(0xffffff), 0.35) }), ...dots);
}

export const ITEMS = {
  hp: { name: 'Ramuan HP', note: 'Memulihkan setengah HP. Jatuh dari musuh.', heal: { hp: 0.5 }, max: 10, color: 0xff4d3d },
  mp: { name: 'Ramuan MP', note: 'Memulihkan setengah MP. Jatuh dari musuh.', heal: { mp: 0.5 }, max: 10, color: 0x3f8dff },
  apel: { name: 'Apel Lumira', note: 'Memulihkan seperempat HP. Jatuh di bawah pohon.', heal: { hp: 0.25 }, color: 0xff6a4d, size: 1.1,
    shape: () => join(part(ball, 0xb32418, { at: [0, 0.3, 0], size: [0.32, 0.3, 0.32], top: 0xff5a3d }), part(box, 0x5d3d22, { at: [0.02, 0.65, 0], turn: [0, 0, -0.2], size: [0.045, 0.2, 0.045] }), part(ball, 0x5da83a, { at: [0.15, 0.66, 0], turn: [0, 0, 0.4], size: [0.15, 0.03, 0.08] })) },
  embun: { name: 'Bunga embun', note: 'Memulihkan seperempat MP. Mekar di tepi sungai.', heal: { mp: 0.25 }, color: 0x6fc8ff, size: 2.1, shape: () => flower(0x5fb4ff, 0xffffff) },
  tulang: { name: 'Tulang tengkorak', note: 'Bahan tempa. Jatuh dari tengkorak mana pun.', color: 0xf3ead2, size: 1.1,
    shape: () => join(part(new THREE.CylinderGeometry(0.07, 0.07, 0.7, 8), 0xd9cba8, { at: [0, 0.35, 0], turn: [0, 0, 0.9], top: 0xf6eeda }),
      ...[[-0.3, 0.05], [-0.21, 0.17], [0.3, 0.65], [0.21, 0.53]].map(([x, y]) => part(ball, 0xe4d8b8, { at: [x, y + 0.02, 0], size: [0.11, 0.11, 0.11], top: 0xfaf4e4 }))) },
  bijih: { name: 'Bijih besi', note: 'Bahan tempa. Cangkul batu berbintik jingga.', color: 0xffa35c, size: 1,
    shape: () => join(lump(0x6b7078, { seed: 2, size: [0.4, 0.32, 0.36], at: [0, 0.3, 0], top: 0xa4abb5 }),
      ...[[0.26, 0.42, 0.2], [-0.2, 0.46, 0.22], [0.05, 0.22, 0.34], [-0.3, 0.25, 0.1], [0.1, 0.58, 0]].map(([x, y, z]) => part(ball, 0xd8692a, { at: [x, y, z], size: [0.1, 0.09, 0.1], top: 0xffb070 }))) },
  kristal: { name: 'Kristal petir', note: 'Bahan tempa mulai +5. Cangkul gugusan kristal biru.', color: 0x7fe0ff, size: 1,
    shape: () => join(...crystal(0, 0, 1, 0x2a9fe0, 0xb5f2ff), ...crystal(0.16, 0.08, 0.62, 0x2a8fd8, 0xa5e8ff), ...crystal(-0.15, 0.1, 0.5, 0x2a8fd8, 0xa5e8ff)) },
  inti: { name: 'Inti kutukan', note: 'Bahan tempa mulai +9. Jatuh dari prajurit, penyihir, dan Raja Tengkorak.', color: 0xc58bff, size: 1,
    shape: () => join(part(new THREE.OctahedronGeometry(0.34), 0x5a1f9c, { at: [0, 0.45, 0], size: [1, 1.25, 1], top: 0xe0b0ff }),
      part(new THREE.TorusGeometry(0.42, 0.04, 6, 24), 0xd9901c, { at: [0, 0.45, 0], turn: [1.2, 0.3, 0], top: 0xffd97a })) },
  jamur: { name: 'Jamur bintang', color: 0xffd54a, size: 1.25, quest: true, shape: () => mushroom({ cap: 0xffc928, dots: 0xfffbe0 }) },
  halaman: { name: 'Halaman kitab', color: 0xffd54a, size: 1, quest: true,
    shape: () => join(part(box, 0xe9d9b0, { at: [0, 0.3, 0], turn: [0, 0.3, 0.15], size: [0.7, 0.04, 0.9], top: 0xfff6dc }), part(box, 0x7a5ab0, { at: [0.05, 0.33, 0], turn: [0, 0.3, 0.15], size: [0.4, 0.02, 0.5] })) },
  bulu: { name: 'Bulu fajar', note: 'Bahan tempa sayap. Jatuh dari bayangan dan barang di Arunika Lama.', color: 0xffd36b, size: 1.1,
    shape: () => join(part(new THREE.SphereGeometry(1, 10, 6), 0xffb02e, { at: [0, 0.45, 0], turn: [0, 0, 0.5], size: [0.12, 0.42, 0.04], top: 0xfff3c0 }), part(new THREE.CylinderGeometry(0.015, 0.02, 0.9, 5), 0xe0a52e, { at: [0, 0.4, 0], turn: [0, 0, 0.5] })) },
  palu: { name: 'Palu pandai besi', color: 0xffd54a, size: 1, tilt: 0.9, quest: true, shape: hammer },
  surat: { name: 'Surat tanpa nama', color: 0xffd54a, size: 1, quest: true,
    shape: () => join(part(box, 0xe9d9b0, { at: [0, 0.35, 0], size: [0.8, 0.55, 0.05], top: 0xfff6dc }), part(ball, 0xb3261e, { at: [0, 0.35, 0.03], size: [0.1, 0.1, 0.04] })) },
};

for (const [id, { name, egg: title, color, spots }] of Object.entries(PETS)) {
  ITEMS[eggOf(id)] = { name: title, note: `Menetas jadi ${name}.`, color, size: 1.15, egg: id, shape: () => egg(color, spots) };
}

const shapes = new Map();
export function shapeOf(id) {
  if (!shapes.has(id)) shapes.set(id, ITEMS[id].shape());
  return shapes.get(id);
}

// Round flask: liquid, glass around it, neck and cork.
const point = (x, y) => new THREE.Vector2(x, y);
const glassGeo = new THREE.LatheGeometry(
  [point(0, 0), point(0.18, 0.01), point(0.31, 0.13), point(0.34, 0.28), point(0.28, 0.43), point(0.14, 0.54), point(0.11, 0.6), point(0.11, 0.7), point(0.15, 0.72), point(0.15, 0.76)], 22);
const liquidGeo = new THREE.LatheGeometry(
  [point(0, 0.03), point(0.17, 0.04), point(0.28, 0.14), point(0.305, 0.28), point(0.27, 0.39), point(0, 0.39)], 22);
const corkGeo = new THREE.CylinderGeometry(0.11, 0.09, 0.2, 12).translate(0, 0.8, 0);
const glass = new THREE.MeshStandardMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.32, roughness: 0.1, depthWrite: false, side: THREE.DoubleSide });
const cork = new THREE.MeshStandardMaterial({ color: 0xa9713d, roughness: 0.9 });

// The thing itself, as it lies in the world.
export function makeItem(id) {
  const { color, shape, size = 1, tilt = 0 } = ITEMS[id];
  const group = new THREE.Group();
  if (shape) {
    const mesh = new THREE.Mesh(shapeOf(id), craftedMaterial);
    mesh.scale.setScalar(size);
    mesh.rotation.z = tilt;
    mesh.castShadow = true;
    group.add(mesh);
  } else {
    const liquid = new THREE.Mesh(liquidGeo, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, roughness: 0.4 }));
    liquid.castShadow = true;
    group.add(liquid, new THREE.Mesh(glassGeo, glass), new THREE.Mesh(corkGeo, cork));
  }
  return group;
}
