import * as THREE from 'three';
import { createCharacter, giveRoom } from './characters/kaykit.js';
import { Wardrobe } from './look.js';
import { craftedMaterial, part, join, crown } from './world/props.js';

// Everybody who isn't the hero or an enemy: villagers, townsfolk, the princess and her father.
// They are put together from the same wardrobe the hero uses.
const PLAIN = { head: 'Knight', hair: '', skin: '', hat: 'none', body: 'Rogue', cloth: '', cape: 'none' };

const round = (points) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), 18);

// A wide skirt, hanging from the hips.
const gown = (main, trim) => join(
  part(round([[0.6, -0.36], [0.55, -0.18], [0.44, 0.02], [0.33, 0.2]]), main, { top: new THREE.Color(main).lerp(new THREE.Color(0xffffff), 0.35) }),
  part(round([[0.585, -0.37], [0.625, -0.355], [0.6, -0.3], [0.58, -0.26]]), trim),
  part(round([[0.35, 0.16], [0.4, 0.19], [0.36, 0.24]]), trim),
  ...[0, 1, 2, 3, 4, 5].map((i) => part(new THREE.SphereGeometry(1, 8, 6), 0xfff4d8, { at: [Math.sin(i * 1.047) * 0.53, -0.14, Math.cos(i * 1.047) * 0.53], size: [0.05, 0.05, 0.05] })));

function wear(root, bone, geometry, { y = 0, scale = 1, tilt = 0 } = {}) {
  const mesh = new THREE.Mesh(geometry, craftedMaterial);
  mesh.position.y = y;
  mesh.rotation.x = tilt;
  mesh.scale.setScalar(scale);
  mesh.castShadow = true;
  root.getObjectByName(bone).add(mesh);
  return mesh;
}

// The heroes' faces look determined. This turns the eyebrows (small loose pieces above the eyes) of
// peaceful people the other way, and gives them a little blush.
const kind = new Map();
function soften(root) {
  let face;
  root.traverse((o) => {
    if (/_Head$/.test(o.name) && o.isSkinnedMesh) face = o;
  });
  if (!kind.has(face.name)) kind.set(face.name, kindly(face.geometry.clone()));
  face.geometry = kind.get(face.name);
  const cheeks = join(...[-1, 1].map((side) => part(new THREE.SphereGeometry(1, 10, 6), 0xf08a8a, { at: [side * 0.3, 0.27, 0.36], turn: [0, side * 0.6, 0], size: [0.07, 0.04, 0.02] })));
  wear(root, 'head', cheeks);
}

function kindly(geometry) {
  const { index, attributes: { position: p } } = geometry;
  const of = Array.from({ length: p.count }, (_, i) => i), root = (i) => (of[i] === i ? i : (of[i] = root(of[i])));
  const same = {};
  for (let i = 0; i < p.count; i++) of[root(i)] = root((same[[p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(4))] ??= i));
  for (let i = 0; i < index.count; i += 3) for (const k of [1, 2]) of[root(index.getX(i + k))] = root(index.getX(i));
  const pieces = Map.groupBy(of.keys(), root);
  for (const piece of pieces.values()) {
    const inside = piece.every((i) => Math.abs(p.getX(i)) > 0.04 && Math.abs(p.getX(i)) < 0.38 && p.getY(i) > 1.62 && p.getY(i) < 1.92 && p.getZ(i) > 0.2);
    if (!inside) continue;
    const middle = piece.reduce((sum, i) => sum + p.getY(i), 0) / piece.length;
    for (const i of piece) {
      const out = Math.abs(p.getX(i)) - 0.2;
      p.setY(i, middle + 0.035 + (p.getY(i) - middle - out * 0.35) * 0.62 - out * 0.18 - out * out * 1.6);
    }
  }
  return geometry;
}

// look: what they wear (see look.js) · dress: [colour, trim] of a gown · royal: wears a crown · gentle: has a friendly face
export async function createPerson({ look, dress, royal, gentle = !!dress, hold }) {
  const person = await createCharacter('characters/Knight.glb', { hold });
  const { root } = person;
  (await Wardrobe.create(root)).clothe({ ...PLAIN, ...look });
  giveRoom(root);
  if (gentle) soften(root);
  if (dress) wear(root, 'hips', gown(...dress));
  if (royal) wear(root, 'head', crown(), { y: royal === 'small' ? 0.93 : 0.9, scale: royal === 'small' ? 0.52 : 0.8, tilt: -0.08 });
  return person;
}

export const PRINCESS = {
  look: { head: 'Rogue', hair: '#e9c46a', skin: '#f0c09a', body: 'Mage', cloth: '#e06aa8' },
  dress: [0xe65f9f, 0xffd36b], royal: 'small', hold: {},
};
