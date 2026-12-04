import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const sprites = new Map();

// A sprite from the Kenney Particle Pack (CC0), e.g. sprite('spark_01').
// They are white shapes on transparency, so materials tint them with a colour.
export function sprite(name) {
  let tex = sprites.get(name);
  if (!tex) {
    tex = DRAWN[name] ? canvasTexture(128, DRAWN[name]) : loader.load(`/assets/kenney/particles/${name}.png`);
    tex.colorSpace = THREE.SRGBColorSpace;
    sprites.set(name, tex);
  }
  return tex;
}

// Shapes the pack doesn't have, drawn here in the same white.
const DRAWN = {
  leaf(g, s) {
    g.translate(s / 2, s / 2);
    const side = (dir, shade) => {
      g.fillStyle = shade;
      g.beginPath();
      g.moveTo(0, -s * 0.46);
      g.bezierCurveTo(dir * s * 0.3, -s * 0.2, dir * s * 0.3, s * 0.2, 0, s * 0.4);
      g.fill();
    };
    side(1, '#fff');
    side(-1, '#c4c4c4');
    g.fillStyle = '#a0a0a0';
    g.fillRect(-2, -s * 0.36, 4, s * 0.84);
  },
  feather(g, s) {
    g.translate(s / 2, s / 2);
    const side = (dir, shade) => {
      g.fillStyle = shade;
      g.beginPath();
      g.moveTo(0, -s * 0.48);
      g.bezierCurveTo(dir * s * 0.2, -s * 0.3, dir * s * 0.17, s * 0.1, dir * s * 0.05, s * 0.3);
      g.lineTo(0, s * 0.3);
      g.fill();
    };
    side(1, '#fff');
    side(-1, '#d0d0d0');
    g.fillStyle = '#b5b5b5';
    g.fillRect(-1.5, -s * 0.3, 3, s * 0.78);
  },
  flame(g, s) {
    g.translate(s / 2, s / 2);
    g.shadowColor = '#fff';
    for (const [size, alpha, blur] of [[0.82, 0.35, 16], [0.62, 0.5, 8], [0.4, 0.9, 5]]) {
      g.globalAlpha = alpha;
      g.shadowBlur = blur;
      g.fillStyle = '#fff';
      g.beginPath();
      g.moveTo(0, -s * 0.5 * size);
      g.bezierCurveTo(s * 0.12 * size, -s * 0.2 * size, s * 0.36 * size, 0, s * 0.3 * size, s * 0.22 * size);
      g.bezierCurveTo(s * 0.24 * size, s * 0.5 * size, -s * 0.24 * size, s * 0.5 * size, -s * 0.3 * size, s * 0.22 * size);
      g.bezierCurveTo(-s * 0.36 * size, 0, -s * 0.1 * size, -s * 0.1 * size, 0, -s * 0.5 * size);
      g.fill();
    }
  },
  shard(g, s) {
    const half = (x, shade) => {
      g.fillStyle = shade;
      g.beginPath();
      g.moveTo(s * 0.5, s * 0.04);
      g.lineTo(s * x, s * 0.4);
      g.lineTo(s * 0.5, s * 0.96);
      g.fill();
    };
    half(0.76, '#fff');
    half(0.26, '#b9b9b9');
  },
};

// Fetches everything the effects use, so the first blow already sparkles.
export function preloadSprites() {
  for (const name in DRAWN) sprite(name);
  const numbered = { circle: [2, 3], dirt: [1, 2], flare: [1], light: [1, 2], magic: [1, 2], scorch: [1, 2], slash: [1, 2], smoke: [1, 2], spark: [1, 2, 3, 4], star: [4, 6, 7, 8, 9], twirl: [1] };
  for (const [name, list] of Object.entries(numbered)) for (const n of list) sprite(`${name}_0${n}`);
}

const once = (make) => {
  let value;
  return () => (value ??= make());
};

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Summoning circle: rings, tick marks, a hexagram and a band of made-up runes.
export const runeCircle = once(() => canvasTexture(512, (g, size) => {
  const rnd = mulberry32(11);
  const TAU = Math.PI * 2;
  g.translate(size / 2, size / 2);
  g.strokeStyle = '#fff';
  g.lineCap = 'round';
  g.shadowColor = '#fff';
  g.shadowBlur = 10;

  const ring = (r, w) => {
    g.lineWidth = w;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.stroke();
  };
  ring(246, 5);
  ring(228, 2);
  ring(172, 3);
  ring(156, 1.5);
  ring(72, 3);
  ring(58, 1.5);

  g.lineWidth = 2;
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * TAU;
    const r1 = i % 8 === 0 ? 246 : 238;
    g.beginPath();
    g.moveTo(Math.cos(a) * 229, Math.sin(a) * 229);
    g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    g.stroke();
  }

  // runes in the band between the middle rings
  for (let i = 0; i < 20; i++) {
    g.save();
    g.rotate((i / 20) * TAU);
    g.translate(0, -200);
    g.lineWidth = 3;
    g.beginPath();
    const strokes = 2 + Math.floor(rnd() * 3);
    for (let s = 0; s < strokes; s++) {
      const x0 = (rnd() - 0.5) * 18, y0 = (rnd() - 0.5) * 24;
      const x1 = (rnd() - 0.5) * 18, y1 = (rnd() - 0.5) * 24;
      g.moveTo(x0, y0);
      if (rnd() < 0.4) g.quadraticCurveTo(0, 0, x1, y1);
      else g.lineTo(x1, y1);
    }
    g.stroke();
    g.restore();
  }

  // hexagram + inner hexagon
  const poly = (r, n, offset, step = 1) => {
    g.beginPath();
    for (let i = 0; i <= n; i++) {
      const a = offset + ((i * step) / n) * TAU;
      const x = Math.cos(a) * r, y = Math.sin(a) * r;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  };
  g.lineWidth = 3;
  poly(156, 3, -Math.PI / 2);
  poly(156, 3, Math.PI / 2);
  g.lineWidth = 2;
  poly(72, 6, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU - Math.PI / 2;
    g.beginPath();
    g.arc(Math.cos(a) * 156, Math.sin(a) * 156, 9, 0, TAU);
    g.stroke();
  }
}));

// Disc with a bright rim: "don't stand here".
export const dangerZone = once(() => canvasTexture(256, (g, size) => {
  const mid = size / 2;
  g.fillStyle = 'rgba(255,255,255,0.35)';
  g.beginPath();
  g.arc(mid, mid, mid - 6, 0, 7);
  g.fill();
  g.strokeStyle = '#fff';
  g.lineWidth = 7;
  g.stroke();
}));

// Ground cracks radiating from an impact, with a soft scorch in the middle.
export const crackDecal = once(() => canvasTexture(512, (g, size) => {
  const rnd = mulberry32(5);
  g.translate(size / 2, size / 2);
  g.strokeStyle = '#fff';
  g.lineCap = 'round';

  const crack = (x, y, angle, length, width, depth) => {
    const steps = 7;
    for (let i = 0; i < steps; i++) {
      angle += (rnd() - 0.5) * 0.8;
      const nx = x + Math.cos(angle) * (length / steps);
      const ny = y + Math.sin(angle) * (length / steps);
      g.lineWidth = Math.max(0.8, width * (1 - i / steps));
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(nx, ny);
      g.stroke();
      if (depth < 2 && rnd() < 0.22) crack(nx, ny, angle + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.5), length * 0.45, width * 0.6, depth + 1);
      x = nx;
      y = ny;
    }
  };
  const arms = 11;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * Math.PI * 2 + rnd() * 0.4;
    crack(Math.cos(a) * 30, Math.sin(a) * 30, a, 130 + rnd() * 110, 7, 0);
  }

  const scorch = g.createRadialGradient(0, 0, 0, 0, 0, 95);
  scorch.addColorStop(0, 'rgba(255,255,255,0.95)');
  scorch.addColorStop(0.5, 'rgba(255,255,255,0.5)');
  scorch.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = scorch;
  g.beginPath();
  g.arc(0, 0, 95, 0, Math.PI * 2);
  g.fill();
}));
