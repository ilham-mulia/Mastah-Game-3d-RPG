import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { part } from '../world/props.js';

// The animals of the wilds, modelled from soft, painted shapes. Every animal is a list of bones
// { name: [parent, x, y, z] } and the shapes that hang on each; all measured from between the feet.
// They look toward +z and are about 1.5 units tall.
const ball = new THREE.SphereGeometry(1, 18, 12);
const bead = new THREE.SphereGeometry(1, 9, 6);
const dome = new THREE.SphereGeometry(1, 22, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const cone = new THREE.ConeGeometry(1, 1, 8);
const tube = new THREE.CylinderGeometry(1, 1, 1, 9);
const hexagon = new THREE.CylinderGeometry(0.8, 1, 1, 6);
const DARK = 0x1c1220, WHITE = 0xffffff, BLUSH = 0xff9a9a;

// A shape on both sides of the body.
const both = (make) => [1, -1].flatMap((side) => make(side));

// Big shiny eyes. `turn` is how far they look outward.
const eyes = ([x, y, z], size, iris, turn = 0.42) => both((side) => {
  const cos = Math.cos(side * turn), sin = Math.sin(side * turn);
  const on = (dx, dy, dz) => [side * x + dx * cos + dz * sin, y + dy, z - dx * sin + dz * cos];
  return [
    part(ball, DARK, { at: [side * x, y, z], turn: [0, side * turn, 0], size: [size * 0.82, size * 1.08, size * 0.42] }),
    part(bead, iris, { at: on(0, -size * 0.36, size * 0.17), turn: [0.28, side * turn, 0], size: [size * 0.56, size * 0.52, size * 0.25], top: new THREE.Color(iris).multiplyScalar(0.35) }),
    part(bead, WHITE, { at: on(-size * 0.26, size * 0.42, size * 0.34), size: [size * 0.3, size * 0.34, size * 0.16] }),
    part(bead, WHITE, { at: on(size * 0.3, -size * 0.36, size * 0.4), size: [size * 0.14, size * 0.15, size * 0.08] }),
  ];
});
const cheeks = ([x, y, z], size, turn = 0.7, color = BLUSH) => both((side) => [part(bead, color, { at: [side * x, y, z], turn: [0, side * turn, 0], size: [size, size * 0.66, size * 0.3] })]);
const smile = ([x, y, z], size) => part(new THREE.TorusGeometry(size, size * 0.22, 4, 8, Math.PI), DARK, { at: [x, y, z], turn: [0, 0, Math.PI] });

// A thin sheet (wing, fin) between a root and an outline, coloured by how far out a point lies.
// `colors`: [[0, hex], [1, hex]] · outline points are [x, y, z]
function sheet(root, outline, colors, { steps = 5, samples = 34, round = true, lift = 0 } = {}) {
  const points = outline.map((p) => new THREE.Vector3(...p)), from = new THREE.Vector3(...root);
  const curve = round ? new THREE.CatmullRomCurve3(points, false, 'catmullrom', 0.5) : new THREE.CurvePath();
  if (!round) points.slice(1).forEach((p, i) => curve.add(new THREE.LineCurve3(points[i], p)));
  const ramp = colors.map(([at, hex]) => [at, new THREE.Color(hex)]), c = new THREE.Color();
  const shade = (far) => {
    const i = Math.max(1, ramp.findIndex(([at]) => at >= far));
    const [a, low] = ramp[i - 1], [b, high] = ramp[i];
    return c.lerpColors(low, high, (far - a) / (b - a));
  };
  const pos = [], color = [], index = [], at = new THREE.Vector3(), wide = samples + 1;
  for (const face of [0, 1]) {
    for (let r = 0; r <= steps; r++) {
      const far = r / steps;
      for (let i = 0; i <= samples; i++) {
        at.lerpVectors(from, curve.getPoint(i / samples), far);
        at.y += Math.sin(far * Math.PI) * lift + (face ? -0.012 : 0.012);
        at.toArray(pos, pos.length);
        shade(far).toArray(color, color.length);
        if (!r || !i) continue;
        const d = face * (steps + 1) * wide + r * wide + i, a = d - wide - 1, b = d - wide, e = d - 1;
        index.push(...(face ? [a, b, e, b, d, e] : [a, e, b, b, e, d]));
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
// The same shape on the other side of the body.
function mirror(geo) {
  const other = geo.clone().scale(-1, 1, 1), { array } = other.index;
  for (let i = 0; i < array.length; i += 3) [array[i], array[i + 1]] = [array[i + 1], array[i]];
  other.computeVertexNormals();
  return other;
}

// A curved horn or tail: shrinking balls along a line of points [x, y, z, radius].
function chain(points, hex, top, count = 14) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const a = new THREE.Color(hex), b = new THREE.Color(top);
  const sides = 9, geo = new THREE.BufferGeometry(), pos = [], color = [], index = [];
  const frames = curve.computeFrenetFrames(count, false), at = new THREE.Vector3(), c = new THREE.Color();
  for (let i = 0; i <= count; i++) {
    const t = i / count, k = t * (points.length - 1), j = Math.min(points.length - 2, Math.floor(k));
    const r = Math.max(0.004, points[j][3] + (points[j + 1][3] - points[j][3]) * (k - j));
    const middle = curve.getPoint(t);
    for (let s = 0; s <= sides; s++) {
      const turn = (s / sides) * Math.PI * 2;
      at.copy(middle).addScaledVector(frames.normals[i], Math.cos(turn) * r).addScaledVector(frames.binormals[i], Math.sin(turn) * r).toArray(pos, pos.length);
      c.lerpColors(a, b, t).toArray(color, color.length);
      if (!i || !s) continue;
      const d = i * (sides + 1) + s, up = d - sides - 1;
      index.push(up - 1, up, d - 1, up, d, d - 1);
    }
  }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// ---- turtle ------------------------------------------------------------------------------

function turtle() {
  const skin = 0x63b98a, light = 0xb6efc0;
  const plates = [[0, 0, 0.3]];
  for (let i = 0; i < 6; i++) plates.push([i * 1.047 + 0.52, 0.86, 0.27]);
  for (let i = 0; i < 10; i++) plates.push([i * 0.628, 1.36, 0.17]);
  const shell = plates.map(([a, tilt, r], i) => {
    const n = new THREE.Vector3(Math.sin(tilt) * Math.sin(a), Math.cos(tilt), Math.sin(tilt) * Math.cos(a));
    const at = [n.x * 0.73, 0.42 + n.y * 0.6, -0.06 + n.z * 0.78];
    const up = new THREE.Vector3(n.x / 0.73, n.y / 0.6, n.z / 0.78).normalize();
    const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up));
    return part(hexagon, 0x2f9a5c, { at, turn: [turn.x, turn.y, turn.z], size: [r, 0.11, r], top: i % 2 ? 0x8bdc6a : 0xa8ec7c });
  });
  const leg = (side, z) => [
    part(ball, 0x4a9c74, { at: [side * 0.47, 0.2, z], size: [0.18, 0.22, 0.19], top: skin }),
    part(ball, 0x4a9c74, { at: [side * 0.5, 0.08, z + 0.05], size: [0.19, 0.09, 0.22], top: skin }),
    ...[-0.1, 0, 0.1].map((x) => part(bead, 0xf2ecd0, { at: [side * 0.5 + x, 0.06, z + 0.24], size: [0.035, 0.035, 0.04] })),
  ];
  return {
    bones: { body: [null, 0, 0.4, 0], head: ['body', 0, 0.48, 0.66], legA: ['body', 0.45, 0.32, 0.46], legB: ['body', -0.45, 0.32, 0.46], legC: ['body', 0.45, 0.32, -0.5], legD: ['body', -0.45, 0.32, -0.5], tail: ['body', 0, 0.34, -0.78], sprout: ['body', 0, 1.02, -0.06] },
    skin: {
      body: [
        part(dome, 0x176245, { at: [0, 0.42, -0.06], size: [0.75, 0.6, 0.8], top: 0x1f7d52 }), ...shell,
        part(new THREE.TorusGeometry(1, 0.11, 7, 26).rotateX(Math.PI / 2), 0xc98f3c, { at: [0, 0.42, -0.06], size: [0.76, 0.8, 0.81], top: 0xffdc8a }),
        part(ball, 0xe0c684, { at: [0, 0.38, -0.06], size: [0.7, 0.2, 0.76], top: 0xfff0c0 }),
      ],
      head: [
        part(ball, skin, { at: [0, 0.52, 0.76], turn: [0.5, 0, 0], size: [0.2, 0.2, 0.3], top: light }),
        part(ball, skin, { at: [0, 0.78, 0.96], size: [0.37, 0.35, 0.35], top: light }),
        part(ball, 0x9be0ae, { at: [0, 0.68, 1.16], size: [0.22, 0.15, 0.16], top: 0xd2f8d4 }),
        ...eyes([0.2, 0.84, 1.2], 0.125, 0x2f7fd0), ...cheeks([0.27, 0.68, 1.17], 0.075), smile([0, 0.68, 1.32], 0.05),
        ...[-0.05, 0.05].map((x) => part(bead, 0x3a8a64, { at: [x, 0.77, 1.315], size: [0.015, 0.02, 0.01] })),
      ],
      legA: leg(1, 0.46), legB: leg(-1, 0.46), legC: leg(1, -0.5), legD: leg(-1, -0.5),
      tail: [part(cone, light, { at: [0, 0.3, -0.92], turn: [-Math.PI / 2 - 0.3, 0, 0], size: [0.1, 0.3, 0.1], top: skin })],
      sprout: [
        part(tube, 0x5da83a, { at: [0, 1.15, -0.06], size: [0.022, 0.26, 0.022] }),
        ...both((side) => [part(ball, 0x4f9c34, { at: [side * 0.14, 1.31, -0.06], turn: [0, 0, side * 0.45], size: [0.17, 0.035, 0.1], top: 0xa8ea62 })]),
      ],
    },
  };
}

// ---- rabbit ------------------------------------------------------------------------------

function rabbit() {
  const fur = 0xc9def2, top = 0xffffff, frost = 0x6fc0f5;
  const ear = (side) => {
    const turn = [-0.12, 0, -side * 0.2];
    return [
      part(ball, top, { at: [side * 0.24, 1.55, 0.02], turn, size: [0.115, 0.42, 0.075], top: frost }),
      part(ball, 0xffc4d4, { at: [side * 0.24, 1.52, 0.062], turn, size: [0.065, 0.32, 0.05], top: 0xbfe4ff }),
    ];
  };
  const foot = (side) => [part(ball, fur, { at: [side * 0.2, 0.09, 0.14], size: [0.13, 0.095, 0.25], top }), ...[-0.05, 0.05].map((x) => part(bead, 0xffb4c8, { at: [side * 0.2 + x, 0.1, 0.375], size: [0.025, 0.025, 0.02] }))];
  return {
    bones: { body: [null, 0, 0.3, 0], head: ['body', 0, 0.68, 0.06], earA: ['head', 0.17, 1.2, 0.04], earB: ['head', -0.17, 1.2, 0.04], legA: ['body', 0.2, 0.22, 0.02], legB: ['body', -0.2, 0.22, 0.02], armA: ['body', 0.24, 0.5, 0.2], armB: ['body', -0.24, 0.5, 0.2], tail: ['body', 0, 0.34, -0.32] },
    skin: {
      body: [
        part(ball, fur, { at: [0, 0.4, -0.02], size: [0.35, 0.37, 0.35], top }),
        part(ball, 0xf4f9ff, { at: [0, 0.4, 0.12], size: [0.24, 0.27, 0.24], top }),
        // a warm scarf
        part(new THREE.TorusGeometry(1, 0.3, 7, 18).rotateX(Math.PI / 2), 0x2a7fd6, { at: [0, 0.68, 0.03], turn: [0.12, 0, 0], size: [0.235, 0.22, 0.235], top: 0x7fc4ff }),
        part(ball, 0x2a7fd6, { at: [0.17, 0.55, 0.3], turn: [0.3, 0, 0.35], size: [0.075, 0.16, 0.04], top: 0x7fc4ff }),
      ],
      head: [
        part(ball, fur, { at: [0, 1, 0.1], size: [0.43, 0.385, 0.385], top }),
        part(ball, 0xf4f9ff, { at: [0, 0.9, 0.35], size: [0.2, 0.14, 0.14], top }),
        ...eyes([0.225, 1.02, 0.395], 0.125, 0x3f8fe0, 0.5), ...cheeks([0.3, 0.87, 0.37], 0.08),
        part(bead, 0xff8fae, { at: [0, 0.96, 0.48], size: [0.04, 0.028, 0.025] }), smile([0.028, 0.915, 0.485], 0.028), smile([-0.028, 0.915, 0.485], 0.028),
        // a snow star on the forehead
        ...[0, 1.047, 2.094].map((a) => part(bead, 0x8fd8ff, { at: [0, 1.22, 0.42], turn: [-0.5, 0, a], size: [0.085, 0.016, 0.016] })),
      ],
      earA: ear(1), earB: ear(-1), legA: foot(1), legB: foot(-1),
      armA: [part(ball, fur, { at: [0.26, 0.42, 0.26], turn: [-0.5, 0, 0], size: [0.08, 0.14, 0.085], top })],
      armB: [part(ball, fur, { at: [-0.26, 0.42, 0.26], turn: [-0.5, 0, 0], size: [0.08, 0.14, 0.085], top })],
      tail: [part(ball, 0xdcecfa, { at: [0, 0.36, -0.38], size: [0.14, 0.14, 0.13], top })],
    },
  };
}

// ---- fox ---------------------------------------------------------------------------------

function fox() {
  const coat = 0xe0641c, top = 0xffad3f, cream = 0xfff3dc;
  const leg = (side, z) => [
    part(tube, 0x4a2a30, { at: [side * 0.17, 0.2, z], size: [0.085, 0.36, 0.085], top: coat }),
    part(ball, 0x3a2028, { at: [side * 0.17, 0.06, z + 0.03], size: [0.1, 0.075, 0.125], top: 0x5a343a }),
  ];
  const ear = (side) => [
    part(cone, coat, { at: [side * 0.29, 1.32, 0.12], turn: [0, 0, -side * 0.28], size: [0.17, 0.42, 0.1], top: 0x3a2028 }),
    part(cone, 0xffd9b0, { at: [side * 0.285, 1.28, 0.17], turn: [0.06, 0, -side * 0.28], size: [0.105, 0.28, 0.07], top: 0x9a4a30 }),
  ];
  return {
    bones: { body: [null, 0, 0.44, 0], head: ['body', 0, 0.68, 0.28], earA: ['head', 0.26, 1.14, 0.14], earB: ['head', -0.26, 1.14, 0.14], legA: ['body', 0.17, 0.36, 0.26], legB: ['body', -0.17, 0.36, 0.26], legC: ['body', 0.17, 0.36, -0.28], legD: ['body', -0.17, 0.36, -0.28], tail: ['body', 0, 0.52, -0.42] },
    skin: {
      body: [
        part(ball, coat, { at: [0, 0.48, -0.04], size: [0.29, 0.28, 0.46], top }),
        part(ball, cream, { at: [0, 0.48, 0.3], size: [0.22, 0.26, 0.2], top: WHITE }),
        ...[-0.1, 0, 0.1].map((x, i) => part(cone, WHITE, { at: [x, 0.34 - (i === 1) * 0.05, 0.42], turn: [Math.PI - 0.5, 0, 0], size: [0.08, 0.2, 0.06], top: cream })),
      ],
      head: [
        part(ball, coat, { at: [0, 0.92, 0.36], size: [0.43, 0.365, 0.36], top }),
        // white cheeks with pointed fur
        ...both((side) => [
          part(ball, cream, { at: [side * 0.22, 0.79, 0.5], turn: [0, side * 0.5, 0], size: [0.2, 0.17, 0.17], top: WHITE }),
          part(cone, cream, { at: [side * 0.44, 0.78, 0.38], turn: [0, 0, -side * 1.9], size: [0.12, 0.26, 0.1], top: WHITE }),
        ]),
        part(ball, cream, { at: [0, 0.82, 0.68], size: [0.13, 0.1, 0.15], top: WHITE }),
        part(bead, DARK, { at: [0, 0.885, 0.82], size: [0.052, 0.04, 0.035] }), smile([0.03, 0.8, 0.805], 0.03), smile([-0.03, 0.8, 0.805], 0.03),
        ...eyes([0.215, 0.95, 0.645], 0.115, 0xd98a14, 0.5),
        // a bolt of lightning between the ears
        part(new THREE.BoxGeometry(1, 1, 1), 0xfff3a0, { at: [0.025, 1.2, 0.585], turn: [-0.75, 0, 0.55], size: [0.06, 0.15, 0.03] }),
        part(new THREE.BoxGeometry(1, 1, 1), 0xfff3a0, { at: [-0.025, 1.11, 0.655], turn: [-0.6, 0, 0.55], size: [0.06, 0.15, 0.03] }),
      ],
      earA: ear(1), earB: ear(-1), legA: leg(1, 0.26), legB: leg(-1, 0.26), legC: leg(1, -0.28), legD: leg(-1, -0.28),
      tail: [
        chain([[0, 0.52, -0.42, 0.08], [0, 0.62, -0.66, 0.17], [0, 0.86, -0.84, 0.25], [0, 1.14, -0.84, 0.23], [0, 1.36, -0.72, 0.11], [0, 1.46, -0.62, 0.01]], coat, top, 22),
        chain([[0, 1.0, -0.862, 0.262], [0, 1.17, -0.838, 0.246], [0, 1.37, -0.722, 0.145], [0, 1.52, -0.57, 0.01]], cream, WHITE, 12),
      ],
    },
  };
}

// ---- bird --------------------------------------------------------------------------------

function bird() {
  const blue = 0x1583b8, sky = 0x5fd6e8, gold = 0xffc23a;
  // feathers spread from the shoulder: [angle, length, width]
  const feather = (side, [x, y, z], angle, length, width, hex, tip) =>
    part(bead, hex, { at: [side * (x + Math.cos(angle) * length * 0.5), y, z - Math.sin(angle) * length * 0.5], turn: [0, side * angle, 0], size: [length * 0.56, 0.028, width], top: tip });
  const wing = (side) => [
    ...[0.1, 0.42, 0.74, 1.06, 1.36].map((a, i) => feather(side, [0.36, 0.72, 0.06], a, 0.78 - i * 0.075, 0.12, i % 2 ? blue : 0x0f6aa0, i % 2 ? sky : 0x3aa6d8)),
    ...[0.16, 0.56, 0.96, 1.3].map((a, i) => feather(side, [0.34, 0.755, 0.08], a, 0.5 - i * 0.04, 0.115, 0xe08a1c, gold)),
    part(ball, blue, { at: [side * 0.42, 0.765, 0.08], size: [0.17, 0.06, 0.13], top: sky }),
  ];
  return {
    bones: { body: [null, 0, 0.5, 0], head: ['body', 0, 0.82, 0.08], wingA: ['body', 0.32, 0.74, 0.06], wingB: ['body', -0.32, 0.74, 0.06], tail: ['body', 0, 0.5, -0.34], legA: ['body', 0.13, 0.2, 0.02], legB: ['body', -0.13, 0.2, 0.02] },
    skin: {
      body: [
        part(ball, blue, { at: [0, 0.54, -0.02], size: [0.38, 0.38, 0.42], top: sky }),
        part(ball, 0xffe39a, { at: [0, 0.48, 0.12], size: [0.295, 0.31, 0.32], top: 0xfff8de }),
      ],
      head: [
        part(ball, blue, { at: [0, 0.98, 0.14], size: [0.37, 0.345, 0.345], top: sky }),
        part(ball, 0xffefc4, { at: [0, 0.9, 0.26], size: [0.27, 0.2, 0.25], top: 0xfffaec }),
        part(cone, 0xff9a1c, { at: [0, 0.92, 0.6], turn: [Math.PI / 2 + 0.15, 0, 0], size: [0.1, 0.24, 0.075], top: gold }),
        ...eyes([0.205, 1, 0.405], 0.115, 0x1f9a6a, 0.5), ...cheeks([0.27, 0.87, 0.415], 0.065),
        // the crest
        ...[[0, 0.5, 0.36], [0.35, 0.36, 0.27], [-0.35, 0.36, 0.27]].map(([lean, back, length]) =>
          part(bead, 0xff7a3a, { at: [lean * 0.3, 1.34 + length * 0.2, 0.02 - back * 0.16], turn: [-back, 0, -lean], size: [0.055, length * 0.6, 0.06], top: gold })),
      ],
      wingA: wing(1), wingB: wing(-1),
      tail: [-0.5, -0.25, 0, 0.25, 0.5].map((a, i) => part(bead, i % 2 ? 0xe08a1c : blue, { at: [Math.sin(a) * 0.3, 0.5 + (i % 2) * 0.02, -0.4 - Math.cos(a) * 0.3], turn: [0.25, a, 0], size: [0.085, 0.03, 0.36], top: i % 2 ? gold : sky })),
      ...Object.fromEntries([['legA', 1], ['legB', -1]].map(([name, side]) => [name, [
        part(tube, 0xe0801c, { at: [side * 0.13, 0.13, 0.02], size: [0.03, 0.18, 0.03] }),
        ...[-0.5, 0, 0.5].map((a) => part(bead, 0xffa02c, { at: [side * 0.13 + Math.sin(a) * 0.06, 0.035, 0.07 + Math.cos(a) * 0.03], turn: [0, a, 0], size: [0.03, 0.03, 0.085] })),
      ]])),
    },
  };
}

// ---- butterfly ---------------------------------------------------------------------------

function butterfly() {
  const dot = (x, z, r, hex, y = 0.955) => [0.018, -0.018].map((off) => part(tube, hex, { at: [x, y + off, z], size: [r, 0.006, r] }));
  const fore = sheet([0.04, 0.95, 0.04], [[0.08, 0.95, 0.2], [0.3, 0.97, 0.62], [0.72, 0.99, 0.94], [1.1, 1, 0.95], [1.24, 1, 0.66], [1.06, 0.98, 0.28], [0.72, 0.96, 0.04], [0.34, 0.95, -0.02], [0.08, 0.95, -0.04]],
    [[0, 0xfff6b0], [0.3, 0xffc24f], [0.62, 0xff6fa8], [0.83, 0xb04fe0], [0.87, 0x3a1c70], [1, 0x2a1458]], { lift: 0.05 });
  const hind = sheet([0.04, 0.93, -0.02], [[0.1, 0.93, 0.06], [0.5, 0.94, 0.02], [0.86, 0.94, -0.18], [0.9, 0.93, -0.52], [0.66, 0.92, -0.74], [0.56, 0.91, -1.02], [0.44, 0.92, -0.76], [0.22, 0.92, -0.52], [0.06, 0.93, -0.2]],
    [[0, 0xfff6b0], [0.35, 0xff9ac4], [0.65, 0x7f8cff], [0.82, 0x3fc2f0], [0.86, 0x3a1c70], [1, 0x2a1458]], { lift: 0.04 });
  const spots = [...dot(0.92, 0.78, 0.075, 0xffffff, 1.02), ...dot(1.06, 0.56, 0.055, 0xffffff, 1.015), ...dot(0.6, 0.5, 0.09, 0xffe98a, 1.015), ...dot(0.6, -0.36, 0.1, 0xffe98a, 0.97), ...dot(0.74, -0.2, 0.05, 0xffffff, 0.97)];
  const fuzzy = (at, size, hex, top) => part(ball, hex, { at, size, top });
  return {
    bones: { body: [null, 0, 0.9, 0], head: ['body', 0, 0.98, 0.2], wingA: ['body', 0.05, 0.95, 0.02], wingB: ['body', -0.05, 0.95, 0.02], tail: ['body', 0, 0.88, -0.16], feelA: ['head', 0.08, 1.26, 0.36], feelB: ['head', -0.08, 1.26, 0.36] },
    skin: {
      body: [fuzzy([0, 0.9, 0.03], [0.15, 0.15, 0.2], 0xe08a3c, 0xffe6a0), fuzzy([0, 0.96, 0.14], [0.16, 0.1, 0.1], 0xfff1cc, WHITE)],
      tail: [[-0.2, 0.125, 0x5a3a9a], [-0.32, 0.11, 0xffd45a], [-0.43, 0.09, 0x5a3a9a], [-0.52, 0.065, 0xffd45a]].map(([z, r, hex], i) => fuzzy([0, 0.87 - i * 0.018, z], [r, r, 0.085], hex, new THREE.Color(hex).lerp(new THREE.Color(WHITE), 0.35))),
      head: [
        fuzzy([0, 1.08, 0.34], [0.27, 0.25, 0.24], 0xffb05a, 0xfff0c0),
        ...eyes([0.135, 1.1, 0.525], 0.105, 0xb03fd0, 0.42), ...cheeks([0.19, 0.99, 0.51], 0.05), smile([0, 1.0, 0.565], 0.028),
      ],
      ...Object.fromEntries([['feelA', 1], ['feelB', -1]].map(([name, side]) => [name, [
        chain([[side * 0.08, 1.28, 0.36, 0.016], [side * 0.14, 1.46, 0.42, 0.014], [side * 0.24, 1.58, 0.54, 0.012]], 0x3a1c70, 0x7a4fc0, 8),
        part(bead, 0xff8fc0, { at: [side * 0.25, 1.59, 0.56], size: [0.045, 0.045, 0.045], top: 0xffe98a }),
      ]])),
      wingA: [fore, hind, ...spots], wingB: [fore, hind, ...spots].map(mirror),
    },
  };
}

// ---- dragon ------------------------------------------------------------------------------

function dragon() {
  const red = 0xc22a24, top = 0xff7a3c, cream = 0xffd98a, bone = 0xfff0d0;
  const leg = (side) => [
    part(ball, red, { at: [side * 0.26, 0.24, 0.04], size: [0.18, 0.22, 0.2], top }),
    part(ball, red, { at: [side * 0.28, 0.09, 0.12], size: [0.16, 0.1, 0.23], top }),
    ...[-0.09, 0, 0.09].map((x) => part(cone, 0xe8c890, { at: [side * 0.28 + x, 0.075, 0.35], turn: [Math.PI / 2, 0, 0], size: [0.035, 0.1, 0.035], top: bone })),
  ];
  const arm = (side) => [
    part(ball, red, { at: [side * 0.36, 0.62, 0.22], turn: [-0.7, 0, side * 0.3], size: [0.095, 0.19, 0.1], top }),
    ...[-0.045, 0.045].map((x) => part(cone, 0xe8c890, { at: [side * 0.37 + x, 0.48, 0.4], turn: [Math.PI / 2 + 0.6, 0, 0], size: [0.028, 0.08, 0.028], top: bone })),
  ];
  // wing: an arm of bone with a scalloped skin below it
  const skinOf = [[0, 0xff9a3a], [0.5, 0xffb84a], [0.9, 0xffe08a], [1, 0xffc25a]];
  const tip = [1.62, 1.72, -0.36], mid = [0.86, 1.7, -0.12], root = [0.2, 1.0, -0.2];
  const web = sheet(root, [mid, [1.2, 1.78, -0.22], tip, [1.5, 1.3, -0.42], [1.4, 0.98, -0.48], [1.22, 1.12, -0.44], [1.04, 1.02, -0.44], [0.98, 0.7, -0.46], [0.8, 0.88, -0.4], [0.62, 0.8, -0.38], [0.5, 0.58, -0.38], [0.36, 0.7, -0.3], root], skinOf, { steps: 3, samples: 48, round: false });
  const bones = [
    chain([[0.2, 1.0, -0.2, 0.07], [0.5, 1.42, -0.16, 0.065], [0.86, 1.7, -0.12, 0.06], [1.26, 1.79, -0.24, 0.045], [1.64, 1.72, -0.36, 0.012]], red, top, 18),
    chain([[0.86, 1.7, -0.12, 0.045], [1.16, 1.36, -0.34, 0.03], [1.4, 0.97, -0.48, 0.01]], red, top, 9),
    chain([[0.86, 1.7, -0.12, 0.045], [0.94, 1.2, -0.34, 0.03], [0.98, 0.69, -0.46, 0.01]], red, top, 9),
    chain([[0.6, 1.5, -0.15, 0.04], [0.54, 1.04, -0.3, 0.026], [0.5, 0.57, -0.38, 0.01]], red, top, 9),
    part(cone, 0xe8c890, { at: [0.86, 1.83, -0.08], turn: [0.2, 0, 0], size: [0.05, 0.18, 0.05], top: bone }),
  ];
  return {
    bones: { body: [null, 0, 0.6, 0], head: ['body', 0, 1.06, 0.06], jaw: ['head', 0, 1.16, 0.3], wingA: ['body', 0.2, 1.0, -0.2], wingB: ['body', -0.2, 1.0, -0.2], legA: ['body', 0.24, 0.36, 0], legB: ['body', -0.24, 0.36, 0], armA: ['body', 0.32, 0.76, 0.14], armB: ['body', -0.32, 0.76, 0.14], tail: ['body', 0, 0.4, -0.34], tip: ['tail', 0, 0.36, -1.02] },
    skin: {
      body: [
        part(ball, red, { at: [0, 0.62, -0.02], size: [0.42, 0.5, 0.42], top }),
        part(ball, red, { at: [0, 0.98, 0.03], size: [0.26, 0.26, 0.26], top }),
        // belly plates
        ...[[0.36, 0.25, 0.3], [0.5, 0.3, 0.33], [0.65, 0.31, 0.33], [0.8, 0.28, 0.3], [0.94, 0.22, 0.25]].map(([y, w, d]) => part(ball, 0xe8ac50, { at: [0, y, 0.13], size: [w, 0.1, d], top: 0xfff0c0 })),
        ...[[0.95, -0.27, 0.2], [0.72, -0.41, 0.24], [0.48, -0.44, 0.2]].map(([y, z, size]) => part(cone, 0xe08a2c, { at: [0, y, z - 0.04], turn: [-1.1, 0, 0], size: [size * 0.35, size * 1.5, size * 0.75], top: cream })),
      ],
      head: [
        part(ball, red, { at: [0, 1.4, 0.14], size: [0.46, 0.4, 0.42], top }),
        part(ball, 0xd8402a, { at: [0, 1.31, 0.5], size: [0.28, 0.165, 0.25], top: 0xff9a52 }),
        ...[-0.1, 0.1].map((x) => part(bead, 0x5a1418, { at: [x, 1.4, 0.7], size: [0.03, 0.022, 0.025] })),
        ...eyes([0.24, 1.5, 0.455], 0.13, 0xffa81c, 0.5),
        ...both((side) => [
          chain([[side * 0.22, 1.7, 0, 0.095], [side * 0.3, 1.9, -0.1, 0.075], [side * 0.36, 2.04, -0.28, 0.045], [side * 0.36, 2.1, -0.46, 0.008]], 0xd9a860, bone, 14),
          // ear fins
          part(ball, 0xe08a2c, { at: [side * 0.5, 1.48, -0.05], turn: [0, side * 0.5, side * 0.35], size: [0.2, 0.1, 0.035], top: cream }),
          // a brow
          part(ball, red, { at: [side * 0.25, 1.655, 0.4], turn: [0.3, side * 0.4, -side * 0.28], size: [0.14, 0.045, 0.07], top }),
          part(cone, WHITE, { at: [side * 0.15, 1.19, 0.64], turn: [Math.PI, 0, 0], size: [0.026, 0.07, 0.026] }),
        ]),
        ...[[1.83, 0.1, 0.22], [1.77, -0.14, 0.23], [1.58, -0.3, 0.22]].map(([y, z, size], i) => part(cone, 0xe08a2c, { at: [0, y, z], turn: [-0.2 - i * 0.5, 0, 0], size: [size * 0.35, size * 1.4, size * 0.7], top: cream })),
      ],
      jaw: [part(ball, 0xe8ac50, { at: [0, 1.2, 0.44], size: [0.22, 0.09, 0.22], top: 0xffe2a0 })],
      wingA: [web, ...bones], wingB: [web, ...bones].map(mirror),
      legA: leg(1), legB: leg(-1), armA: arm(1), armB: arm(-1),
      tail: [
        chain([[0, 0.46, -0.2, 0.3], [0, 0.36, -0.5, 0.235], [0, 0.32, -0.8, 0.15], [0, 0.38, -1.08, 0.09]], red, 0xe8502c, 18),
        ...[[0.62, -0.5], [0.52, -0.74], [0.49, -0.95]].map(([y, z], i) => part(cone, 0xe08a2c, { at: [0, y, z], turn: [-0.7, 0, 0], size: [0.06 - i * 0.006, 0.24 - i * 0.03, 0.12 - i * 0.012], top: cream })),
      ],
      tip: [
        chain([[0, 0.37, -1.04, 0.092], [0, 0.46, -1.24, 0.06], [0, 0.6, -1.38, 0.035]], 0xe8502c, top, 10),
        part(new THREE.OctahedronGeometry(1), 0xe08a2c, { at: [0, 0.72, -1.46], turn: [-0.6, 0, 0], size: [0.17, 0.24, 0.06], top: cream }),
      ],
    },
  };
}

// ---- putting them together -----------------------------------------------------------------

const MAKERS = { kupu: butterfly, kelinci: rabbit, burung: bird, rubah: fox, kura: turtle, naga: dragon };
const made = new Map();

// The shape of an animal as one mesh, each point tied to one bone.
export function bodyOf(id) {
  if (made.has(id)) return made.get(id);
  const { bones, skin } = MAKERS[id](), names = Object.keys(bones);
  const geometry = mergeGeometries(names.flatMap((name, bone) => (skin[name] ?? []).map((piece) => {
    const geo = piece.clone(), { count } = geo.attributes.position;
    geo.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(new Uint8Array(count * 4).map((_, i) => (i % 4 ? 0 : bone)), 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(count * 4).map((_, i) => (i % 4 ? 0 : 1)), 4));
    return geo;
  })));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2.4);
  const body = { bones, names, geometry };
  made.set(id, body);
  return body;
}

export const ANIMALS = Object.keys(MAKERS);
