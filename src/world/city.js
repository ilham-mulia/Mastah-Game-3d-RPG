import * as THREE from 'three';
import { building, TREES, BUSHES } from '../assetList.js';
import { PLACES, CITY, TOWN, DOORS, PORTALS, WILD_END, seeded, riverX, riverHalf } from '../map.js';
import { PETS } from '../pets/kinds.js';
import { GARDENS } from './ground.js';
import { SAKURA } from './leaves.js';
import * as props from './props.js';

// Kota Arunika, the town of morning light: an avenue from the gate over the fountain square to the
// palace, gardens on both sides and a promenade along the canal.
const { part, join } = props;
const medieval = (path) => `medieval/${path}.gltf`;
const deco = (name) => medieval(`decoration/props/${name}`);
const box = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.SphereGeometry(1, 12, 8);
const tube = (top, bottom, height, sides = 20) => new THREE.CylinderGeometry(top, bottom, height, sides);
const lathe = (points, sides = 28) => new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), sides);
const pale = (hex, much = 0.2) => new THREE.Color(hex).lerp(new THREE.Color(0xffffff), much);
const { x: px, z: pz } = PLACES.city;

// The fountain: three bowls, six birds around the rim and a star on top.
const fountain = () => join(
  part(tube(5.4, 5.7, 0.28), 0x9aa3b5, { at: [0, 0.14, 0], top: 0xc9cfda }),
  part(lathe([[4.3, 0.2], [4.9, 0.2], [5, 1.05], [4.55, 1.15], [4.45, 0.45], [0, 0.4]]), 0xb9c0ce, { top: 0xf0ece0 }),
  part(tube(0.6, 1, 2.4, 12), 0xa7afc0, { at: [0, 1.5, 0], top: 0xe9e6dc }),
  part(lathe([[0.5, 2.3], [2.2, 2.75], [2.45, 3.05], [2.2, 3.1], [1.9, 2.95], [0, 2.8]]), 0xb9c0ce, { top: 0xf6f1e2 }),
  part(tube(0.32, 0.5, 1.5, 10), 0xa7afc0, { at: [0, 3.5, 0], top: 0xe9e6dc }),
  part(lathe([[0.3, 4.1], [1.1, 4.35], [1.25, 4.55], [1, 4.55], [0, 4.42]]), 0xc6ccd8, { top: 0xfff8e6 }),
  part(new THREE.OctahedronGeometry(0.55), 0xf0a92e, { at: [0, 5.5, 0], size: [1, 1.6, 1], top: 0xfff0a8 }),
  ...Object.values(PETS).flatMap(({ color }, i) => {
    const a = i * 1.047, x = Math.sin(a) * 4.75, z = Math.cos(a) * 4.75;
    return [
      part(tube(0.34, 0.42, 0.4, 10), 0x8e97aa, { at: [x, 1.3, z] }),
      part(ball, color, { at: [x, 1.78, z], turn: [0, a, 0], size: [0.26, 0.3, 0.42], top: pale(color) }),
      part(ball, color, { at: [x * 1.06, 2.14, z * 1.06], size: [0.2, 0.2, 0.2], top: pale(color) }),
      part(new THREE.ConeGeometry(0.07, 0.24, 6), 0xffb52e, { at: [x * 1.115, 2.13, z * 1.115], turn: [Math.cos(a) * 1.57, 0, -Math.sin(a) * 1.57] }),
    ];
  }));

const bench = () => join(
  ...[-0.16, 0.16].map((z) => part(box, 0x9a6a3c, { at: [0, 0.62, z], size: [2.3, 0.1, 0.27], top: 0xb98750 })),
  part(box, 0x9a6a3c, { at: [0, 1.06, -0.36], turn: [-0.15, 0, 0], size: [2.3, 0.34, 0.08], top: 0xc1925c }),
  ...[-0.9, 0.9].flatMap((x) => [part(box, 0x444c5c, { at: [x, 0.3, 0], size: [0.12, 0.6, 0.6] }), part(box, 0x444c5c, { at: [x, 0.9, -0.36], size: [0.1, 0.7, 0.1] })]));

const hedge = (length) => join(
  part(box, 0x3d7a34, { at: [0, 0.42, 0], size: [length, 0.84, 0.8], top: 0x74b548 }),
  ...Array.from({ length: Math.round(length * 1.4) }, (_, i) => part(ball, 0x4f9440, { at: [-length / 2 + 0.3 + i * 0.7, 0.82, ((i * 7) % 3) * 0.14 - 0.14], size: [0.42, 0.26, 0.4], top: 0x8ac95a })));

const rail = (length) => join(
  part(box, 0x9aa2b2, { at: [0, 0.2, 0], size: [length, 0.4, 0.7], top: 0xc4cad6 }),
  part(box, 0xb4bbc9, { at: [0, 1.15, 0], size: [length, 0.2, 0.42], top: 0xe6e8ec }),
  ...Array.from({ length: Math.round(length / 0.9) }, (_, i) => part(tube(0.12, 0.16, 0.7, 7), 0xa7afc0, { at: [-length / 2 + 0.45 + i * 0.9, 0.72, 0], top: 0xd9dde5 })));

const awning = (a, b) => join(
  ...[-1.7, 1.7].flatMap((x) => [-0.8, 0.95].map((z) => part(tube(0.08, 0.1, 2.9, 6), 0x6b4527, { at: [x, 1.45, z], top: 0x8a5c34 }))),
  ...Array.from({ length: 8 }, (_, i) => part(box, i % 2 ? a : b, { at: [-1.75 + i * 0.5, 2.95, 0.15], turn: [0.28, 0, 0], size: [0.5, 0.1, 2.7] })),
  part(box, 0x8a5c34, { at: [0, 0.95, 0.5], size: [3.5, 0.14, 1.15], top: 0xb98750 }),
  part(box, 0x7a4b28, { at: [0, 0.45, 0.95], size: [3.5, 0.9, 0.12], top: 0x9a6a3c }));
const pile = (hex, count = 11) => join(...Array.from({ length: count }, (_, i) => part(ball, hex, { at: [(i % 4) * 0.24 - 0.36 + (i > 7 ? 0.12 : 0), i > 7 ? 0.3 : 0.12, Math.floor((i % 8) / 4) * 0.25 - 0.12], size: [0.14, 0.14, 0.14], top: pale(hex) })));

const flowerbed = (hex) => join(
  part(tube(0.95, 0.8, 0.6, 10), 0x8d95a6, { at: [0, 0.3, 0], top: 0xcdd2dc }), part(ball, 0x4f8f3c, { at: [0, 0.62, 0], size: [0.85, 0.4, 0.85], top: 0x83c052 }),
  ...Array.from({ length: 11 }, (_, i) => part(ball, hex, { at: [Math.sin(i * 2.4) * (0.14 + i * 0.058), 1.02 - i * 0.024, Math.cos(i * 2.4) * (0.14 + i * 0.058)], size: [0.13, 0.1, 0.13], top: pale(hex) })));

// A tall banner with a rising sun.
const banner = (cloth) => join(
  part(tube(0.09, 0.14, 7, 8), 0x59616f, { at: [0, 3.5, 0], top: 0x9aa3b5 }), part(ball, 0xe0a52e, { at: [0, 7.1, 0], size: [0.22, 0.26, 0.22], top: 0xffe27a }),
  part(box, 0x59616f, { at: [0.62, 6.6, 0], size: [1.5, 0.09, 0.09] }), part(box, cloth, { at: [0.72, 5, 0], size: [1.2, 3.1, 0.06], top: pale(cloth, 0.3) }),
  ...[-1, 1].map((side) => part(new THREE.CircleGeometry(0.36, 16), 0xffd35a, { at: [0.72, 5.3, side * 0.045], turn: [0, side < 0 ? Math.PI : 0, 0] })),
  part(new THREE.ConeGeometry(0.6, 0.6, 4).rotateX(Math.PI).rotateY(Math.PI / 4), cloth, { at: [0.72, 3.18, 0], size: [1.4, 1, 0.07] }));

// The princess's carriage. One lies wrecked beside the road in the valley.
export const carriage = () => join(
  part(box, 0xc9437f, { at: [0, 1.75, 0], size: [2, 1.7, 2.8], top: 0xff9cc4 }), part(box, 0xf2bd42, { at: [0, 0.93, 0], size: [2.15, 0.16, 2.95] }), part(box, 0xf2bd42, { at: [0, 2.6, 0], size: [2.2, 0.14, 3] }),
  part(lathe([[1.15, 0], [1, 0.42], [0.5, 0.75], [0, 0.85]], 12), 0x8e2f63, { at: [0, 2.65, 0], size: [1, 1, 1.35], top: 0xff8fbe }), part(ball, 0xf2bd42, { at: [0, 3.65, 0], size: [0.2, 0.28, 0.2], top: 0xfff0a8 }),
  ...[-1, 1].flatMap((side) => [
    part(box, 0xbfe9ff, { at: [side * 1.01, 1.95, 0], size: [0.04, 0.8, 1] }), part(box, 0xf2bd42, { at: [side * 1.02, 1.5, 0], size: [0.06, 0.08, 1.2] }),
    ...[-1.05, 1.05].flatMap((z) => [
      part(new THREE.TorusGeometry(0.68, 0.09, 6, 18), 0x7a4b28, { at: [side * 1.2, 0.76, z], turn: [0, Math.PI / 2, 0], top: 0xf2bd42 }),
      ...[0, 1, 2].map((i) => part(box, 0xd9a03a, { at: [side * 1.2, 0.76, z], turn: [i * 1.047, 0, 0], size: [0.06, 1.3, 0.08] })),
    ]),
  ]),
  part(tube(0.06, 0.06, 2.2, 6), 0x7a4b28, { at: [0, 0.8, 2.3], turn: [Math.PI / 2, 0, 0] }));

export async function buildCity(world) {
  const rnd = seeded(31), jobs = [];
  const put = (path, spot, batch = 'built') => jobs.push(world.put(batch, path, spot));
  const prop = (name, x, z, rot = 0, collide = 'round', scale = 5) => put(deco(name), { x, z, rot, scale, collide });

  for (const [type, color, x, z, rot, scale] of TOWN) {
    put(building(type, color), { x, z, rot, scale, collide: type === 'castle' ? 'outline' : 'box' });
    if (/home|tavern|blacksmith/.test(type)) world.fires.push({ kind: 'chimney', at: new THREE.Vector3(x, scale * 1.05, z) });
  }
  // steps, lamps and a carpet at every door one can enter
  for (const { x, z, out, room } of DOORS) {
    const side = room === 'istana' ? 3.2 : 1.7;
    world.craft(part(box, 0xb02a3c, { at: [0, 0.03, 0], size: [room === 'istana' ? 3.4 : 1.6, 0.05, 2.2], top: 0xd8455a }), { x: x + Math.sin(out) * 0.6, z: z + Math.cos(out) * 0.6, rot: out });
    for (const s of [-1, 1]) world.addLantern(x + Math.cos(out) * side * s + Math.sin(out) * 0.8, z - Math.sin(out) * side * s + Math.cos(out) * 0.8);
  }

  // ---- walls ----
  const wall = (x, z, rot = 0) => put(medieval('buildings/neutral/wall_straight'), { x, z, rot, scale: 8, collide: false });
  for (const x of [-64, -48, -32, -16, 16, 32, 48, 64]) wall(x, WILD_END + 2);
  for (const side of [-1, 1]) world.colliders.push({ x: side * 42, z: WILD_END + 2, hx: 38, hz: 2.2, cos: 1, sin: 0, h: 9 });
  for (let z = 610; z < 724; z += 16) wall(CITY.x1 + 4.5, z, Math.PI / 2);
  for (const x of [-32, -16, 0, 16, 32]) wall(x, CITY.z1 + 5);
  world.colliders.push({ x: CITY.x1 + 4.5, z: 660, hx: 2.4, hz: 64, cos: 1, sin: 0, h: 9 });
  for (const [x, z] of [[-13.5, 598], [13.5, 598], [CITY.x1 + 4, 598], [CITY.x1 + 4, 726], [-34, 726]]) put(building('tower_A', 'blue'), { x, z, scale: 9, collide: 'round' });
  for (const x of [-6.9, 6.9]) put(deco('flag_blue'), { x, z: WILD_END - 3.4, scale: 12, collide: 0.35 });
  for (const z of [556, 566, 576, 586]) for (const x of [-6, 6]) world.addLantern(x, z);

  // ---- the canal side ----
  const railing = rail(5);
  for (let z = 603; z < 722; z += 5) {
    const x = Math.min(CITY.x0 - 0.6, riverX(z) + riverHalf(z) + 3);
    world.craft(railing, { x: CITY.x0 - 0.8, z, rot: Math.PI / 2 });
    if (x < CITY.x0 - 5) world.craft(props.daisy(0xffd9ea), { x: CITY.x0 - 3, z, scale: 1.5 });
  }
  const seat = bench();
  for (const z of [616, 630, 664, 686]) world.craft(seat, { x: -26.2, z, rot: -Math.PI / 2, collide: 'box' });
  for (const [i, z] of [609, 623, 638, 658, 672, 693, 708].entries()) {
    jobs.push(world.addTree(TREES[(i * 3) % 8].path, { x: -27.4, z, rot: i, scale: 1.05, color: SAKURA[i % 3] }));
    world.addLantern(-23.4, z + 5.5);
  }

  // ---- the avenue and the square ----
  for (const z of [606, 618, 630, 673, 685]) for (const x of [-6.3, 6.3]) world.addLantern(x, z);
  const blue = banner(0x2f6fc4), rose = banner(0xd2487e);
  for (const z of [602.5, 612, 624]) for (const x of [-7.3, 7.3]) world.craft(z === 612 ? rose : blue, { x, z, rot: x < 0 ? 0 : Math.PI, collide: 0.2 });
  for (const x of [-8.5, 8.5]) for (const z of [668, 690]) world.craft(rose, { x, z, rot: x < 0 ? 0 : Math.PI, collide: 0.2 });
  for (const [a, b] of [[[-6.3, 606], [6.3, 606]], [[-6.3, 618], [6.3, 618]], [[-6.3, 630], [6.3, 630]], [[-6.3, 685], [6.3, 685]]]) {
    world.craft(props.bunting(new THREE.Vector3(a[0], 5.4, a[1]), new THREE.Vector3(b[0], 5.4, b[1])).translate(-a[0], 0, -a[1]), { x: a[0], z: a[1] });
    for (const [x, z] of [a, b]) world.craft(part(tube(0.07, 0.1, 5.4, 6), 0x5a3820, { at: [0, 2.7, 0], top: 0x8a5c34 }), { x: x * 1.02, z, collide: 0.15 });
  }
  world.craft(fountain(), { x: px, z: pz, collide: 5.5 });
  world.fires.push({ kind: 'fountain', at: new THREE.Vector3(px, 4.7, pz) });
  for (let i = 0; i < 8; i++) {
    const a = i * 0.785 + 0.39;
    world.craft(i % 2 ? seat : flowerbed([0xff7fa8, 0xffd45a, 0x9f8bff, 0xff8a5a][i >> 1]), { x: px + Math.sin(a) * 11.6, z: pz + Math.cos(a) * 11.6, rot: a + Math.PI, collide: i % 2 ? 'box' : 0.9 });
  }
  // market stalls at the north of the square
  for (const [x, z, rot, a, b, fruit] of [[-9, 636.5, 0.5, 0xe8483a, 0xfff3dc, 0xd83a2a], [9, 636.5, -0.5, 0x3f8fd8, 0xfff3dc, 0xf2a82e], [8.5, 664, -2.6, 0x5cb84a, 0xfff3dc, 0x8f5fd0]]) {
    world.craft(awning(a, b), { x, z, rot, collide: 'box' });
    for (const s of [-1, 0, 1]) world.craft(pile(s ? fruit : 0x7fbf4a), { x: x + Math.cos(rot) * s * 1.05 + Math.sin(rot) * 0.5, y: 1.02, z: z - Math.sin(rot) * s * 1.05 + Math.cos(rot) * 0.5, rot });
    prop('crate_A_small', x + Math.cos(rot) * 2.5, z - Math.sin(rot) * 2.5, rot);
  }
  prop('barrel', -9.5, 609); prop('barrel', -9.2, 617.4); prop('crate_A_big', -9.8, 616, 0.5); prop('weaponrack', 10, 621.6, -1.57, 'box'); prop('resource_lumber', 10.2, 629.6, 1.3, 'round', 4);
  prop('crate_open', 9.4, 608.4, 0.4); prop('sack', 9.6, 616.8); prop('wheelbarrow', 28.8, 625, 0.4, 'box'); prop('barrel', 28.6, 645.6); prop('target', 25.6, 683.5, -2, 'round', 6); prop('target', 29, 685.4, -2.6, 'round', 6);

  // ---- gardens ----
  const petals = [0xff7fa8, 0xffffff, 0xffc94a, 0xa48bff].map((hex) => props.flower(hex));
  for (const [gx, gz, w, h] of GARDENS) {
    const long = hedge((w - 4) / 2);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const cx = gx + sx * (w / 4 + 0.9), cz = gz + sz * (h / 2 - 0.5);
      if (Math.hypot(cx - PORTALS.city.x, cz - PORTALS.city.z) > 4.5) world.craft(long, { x: cx, z: cz, collide: 'box' });
      const sideX = gx + sx * (w / 2 - 0.5), sideZ = gz + sz * (h / 4 + 0.9);
      if (Math.hypot(sideX - PORTALS.city.x, sideZ - PORTALS.city.z) > 5) world.craft(long, { x: sideX, z: sideZ, rot: Math.PI / 2, collide: 'box' });
      const bx = gx + sx * 4.3, bz = gz + sz * 4.3;
      if (Math.hypot(bx - PORTALS.city.x, bz - PORTALS.city.z) > 5) jobs.push(world.addTree(TREES[sx + sz + 3].path, { x: bx, z: bz, scale: 0.85, color: SAKURA[(sx + sz + 2) % 3] }));
      for (let i = 0; i < 26; i++) {
        const a = rnd() * 6.28, d = 1.2 + rnd() * 1.7, x = bx + Math.sin(a) * d, z = bz + Math.cos(a) * d;
        if (Math.hypot(x - PORTALS.city.x, z - PORTALS.city.z) > 3.6) world.craft(petals[(i + (sx > 0)) % 4], { x, z, rot: a, scale: 1.1 + rnd() * 0.5 });
      }
    }
    world.craft(flowerbed(0xffd45a), { x: gx, z: gz, scale: 1.5, collide: 1.3 });
    world.meadows.push({ x: gx, z: gz });
  }
  for (const [x, z] of [[27.5, 602.5], [37.5, 614], [37.5, 625], [37.6, 635.5], [37.5, 651], [29, 657.5], [38, 671], [38, 684], [23, 700], [-18, 696], [-21, 704], [20, 706], [-9.5, 641.5]]) {
    jobs.push(world.putWide('plants', BUSHES[Math.floor(rnd() * 12)].path, 1.9, { x, z, rot: rnd() * 6, solid: 0.85 }));
  }
  for (const [x, z, i] of [[-20, 699, 1], [-15, 712, 2], [18, 701, 0], [21, 714, 4], [30, 705, 3], [36, 712, 5], [30, 650, 1], [-27, 716, 4]]) jobs.push(world.addTree(TREES[i].path, { x, z, rot: i, scale: 1.25, color: i % 2 ? SAKURA[i % 3] : 0xf4ffd9 }));

  // hills behind the town
  for (const [x, z, scale, name] of [[-84, 850, 30, 'mountain_A_grass_trees'], [-22, 880, 34, 'mountain_B_grass_trees'], [48, 872, 30, 'mountain_C_grass_trees'], [-50, 800, 30, 'hills_A_trees'], [12, 806, 30, 'hills_C_trees'], [70, 790, 28, 'hills_A_trees'], [116, 720, 28, 'hills_C_trees'], [118, 640, 26, 'hills_A_trees'], [-120, 640, 28, 'hills_C_trees'], [-118, 730, 30, 'hills_A_trees']]) {
    put(medieval(`decoration/nature/${name}`), { x, z, rot: x, scale }, 'horizon');
  }
  for (let i = 0; i < 90; i++) { // woods across the canal and outside the walls
    const z = 604 + rnd() * 130, west = i % 3, x = west ? riverX(z) - riverHalf(z) - 3 - rnd() * 26 : CITY.x1 + 12 + rnd() * 24;
    put(TREES[i % 8].path, { x, z, rot: rnd() * 6, scale: 1.1 + rnd() * 0.8, color: [0xffffff, 0xf4ffd9, 0xfff0b8][i % 3] }, 'trees');
  }
  await Promise.all(jobs);
}
