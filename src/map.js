// Where everything lies: the valley "Lembah Lumira" and, south of it, the long road through the
// wilds to the town of Arunika. The 3D world, the minimap and the map page are all built from this file.
// x grows to the east, z to the south; units are game units.
export const HALF = 74;  // the valley is a square this far out from the well

export const PLACES = {
  village: { x: 0, z: 0, r: 33, name: 'Desa Awal' },
  camp: { x: 40, z: -44, r: 13, name: 'Kamp tengkorak' },
  ruins: { x: 56, z: 4, r: 12, name: 'Reruntuhan' },
  tomb: { x: 0, z: -58, r: 14, name: 'Makam Raja' },
  mushrooms: { x: -61, z: 18, r: 13, name: 'Hutan Jamur' },
  farm: { x: 46, z: 46, r: 13, name: 'Ladang' },
  mine: { x: -27, z: -42, r: 10, name: 'Tambang Tua' },
  // along the road south
  meadow: { x: 46, z: 182, r: 38, name: 'Padang Bunga', home: 'rumah kupu-kupu dan kelinci' },
  grove: { x: -4, z: 276, r: 32, name: 'Rimba Angin', home: 'sarang burung dan rubah' },
  lake: { x: -80, z: 380, r: 38, name: 'Danau Cermin', home: 'tempat kura-kura berjemur' },
  lair: { x: 50, z: 494, r: 36, name: 'Lembah Naga', home: 'hati-hati, naganya galak' },
  gate: { x: 0, z: 586, r: 24, name: 'Gerbang Arunika', home: 'enam kristal menjaga pintunya' },
  // where the shadows lay siege to the town, outside its walls
  siege: { x: 0, z: 570, r: 14, name: 'Depan Gerbang Arunika' },
  westwall: { x: -24, z: 574, r: 11, name: 'Luar Tembok Barat' },
  eastwall: { x: 28, z: 572, r: 12, name: 'Bukit Timur' },
  // the town
  city: { x: 0, z: 650, r: 46, name: 'Kota Arunika', home: 'kota cahaya pagi' },
  plaza: { x: 0, z: 640, r: 16, name: 'Alun-alun' },
  garden: { x: 0, z: 678, r: 16, name: 'Taman Istana' },
  // Arunika Lama, the old city under the curse
  lama: { x: 0, z: 2094, r: 16, name: 'Gerbang Arunika Lama', home: 'kota tua di bawah kutukan' },
  altar: { x: 0, z: 2018, r: 12, name: 'Altar Garuda' },
  east: { x: 74, z: 2040, r: 13, name: 'Lentera Timur' },
  west: { x: -76, z: 2004, r: 13, name: 'Lentera Barat' },
  north: { x: 60, z: 1938, r: 13, name: 'Lentera Utara' },
  nest: { x: -26, z: 1914, r: 18, name: 'Sarang Kalaraksa', home: 'di puncak pulau tertinggi' },
};

// The old city lies far from everything; one gets there through a sealed door in the palace.
export const LAMA = { x: 0, z: 2000, half: 118 };
// Islands floating above it: [x, z, radius, height of the top]. The last one is the dragon's nest.
export const ISLANDS = [[38, 2064, 7, 9], [-48, 2056, 8, 12], [92, 1990, 6.5, 15], [-92, 1946, 7, 14], [18, 1966, 6, 17], [70, 1892, 7.5, 20], [-26, 1914, 16, 24]];
export const NEST = ISLANDS.at(-1);
// The sealed door in the palace hall, and where it comes out.
export const LAMA_DOOR = { x: 263, z: 994, turn: -Math.PI / 2 };
export const LAMA_EXIT = { x: 0, z: 2108, turn: Math.PI };
// What a hero can stand on here: the top of an island he is above, or the ground.
export function floorAt({ x, y, z }) {
  if (z < 1500) return 0;
  for (const [ix, iz, r, top] of ISLANDS) if (y > top - 1.6 && (x - ix) ** 2 + (z - iz) ** 2 < r * r) return top;
  return 0;
}

// Every spot belongs to one of these. Rooms lie far away from everything else.
export const REGIONS = { valley: 'Lembah Lumira', wild: 'Jalan ke Kota Arunika', city: 'Kota Arunika', lama: 'Arunika Lama' };
export const regionOf = ({ z }) => (z > 1500 ? 'dungeon' : z > 900 ? 'room' : z > 600 ? 'city' : z > 100 ? 'wild' : 'valley');
export const isWild = (at) => regionOf(at) === 'wild';

// Dirt roads as polylines; used for drawing and to keep trees off them.
export const ROADS = [
  [[0, 0], [0, 110]],
  [[0, 0], [2, -16], [10, -26], [7, -40], [0, -46]],
  [[0, 0], [12, -10], [26, -28], [PLACES.camp.x, PLACES.camp.z]],
  [[0, 0], [14, -2], [34, -5], [PLACES.ruins.x, PLACES.ruins.z]],
  [[0, 0], [-14, -2], [-34, -10], [-56, -10], [-61, 6], [PLACES.mushrooms.x, PLACES.mushrooms.z]],
  [[-30, -8.6], [-31, -24], [PLACES.mine.x, PLACES.mine.z + 4]],
  [[0, 12], [14, 12], [32, 34], [PLACES.farm.x - 4, PLACES.farm.z - 6]],
];
export const ROAD_WIDTH = 4.2;

// The road through the wilds as [x, z, room]: room is how far one can wander away from it.
const WAY = [
  [0, 60, 8], [0, 80, 8], [0, 100, 9], [4, 122, 17], [20, 146, 30], [44, 166, 36], [52, 194, 37], [34, 222, 34], [8, 240, 28],
  [-8, 262, 28], [-8, 290, 28], [-18, 312, 22], [-29, 322, 13], [-36, 322, 10], [-50, 322, 10], [-57, 322, 13], [-74, 334, 22],
  [-88, 358, 28], [-91, 384, 30], [-84, 410, 28], [-68, 430, 18], [-53, 438, 12], [-46, 438, 10], [-29, 438, 10], [-20, 438, 13],
  [4, 446, 22], [30, 462, 32], [50, 488, 35], [46, 516, 34], [24, 538, 30], [4, 556, 25], [0, 576, 24], [0, 596, 24],
];
const BENDS = 5; // pieces between two of those points
const spline = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
export const wildRoad = WAY.slice(1).flatMap((to, i) => Array.from({ length: BENDS }, (_, k) => {
  const around = [WAY[i - 1] ?? WAY[i], WAY[i], to, WAY[i + 2] ?? to];
  return WAY[0].map((_, axis) => spline(...around.map((p) => p[axis]), k / BENDS));
})).concat([WAY.at(-1)]);
ROADS.push(wildRoad);
export const WILD_END = 596; // the town wall

// The town inside its walls; a canal (the river) closes it off in the west.
export const CITY = { x0: -31, x1: 41, z0: 592, z1: 721 };
export const ROAD_LOCK = 88; // the curse that closes the road until the princess is free
const east = Math.PI / 2, west = -Math.PI / 2, north = Math.PI;
// Its buildings: [model, roof colour, x, z, turn, size, room behind the door]. They face where they are turned.
export const TOWN = [
  ['tavern', 'red', -14.5, 613, east, 7.2, 'kedai'],
  ['home_A', 'blue', -14, 624.5, east, 7.5],
  ['home_B', 'yellow', -14.5, 634, east, 7],
  ['market', 'yellow', 15, 612.5, west, 6.6],
  ['blacksmith', 'blue', 15, 625, west, 7.5],
  ['home_A', 'red', 14, 635, west, 7.5],
  ['home_B', 'green', 33, 609, west, 7.5],
  ['home_A', 'yellow', 33, 619.5, west, 8],
  ['home_B', 'red', 33, 630, west, 7.5],
  ['home_A', 'blue', 33, 640.5, west, 8],
  ['home_B', 'blue', -20, 651, east, 9.5, 'penginapan'],
  ['church', 'yellow', 22, 651, west, 10, 'pustaka'],
  ['home_A', 'green', 34, 664, west, 8],
  ['barracks', 'blue', 31, 677, west, 7.5],
  ['home_B', 'yellow', 34, 692, west, 7.5],
  ['castle', 'blue', 0, 706, north, 11, 'istana'],
];
// Rooms one can enter: hx, hz are half their width and length. The door is in the south.
export const ROOMS = {
  kedai: { x: 0, z: 1000, hx: 12, hz: 10, name: 'Kedai Fajar', note: 'sup panas dan gosip hangat' },
  penginapan: { x: 80, z: 1000, hx: 10, hz: 9, name: 'Penginapan Bulan', note: 'tidur untuk memulihkan tenaga' },
  pustaka: { x: 160, z: 1000, hx: 12, hz: 12, name: 'Pustaka Arunika', note: 'ssst, buku-bukunya tidur' },
  istana: { x: 250, z: 1000, hx: 14, hz: 21, name: 'Istana Arunika', note: 'balai singgasana Raja Baskara' },
};
const DEPTH = { tavern: 0.63, home_B: 0.56, church: 0.6, castle: 1.13 };
// Where each door is, outside: { x, z, out (the way one leaves), room }.
export const DOORS = TOWN.filter(([, , , , , , room]) => room).map(([type, , x, z, out, size, room]) => {
  const far = DEPTH[type] * size + 1.1;
  return { x: x + Math.sin(out) * far, z: z + Math.cos(out) * far, out, room };
});
// Standing portals and the people who look after them: [x, z, turn] of the ring, then the keeper.
export const PORTALS = {
  valley: { x: -14.2, z: 6.8, turn: 2.2, keeper: 'Bintang', at: [-15.2, 4.3], needs: 'raja' },
  wild: { x: -7.4, z: 106, turn: 1.5, keeper: 'Bulan', at: [-5.6, 103.4], needs: 'raja' },
  city: { x: -11.5, z: 668, turn: 2.4, keeper: 'Surya', at: [-8.4, 669.4], needs: 'sahabat' },
  lama: { x: 16, z: 2096, turn: -1.2, keeper: 'Senja', at: [12.6, 2093.4], needs: 'lama' },
};

// The point of that road nearest to x, z: { x, z, room, dist, along }, along running from 0 to 1.
export function nearestWay(px, pz) {
  let best = { dist: Infinity };
  for (let i = 1; i < wildRoad.length; i++) {
    const [ax, az, from] = wildRoad[i - 1], [bx, bz, to] = wildRoad[i];
    const vx = bx - ax, vz = bz - az;
    const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz)));
    const x = ax + vx * t, z = az + vz * t, dist = Math.hypot(px - x, pz - z);
    if (dist < best.dist) best = { x, z, dist, room: from + (to - from) * t, along: (i - 1 + t) / (wildRoad.length - 1) };
  }
  return best;
}

const inCity = ({ x, z }) => x >= CITY.x0 && x <= CITY.x1 && z >= CITY.z0 && z <= CITY.z1;

// Moves a spot back inside the world if it left it.
export function keepInside(pos) {
  if (pos.z > 1500) {
    pos.x = Math.max(LAMA.x - LAMA.half, Math.min(LAMA.x + LAMA.half, pos.x));
    pos.z = Math.max(LAMA.z - LAMA.half, Math.min(LAMA.z + LAMA.half, pos.z));
    return;
  }
  if (regionOf(pos) === 'room') {
    const room = Object.values(ROOMS).reduce((a, b) => (Math.abs(pos.x - a.x) < Math.abs(pos.x - b.x) ? a : b));
    pos.x = Math.max(room.x - room.hx + 0.6, Math.min(room.x + room.hx - 0.6, pos.x));
    pos.z = Math.max(room.z - room.hz + 0.6, Math.min(room.z + room.hz - 0.6, pos.z));
    return;
  }
  if (inCity(pos)) return;
  if (pos.z > WILD_END + 2) {
    pos.x = Math.max(CITY.x0, Math.min(CITY.x1, pos.x));
    pos.z = Math.min(CITY.z1, pos.z);
    return;
  }
  const cx = Math.max(-HALF, Math.min(HALF, pos.x)), cz = Math.max(-HALF, Math.min(HALF, pos.z));
  if (cx === pos.x && cz === pos.z) return;
  const way = nearestWay(pos.x, pos.z);
  if (way.dist <= way.room) return;
  if (Math.hypot(pos.x - cx, pos.z - cz) < way.dist - way.room) {
    pos.x = cx;
    pos.z = cz;
  } else {
    pos.x = way.x + ((pos.x - way.x) * way.room) / way.dist;
    pos.z = way.z + ((pos.z - way.z) * way.room) / way.dist;
  }
}

// Buildings of the village: [model, roof colour, x, z].
export const HOUSES = [
  ['tavern', 'yellow', -21, -10],
  ['home_A', 'red', -18, 15],
  ['home_B', 'blue', -9, 24],
  ['home_A', 'yellow', 12, 22],
  ['blacksmith', 'red', 23, 6],
  ['market', 'blue', 21, -15],
  ['church', 'yellow', -8, -29],
  ['home_B', 'green', 31, 14],
  ['home_A', 'blue', -27, 3],
];

// Where the ground is worth digging; see mining.js.
export const DIGS = {
  bijih: [[-35, -44], [-36.5, -37], [-19, -45], [-18, -38], [-33.5, -31], [-22, -31.5], [63, -8], [47, 13], [55, -52], [24, 62], [-14, 58], [-62, -34]],
  kristal: [[-38, -49], [-16.5, -50.5], [23, -64], [-71, 4], [68, 22], [-66, 62]],
  tanah: [[25, 47], [60, 60], [16, 40], [-22, 45], [-30, 64], [64, 34], [-60, -22], [30, -17], [-60, 44], [14, -34]],
};
// Wooded hills: [model, x, z, size, turn].
export const HILLS = [['A', 64, -28, 6.5, 0.4], ['B', 33, 64, 6, 2], ['C', -22, 60, 6.5, 1], ['A', -67, -45, 7, 3], ['C', 57, 27, 6, 4.2], ['B', -48 + 24, -66, 6, 0.6]];
// Signposts at the crossroads, pointing to places.
export const SIGNS = [
  { x: 10.4, z: -5.2, to: ['camp', 'ruins'] },
  { x: 4.6, z: -13.6, to: ['tomb'] },
  { x: -12.4, z: -5.6, to: ['mushrooms', 'mine'] },
  { x: -32.8, z: -12.4, to: ['mine', 'mushrooms'] },
  { x: 11.4, z: 15.2, to: ['farm'] },
  { x: 3.6, z: 38.5, to: ['village', 'city'] },
  { x: 8.2, z: -29.6, to: ['tomb', 'village'] },
  { x: 4.4, z: 104, to: ['meadow', 'village'] },
  { x: 20.5, z: 227, to: ['grove', 'meadow'] },
  { x: -22.5, z: 310.5, to: ['lake', 'grove'] },
  { x: -15.5, z: 444.5, to: ['lair', 'lake'] },
  { x: 8.5, z: 560, to: ['city', 'lair'] },
  { x: 4.6, z: 607, to: ['city', 'gate'] },
];
export const GATE_Z = 34;

// Campfires along the road. Who falls gets up again at the last one they passed.
export const CAMPS = [{ x: 14, z: 128 }, { x: -20, z: 296 }, { x: -100, z: 372 }, { x: 2, z: 452 }, { x: -13, z: 578 }];
// Pools of lava in the dragons' valley: [x, z, radius].
export const LAVA = [[66, 478, 4.6], [33, 502, 4], [70, 508, 3.4], [58, 526, 4.4], [24, 480, 3.2], [40, 474, 2.4]];

// The river runs north to south through the west of the map and widens into a lake in the wilds.
export const RIVER_HALF = 4.3;
export const riverX = (z) => -43 + 4 * Math.sin(z * 0.06) + 2 * Math.sin(z * 0.13 + 1);
export const riverHalf = (z) => RIVER_HALF + (Math.abs(z - PLACES.lake.z) < 48 ? 8.5 * (1 + Math.cos(((z - PLACES.lake.z) / 48) * Math.PI)) : 0);
export const BRIDGES = [-10, 322, 438].map((z) => ({ x: riverX(z), z, half: 2.7, length: 13 }));

export function seeded(seed) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

function distToSegment(px, pz, [ax, az], [bx, bz]) {
  const vx = bx - ax, vz = bz - az;
  const t = Math.max(0, Math.min(1, ((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz || 1)));
  return Math.hypot(px - (ax + vx * t), pz - (az + vz * t));
}

export function distToRoad(x, z) {
  let d = Infinity;
  for (const road of ROADS) for (let i = 1; i < road.length; i++) d = Math.min(d, distToSegment(x, z, road[i - 1], road[i]));
  return d;
}
