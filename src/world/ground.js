import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ROADS, ROAD_WIDTH, PLACES, HOUSES, TOWN, CITY, GATE_Z, WILD_END, LAVA, CAMPS, BRIDGES, riverX, riverHalf, seeded, distToRoad, wildRoad } from '../map.js';

// The ground is three hand-painted pictures, of the valley, the wilds and the town: grass, worn dirt
// roads, sand along the river, burnt soil at the camp. The grass blades and the maps reuse them.
// x, z: middle of a picture · w, h: game units it covers; beyond it the edge colours go on
export const VALLEY = { x: 0, z: 0, w: 200, h: 200 };
export const WILDS = { x: 0, z: 348, w: 256, h: 512 };
export const TOWNLAND = { x: 5, z: 660, w: 124, h: 124 };
export const SHEETS = [VALLEY, WILDS, TOWNLAND];
export const SEAM = 96;  // south of this line the second picture is used…
export const GATE_SEAM = 600; // …and south of this one the third
const WEST = 350;
const NORTH = -350, SOUTH = 880;
const BANK = 0.2;        // the grass ends this far from the water

function canvas({ x, z, w, h }, pixels) { // pixels from side to side
  const c = document.createElement('canvas'), scale = pixels / w;
  c.width = pixels;
  c.height = h * scale;
  const g = c.getContext('2d');
  g.setTransform(scale, 0, 0, scale, (w / 2 - x) * scale, (h / 2 - z) * scale); // draw in game units from here on
  return [c, g];
}

const texture = (c) => {
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
};

const disc = (g, x, z, r) => {
  g.beginPath();
  g.arc(x, z, r, 0, 7);
  g.fill();
};

// A soft round patch of colour.
function blot(g, x, z, r, rgb, strength) {
  const fade = g.createRadialGradient(x, z, 0, x, z, r);
  fade.addColorStop(0, `rgba(${rgb},${strength})`);
  fade.addColorStop(0.55, `rgba(${rgb},${strength * 0.75})`);
  fade.addColorStop(1, `rgba(${rgb},0)`);
  g.fillStyle = fade;
  g.fillRect(x - r, z - r, r * 2, r * 2);
}

// Walks along every road in small steps.
function alongRoads(step, fn, roads = ROADS) {
  for (const road of roads) {
    for (let i = 1; i < road.length; i++) {
      const [ax, az] = road[i - 1], [bx, bz] = road[i];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / step);
      for (let k = 0; k <= n; k++) fn(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n);
    }
  }
}

// Grass in many greens.
function paintGrass(g, { x, z, w, h }, rnd) {
  g.fillStyle = '#7cb342';
  g.fillRect(x - w / 2, z - h / 2, w, h);
  for (let i = 0; i < (w * h) / 95.3; i++) {
    blot(g, x + (rnd() - 0.5) * w, z + (rnd() - 0.5) * h, 3 + rnd() * 10, ['150,200,82', '98,158,54', '176,206,92', '112,174,66'][i % 4], 0.4);
  }
}

// Sand along the river.
function paintSand(g, { z, h }, rnd) {
  for (const [width, color] of [[3.1, 'rgba(172,188,92,0.35)'], [2, 'rgba(206,190,128,0.8)'], [1.1, 'rgba(222,203,148,1)']]) {
    g.fillStyle = color;
    for (let at = z - h / 2; at <= z + h / 2; at += 0.8) {
      const beach = 1 + (riverHalf(at) - riverHalf(0)) * 0.12; // wider at the lake
      disc(g, riverX(at) + (rnd() - 0.5) * 0.9, at, riverHalf(at) + width * beach + rnd() * 0.5);
    }
  }
}

// Worn grass, dirt, a lighter trodden middle, pebbles.
function paintRoads(g, roads, rnd) {
  const half = ROAD_WIDTH / 2;
  for (const [size, wobble, color] of [[1.55, 0.7, 'rgba(160,160,82,0.3)'], [1.08, 0.5, '#b98f57'], [0.95, 0.4, '#c9a268'], [0.5, 0.7, 'rgba(226,196,142,0.3)']]) {
    g.fillStyle = color;
    alongRoads(0.5, (x, z) => disc(g, x + (rnd() - 0.5) * wobble, z + (rnd() - 0.5) * wobble, half * size * (0.88 + rnd() * 0.2)), roads);
  }
  alongRoads(0.7, (x, z) => {
    g.fillStyle = rnd() < 0.5 ? '#b58c56' : '#dcbf8c';
    disc(g, x + (rnd() - 0.5) * 3.4, z + (rnd() - 0.5) * 3.4, 0.07 + rnd() * 0.08);
  }, roads);
}

export function paintValley() {
  const [c, g] = canvas(VALLEY, 2048);
  const rnd = seeded(7);
  const { camp, ruins, tomb, mushrooms, farm, mine } = PLACES;
  paintGrass(g, VALLEY, rnd);
  blot(g, mushrooms.x, mushrooms.z, 25, '54,122,92', 0.85);
  blot(g, tomb.x, tomb.z, 27, '104,104,92', 0.95);
  blot(g, camp.x, camp.z, 19, '132,108,70', 0.9);
  blot(g, mine.x, mine.z - 2, 17, '158,140,108', 0.95);
  blot(g, ruins.x, ruins.z, 18, '150,146,96', 0.8);

  // ploughed field
  g.save();
  g.translate(farm.x, farm.z);
  g.fillStyle = '#a27a45';
  g.beginPath();
  g.roundRect(-11, -9, 25, 20, 3);
  g.fill();
  g.strokeStyle = '#7d5a30';
  g.lineWidth = 0.5;
  for (let z = -8; z <= 10; z += 1.3) {
    g.beginPath();
    g.moveTo(-10.4, z);
    g.lineTo(13.4, z);
    g.stroke();
  }
  g.restore();

  paintSand(g, VALLEY, rnd);
  paintRoads(g, ROADS, rnd);
  // trodden earth around every house
  for (const [, , x, z] of HOUSES) blot(g, x, z, 7.5, '190,160,102', 0.75);
  return c;
}

export function paintWilds(valley) {
  const [c, g] = canvas(WILDS, 2048);
  const rnd = seeded(11);
  const { meadow, grove, lake, lair, gate } = PLACES;
  const around = ({ x, z, r }, reach = 1) => {
    const a = rnd() * 6.28, d = Math.sqrt(rnd()) * r * reach;
    return [x + Math.sin(a) * d, z + Math.cos(a) * d];
  };
  paintGrass(g, WILDS, rnd);
  blot(g, meadow.x, meadow.z, 52, '164,214,84', 0.85);
  blot(g, grove.x, grove.z, 56, '58,138,84', 0.9);
  blot(g, lake.x + 30, lake.z, 62, '120,190,104', 0.8);
  blot(g, lair.x, lair.z, 58, '150,112,78', 1);
  blot(g, lair.x, lair.z, 42, '118,84,68', 0.95);
  for (let i = 0; i < 1500; i++) { // a sea of flowers, seen from afar
    g.fillStyle = ['#ffd9ea', '#fff3b8', '#ffffff', '#d9c8ff', '#ffb3c8'][i % 5];
    disc(g, ...around(meadow), 0.1 + rnd() * 0.16);
  }
  for (let i = 0; i < 260; i++) blot(g, ...around(grove, 1.2), 1.5 + rnd() * 3, '42,112,74', 0.35);
  for (let i = 0; i < 200; i++) blot(g, ...around(lair), 1.5 + rnd() * 4, i % 2 ? '84,60,54' : '170,128,92', 0.4);
  for (const [x, z, r] of LAVA) { // burnt earth with glowing cracks
    blot(g, x, z, r * 2.6, '54,34,32', 0.95);
    for (let i = 0; i < 11; i++) {
      let a = (i / 11) * 6.28 + rnd() * 0.4, px = x + Math.sin(a) * r * 0.8, pz = z + Math.cos(a) * r * 0.8;
      for (let k = 0; k < 7; k++) {
        const fx = px, fz = pz;
        a += (rnd() - 0.5) * 1.1;
        px += Math.sin(a) * r * 0.2;
        pz += Math.cos(a) * r * 0.2;
        for (const [width, color] of [[0.34 - k * 0.03, '#c4400f'], [0.16 - k * 0.015, '#ffb04a']]) {
          g.strokeStyle = color;
          g.lineWidth = width;
          g.beginPath();
          g.moveTo(fx, fz);
          g.lineTo(px, pz);
          g.stroke();
        }
      }
    }
  }
  paintSand(g, WILDS, rnd);
  paintRoads(g, [wildRoad], rnd);
  for (const { x, z } of CAMPS) blot(g, x, z, 5.5, '170,140,88', 0.9);
  // paving before the town gate, wider toward the wall
  for (let z = gate.z - 12, row = 0; z < WILD_END + 6; z += 1.1, row++) {
    const wide = 4 + row * 0.5;
    for (let x = -wide + (row % 2) * 0.8; x < wide; x += 1.6) {
      if (rnd() < 0.1 + (x / wide) ** 2 * 0.4) continue;
      const light = 176 + rnd() * 34;
      g.fillStyle = `rgb(${light},${light - 14},${light - 42})`;
      g.beginPath();
      g.roundRect(x + 0.06, z + 0.06, 1.46, 0.96, 0.25);
      g.fill();
    }
  }
  // the valley's picture fades into this one
  const top = WILDS.z - WILDS.h / 2, deep = VALLEY.h / 2 - top, scale = valley.width / VALLEY.w;
  const strip = document.createElement('canvas'), s = strip.getContext('2d');
  strip.width = valley.width;
  strip.height = deep * scale;
  s.drawImage(valley, 0, strip.height - valley.height);
  const fade = s.createLinearGradient(0, 0, 0, strip.height);
  fade.addColorStop((SEAM - top) / deep, '#000');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  s.globalCompositeOperation = 'destination-in';
  s.fillStyle = fade;
  s.fillRect(0, 0, strip.width, strip.height);
  g.drawImage(strip, -VALLEY.w / 2, top, VALLEY.w, deep);
  return c;
}

// The gardens of the town: [x, z, width, length].
export const GARDENS = [[-15.5, 677, 15, 15], [15.5, 677, 15, 15]];

// The paved town: cobbles everywhere, pale slabs along the avenue, lawns in the gardens.
export function paintTown() {
  const [c, g] = canvas(TOWNLAND, 2048);
  const rnd = seeded(19);
  paintGrass(g, TOWNLAND, rnd);
  const stones = (x0, x1, z0, z1, wide, long, shade, gap = 0.06) => {
    for (let z = z0, row = 0; z < z1 - 0.01; z += long, row++) {
      for (let x = x0 - (row % 2) * wide * 0.5; x < x1 - 0.01; x += wide) {
        const left = Math.max(x0, x), right = Math.min(x1, x + wide);
        if (right - left < 0.2) continue;
        g.fillStyle = `rgb(${shade(rnd()).map(Math.round).join()})`;
        g.beginPath();
        g.roundRect(left + gap, z + gap, right - left - gap * 2, Math.min(long, z1 - z) - gap * 2, 0.16);
        g.fill();
      }
    }
  };
  const { x0, x1, z1 } = CITY;
  g.fillStyle = '#a08c6b';
  g.fillRect(x0 - 2, 598, x1 - x0 + 5, z1 - 595);
  stones(x0 - 2, x1 + 3, 598, z1 + 3, 1.5, 1, (r) => [196 + r * 26, 178 + r * 24, 146 + r * 24]);
  // the avenue from the gate over the plaza to the palace, with a border of blue slabs
  const avenue = (ax, bx, az, bz) => {
    g.fillStyle = '#8f8f9a';
    g.fillRect(ax, az, bx - ax, bz - az);
    stones(ax, bx, az, bz, 1.7, 1.7, (r) => [222 + r * 18, 211 + r * 18, 190 + r * 18]);
    for (const x of ax === -5 ? [ax, bx - 0.8] : []) stones(x, x + 0.8, az, bz, 0.8, 1.3, (r) => [98 + r * 22, 138 + r * 22, 178 + r * 22]);
  };
  avenue(-5, 5, 598, 692);
  avenue(-16, 24, 648, 654);
  avenue(-12, 12, 686, 694);
  avenue(22.5, 27, 604, 700);
  for (const [x, z, w, h] of GARDENS) {
    g.fillStyle = '#8d8d99';
    g.fillRect(x - w / 2 - 0.5, z - h / 2 - 0.5, w + 1, h + 1);
    g.save();
    g.beginPath();
    g.rect(x - w / 2, z - h / 2, w, h);
    g.clip();
    g.fillStyle = '#7cb342';
    g.fillRect(x - w / 2, z - h / 2, w, h);
    for (let i = 0; i < 40; i++) blot(g, x + (rnd() - 0.5) * w, z + (rnd() - 0.5) * h, 1.5 + rnd() * 3, i % 2 ? '150,205,86' : '98,162,58', 0.5);
    g.fillStyle = '#dcc79c';
    g.fillRect(x - w / 2, z - 1, w, 2);
    g.fillRect(x - 1, z - h / 2, 2, h);
    disc(g, x, z, 3.1);
    g.restore();
  }
  for (const [, , x, z, , size] of TOWN) blot(g, x, z, size * 0.85, '120,98,72', 0.5);
  return c;
}

// White where grass may grow, black elsewhere.
function mask(sheet) {
  const [c, g] = canvas(sheet, 1024), { x, z, w, h } = sheet;
  g.fillStyle = '#fff';
  g.fillRect(x - w / 2, z - h / 2, w, h);
  g.filter = 'blur(2px)';
  g.fillStyle = '#000';
  alongRoads(0.5, (px, pz) => disc(g, px, pz, ROAD_WIDTH / 2 + 0.15));
  for (let at = z - h / 2; at <= z + h / 2; at += 0.8) disc(g, riverX(at), at, riverHalf(at) * 1.12 + 1.2);
  return [c, g];
}

export function wildsMask() {
  const [c, g] = mask(WILDS), { lair, gate } = PLACES;
  for (const { x, z } of CAMPS) disc(g, x, z, 3.6);
  for (const [x, z, r] of LAVA) disc(g, x, z, r * 2);
  g.fillRect(-11, gate.z - 3, 22, 30);
  // only a few dry tufts where the dragons live
  g.filter = 'none';
  const fade = g.createRadialGradient(lair.x, lair.z, 20, lair.x, lair.z, 46);
  fade.addColorStop(0, 'rgba(0,0,0,0.6)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(lair.x - 46, lair.z - 46, 92, 92);
  return c;
}

export function valleyMask() {
  const [c, g] = mask(VALLEY);
  disc(g, 0, 0, 10);
  const { tomb, camp, farm, ruins, mine } = PLACES;
  disc(g, tomb.x, tomb.z, tomb.r + 1.5);
  disc(g, camp.x, camp.z, 8);
  disc(g, ruins.x, ruins.z, 6);
  disc(g, mine.x, mine.z - 3, 8.5);
  g.fillRect(farm.x - 11, farm.z - 9, 25, 20);
  g.fillRect(-32, GATE_Z - 1, 64, 2);
  for (const [, , x, z] of HOUSES) disc(g, x, z, 4.6);
  return c;
}

// Faint light and dark flecks, repeated, so the ground stays crisp up close.
function flecks() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#e6e6e6';
  g.fillRect(0, 0, 256, 256);
  const rnd = seeded(3);
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * 256, y = rnd() * 256, len = 4 + rnd() * 9, tilt = (rnd() - 0.5) * 6;
    g.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.4)' : 'rgba(196,200,186,0.4)';
    g.lineWidth = 1 + rnd() * 1.6;
    for (const ox of [-256, 0, 256]) for (const oy of [-256, 0, 256]) { // wrapped copies make it tile
      g.beginPath();
      g.moveTo(x + ox, y + oy);
      g.lineTo(x + ox + tilt, y + oy - len);
      g.stroke();
    }
  }
  const tex = texture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

// The land of one painting, from one line to another: a big sheet on each side of the river.
function buildLand(scene, painting, { x, z, w, h }, from, to) {
  const map = texture(painting);
  const material = new THREE.MeshStandardMaterial({ map, roughness: 1 });
  const uniforms = { uDetail: { value: (fleck ??= flecks()) }, uSheet: { value: new THREE.Vector4(w, h, x, -z) } };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uDetail; uniform vec4 uSheet;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= texture2D(uDetail, ((vMapUv - 0.5) * uSheet.xy + uSheet.zw) * 0.23).rgb * 1.2;');
  };
  const bank = [];
  for (let at = from; at < to; at += at >= -130 && at < 730 ? 2 : 10) bank.push(at);
  bank.push(to);
  for (const side of [-1, 1]) {
    const outline = bank.map((at) => new THREE.Vector2(riverX(at) + side * (riverHalf(at) + BANK), -at));
    outline.push(new THREE.Vector2(side * WEST, -to), new THREE.Vector2(side * WEST, -from));
    const geo = new THREE.ShapeGeometry(new THREE.Shape(outline)).rotateX(-Math.PI / 2);
    const { position, uv } = geo.attributes;
    for (let i = 0; i < position.count; i++) uv.setXY(i, (position.getX(i) - x) / w + 0.5, 0.5 - (position.getZ(i) - z) / h);
    const land = new THREE.Mesh(geo, material);
    land.receiveShadow = true;
    scene.add(land);
  }
  return map;
}
let fleck, ripple;

export const buildLands = (scene, [valley, wilds, town]) => [buildLand(scene, valley, VALLEY, NORTH, SEAM), buildLand(scene, wilds, WILDS, SEAM, GATE_SEAM), buildLand(scene, town, TOWNLAND, GATE_SEAM, SOUTH)];

// A strip that follows the river. rows(half): [distance from the middle, height, colour] each
function ribbon(rows) {
  const pos = [], colors = [], uv = [], index = [];
  const color = new THREE.Color();
  let line = 0;
  for (let z = -220; z <= SOUTH; z += 2, line++) {
    const half = riverHalf(z);
    rows(half).forEach(([off, y, hex], i, { length }) => {
      pos.push(riverX(z) + off, y, z);
      uv.push(off / half, z);
      color.set(hex).toArray(colors, colors.length);
      if (line && i) {
        const a = (line - 1) * length + i - 1, b = a + length;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// Cell pattern like sunlight on shallow water; it tiles.
function ripples() {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const rnd = seeded(5);
  const points = Array.from({ length: 22 }, () => [rnd() * size, rnd() * size]);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let d1 = 1e9, d2 = 1e9;
      for (const [px, py] of points) {
        const dx = Math.min(Math.abs(x - px), size - Math.abs(x - px)), dy = Math.min(Math.abs(y - py), size - Math.abs(y - py));
        const d = Math.hypot(dx, dy);
        if (d < d1) [d1, d2] = [d, d1];
        else if (d < d2) d2 = d;
      }
      data.fill(Math.max(0, 255 - (d2 - d1) * 22), (y * size + x) * 4, (y * size + x) * 4 + 4);
    }
  }
  const tex = new THREE.DataTexture(data, size, size);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

export function buildRiver(scene, time) {
  const bed = new THREE.Mesh(
    ribbon((half) => {
      const e = half + BANK;
      return [[-e - 0.5, 0.015, 0xd6c08a], [-e + 0.1, 0, 0xcbb27a], [-e + 0.9, -0.6, 0x8f7a50], [0, -1.3, 0x4f5d50], [e - 0.9, -0.6, 0x8f7a50], [e - 0.1, 0, 0xcbb27a], [e + 0.5, 0.015, 0xd6c08a]];
    }),
    new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  bed.receiveShadow = true;

  const water = new THREE.Mesh(ribbon((half) => [[-half, -0.34, 0xffffff], [0, -0.34, 0xffffff], [half, -0.34, 0xffffff]]), new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uRipples: { value: (ripple ??= ripples()) }, uTime: time },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec2 vAt;
      #include <fog_pars_vertex>
      void main() {
        vUv = uv; vAt = position.xz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uRipples; uniform float uTime;
      varying vec2 vUv; varying vec2 vAt;
      #include <fog_pars_fragment>
      void main() {
        float a = texture2D(uRipples, vAt * 0.11 + vec2(0.0, -uTime * 0.12)).r;
        float b = texture2D(uRipples, vAt * vec2(0.17, 0.13) + vec2(uTime * 0.02, -uTime * 0.19)).r;
        float bank = abs(vUv.x);
        vec3 color = mix(vec3(0.045, 0.30, 0.46), vec3(0.16, 0.56, 0.62), smoothstep(0.35, 1.0, bank));
        color += vec3(0.30, 0.50, 0.52) * pow(a * b, 1.4);
        float foam = smoothstep(0.80, 0.86, bank + (a - 0.5) * 0.14);
        color = mix(color, vec3(0.86, 0.96, 0.95), foam * 0.85);
        gl_FragColor = vec4(color, 0.9);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    transparent: true,
    fog: true,
  }));
  water.renderOrder = 1;
  scene.add(bed, water);
}

// Pools of molten rock in the dragons' valley.
export function buildLava(scene, time) {
  const pools = LAVA.map(([x, z, r]) => {
    const geo = new THREE.CircleGeometry(r, 30).rotateX(-Math.PI / 2);
    const { position, uv } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
      const a = Math.atan2(position.getX(i), position.getZ(i)), wide = 1 + Math.sin(a * 3 + x) * 0.07 + Math.sin(a * 5 + z) * 0.05;
      position.setXYZ(i, position.getX(i) * wide, 0, position.getZ(i) * wide);
      uv.setXY(i, i ? 1 : 0, 0);
    }
    return geo.translate(x, 0.03, z);
  });
  scene.add(new THREE.Mesh(mergeGeometries(pools), new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uRipples: { value: (ripple ??= ripples()) }, uTime: time },
    vertexShader: /* glsl */ `
      varying float vRim; varying vec2 vAt;
      #include <fog_pars_vertex>
      void main() {
        vRim = uv.x; vAt = position.xz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D uRipples; uniform float uTime;
      varying float vRim; varying vec2 vAt;
      #include <fog_pars_fragment>
      void main() {
        float a = texture2D(uRipples, vAt * 0.09 + vec2(uTime * 0.012, uTime * 0.02)).r;
        float b = texture2D(uRipples, vAt * 0.17 - vec2(uTime * 0.03, uTime * 0.01)).r;
        float heat = a * 0.75 + b * 0.45 - pow(vRim, 6.0) * 0.8;
        vec3 color = mix(vec3(0.10, 0.02, 0.015), vec3(0.75, 0.10, 0.01), smoothstep(0.05, 0.4, heat));
        color = mix(color, vec3(1.0, 0.42, 0.06), smoothstep(0.4, 0.75, heat));
        color = mix(color, vec3(1.0, 0.85, 0.4), smoothstep(0.8, 1.1, heat));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
    fog: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  })));
}

export function bridgeCovers(x, z, pad = 0) {
  return BRIDGES.some((b) => Math.abs(z - b.z) < b.half - pad && Math.abs(x - b.x) < b.length / 2 + 1);
}

// A crisp round floor of laid stones with its own picture: the plaza and the tomb.
function stoneFloor(radius, { stone, gap, rune }) {
  const size = 1024, mid = size / 2;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const rnd = seeded(13);
  const px = (mid - 4) / radius;
  g.translate(mid, mid);
  g.fillStyle = gap;
  disc(g, 0, 0, mid - 14);
  const width = 1.05 * px;
  for (let r = mid - 6; r > width + 4; r -= width) {
    const n = Math.max(5, Math.round((2 * Math.PI * (r - width / 2)) / (1.5 * px)));
    const shift = rnd() * 6;
    for (let i = 0; i < n; i++) {
      if (r > mid - width && rnd() < 0.22) continue; // the outer ring is missing stones
      const a = shift + (i / n) * 2 * Math.PI, wide = (2 * Math.PI) / n;
      const shade = 0.82 + rnd() * 0.3;
      g.fillStyle = `rgb(${stone.map((v) => Math.min(255, Math.round(v * shade))).join()})`;
      const pad = 3 / r;
      g.beginPath();
      g.arc(0, 0, r - 3, a + pad, a + wide - pad);
      g.arc(0, 0, r - width + 3, a + wide - pad, a + pad, true);
      g.closePath();
      g.fill();
      g.strokeStyle = 'rgba(255,255,255,0.16)';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, 0, r - 5, a + pad * 2, a + wide - pad * 2);
      g.stroke();
    }
  }
  if (rune) {
    g.strokeStyle = rune;
    g.lineWidth = 9;
    g.globalAlpha = 0.75;
    for (const r of [0.52, 0.8]) {
      g.beginPath();
      g.arc(0, 0, mid * r, 0, 7);
      g.stroke();
    }
    for (let turn = 0; turn < 2; turn++) {
      g.beginPath();
      for (let i = 0; i <= 3; i++) {
        const a = turn * Math.PI + (i * 2 * Math.PI) / 3;
        g.lineTo(Math.sin(a) * mid * 0.8, -Math.cos(a) * mid * 0.8);
      }
      g.stroke();
    }
  }
  return texture(c);
}

export function buildFloors(scene) {
  const { tomb } = PLACES;
  const floors = [
    [0, 0, 9.6, { stone: [206, 190, 158], gap: '#9a8259' }],
    [tomb.x, tomb.z, tomb.r + 0.5, { stone: [128, 130, 142], gap: '#4b4a50', rune: '#a35be8' }],
    [PLACES.city.x, PLACES.city.z, 14, { stone: [222, 208, 186], gap: '#8a8d9c', rune: '#4f8fd0' }],
  ];
  for (const [x, z, r, look] of floors) {
    const floor = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshStandardMaterial({
      map: stoneFloor(r, look), transparent: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(x, 0.015, z);
    floor.receiveShadow = true;
    scene.add(floor);
  }
}

export const isOpenGround = (x, z, margin = 2.4) => distToRoad(x, z) > margin && Math.abs(x - riverX(z)) > riverHalf(z) + 2.6;
