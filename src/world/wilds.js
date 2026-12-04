import * as THREE from 'three';
import { building, TREES, BUSHES, ROCKS } from '../assetList.js';
import { PLACES, CAMPS, LAVA, SIGNS, WILD_END, seeded, nearestWay, riverX, riverHalf } from '../map.js';
import { crystal } from '../items.js';
import { isOpenGround } from './ground.js';
import { SAKURA, AUTUMN } from './leaves.js';
import * as props from './props.js';

// The long road south of the valley: a sea of flowers, a windy forest, a lake, the dragons' valley
// and at last the wall of a town whose gate is still closed.
const { meadow, grove, lake, lair, city } = PLACES;
const medieval = (path) => `medieval/${path}.gltf`;
const deco = (name) => medieval(`decoration/props/${name}`);
const named = (list, start) => list.filter((m) => m.name.startsWith(start));
const LEAFY = TREES.filter((t) => !/Bare|_3_C|_2_E/.test(t.name)), BARE = named(TREES, 'Tree_Bare');

// How each part of the road looks.
//   trees: share of the free spots that get one · size: of the trees · bare: share without leaves
const GREENS = [0xffffff, 0xf4ffd9, 0xfff0b8, 0xdcf5d8, 0xffdf9e];
const LOOKS = [
  { place: meadow, trees: 0.35, size: [0.85, 1.3], colors: [...SAKURA, 0xffffff, 0xf4ffd9] },
  { place: grove, trees: 1, size: [1.35, 2.1], colors: [0xc9f2d4, 0xffffff, 0xb4e6c8, 0xdcf5d8] },
  { place: lake, trees: 0.55, size: [0.95, 1.5], colors: GREENS },
  { place: lair, trees: 0.35, size: [0.9, 1.5], colors: [...AUTUMN, 0xd9b08c], bare: 0.6 },
  { place: city, trees: 0.4, size: [1, 1.4], colors: GREENS },
];
const lookAt = (x, z) => LOOKS.reduce((best, look) => {
  const far = Math.hypot(x - look.place.x, z - look.place.z) - look.place.r;
  return far < best.far ? { look, far } : best;
}, { far: Infinity }).look;

// What nothing random may grow on: [x, z, radius].
const TAKEN = [
  ...CAMPS.map(({ x, z }) => [x, z, 7]), ...LAVA.map(([x, z, r]) => [x, z, r + 2]), ...SIGNS.map(({ x, z }) => [x, z, 2.5]),
  [meadow.x, meadow.z, 8], [0, city.z, 16],
];
const isFree = (x, z, road) => isOpenGround(x, z, road) && !TAKEN.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r);

export async function buildWilds(world) {
  const rnd = seeded(77), jobs = [];
  const between = ([a, b]) => a + rnd() * (b - a);
  const pick = (list) => list[Math.floor(rnd() * list.length)];
  const anywhere = () => [(rnd() * 2 - 1) * 124, 96 + rnd() * 540];
  // `count` random spots on either side of the line the hero can't cross; `far` is how far from it
  const spots = (count, [least, most], road, use) => {
    for (let i = 0, tries = 0; i < count && tries < count * 14; tries++) {
      const [x, z] = anywhere(), way = nearestWay(x, z), far = way.dist - way.room;
      if (far < least || far > most || !isFree(x, z, road)) continue;
      i++;
      use({ x, z, rot: rnd() * 6.28 }, i);
    }
  };

  // trees one can walk among, and the thick forest behind them
  spots(430, [-40, -0.6], 4.6, (spot, i) => {
    const { trees, size, colors, bare = 0.05 } = lookAt(spot.x, spot.z);
    if (rnd() > trees) return;
    jobs.push(world.addTree(pick(rnd() < bare ? BARE : LEAFY).path, { ...spot, scale: between(size), color: colors[i % colors.length] }));
  });
  spots(900, [0.8, 21], 3, (spot, i) => {
    const { size, colors, bare = 0 } = lookAt(spot.x, spot.z);
    jobs.push(world.put('trees', pick(rnd() < bare * 0.6 ? BARE : LEAFY).path, { ...spot, scale: between(size) + 0.25, color: colors[i % colors.length] }));
  });
  for (let i = 0; i < 230; i++) { // the far shore of the lake
    const z = lake.z - 62 + rnd() * 124, x = riverX(z) + riverHalf(z) + 4 + rnd() * 46, way = nearestWay(x, z);
    if (way.dist > way.room + 1) jobs.push(world.put('trees', pick(LEAFY).path, { x, z, rot: rnd() * 6, scale: 1 + rnd() * 0.8, color: GREENS[i % 5] }));
  }
  spots(330, [-40, 2], 3.2, (spot) => {
    if (lookAt(spot.x, spot.z).place !== lair) jobs.push(world.putWide('plants', pick(BUSHES).path, between([0.7, 2.4]), { ...spot, solid: 0.85 }));
  });
  spots(120, [-40, 1], 3.4, (spot) => jobs.push(world.putWide('plants', pick(named(ROCKS, 'Rock_1')).path, between([0.5, 1.5]), { ...spot, solid: 0 })));
  spots(46, [-40, 2], 6.5, (spot) => {
    if (lookAt(spot.x, spot.z).place !== lair) jobs.push(world.putWide('trees', pick(named(ROCKS, 'Rock_2')).path, between([1.2, 3]), { ...spot, solid: 0 }));
  });

  // a wooden arch where the valley ends
  world.craft(props.arch(), { x: 0, z: 88 });
  for (const x of [-4.4, 4.4]) world.colliders.push({ circle: true, x, z: 88, r: 0.5, h: 5 });
  for (const [x, z] of [[-6, 92], [5.4, 112], [-17, 330], [-60, 317.5], [-58, 442.5], [-24, 433.5]]) world.addLantern(x, z);

  // ---- resting places ----
  const fire = props.campfire(), log = props.log();
  for (const { x, z } of CAMPS) {
    const way = nearestWay(x, z), away = Math.atan2(x - way.x, z - way.z);
    const spot = (turn, far) => ({ x: x + Math.sin(away + turn) * far, z: z + Math.cos(away + turn) * far });
    world.craft(fire, { x, z, scale: 0.9, collide: 0.85 });
    world.fires.push({ kind: 'fire', at: new THREE.Vector3(x, 0.4, z) });
    for (const turn of [1.5, -1.5]) world.craft(log, { ...spot(turn, 2.9), rot: away + turn, collide: 'box' });
    jobs.push(
      world.put('built', deco('tent'), { ...spot(0, 5.2), rot: away + Math.PI, scale: 5, collide: 'box' }),
      world.put('built', deco('barrel'), { ...spot(0.75, 4.6), scale: 5, collide: 'round' }));
  }

  // ---- the meadow: one huge cherry tree in a sea of flowers ----
  jobs.push(world.put('trees', LEAFY[0].path, { x: meadow.x, z: meadow.z, scale: 4.6, color: SAKURA[0], collide: 1.9 }));
  const petals = [0xffffff, 0xff9ec0, 0xffd45a, 0xb7a2ff, 0xff7a6a].map((hex) => props.daisy(hex));
  for (let patch = 0; patch < 64; patch++) {
    const a = rnd() * 6.28, d = 7 + Math.sqrt(rnd()) * 30, px = meadow.x + Math.sin(a) * d, pz = meadow.z + Math.cos(a) * d;
    if (patch % 3 === 0 && isFree(px, pz, 3)) world.meadows.push({ x: px, z: pz });
    for (let i = 0; i < 17; i++) {
      const b = rnd() * 6.28, r = Math.sqrt(rnd()) * 3.4, x = px + Math.sin(b) * r, z = pz + Math.cos(b) * r;
      if (isOpenGround(x, z, 2.7)) world.craft(petals[patch % 5], { x, z, rot: b, scale: 1.1 + rnd() * 0.8 });
    }
  }

  // ---- the forest: old stones between tall trees ----
  for (const [dx, dz, height, size] of [[15, -14, 4.6, 1], [19, -9, 2.2, 1], [13, 12, 1.5, 0.9], [-15, 4, 4.6, 1.1], [-19, 9, 1.8, 1]]) {
    const x = grove.x + dx, z = grove.z + dz;
    if (isOpenGround(x, z, 4)) world.craft(props.pillar(height), { x, z, rot: dx, scale: size, color: 0xc6dcb8, collide: 'box' });
  }
  world.fires.push(...[[8, -8], [-10, 6], [12, 10], [-6, -16]].map(([dx, dz]) => ({ kind: 'leaves', at: new THREE.Vector3(grove.x + dx, 7, grove.z + dz) })));

  // ---- the lake ----
  for (let i = 0; i < 74; i++) {
    const z = lake.z + (rnd() * 2 - 1) * 46, half = riverHalf(z), side = rnd() < 0.7 ? -1 : 1, lily = rnd() < 0.55;
    jobs.push(world.put('scenery', medieval(`decoration/nature/${lily ? 'waterlily' : 'waterplant'}_${'AB'[i % 2]}`), {
      x: riverX(z) + side * (half - (lily ? 1.2 + rnd() * half * 0.35 : 0.3)), y: lily ? -0.32 : -0.4, z, rot: rnd() * 6, scale: lily ? 7 + rnd() * 3 : 8,
    }));
  }

  // ---- the dragons' valley ----
  for (const [x, z, r] of LAVA) {
    world.colliders.push({ circle: true, x, z, r: r * 0.96, h: 0.1 });
    world.fires.push({ kind: 'embers', at: new THREE.Vector3(x, 0.3, z), reach: r });
  }
  const cliffs = named(ROCKS, 'Rock_3'), burnt = [0xd9a58c, 0xc98d78, 0xe0b59c];
  for (let i = 0; i < 62; i++) {
    const a = (i / 62) * 6.28 + rnd() * 0.1, d = lair.r * (0.86 + (i % 3) * 0.16) + rnd() * 3;
    const x = lair.x + Math.sin(a) * d * 1.05, z = lair.z + Math.cos(a) * d;
    if (isFree(x, z, 7)) jobs.push(world.putWide('trees', pick(cliffs).path, between([4, 8.5]), { x, z, rot: rnd() * 6, color: burnt[i % 3], solid: 0, most: 4.5 }));
  }
  const ruby = props.join(...[[0, 0, 2.6], [0.42, 0.25, 1.8], [-0.45, 0.2, 2], [0.15, -0.45, 1.4], [-0.25, 0.55, 1.2]].flatMap(([x, z, size]) => crystal(x, z, size, 0xa8260f, 0xffa05a)));
  for (const [dx, dz, size] of [[-20, -16, 1.2], [14, 22, 1.5], [-24, 10, 1], [22, -4, 1.3], [2, -26, 1.1], [-8, 26, 1.3]]) {
    const x = lair.x + dx, z = lair.z + dz;
    if (isFree(x, z, 4.4)) world.craft(ruby, { x, z, rot: dx, scale: size, collide: 0.9 * size });
  }

  // ---- the town wall, with the town on its hill behind it ----
  const wall = { z: WILD_END + 2, scale: 8 };
  for (const x of [-80, -64, -48, -32, -16, 16, 32, 48, 64, 80]) jobs.push(world.put('built', medieval('buildings/neutral/wall_straight'), { ...wall, x }));
  jobs.push(world.put('built', medieval('buildings/neutral/wall_straight_gate'), { ...wall, x: 0 }));
  world.colliders.push({ x: 0, z: wall.z, hx: 80, hz: 2.2, cos: 1, sin: 0, h: 9 });
  for (const x of [-13, 13, -42, 42]) jobs.push(world.put('built', building('tower_A', 'blue'), { x, z: wall.z + 0.5, scale: 9, collide: 'round' }));
  for (const x of [-6.6, 6.6]) jobs.push(world.put('built', deco('flag_blue'), { x, z: wall.z - 5, scale: 12, collide: 0.35 }));
  for (const z of [556, 566, 576, 586]) for (const x of [-6, 6]) if (isOpenGround(x, z, 3)) world.addLantern(x, z);
  const town = (type, color, x, z, y, scale, rot = 0) => jobs.push(world.put('built', building(type, color), { x, z, y, scale, rot: Math.PI + rot }));
  town('castle', 'blue', 0, 672, 12, 19);
  town('church', 'yellow', -30, 634, 5, 10, 0.3);
  town('tavern', 'red', 22, 626, 3.5, 9, -0.3);
  town('home_A', 'blue', -12, 624, 4, 9, 0.2);
  town('home_B', 'yellow', 40, 634, 5, 9, -0.4);
  town('home_A', 'red', -48, 630, 4, 9, 0.5);
  town('tower_B', 'blue', 12, 646, 8, 11);
  town('home_B', 'green', -24, 652, 9, 9, 0.1);
  town('home_A', 'yellow', 30, 654, 9, 9, -0.2);
  jobs.push(world.put('horizon', medieval('decoration/nature/hill_single_A'), { x: 0, z: 668, scale: 46 }));
  await Promise.all(jobs);
}
