import * as THREE from 'three';
import { ROOMS } from '../map.js';
import { craftedMaterial, part, join } from './props.js';

// The rooms behind the doors of the town. Their walls are only there for whoever looks at them from
// inside, so the camera may stand behind one.
const HEIGHT = 8;
const box = new THREE.BoxGeometry(1, 1, 1);
const ball = new THREE.SphereGeometry(1, 10, 7);
const tube = (top, bottom, height, sides = 12) => new THREE.CylinderGeometry(top, bottom, height, sides);
const plane = new THREE.PlaneGeometry(1, 1);

const STYLES = {
  kedai: { floor: [0xa87646, 0x9a6a3c, 0xb58350], wall: 0xe3c795, low: 0x7a4b28, beam: 0x5d3d22 },
  penginapan: { floor: [0xb98a58, 0xab7c4c, 0xc49663], wall: 0xb9cbe0, low: 0x5f6f92, beam: 0x6b4527 },
  pustaka: { floor: [0x8f6a48, 0x835f40, 0x9a7550], wall: 0xc9d6b4, low: 0x4c6b4a, beam: 0x553a24 },
  istana: { floor: [0xe9e2d2, 0xcdd5e2, 0xf5efe0], wall: 0xe6ddf0, low: 0x4f6ea8, beam: 0xd9a03a },
};

// Floor, walls and ceiling of a room.
function shell(id, { hx, hz }) {
  const { floor, wall, low, beam } = STYLES[id], parts = [], palace = id === 'istana';
  const step = palace ? 2 : 1;
  for (let i = 0, x = -hx; x < hx - 0.01; x += step, i++) {
    const long = palace ? 2 : 4;
    for (let k = 0, z = -hz - (palace ? 0 : (i % 2) * 2); z < hz - 0.01; z += long, k++) {
      const from = Math.max(-hz, z), to = Math.min(hz, z + long);
      parts.push(part(plane, floor[palace ? (i + k) % 2 : (i * 2 + k) % 3], { at: [x + step / 2, 0, (from + to) / 2], turn: [-Math.PI / 2, 0, 0], size: [step - 0.03, to - from - 0.03, 1] }));
    }
  }
  parts.push(part(plane, 0x3a2818, { at: [0, -0.02, 0], turn: [-Math.PI / 2, 0, 0], size: [hx * 2, hz * 2, 1] }));
  parts.push(part(plane, new THREE.Color(wall).multiplyScalar(0.72), { at: [0, HEIGHT, 0], turn: [Math.PI / 2, 0, 0], size: [hx * 2, hz * 2, 1] })); // seen from below only
  for (let z = -hz + 2; z < hz; z += 4) parts.push(part(box, beam, { at: [0, HEIGHT - 0.14, z], size: [hx * 2, 0.28, 0.4] }));
  for (const [x, z, turn, width] of [[0, -hz, 0, hx * 2], [0, hz, Math.PI, hx * 2], [-hx, 0, Math.PI / 2, hz * 2], [hx, 0, -Math.PI / 2, hz * 2]]) {
    const inward = (far) => [x + Math.sin(turn) * far, z + Math.cos(turn) * far];
    const flat = (hex, y, w, h, far, along = 0, top) => {
      const [fx, fz] = inward(far);
      parts.push(part(plane, hex, { at: [fx + Math.cos(turn) * along, y, fz - Math.sin(turn) * along], turn: [0, turn, 0], size: [w, h, 1], top }));
    };
    flat(wall, HEIGHT / 2, width, HEIGHT, 0, 0, new THREE.Color(wall).lerp(new THREE.Color(0xffffff), 0.35));
    flat(low, 0.8, width, 1.6, 0.03, 0, new THREE.Color(low).lerp(new THREE.Color(0xffffff), 0.15));
    flat(beam, 1.66, width, 0.16, 0.05);
    flat(beam, HEIGHT - 0.2, width, 0.4, 0.05);
    const n = Math.round(width / 5);
    for (let i = 0; i <= n; i++) flat(beam, HEIGHT / 2, 0.36, HEIGHT, 0.04, -width / 2 + 0.18 + (i * (width - 0.36)) / n);
    if (Math.abs(turn) === Math.PI) { // the door out
      flat(0x4a2d18, 1.9, 2.9, 3.8, 0.07);
      flat(0x9a6a3c, 1.8, 2.4, 3.5, 0.09, 0, 0xb98750);
      flat(0xf2bd42, 1.75, 0.2, 0.2, 0.11, 0.85);
    } else for (let i = 0; i < n; i++) { // windows with morning light
      const along = -width / 2 + ((i + 0.5) * width) / n;
      if (turn === 0 && Math.abs(along) < 3) continue;
      flat(beam, 4.4, 1.9, 2.7, 0.06, along);
      flat(0x9fd8ff, 4.4, 1.6, 2.4, 0.08, along, 0xfff6cf);
      flat(beam, 4.4, 0.1, 2.4, 0.1, along);
      flat(beam, 4.4, 1.6, 0.1, 0.1, along);
    }
  }
  return join(...parts);
}

// ---- furniture ----
const table = (r = 1.15, cloth) => join(part(tube(r, r, 0.12, 16), cloth ?? 0x9a6a3c, { at: [0, 1.02, 0], top: cloth ?? 0xb98750 }), part(tube(0.14, 0.2, 1, 8), 0x6b4527, { at: [0, 0.5, 0] }), part(tube(0.5, 0.6, 0.1, 10), 0x6b4527, { at: [0, 0.05, 0] }));
const stool = () => join(part(tube(0.42, 0.38, 0.12, 12), 0xb02a3c, { at: [0, 0.62, 0], top: 0xd8556a }), ...[0, 1, 2].map((i) => part(tube(0.05, 0.06, 0.6, 5), 0x6b4527, { at: [Math.sin(i * 2.09) * 0.26, 0.3, Math.cos(i * 2.09) * 0.26] })));
const mug = () => join(part(tube(0.13, 0.12, 0.26, 10), 0xb98750, { at: [0, 0.13, 0] }), part(ball, 0xfff6dc, { at: [0, 0.27, 0], size: [0.14, 0.06, 0.14] }));
const counter = () => join(part(box, 0x7a4b28, { at: [0, 0.6, 0], size: [9, 1.2, 0.9], top: 0x9a6a3c }), part(box, 0xb98750, { at: [0, 1.25, 0], size: [9.3, 0.14, 1.2], top: 0xd0a06a }), ...[-3, 0, 3].map((x) => part(box, 0x5d3d22, { at: [x, 0.6, 0.47], size: [2.5, 0.8, 0.04] })));
const barrel = () => join(part(tube(0.55, 0.55, 1.3, 14), 0x8a5c34, { at: [0, 0.65, 0], top: 0xa87646 }), ...[0.25, 1.05].map((y) => part(tube(0.57, 0.57, 0.1, 14), 0x4a505c, { at: [0, y, 0] })));
const hearth = () => join(
  part(box, 0x7f8592, { at: [0, 1.4, 0], size: [3.6, 2.8, 1.1], top: 0xa4a9b4 }), part(box, 0x1d1410, { at: [0, 0.95, 0.42], size: [2, 1.6, 0.4] }), part(box, 0x6b4527, { at: [0, 2.9, 0.12], size: [4.1, 0.24, 1.5], top: 0x8a5c34 }),
  part(box, 0x8d929e, { at: [0, 5.4, -0.1], size: [2.2, 4.8, 0.8], top: 0xb4b9c4 }), ...[-0.4, 0.3].map((x) => part(tube(0.13, 0.13, 1.3, 7), 0x5a3820, { at: [x, 0.25, 0.75], turn: [0, 0.3, Math.PI / 2] })));
const rug = (w, l, main, trim) => join(part(box, trim, { at: [0, 0.02, 0], size: [w, 0.03, l] }), part(box, main, { at: [0, 0.035, 0], size: [w - 0.5, 0.03, l - 0.5] }));
const BOOKS = [0xb5362f, 0x2f6fc4, 0x3f8f4a, 0xd9a03a, 0x7a55c7, 0xd9772e, 0x2f8f8f];
const shelf = (seed = 1) => join(
  part(box, 0x5a3820, { at: [0, 2.2, -0.3], size: [3.6, 4.4, 0.1] }), ...[-1.78, 1.78].map((x) => part(box, 0x6b4527, { at: [x, 2.2, 0], size: [0.14, 4.4, 0.75], top: 0x8a5c34 })),
  ...[0.08, 1.15, 2.2, 3.25, 4.35].map((y) => part(box, 0x7a4b28, { at: [0, y, 0], size: [3.6, 0.12, 0.75] })),
  ...[0, 1, 2, 3].flatMap((row) => Array.from({ length: 13 }, (_, i) => {
    const tall = 0.6 + ((i * 7 + row * 3 + seed) % 4) * 0.07;
    return part(box, BOOKS[(i * 5 + row * 2 + seed) % 7], { at: [-1.58 + i * 0.262, 0.15 + row * 1.055 + tall / 2, 0.04], turn: [0, 0, (i + seed) % 6 === 0 ? 0.12 : 0], size: [0.2, tall, 0.5] });
  })));
const bed = (cover) => join(
  part(box, 0x7a4b28, { at: [0, 0.4, 0], size: [2.2, 0.5, 3.9], top: 0x9a6a3c }), part(box, 0xfff6e6, { at: [0, 0.78, 0], size: [2, 0.35, 3.7] }), part(box, cover, { at: [0, 0.86, 0.55], size: [2.16, 0.34, 2.6], top: new THREE.Color(cover).lerp(new THREE.Color(0xffffff), 0.3) }),
  part(ball, 0xffffff, { at: [0, 1.08, -1.35], size: [0.75, 0.22, 0.4] }), part(box, 0x6b4527, { at: [0, 1.05, -1.95], size: [2.3, 1.9, 0.16], top: 0x9a6a3c }), part(box, 0x6b4527, { at: [0, 0.65, 1.95], size: [2.3, 1, 0.14], top: 0x9a6a3c }));
const chest = () => join(part(box, 0x8a5c34, { at: [0, 0.4, 0], size: [1.5, 0.8, 0.9] }), part(tube(0.45, 0.45, 1.5, 12), 0x9a6a3c, { at: [0, 0.8, 0], turn: [0, 0, Math.PI / 2] }), part(box, 0xf2bd42, { at: [0, 0.78, 0.46], size: [0.26, 0.3, 0.06] }));
const globe = () => join(part(tube(0.35, 0.45, 0.14), 0x6b4527, { at: [0, 0.07, 0] }), part(tube(0.07, 0.09, 1, 7), 0xd9a03a, { at: [0, 0.6, 0] }), part(ball, 0x2f7fd0, { at: [0, 1.65, 0], size: [0.65, 0.65, 0.65], top: 0x7fc8ff }),
  ...[[0.4, 1.9, 0.38], [-0.35, 1.5, 0.45], [0.1, 2.1, -0.4], [-0.45, 1.8, -0.3]].map(([x, y, z]) => part(ball, 0x5fae4a, { at: [x, y, z], size: [0.22, 0.2, 0.22] })), part(new THREE.TorusGeometry(0.75, 0.04, 6, 24), 0xd9a03a, { at: [0, 1.65, 0], turn: [0, 0.4, 0.3] }));
const pillar = () => join(part(box, 0xb9c0d0, { at: [0, 0.25, 0], size: [1.7, 0.5, 1.7], top: 0xe2e5ec }), part(tube(0.58, 0.66, 6.8, 14), 0xd5d9e4, { at: [0, 3.9, 0], top: 0xfdf9ee }), ...[0.65, 7.15].map((y) => part(tube(0.78, 0.78, 0.28, 14), 0xd9a03a, { at: [0, y, 0], top: 0xffe27a })), part(box, 0xb9c0d0, { at: [0, 7.6, 0], size: [1.7, 0.6, 1.7], top: 0xe2e5ec }));
const throne = (cloth, size = 1) => join(
  part(box, 0xd9a03a, { at: [0, 0.45 * size, 0], size: [1.7 * size, 0.9 * size, 1.4 * size], top: 0xffd97a }), part(box, cloth, { at: [0, 0.95 * size, 0.05], size: [1.4 * size, 0.2, 1.2 * size] }),
  part(box, 0xd9a03a, { at: [0, 2 * size, -0.62 * size], size: [1.8 * size, 3.1 * size, 0.24], top: 0xffe27a }), part(box, cloth, { at: [0, 2 * size, -0.47 * size], size: [1.3 * size, 2.3 * size, 0.1] }),
  ...[-0.8, 0.8].flatMap((x) => [part(box, 0xd9a03a, { at: [x * size, 1.35 * size, 0], size: [0.24, 0.2, 1.3 * size] }), part(ball, 0xffe27a, { at: [x * 1.05 * size, 3.75 * size, -0.62 * size], size: [0.2, 0.26, 0.2] })]),
  part(new THREE.OctahedronGeometry(0.3), 0xe0457f, { at: [0, 3.9 * size, -0.6 * size], top: 0xffc0dc }));
const drape = (cloth) => join(part(box, 0xd9a03a, { at: [0, 6.5, 0], size: [1.9, 0.14, 0.14] }), part(box, cloth, { at: [0, 4.6, 0], size: [1.6, 3.7, 0.06], top: new THREE.Color(cloth).lerp(new THREE.Color(0xffffff), 0.25) }), part(new THREE.CircleGeometry(0.45, 18), 0xffd35a, { at: [0, 4.9, 0.05] }));
const candles = () => join(part(new THREE.TorusGeometry(1.5, 0.08, 6, 24), 0xd9a03a, { turn: [Math.PI / 2, 0, 0] }), part(tube(0.04, 0.04, 2.6, 5), 0x6b5a3a, { at: [0, 1.3, 0] }),
  ...Array.from({ length: 8 }, (_, i) => part(tube(0.07, 0.07, 0.3, 6), 0xfff6dc, { at: [Math.sin(i * 0.785) * 1.5, 0.2, Math.cos(i * 0.785) * 1.5] })));
const plant = () => join(part(tube(0.42, 0.3, 0.6, 10), 0xb5623a, { at: [0, 0.3, 0], top: 0xd98a5a }), ...Array.from({ length: 9 }, (_, i) => part(ball, 0x3f8f3c, { at: [Math.sin(i * 2.4) * 0.35, 1 + (i % 3) * 0.28, Math.cos(i * 2.4) * 0.35], turn: [Math.cos(i * 2.4) * 0.6, 0, -Math.sin(i * 2.4) * 0.6], size: [0.14, 0.5, 0.2], top: 0x8fd05a })));

// What stands in each room: [thing, x, z, turn, how it blocks the way, height].
const N = Math.PI, E = Math.PI / 2, W = -Math.PI / 2;
const around = (thing, x, z, n, far, from = 0) => Array.from({ length: n }, (_, i) => [thing, x + Math.sin(from + (i / n) * 6.283) * far, z + Math.cos(from + (i / n) * 6.283) * far, 0, 0.4]);
const FITTINGS = {
  kedai: () => {
    const round = table(), seat = stool(), cup = mug(), cask = barrel();
    const places = [[-6.5, -1], [-6.5, 5], [6.5, 5.2], [6.2, 0.2]];
    return [
      [counter(), 1, -5.6, 0, 'box'], [hearth(), -9.4, -9.3, 0, 'box'], ...places.flatMap(([x, z], i) => [[round, x, z, 0, 1.1], ...around(seat, x, z, 4, 1.75, i), [cup, x + 0.4, z, 0, 0, 1.08], [cup, x - 0.3, z - 0.4, 0, 0, 1.08]]),
      ...[-2.4, 0, 1.6, 4.2].map((x) => [cup, x, -5.5, x, 0, 1.32]), ...[3, 4.4, 5.8, 7.2, 8.6].map((x) => [cask, x, -9.2, 0, 'round']), ...[3.7, 5.1, 6.5].map((x) => [cask, x, -9.2, 0.5, 0, 1.3]),
      [shelf(3), -2.6, -9.5, 0, 'box'], [rug(5, 3.6, 0xb02a3c, 0xe8c06a), 0, 6, 0], [plant(), 11, 8.8, 0, 0.5], [plant(), -11, 8.8, 0, 0.5], ...[-5, 5].map((x) => [candles(), x, 1.5, 0, 0, 5.4]),
    ];
  },
  penginapan: () => [
    ...[[-8, -6, 0x3f7fd0], [-4, -6, 0xd2487e], [4, -6, 0x3f9f6a], [8, -6, 0xe0a52e]].map(([x, z, c]) => [bed(c), x, z, 0, 'box']), ...[-6, 6].map((x) => [chest(), x, -8, 0, 'box']),
    [hearth(), 9.3, 2, W, 'box'], [rug(6, 5, 0x4f6ea8, 0xf0e2c0), 1, 1.5, 0], [table(1, 0xfff3dc), 2.4, 2, 0, 1], ...around(stool(), 2.4, 2, 3, 1.6), [mug(), 2.6, 2, 0, 0, 1.08], [shelf(5), -9.4, 3, E, 'box'],
    [plant(), -9, 8, 0, 0.5], [plant(), 9, 8, 0, 0.5], [candles(), 0, 0, 0, 0, 5.4],
  ],
  pustaka: () => [
    ...[-9.5, -5.7, 5.7, 9.5].map((x, i) => [shelf(i), x, -11.4, 0, 'box']), ...[-7, -2.5, 2].flatMap((z, i) => [[shelf(i + 2), -11.4, z, E, 'box'], [shelf(i + 4), 11.4, z, W, 'box']]),
    ...[-5.5, 5.5].flatMap((x) => [[shelf(x > 0 ? 1 : 6), x, -3.6, 0, 'box'], [shelf(3), x, -4.4, N, 'box']]), [globe(), 0, -8.2, 0, 0.7], [rug(5.5, 10, 0x3f6b4a, 0xe8c06a), 0, 1.5, 0],
    ...[-6, 6].flatMap((x) => [[table(1.3), x, 4, 0, 1.25], ...around(stool(), x, 4, 4, 1.9, 0.5)]), ...[-5, 5].map((x) => [candles(), x, 3, 0, 0, 5.4]), [plant(), 11, 11, 0, 0.5], [plant(), -11, 11, 0, 0.5],
  ],
  istana: () => [
    ...[-14, -7, 0, 7, 14].flatMap((z) => [-8.5, 8.5].map((x) => [pillar(), x, z, 0, 0.9])), [rug(5, 33, 0xb02a3c, 0xf2bd42), 0, 3, 0],
    [part(box, 0xb9c0d0, { at: [0, 0.15, 0], size: [17, 0.3, 6.6], top: 0xf5efe0 }), 0, -17.4, 0], [part(box, 0xc9cfdc, { at: [0, 0.4, 0], size: [13, 0.3, 4.8], top: 0xfff8e6 }), 0, -18.2, 0],
    [throne(0x2f5fb4, 1.15), -1.9, -18.8, 0, 'box', 0.55], [throne(0xd2487e, 0.95), 2.1, -18.6, 0, 'box', 0.55], ...[-11, -5.6, 5.6, 11].map((x) => [drape(x % 2 ? 0x2f6fc4 : 0xd2487e), x, -20.8, 0]),
    ...[-10, 0, 10].flatMap((z) => [[drape(0x2f6fc4), -13.85, z, E], [drape(0xd2487e), 13.85, z, W]]), ...[-9, 1, 11].map((z) => [candles(), 0, z, 0, 0, 5.4]), ...[[-12.6, -19.4], [12.6, -19.4], [-12.6, 19.4], [12.6, 19.4]].map(([x, z]) => [plant(), x, z, 0, 0.5]),
  ],
};

export function buildRooms(world) {
  world.rooms = Object.entries(ROOMS).map(([id, room]) => {
    const { x, z, hx, hz } = room;
    const mesh = new THREE.Mesh(shell(id, room), craftedMaterial);
    mesh.position.set(x, 0, z);
    mesh.receiveShadow = true;
    world.scene.add(mesh);
    for (const [thing, dx, dz, rot = 0, collide, y = 0] of FITTINGS[id]()) {
      world.craft(thing, { x: x + dx, y, z: z + dz, rot, collide });
    }
    return { id, mesh, ...room, hx, hz };
  });
  for (const { x, z } of Object.values(ROOMS)) world.fires.push(...[[-1.5, 0], [1.5, 0], [0, 1.5], [0, -1.5]].map(([dx, dz]) => ({ kind: 'lantern', at: new THREE.Vector3(x + dx, 5.75, z + dz) })));
  world.fires.push({ kind: 'fire', at: new THREE.Vector3(ROOMS.kedai.x - 9.4, 0.4, ROOMS.kedai.z - 8.6) }, { kind: 'fire', at: new THREE.Vector3(ROOMS.penginapan.x + 8.6, 0.4, ROOMS.penginapan.z + 2) });
}
