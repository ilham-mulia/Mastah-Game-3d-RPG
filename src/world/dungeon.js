import * as THREE from 'three';
import { building, TREES, ROCKS } from '../assetList.js';
import { PLACES, LAMA, ISLANDS, LAMA_DOOR, LAMA_EXIT, PORTALS, ROOMS, seeded } from '../map.js';
import { crystal, lump } from '../items.js';
import * as props from './props.js';

// Arunika Lama: the old city the dragon Kalaraksa burned three hundred years ago. Night forever,
// ruins in purple light, islands of rock floating above, and on the highest one his nest.
const { part, join } = props;
const box = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.SphereGeometry(1, 12, 8);
const tube = (top, bottom, height, sides = 12) => new THREE.CylinderGeometry(top, bottom, height, sides);
const neutral = (name) => `medieval/buildings/neutral/${name}.gltf`;
const deco = (name) => `medieval/decoration/props/${name}.gltf`;
export const RUIN = 0x8d88b4;   // moonlit stone: the tint of every old building
const VEIN = 0xb36bff;

// Cracked slabs with glowing veins, painted once.
function paintGround() {
  const size = 1024, c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d'), rnd = seeded(77), cell = 64;
  g.fillStyle = '#2b2838';
  g.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const shade = 40 + Math.floor(rnd() * 22);
      g.fillStyle = `rgb(${shade},${shade - 3},${shade + 14})`;
      g.fillRect(x + 2 + ((y / cell) % 2) * 0, y + 2, cell - 4, cell - 4);
    }
  }
  g.lineCap = 'round';
  for (let i = 0; i < 46; i++) { // cracks, some of them glowing
    let x = rnd() * size, y = rnd() * size;
    const glow = i % 3 === 0;
    g.strokeStyle = glow ? 'rgba(190,120,255,0.75)' : 'rgba(18,14,26,0.8)';
    g.lineWidth = glow ? 3 : 2;
    g.shadowColor = glow ? '#b36bff' : 'transparent';
    g.shadowBlur = glow ? 10 : 0;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 7; k++) g.lineTo((x += (rnd() - 0.5) * 70), (y += (rnd() - 0.5) * 70));
    g.stroke();
  }
  const texture = new THREE.CanvasTexture(c);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(9, 9);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// A lump of rock with a flat top, floating; its top is at y = 0.
export function island(r, seed, moss = 0x5b4f86) {
  return join(
    part(tube(r, r * 0.94, 0.7, 16), 0x3d3456, { at: [0, -0.35, 0], top: moss }),
    lump(0x2c2440, { seed, size: [r * 0.92, r * 0.75, r * 0.92], at: [0, -r * 0.62, 0], top: 0x473c66 }),
    part(new THREE.ConeGeometry(r * 0.55, r * 1.5, 7), 0x221b33, { at: [0, -r * 1.45, 0], turn: [Math.PI, 0, 0], top: 0x3a3055 }),
    ...[0, 1, 2].map((i) => part(new THREE.ConeGeometry(r * 0.22, r * 0.8, 6), 0x231c35, { at: [Math.sin(i * 2.1) * r * 0.55, -r * 1.05, Math.cos(i * 2.1) * r * 0.55], turn: [Math.PI, 0, 0], top: 0x3d3358 })),
  );
}

// The stone garuda on his altar, wings raised. Its top is about 9 high.
export const garudaStatue = () => {
  const stone = 0x8f86a8, light = 0xe9dcc0, gold = 0xe0a52e;
  const wing = (side) => [0, 1, 2, 3, 4].map((i) => part(box, stone, { at: [side * (1.7 + i * 0.85), 6.4 + i * 0.55, -0.3 - i * 0.12], turn: [0, side * 0.12, side * (0.42 + i * 0.13)], size: [2.6 - i * 0.25, 0.34, 1.1 - i * 0.08], top: light }));
  return join(
    part(tube(5.2, 5.6, 1, 16), 0x4c465e, { at: [0, 0.5, 0], top: 0x7a7392 }),
    part(tube(3.4, 3.8, 1.1, 16), 0x5c5672, { at: [0, 1.55, 0], top: 0x938cab }),
    part(ball, stone, { at: [0, 4.5, 0.15], turn: [0.3, 0, 0], size: [1.25, 2.2, 1.35], top: light }),
    part(ball, light, { at: [0, 4.9, 1.05], turn: [0.3, 0, 0], size: [0.85, 1.4, 0.5], top: 0xfff3d6 }), // pale breast
    part(ball, stone, { at: [0, 6.5, 0.75], turn: [0.45, 0, 0], size: [0.55, 1, 0.6], top: light }),  // neck
    part(ball, stone, { at: [0, 7.35, 1.05], size: [0.78, 0.72, 0.95], top: light }),
    part(new THREE.ConeGeometry(0.3, 1.2, 6), gold, { at: [0, 7.2, 2.15], turn: [Math.PI / 2, 0, 0], top: 0xffe27a }), // hooked beak
    part(new THREE.ConeGeometry(0.14, 0.45, 5), gold, { at: [0, 6.95, 2.7], turn: [Math.PI, 0, 0], top: 0xffe27a }),
    ...[-1, 1].map((s) => part(ball, 0xffc94a, { at: [s * 0.45, 7.5, 1.55], size: [0.14, 0.14, 0.14] })), // eyes
    ...[-0.3, 0, 0.3].map((x) => part(new THREE.ConeGeometry(0.15, 1.1, 5), gold, { at: [x, 8, 0.6 - Math.abs(x)], turn: [-0.9, 0, -x], top: 0xffe27a })), // crest
    ...[-2, -1, 0, 1, 2].map((i) => part(box, stone, { at: [i * 0.42, 3.1, -1.5], turn: [0.75, i * 0.18, 0], size: [0.55, 0.22, 2.8 - Math.abs(i) * 0.3], top: light })), // tail
    ...[-1, 1].map((s) => part(box, gold, { at: [s * 0.6, 2.35, 0.55], size: [0.45, 0.5, 0.8], top: 0xffe27a })), // talons
    ...wing(-1), ...wing(1),
  );
};

// The sealed door in the palace hall; the seal itself is a mesh of its own so it can open.
const doorFrame = () => join(
  part(box, 0x5c5672, { at: [0, 2.4, 0], size: [0.5, 4.8, 4.4], top: 0x8d86a8 }),
  part(box, 0x2a2238, { at: [-0.2, 1.9, 0], size: [0.3, 3.8, 3] }),
  ...[-1, 1].map((s) => part(box, 0xc49a3a, { at: [-0.3, 2.1, s * 1.62], size: [0.3, 4.2, 0.3], top: 0xffe27a })),
  part(box, 0xc49a3a, { at: [-0.3, 4.25, 0], size: [0.3, 0.3, 3.6], top: 0xffe27a }));

export async function buildDungeon(world) {
  const { scene } = world, rnd = seeded(23), jobs = [];
  const put = (path, spot, batch = 'built') => jobs.push(world.put(batch, path, { color: RUIN, ...spot }));
  // Straight streets from the altar to the three lanterns and the nest stay open, so each can be
  // walked to without a maze.
  const { altar } = PLACES, streets = ['east', 'west', 'north', 'nest'].map((id) => PLACES[id]);
  const offStreet = (x, z, room) => streets.every((p) => {
    const dx = p.x - altar.x, dz = p.z - altar.z, t = Math.max(0, Math.min(1, ((x - altar.x) * dx + (z - altar.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - altar.x - dx * t, z - altar.z - dz * t) > 4.5 + room;
  });
  const free = (x, z, room) => ![...Object.values(PLACES).filter((p) => p.z > 1500), { ...PLACES.lama, r: 22 }].some((p) => Math.hypot(p.x - x, p.z - z) < p.r + room)
    && Math.abs(x) > 9 + room && Math.abs(z - PLACES.altar.z) > 9 + room && Math.hypot(x - PORTALS.lama.x, z - PORTALS.lama.z) > 8 && offStreet(x, z, room);

  // ---- the ground ----
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(LAMA.half * 2 + 40, LAMA.half * 2 + 40), new THREE.MeshStandardMaterial({ map: paintGround(), roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(LAMA.x, 0, LAMA.z);
  ground.receiveShadow = true;
  scene.add(ground);
  world.lamaGround = ground;

  // ---- ruins in blocks, with two wide streets crossing at the altar ----
  const KINDS = [['destroyed', 6, 'box'], ['home_A', 6, 'box'], ['home_B', 6, 'box'], ['tower_A', 7, 'round'], ['church', 6.5, 'box'], ['scaffolding', 6, 'box'], ['tower_B', 7, 'round']];
  for (let x = LAMA.x - LAMA.half + 12; x < LAMA.x + LAMA.half - 8; x += 21) {
    for (let z = LAMA.z - LAMA.half + 12; z < LAMA.z + LAMA.half - 6; z += 21) {
      const px = x + (rnd() - 0.5) * 7, pz = z + (rnd() - 0.5) * 7;
      if (!free(px, pz, 7) || rnd() < 0.18) continue;
      const [type, scale, collide] = KINDS[Math.floor(rnd() * KINDS.length)];
      const path = ['destroyed', 'scaffolding'].includes(type) ? neutral(`building_${type}`) : building(type, rnd() < 0.5 ? 'blue' : 'red');
      put(path, { x: px, z: pz, rot: Math.floor(rnd() * 4) * (Math.PI / 2), scale, collide });
      const wx = px + (rnd() < 0.5 ? -8 : 8), wz = pz + (rnd() - 0.5) * 6, turn = rnd() < 0.5 ? 0 : Math.PI / 2;
      if (rnd() < 0.45 && free(wx, wz, 4)) put(neutral('wall_straight'), { x: wx, z: wz, rot: turn, scale: 4, collide: 'box' });
    }
  }
  // the old palace behind the nest, cut in half
  put(building('castle', 'blue'), { x: -26, z: 1888, rot: 0, scale: 13, collide: 'outline' });
  for (const [x, z] of [[-52, 1902], [0, 1900], [-60, 1930], [8, 1930]]) put(building('tower_B', 'blue'), { x, z, scale: 9, collide: 'round' });

  // dead trees, rocks, purple crystals and cursed flames all over
  const bare = TREES.filter((t) => t.name.startsWith('Tree_Bare'));
  for (let i = 0; i < 70; i++) {
    const x = LAMA.x + (rnd() - 0.5) * LAMA.half * 1.9, z = LAMA.z + (rnd() - 0.5) * LAMA.half * 1.9;
    if (!free(x, z, 2.5)) continue;
    if (i % 3 === 0) jobs.push(world.addTree(bare[i % bare.length].path, { x, z, rot: rnd() * 6, scale: 1.1 + rnd() * 0.5, color: 0x9a8fc4 }));
    else if (i % 3 === 1) put(ROCKS[Math.floor(rnd() * ROCKS.length)].path, { x, z, rot: rnd() * 6, scale: 1.2 + rnd(), collide: 'round', color: 0x8a84a8 }, 'trees');
    else {
      world.craft(join(...crystal(0, 0, 1.6, 0x4a1f8c, 0xd9a8ff), ...crystal(0.3, 0.2, 1, 0x4a1f8c, 0xd9a8ff), ...crystal(-0.25, 0.25, 0.8, 0x4a1f8c, 0xd9a8ff)), { x, z, rot: rnd() * 6, scale: 1.4, collide: 0.9 });
      world.fires.push({ kind: 'curse', at: new THREE.Vector3(x, 1.2, z) });
    }
  }
  const brazier = props.brazier();
  for (const [x, z] of [[-7, 2080], [7, 2080], [-7, 2050], [7, 2050], [-12, 2028], [12, 2028], [-12, 2008], [12, 2008], [-7, 1975], [7, 1975], [-7, 1945], [7, 1945]]) {
    world.craft(brazier, { x, z, scale: 1.4, collide: 0.6 });
    world.fires.push({ kind: 'curse', at: new THREE.Vector3(x, 2.1, z) });
  }

  // ---- the gate one arrives at, and the portal of Senja ----
  for (const s of [-1, 1]) {
    put(building('tower_A', 'blue'), { x: s * 13, z: LAMA_EXIT.z + 5, scale: 7, collide: 'round' });
    for (const k of [1, 2, 3]) put(neutral('wall_straight'), { x: s * (13 + k * 8), z: LAMA_EXIT.z + 5, scale: 4, collide: 'box' });
  }
  world.craft(join(part(box, 0x4c465e, { at: [0, 0.3, 0], size: [6, 0.6, 2], top: 0x7a7392 }), part(box, 0x2a2238, { at: [0, 2.6, 0.6], size: [4.4, 4, 0.4] }), part(box, 0x8d86a8, { at: [0, 5, 0.6], size: [5.4, 0.8, 0.8], top: 0xc9c0e0 })), { x: LAMA_EXIT.x, z: LAMA_EXIT.z + 3.2, collide: 'box' });

  // ---- the altar of the garuda ----
  const { x: ax, z: az } = PLACES.altar;
  world.craft(garudaStatue(), { x: ax, z: az - 3, collide: 5.2 });
  world.garuda = new THREE.Vector3(ax, 7.4, az - 2.6);
  world.craft(part(tube(9, 9.4, 0.18, 24), 0x3a3450, { at: [0, 0.09, 0], top: 0x5a5272 }), { x: ax, z: az - 3 });
  for (let i = 0; i < 6; i++) world.craft(props.pillar(i % 2 ? 3.2 : 5.5), { x: ax + Math.sin(i * 1.047 + 0.5) * 11, z: az - 3 + Math.cos(i * 1.047 + 0.5) * 11, collide: 0.9, color: 0xb0aac8 });

  // ---- floating islands, each with something to find ----
  world.islands = ISLANDS.map(([x, z, r, top], i) => {
    world.craft(island(r, i + 2), { x, z, y: top });
    const nest = i === ISLANDS.length - 1;
    for (let k = 0; k < (nest ? 10 : 3); k++) {
      const a = (k / (nest ? 10 : 3)) * 6.283 + i, far = r * (nest ? 0.86 : 0.55);
      world.craft(props.pillar(nest ? (k % 2 ? 2.4 : 5) : 2.2), { x: x + Math.sin(a) * far, z: z + Math.cos(a) * far, y: top, scale: nest ? 1.2 : 0.8, color: 0x9a90c4 });
    }
    if (nest) {
      world.craft(join(...crystal(0, 0, 3, 0x3a1470, 0xd9a8ff), ...crystal(0.5, 0.3, 2, 0x3a1470, 0xd9a8ff), ...crystal(-0.4, 0.4, 1.6, 0x3a1470, 0xd9a8ff)), { x, z: z - r * 0.55, y: top, scale: 1.6 });
      for (let k = 0; k < 4; k++) world.fires.push({ kind: 'curse', at: new THREE.Vector3(x + Math.sin(k * 1.57) * 6, top + 1, z + Math.cos(k * 1.57) * 6) });
    }
    return { x, z, r, top };
  });

  // ---- the sealed door in the palace ----
  const { x: dx, z: dz } = LAMA_DOOR, hall = ROOMS.istana;
  world.craft(doorFrame(), { x: hall.x + hall.hx - 0.15, z: dz, rot: 0 });
  const seal = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 3.7), new THREE.MeshBasicMaterial({ color: VEIN, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  seal.position.set(hall.x + hall.hx - 0.45, 1.95, dz);
  seal.rotation.y = Math.PI / 2;
  scene.add(seal);
  world.lamaSeal = seal;
  world.lamaDoor = new THREE.Vector3(dx, 0, dz);

  // ---- what can be smashed: { kind, x, z, rot, y } for breakable.js ----
  const things = ['barrel', 'crate_A_big', 'crate_B_small', 'sack', 'crate_long_A', 'wheelbarrow', 'barrel', 'crate_A_small'];
  world.smashables = [];
  for (let i = 0; i < 64; i++) {
    const near = i < 30; // along the avenue, the rest anywhere
    const x = near ? (rnd() < 0.5 ? -1 : 1) * (8.5 + rnd() * 2.5) : LAMA.x + (rnd() - 0.5) * LAMA.half * 1.8;
    const z = near ? 1940 + rnd() * 150 : LAMA.z + (rnd() - 0.5) * LAMA.half * 1.8;
    if (near ? Math.abs(z - PLACES.altar.z) < 13 || z > LAMA_EXIT.z - 4 : !free(x, z, 2)) continue;
    world.smashables.push({ kind: things[i % things.length], path: deco(things[i % things.length]), x, z, rot: rnd() * 6, y: 0 });
    if (!near && rnd() < 0.5) world.smashables.push({ kind: 'barrel', path: deco('barrel'), x: x + 1.6, z: z + 0.8, rot: rnd() * 6, y: 0 });
  }
  // a chest on every island but the nest, and pots around the altar
  for (const { x, z, top } of world.islands.slice(0, -1)) world.smashables.push({ kind: 'chest', path: deco('crate_open'), x: x + 1, z, rot: 0.4, y: top, prize: true });
  await Promise.all(jobs);
}
