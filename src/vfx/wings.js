import * as THREE from 'three';
import { feather } from './elements.js';
import { join } from '../world/props.js';

// Sayap Fajar, the wings the garuda gives. They take the colour of the hero's element and grow with
// every level the smith adds: wider, brighter, then sparkling, and at the last level they burn.
export const MAX_WINGS = 5;
//   span: size · glow: how bright they shine · power: how much harder the magic of the winged form
//   hits · speed: flying speed in m/s · cost: what the next level needs (gold, feathers of dawn)
export const WING_LEVELS = [
  null,
  { span: 1, glow: 0.25, power: 1, speed: 9, cost: { gold: 400, bulu: 4 } },
  { span: 1.12, glow: 0.5, power: 1.15, speed: 10, cost: { gold: 800, bulu: 8 } },
  { span: 1.26, glow: 0.8, power: 1.3, speed: 11, cost: { gold: 1400, bulu: 12, inti: 2 } },
  { span: 1.42, glow: 1.15, power: 1.5, speed: 12.5, cost: { gold: 2200, bulu: 18, inti: 4 } },
  { span: 1.6, glow: 1.6, power: 1.75, speed: 14 },
];
export const WING_NOTES = ['', 'Bulu putih keemasan', 'Lebih lebar dan bersinar', 'Bulu luar berkilau', 'Bulu panjang bercahaya', 'Sayap api fajar'];

const BACK = Math.PI;
const fan = (count, make) => Array.from({ length: count }, (_, i) => feather(make(i / (count - 1), i)));
const shapes = new Map();

// One wing, spread up and out from the shoulder, feathers hanging down. x points away from the
// body, y up, z backwards. Its tip is at about (1.6, 1.1, 0) times the span.
function wingShape(main, level) {
  const key = `${main}-${level}`;
  if (shapes.has(key)) return shapes.get(key);
  const pale = new THREE.Color(main).lerp(new THREE.Color(0xffffff), 0.45).getHex();
  const gold = [0xe39a1a, 0xffe58a], white = [0xf6e7c8, 0xffffff];
  const parts = [
    ...fan(9, (t, i) => ({ at: [0.12 + t * 1.55, 0, 0.2 + t * 0.95], angle: BACK - 0.15 - t * 1.1, length: 1 + Math.sin(t * 2.4) * 0.75, width: 0.34, colors: i % 2 ? [main, 0xffffff] : [pale, 0xffffff] })),
    ...fan(8, (t) => ({ at: [0.12 + t * 1.5, 0.06, 0.24 + t * 0.95], angle: BACK - 0.1 - t * 1, length: 0.62, width: 0.3, colors: white })),
    ...fan(7, (t) => ({ at: [0.12 + t * 1.45, 0.12, 0.28 + t * 0.95], angle: BACK - 0.1 - t * 0.9, length: 0.36, width: 0.28, colors: gold })),
  ];
  if (level >= 4) parts.push(...fan(5, (t) => ({ at: [1.1 + t * 0.55, -0.04, 0.8 + t * 0.35], angle: BACK - 0.7 - t * 0.9, length: 1.6 + t * 0.4, width: 0.3, colors: [main, 0xffffff] })));
  const geo = join(...parts).rotateX(-Math.PI / 2);
  shapes.set(key, geo);
  return geo;
}

const tip = new THREE.Vector3();

export class Wings {
  constructor(root) {
    this.group = new THREE.Group();
    this.group.position.set(0, 1.3, -0.2);
    this.group.visible = false;
    root.add(this.group);
    this.material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.45 });
    this.glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 });
    this.sides = [1, -1].map((side) => {
      const pivot = new THREE.Group();
      pivot.position.x = side * 0.1;
      pivot.scale.x = side;
      this.group.add(pivot);
      return { pivot, side };
    });
    this.amount = 0;   // 0 folded away … 1 open
    this.target = 0;
    this.time = 0;
    this.spark = 0;
    this.level = 0;
  }

  // Shows the wings of this level in this colour.
  wear(level, color) {
    this.level = level;
    this.color = color;
    if (!level) return;
    const { span, glow } = WING_LEVELS[level], geo = wingShape(color, level);
    for (const { pivot } of this.sides) {
      pivot.clear();
      const wing = new THREE.Mesh(geo, this.material);
      wing.castShadow = true;
      wing.scale.setScalar(span);
      pivot.add(wing);
      if (level >= 2) {
        const halo = new THREE.Mesh(geo, this.glowMaterial);
        halo.scale.setScalar(span * 1.07);
        pivot.add(halo);
      }
    }
    this.material.emissive.set(color);
    this.material.emissiveIntensity = glow * 0.35;
    this.glowMaterial.opacity = Math.min(0.55, glow * 0.3);
  }

  open(on) {
    this.target = on ? 1 : 0;
  }

  get shown() {
    return this.amount > 0.02;
  }

  // flying: in the air on them · rising: Space held · moving: going somewhere
  update(dt, { flying, rising, moving }, fx) {
    this.amount += (this.target - this.amount) * (1 - Math.exp(-dt * (this.target ? 5 : 8)));
    this.group.visible = this.shown && this.level > 0;
    if (!this.group.visible) return;
    const t = this.amount, pop = t < 1 ? 1 + Math.sin(t * Math.PI) * 0.25 : 1; // they spring open
    this.group.scale.setScalar(Math.max(0.001, t * pop));
    this.time += dt * (flying ? (rising ? 11 : moving ? 7 : 4.5) : 2);
    const beat = flying ? (rising ? 0.75 : 0.42) : 0.1;
    for (const { pivot, side } of this.sides) {
      pivot.rotation.z = side * (Math.sin(this.time) * beat - (flying ? 0.05 : 0.25));
      pivot.rotation.y = side * (flying ? 0.25 + (moving ? 0.25 : 0) : 0.85); // swept back when gliding, half folded on the ground
    }
    // sparkles from the tips, and at the last level flames
    if (this.level < 3 || (this.spark -= dt) > 0) return;
    this.spark = this.level >= 5 ? 0.03 : 0.08;
    const { span } = WING_LEVELS[this.level];
    for (const { pivot } of this.sides) {
      pivot.localToWorld(tip.set(1.55 * span * Math.random(), 1.1 * span * Math.random(), 0));
      fx.particles.emit('star_04', { at: tip, radius: 0.15, up: [-0.5, 0.5], life: [0.4, 0.8], size: [0.35, 0], color: [this.color, 0xffffff] });
      if (this.level >= 5) fx.particles.emit('flame', { at: tip, radius: 0.2, up: [0.2, 1.2], life: [0.3, 0.6], size: [0.7, 0.1], color: [this.color, 0xffd36b, 0xffffff] });
    }
  }
}
