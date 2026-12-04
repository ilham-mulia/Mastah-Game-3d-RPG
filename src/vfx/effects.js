import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { Particles } from './particles.js';
import { Bolt } from './lightning.js';
import { sprite, runeCircle, crackDecal, dangerZone } from './textures.js';

// The warrior's colours: electric blue with a gold trim. Skeletons use a cursed purple.
export const COLORS = {
  bolt: 0x6fc8ff,
  spark: [0xbfeaff, 0x8fd8ff, 0xffffff],
  gold: 0xffd36b,
  curse: 0xb56bff,
  curseDark: 0x3a1d5c,
  dust: 0xb9a27c,
  dirt: 0x6b5032,
};

const UP = new THREE.Vector3(0, 1, 0);
const v1 = new THREE.Vector3();
const v2 = new THREE.Vector3();

// Crescent strip around +Z: thick in the middle, tapering to points at both ends.
// uv.y runs 0 (inner edge) → 1 (outer, brightest edge).
const crescentCache = new Map();
function crescentGeometry(radius, width, span) {
  const key = `${radius}|${width}|${span}`;
  if (crescentCache.has(key)) return crescentCache.get(key);
  const N = 40;
  const pos = [], uv = [], index = [];
  for (let i = 0; i <= N; i++) {
    const f = i / N;
    const a = -span + 2 * span * f;
    const w = width * Math.pow(Math.sin(Math.PI * f), 0.8);
    const inner = radius - w;
    pos.push(Math.sin(a) * inner, 0, Math.cos(a) * inner, Math.sin(a) * radius, 0, Math.cos(a) * radius);
    uv.push(f, 0, f, 1);
    if (i > 0) {
      const v = (i - 1) * 2;
      index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(index);
  crescentCache.set(key, geo);
  return geo;
}

const easeOutBack = (t) => 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
const easeOut = (t) => 1 - (1 - t) * (1 - t);

// Owns every short-lived effect: particles, lightning, ground decals, the flash light,
// camera shake and hit-stop. Composite effects (heroSpawn, groundSlam, …) are built from
// those pieces on a small timeline.
export class Effects {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.particles = new Particles(scene);
    this.items = [];
    this.timers = [];
    this.shakeAmount = 0;
    this.shakeOffset = new THREE.Vector3();
    this.freeze = 0;
    this.options = { shake: true, numbers: true, softFlashes: false }; // from the settings page
    this.flatLayer = 0;

    // One permanent light that flashes where things explode. (Adding and removing lights
    // would force every material to recompile.)
    this.light = new THREE.PointLight(0x9fdcff, 0, 22, 1.6);
    this.lightLevel = 0;
    this.lightDecay = 8;
    scene.add(this.light);
  }

  // ---- plumbing -------------------------------------------------------------------------

  after(seconds, fn) {
    this.timers.push({ t: seconds, fn });
  }

  // Calls fn(elapsed) every `step` seconds for `duration` seconds.
  repeat(duration, step, fn) {
    for (let t = 0; t < duration; t += step) this.after(t, () => fn(t));
  }

  add(item) {
    if (item.mesh) this.scene.add(item.mesh);
    this.items.push(item);
    return item;
  }

  shake(amount) {
    if (this.options.shake) this.shakeAmount = Math.max(this.shakeAmount, amount);
  }

  hitstop(seconds) {
    this.freeze = Math.max(this.freeze, seconds);
  }

  flash(pos, color, intensity, decay = 8) {
    if (this.options.softFlashes) intensity *= 0.2;
    if (intensity < this.lightLevel) return;
    this.light.position.copy(pos).add(v1.set(0, 1.5, 0));
    this.light.color.set(color);
    this.lightLevel = intensity;
    this.lightDecay = decay;
  }

  update(dt) {
    for (let i = 0; i < this.timers.length; i++) {
      const timer = this.timers[i];
      timer.t -= dt;
      if (timer.t <= 0) {
        this.timers.splice(i--, 1);
        timer.fn();
      }
    }
    for (let i = 0; i < this.items.length; i++) {
      const item = this.items[i];
      if (item.update(dt, this.camera) === false) {
        this.items.splice(i--, 1);
        if (item.mesh) item.mesh.removeFromParent();
        item.dispose?.();
      }
    }
    this.particles.update(dt);

    this.lightLevel *= Math.exp(-dt * this.lightDecay);
    this.light.intensity = this.lightLevel < 0.05 ? 0 : this.lightLevel;

    this.shakeAmount *= Math.exp(-dt * 9);
    if (this.shakeAmount < 0.005) this.shakeAmount = 0;
    if (dt === 0) this.shakeOffset.set(0, 0, 0); // paused
    else this.shakeOffset.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(this.shakeAmount);
  }

  // ---- building blocks ------------------------------------------------------------------

  bolt(from, to, opts) {
    return this.add(new Bolt(from, to, opts));
  }

  // A flat textured disc on the ground that grows, spins and fades.
  //   size: [start, end] · life · spin · opacity · additive · color · grow: 'back' | 'out'
  //   hold: fraction of life before fading starts
  ground(texture, pos, { size = [1, 4], life = 1, spin = 0, opacity = 1, additive = true, color = 0xffffff, grow = 'out', growTime = 0.3, hold = 0.6, rotation = Math.random() * Math.PI * 2 } = {}) {
    const mat = new THREE.MeshBasicMaterial({
      map: texture,
      color,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
    mesh.rotation.set(-Math.PI / 2, 0, rotation);
    this.flatLayer = (this.flatLayer + 1) % 20;
    mesh.position.set(pos.x, (pos.y ?? 0) + 0.06 + this.flatLayer * 0.004, pos.z);
    mesh.renderOrder = additive ? 15 : 5;
    let age = 0;
    return this.add({
      mesh,
      update(dt) {
        age += dt;
        if (age >= life) return false;
        const g = Math.min(1, age / Math.max(growTime, 0.001));
        const s = size[0] + (size[1] - size[0]) * (grow === 'back' ? easeOutBack(g) : easeOut(g));
        mesh.scale.set(s, s, 1);
        mesh.rotation.z += spin * dt;
        const t = age / life;
        mat.opacity = opacity * Math.min(1, age / 0.06) * (t < hold ? 1 : 1 - (t - hold) / (1 - hold));
        return true;
      },
      dispose() {
        mesh.geometry.dispose();
        mat.dispose();
      },
    });
  }

  // A vertical beam of light.
  pillar(pos, { radius = 1.3, height = 34, life = 1.4, color = 0xbfeaff } = {}) {
    const geo = new THREE.CylinderGeometry(1, 1, height, 32, 1, true);
    geo.translate(0, height / 2, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main() {
          vUv = uv;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vV = mv.xyz; vN = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uOpacity;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main() {
          float facing = abs(dot(normalize(vN), normalize(-vV)));
          float body = pow(facing, 1.5);
          float fade = pow(1.0 - vUv.y, 1.6) * smoothstep(0.0, 0.03, vUv.y);
          vec3 col = mix(uColor, vec3(1.0), body * 0.5);
          gl_FragColor = vec4(col, body * fade * uOpacity * 0.6);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.renderOrder = 18;
    let age = 0;
    return this.add({
      mesh,
      update(dt) {
        age += dt;
        if (age >= life) return false;
        const t = age / life;
        const r = radius * (t < 0.15 ? easeOut(t / 0.15) : 1 - 0.75 * ((t - 0.15) / 0.85));
        mesh.scale.set(r, 1, r);
        mat.uniforms.uOpacity.value = Math.min(1, t / 0.08) * (1 - t * t);
        return true;
      },
      dispose() {
        geo.dispose();
        mat.dispose();
      },
    });
  }

  // Floating combat text; `kind` picks the CSS style (hit, big, hurt, block, miss, heal-hp, heal-mp).
  number(pos, text, kind = 'hit', tone = '') {
    if (!this.options.numbers && ['hit', 'big', 'hurt'].includes(kind)) return;
    const el = document.createElement('div');
    el.className = `float-text ${kind} ${tone}`;
    el.textContent = text;
    const obj = new CSS2DObject(el);
    obj.position.copy(pos);
    obj.position.x += (Math.random() - 0.5) * 0.6;
    let age = 0;
    this.add({
      mesh: obj,
      update(dt) {
        age += dt;
        obj.position.y += dt * 1.4;
        return age < 0.9;
      },
    });
  }

  // Short electric arcs crackling over a character's body for `seconds`.
  aura(target, seconds, color = COLORS.bolt) {
    let age = 0, next = 0;
    const fx = this;
    return this.add({
      update(dt) {
        age += dt;
        if (age >= seconds) return false;
        const strength = Math.min(1, (seconds - age) / 0.4);
        next -= dt;
        if (next <= 0) {
          next = 0.05 / Math.max(0.3, strength);
          const base = target.position;
          const a = Math.random() * Math.PI * 2;
          v1.set(base.x + Math.cos(a) * 0.6, base.y + 0.3 + Math.random() * 2.1, base.z + Math.sin(a) * 0.6);
          v2.randomDirection().multiplyScalar(0.5 + Math.random() * 0.5).add(v1);
          v2.y += 0.3;
          fx.bolt(v1, v2, { width: 0.07, life: 0.1, jag: 0.35, branches: 0, depth: 3, color });
          fx.particles.emit('star_04', { at: v1, radius: 0.2, speed: [0.3, 1], up: [0.8, 1.6], life: [0.35, 0.6], size: [0.35, 0], color: COLORS.spark });
          fx.particles.emit('light_01', { at: v2.set(base.x, base.y + 1.3, base.z), size: [2.8, 3.2], life: 0.12, alpha: 0.22 * strength, color, fadeIn: 0.3 });
        }
        return true;
      },
    });
  }

  // ---- composite effects ----------------------------------------------------------------

  // Summoning circle, light pillar and three lightning strikes; `onEmerge` fires when the
  // hero should rise out of the ground.
  heroSpawn(pos, onEmerge) {
    const at = pos.clone();
    // crisp lines (normal blend, so grass doesn't tint them) over a blue additive glow
    this.ground(runeCircle(), at, { size: [0.5, 7.5], life: 3.4, spin: 0.7, grow: 'back', growTime: 0.55, hold: 0.75, color: 0xd8f1ff, additive: false, opacity: 0.95 });
    this.ground(runeCircle(), at, { size: [0.5, 7.7], life: 3.4, spin: 0.7, grow: 'back', growTime: 0.55, hold: 0.75, color: 0x3f8fff, opacity: 0.9 });
    this.ground(sprite('magic_02'), at, { size: [0.5, 5], life: 3.2, spin: -1.2, grow: 'back', growTime: 0.6, hold: 0.7, color: COLORS.gold });
    this.ground(sprite('light_02'), at, { size: [2, 7], life: 2.6, hold: 0.5, opacity: 0.6, color: 0x6fc8ff });
    this.repeat(1.8, 0.05, () => {
      this.particles.emit('star_04', { at, radius: 3.2, flat: true, up: [1.5, 4.5], life: [0.8, 1.5], size: [0.5, 0.1], color: [COLORS.gold, 0xbfeaff], count: 2 });
    });
    this.after(0.25, () => this.pillar(at, { radius: 1.5, life: 1.6 }));
    for (const [i, t] of [0.35, 0.55, 0.75].entries()) {
      this.after(t, () => {
        const hit = v1.set(at.x + (Math.random() - 0.5) * 2.4, at.y, at.z + (Math.random() - 0.5) * 2.4).clone();
        const sky = hit.clone().add(v2.set((Math.random() - 0.5) * 8, 30, (Math.random() - 0.5) * 8));
        this.bolt(sky, hit, { width: i === 2 ? 0.8 : 0.5, life: 0.3, branches: 3, jag: 0.12, depth: 6 });
        this.impactSparks(hit, 0.8);
        this.flash(hit, 0x9fdcff, 60, 9);
        this.shake(0.25);
      });
    }
    this.after(0.85, () => {
      onEmerge?.();
      this.ground(sprite('circle_03'), at, { size: [0.5, 11], life: 0.6, growTime: 0.6, hold: 0.2, color: 0xbfeaff });
      this.dustRing(at, 14);
      this.particles.emit('dirt_01', { at, radius: 0.8, speed: [2, 5], up: [5, 9], outward: true, flat: true, gravity: 22, life: [0.7, 1], size: [0.6, 0.5], color: COLORS.dirt, additive: false, count: 10, spin: [-6, 6] });
      this.shake(0.45);
    });
  }

  // Cursed purple circle with smoke for a skeleton climbing out of the ground.
  enemySpawn(pos, seconds = 2.2) {
    const at = pos.clone();
    this.ground(sprite('magic_01'), at, { size: [0.5, 5.5], life: seconds + 0.8, spin: 0.9, grow: 'back', growTime: 0.5, hold: 0.7, color: 0xc58bff, additive: false });
    this.ground(sprite('magic_01'), at, { size: [0.5, 5.7], life: seconds + 0.8, spin: 0.9, grow: 'back', growTime: 0.5, hold: 0.7, color: COLORS.curse, opacity: 0.7 });
    this.ground(runeCircle(), at, { size: [0.5, 4.2], life: seconds + 0.6, spin: -0.5, grow: 'back', growTime: 0.6, hold: 0.7, color: 0x9a4dff, additive: false });
    this.ground(sprite('light_02'), at, { size: [2, 6.5], life: seconds + 0.6, hold: 0.6, opacity: 0.9, color: 0x8a3dff });
    this.pillar(at, { radius: 1.1, height: 9, life: seconds * 0.7, color: 0x9a4dff });
    this.ground(sprite('scorch_02'), at, { size: [2.5, 3.5], life: seconds + 2, additive: false, color: 0x150a20, opacity: 0.7, hold: 0.6 });
    this.repeat(seconds, 0.06, () => {
      this.particles.emit('smoke_02', { at, radius: 2, flat: true, up: [0.6, 1.6], life: [1.2, 1.8], size: [1, 2.6], color: COLORS.curseDark, alpha: 0.55, additive: false, spin: [-1, 1] });
      this.particles.emit('star_04', { at, radius: 2.2, flat: true, up: [1.5, 3.5], life: [0.6, 1.1], size: [0.4, 0], color: COLORS.curse });
    });
    this.repeat(seconds * 0.8, 0.3, () => {
      const a = v1.set(at.x + (Math.random() - 0.5) * 4, at.y + 0.1, at.z + (Math.random() - 0.5) * 4).clone();
      const b = v2.set(at.x + (Math.random() - 0.5) * 4, at.y + 0.2, at.z + (Math.random() - 0.5) * 4);
      this.bolt(a, b, { width: 0.15, life: 0.18, branches: 1, color: COLORS.curse });
    });
    this.flash(at, COLORS.curse, 25, 3);
  }

  impactSparks(at, scale = 1, colors = COLORS.spark) {
    this.particles.emit('spark_0' + (1 + Math.floor(Math.random() * 4)), { at, size: [2.2 * scale, 3 * scale], life: 0.16, color: colors });
    this.particles.emit('star_08', { at, size: [3 * scale, 0], life: 0.18, color: 0xffffff });
    this.particles.emit('star_04', { at, speed: [5, 10], dir: UP, cone: 1.4, gravity: 9, drag: 2.5, life: [0.3, 0.55], size: [0.35 * scale, 0.05], color: colors, count: Math.round(12 * scale) });
  }

  dustRing(at, count = 12, scale = 1) {
    this.particles.emit('smoke_01', { at: v1.copy(at).setY(at.y + 0.4), radius: 0.6, flat: true, outward: true, speed: [4 * scale, 8 * scale], drag: 3, life: [0.8, 1.3], size: [1.2 * scale, 3.2 * scale], color: COLORS.dust, alpha: 0.5, additive: false, spin: [-1, 1], count, fadeIn: 0.15 });
  }

  // A horizontal crescent of light swept in front of `pos` (the sword's arc).
  crescent(pos, facing, color = COLORS.bolt, { radius = 2.6, width = 1.1, span = 1.35, life = 0.24, y = 1.1, tilt = 0 } = {}) {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uT: { value: 0 } },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor; uniform float uT;
        varying vec2 vUv;
        void main() {
          float edge = pow(vUv.y, 4.0);
          float body = smoothstep(0.0, 0.9, vUv.y);
          float fade = (1.0 - uT) * (1.0 - uT);
          vec3 col = mix(uColor * 1.3, vec3(1.0), edge);
          gl_FragColor = vec4(col, body * fade);
          #include <colorspace_fragment>
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(crescentGeometry(radius, width, span), mat);
    mesh.position.set(pos.x, pos.y + y, pos.z);
    mesh.rotation.set(0.12, facing, tilt, 'YXZ');
    mesh.renderOrder = 24;
    let age = 0;
    return this.add({
      mesh,
      update(dt) {
        age += dt;
        if (age >= life) return false;
        const t = age / life;
        mat.uniforms.uT.value = t;
        const s = 0.8 + 0.35 * easeOut(t);
        mesh.scale.set(s, 1, s);
        return true;
      },
      dispose() {
        mat.dispose();
      },
    });
  }

  // Last move of the combo: the blade whirls all the way round; the final turn bursts outward.
  spinSlash(pos, facing, last) {
    const at = pos.clone();
    const color = last ? COLORS.gold : COLORS.bolt;
    for (const turn of [0, Math.PI]) this.crescent(at, facing + turn, color, { radius: 3.3, width: 1.2, span: 1.9, life: 0.3 });
    this.particles.emit('star_04', { at: v1.copy(at).setY(at.y + 1), radius: 2.6, flat: true, outward: true, speed: [3, 7], drag: 3, life: [0.3, 0.5], size: [0.4, 0], color: [COLORS.gold, 0xbfeaff], count: 16 });
    this.dustRing(at, last ? 14 : 8, 0.8);
    if (!last) return;
    this.ground(sprite('circle_03'), at, { size: [1, 9], life: 0.45, growTime: 0.45, hold: 0.2, color: 0x9fe0ff });
    for (let i = 0; i < 6; i++) {
      const a = facing + (i / 6) * Math.PI * 2;
      this.bolt(v1.set(at.x, at.y + 0.8, at.z), v2.set(at.x + Math.sin(a) * 3.8, at.y + 0.3, at.z + Math.cos(a) * 3.8), { width: 0.28, life: 0.24, branches: 1, depth: 4 });
    }
    this.flash(at, 0x9fdcff, 35, 9);
    this.shake(0.25);
  }

  // Sword connects: flash, sparks and a crescent cut.
  slashHit(at, color = COLORS.bolt) {
    this.impactSparks(at, 1.3);
    this.particles.emit('slash_0' + (1 + Math.floor(Math.random() * 2)), { at, size: [3.6, 4.6], life: 0.22, color: [0xffffff, color] });
    this.particles.emit('light_01', { at, size: [3, 4], life: 0.15, alpha: 0.5, color });
    this.flash(at, color, 18, 12);
  }

  // Thrust of lightning from the sword along `dir`.
  stabLightning(from, dir, length) {
    const end = from.clone().addScaledVector(dir, length);
    for (let i = 0; i < 3; i++) {
      this.after(i * 0.05, () => this.bolt(from, end, { width: i === 0 ? 0.55 : 0.3, life: 0.32, jag: 0.1, branches: 2, depth: 6, color: 0x7fd4ff }));
    }
    this.particles.emit('star_09', { at: from, size: [3.5, 0.5], life: 0.22, color: 0xffffff });
    this.particles.emit('flare_01', { at: from, size: [6, 2], life: 0.2, color: 0x9fdcff });
    for (let d = 1.5; d < length; d += 1.6) {
      this.particles.emit('spark_0' + (1 + Math.floor(Math.random() * 4)), { at: v1.copy(from).addScaledVector(dir, d), size: [1.4, 2], life: 0.18, color: COLORS.spark });
      this.particles.emit('star_04', { at: v1, radius: 0.3, speed: [1, 3], life: [0.3, 0.5], size: [0.3, 0], color: COLORS.spark, count: 3 });
    }
    this.impactSparks(end, 1.1);
    this.flash(v1.copy(from).addScaledVector(dir, length * 0.5), 0x9fdcff, 45, 10);
    this.shake(0.3);
  }

  // Leaping sword slam: lightning from the sky, shockwaves, cracked ground, dust and rocks.
  groundSlam(pos) {
    const at = pos.clone();
    const sky = at.clone().add(v1.set(0, 32, 0));
    this.bolt(sky, at, { width: 1.1, life: 0.4, branches: 4, jag: 0.1, depth: 6 });
    this.after(0.07, () => this.bolt(sky, at, { width: 0.6, life: 0.3, branches: 2, jag: 0.14, depth: 6 }));
    this.repeat(0.3, 0.06, () => {
      const a = Math.random() * Math.PI * 2;
      const end = at.clone().add(v1.set(Math.cos(a) * (2.5 + Math.random() * 2.5), 0.15, Math.sin(a) * (2.5 + Math.random() * 2.5)));
      this.bolt(v2.copy(at).setY(at.y + 0.2), end, { width: 0.25, life: 0.2, branches: 1, depth: 4 });
    });
    this.ground(sprite('circle_03'), at, { size: [0.5, 13], life: 0.55, growTime: 0.55, hold: 0.2, color: 0x9fe0ff });
    this.ground(sprite('circle_02'), at, { size: [0.5, 8], life: 0.4, growTime: 0.4, hold: 0.2, color: 0xffffff });
    this.ground(crackDecal(), at, { size: [7.5, 7.5], life: 4.5, additive: false, color: 0x1e140c, opacity: 0.85, hold: 0.65 });
    this.ground(crackDecal(), at, { size: [7.5, 7.5], life: 1.3, color: 0x6fd0ff, hold: 0.25 });
    this.particles.emit('scorch_01', { at: v1.copy(at).setY(at.y + 0.5), size: [5, 7], life: 0.22, color: 0xbfeaff });
    this.impactSparks(v1.copy(at).setY(at.y + 0.4), 1.6);
    this.dustRing(at, 20, 1.2);
    this.particles.emit('dirt_02', { at, radius: 1, flat: true, outward: true, speed: [3, 6], up: [6, 11], gravity: 24, life: [0.8, 1.1], size: [0.55, 0.45], color: COLORS.dirt, additive: false, count: 16, spin: [-8, 8] });
    this.flash(at, 0x9fdcff, 90, 6);
    this.shake(0.9);
    this.hitstop(0.07);
  }

  // One bolt from the sky.
  skyBolt(pos, color = COLORS.bolt) {
    const at = pos.clone().setY(0);
    this.bolt(at.clone().add(v1.set((Math.random() - 0.5) * 10, 32, (Math.random() - 0.5) * 10)), at, { width: 0.75, life: 0.32, branches: 3, jag: 0.12, depth: 6, color });
    this.ground(sprite('circle_03'), at, { size: [0.5, 6], life: 0.4, growTime: 0.4, hold: 0.2, color: 0x9fe0ff });
    this.ground(crackDecal(), at, { size: [3.4, 3.4], life: 2.4, additive: false, color: 0x1e140c, opacity: 0.7, hold: 0.5 });
    this.impactSparks(v1.copy(at).setY(0.5), 1.1);
    this.flash(at, 0x9fdcff, 55, 9);
    this.shake(0.28);
  }

  // Badai Petir: the warrior lifts his sword and the sky answers…
  stormCall(pos) {
    const at = pos.clone();
    this.ground(runeCircle(), at, { size: [1, 17], life: 3.4, spin: 0.5, grow: 'back', growTime: 0.5, hold: 0.8, color: 0xd8f1ff, additive: false, opacity: 0.85 });
    this.ground(runeCircle(), at, { size: [1, 17.3], life: 3.4, spin: 0.5, grow: 'back', growTime: 0.5, hold: 0.8, color: 0x3f8fff, opacity: 0.9 });
    this.ground(sprite('magic_02'), at, { size: [1, 10], life: 3.2, spin: -0.9, grow: 'back', growTime: 0.6, hold: 0.8, color: COLORS.gold });
    this.after(0.2, () => this.pillar(at, { radius: 1.2, life: 2.4 }));
    this.repeat(2, 0.06, () => this.particles.emit('star_04', { at, radius: 7, flat: true, up: [3, 7], life: [0.8, 1.4], size: [0.55, 0.1], color: [COLORS.gold, 0xbfeaff], count: 2 }));
    this.repeat(1.9, 0.14, () => { // the sword drinks lightning
      const sword = v2.set(at.x, at.y + 3.6, at.z).clone();
      this.bolt(v1.set(at.x + (Math.random() - 0.5) * 8, 20, at.z + (Math.random() - 0.5) * 8).clone(), sword, { width: 0.3, life: 0.16, branches: 1, jag: 0.14, depth: 5 });
    });
  }

  // …and comes down with it.
  stormFall(pos) {
    this.groundSlam(pos);
    const at = pos.clone().setY(0);
    this.pillar(at, { radius: 1.7, life: 0.9, color: 0x5aa9e8 });
    this.ground(sprite('circle_03'), at, { size: [1, 27], life: 0.75, growTime: 0.75, hold: 0.2, color: 0xffe9a8 });
    this.ground(crackDecal(), at, { size: [15, 15], life: 5, additive: false, color: 0x1e140c, opacity: 0.85, hold: 0.6 });
    this.ground(crackDecal(), at, { size: [15, 15], life: 1.8, color: 0x8fdcff, hold: 0.3 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      this.after(0.04 + (i % 3) * 0.05, () => this.bolt(v1.set(at.x, 0.8, at.z), v2.set(at.x + Math.sin(a) * 8.5, 0.2, at.z + Math.cos(a) * 8.5), { width: 0.42, life: 0.34, branches: 2, depth: 5 }));
    }
    this.dustRing(at, 30, 2);
    this.flash(at, 0xcfeaff, 70, 4);
    this.hitstop(0.12);
    this.shake(1.1);
  }

  // Gold light rises around the hero.
  levelUp(pos) {
    const at = pos.clone();
    this.ground(runeCircle(), at, { size: [0.5, 6], life: 1.8, spin: 1, grow: 'back', growTime: 0.4, hold: 0.6, color: COLORS.gold });
    this.ground(sprite('circle_03'), at, { size: [0.5, 9], life: 0.6, growTime: 0.6, hold: 0.2, color: 0xffe9a8 });
    this.pillar(at, { radius: 1.4, height: 14, life: 1.3, color: 0xffd36b });
    this.repeat(1, 0.05, () => this.particles.emit('star_04', { at, radius: 1.4, flat: true, up: [2.5, 5], life: [0.7, 1.2], size: [0.5, 0.05], color: [COLORS.gold, 0xffffff], count: 2 }));
    this.flash(at, COLORS.gold, 40, 4);
  }

  // Blocked hit on the shield.
  blockSpark(at, color) {
    this.particles.emit('star_07', { at, size: [3, 0], life: 0.16, color: 0xffffff });
    this.particles.emit('flare_01', { at, size: [4, 1], life: 0.15, color });
    this.particles.emit('star_04', { at, speed: [5, 9], gravity: 10, drag: 2, life: [0.25, 0.45], size: [0.3, 0.05], color: [color, 0xffffff], count: 14 });
    this.flash(at, color, 18, 12);
    this.shake(0.2);
  }

  // Red telegraph glint before a skeleton swings.
  warn(at) {
    this.particles.emit('star_06', { at, size: [0.4, 1.8], life: 0.3, color: 0xff3b30 });
    this.particles.emit('flare_01', { at, size: [2.5, 0.5], life: 0.3, color: 0xff6b4a });
  }

  // Red circle on the ground that fills up until a heavy blow lands there.
  danger(pos, radius, seconds) {
    const size = radius * 2;
    this.ground(dangerZone(), pos, { size: [size, size], life: seconds, hold: 0.9, additive: false, color: 0xff4a3a, opacity: 0.75, growTime: 0.01 });
    this.ground(dangerZone(), pos, { size: [0.5, size], life: seconds, hold: 0.9, additive: false, color: 0xff2a1a, opacity: 0.8, growTime: seconds });
  }

  // The king's axe splits the floor.
  crater(at, radius) {
    this.ground(crackDecal(), at, { size: [radius * 2, radius * 2], life: 4, additive: false, color: 0x1a0f22, opacity: 0.9, hold: 0.6 });
    this.ground(crackDecal(), at, { size: [radius * 2, radius * 2], life: 1.4, color: COLORS.curse, hold: 0.3 });
    this.ground(sprite('circle_03'), at, { size: [1, radius * 3], life: 0.5, growTime: 0.5, hold: 0.2, color: 0xd9a6ff });
    this.impactSparks(v1.copy(at).setY(0.5), 1.8, [COLORS.curse, 0xffffff]);
    this.dustRing(at, 22, 1.3);
    this.particles.emit('dirt_02', { at, radius: 1.5, flat: true, outward: true, speed: [3, 7], up: [6, 11], gravity: 24, life: [0.8, 1.1], size: [0.6, 0.45], color: 0x6f7280, additive: false, count: 16, spin: [-8, 8] });
  }

  // A skeleton crumbles: purple smoke and a soul drifting up.
  deathSoul(pos) {
    const at = pos.clone();
    this.particles.emit('smoke_02', { at: v1.copy(at).setY(at.y + 0.8), radius: 0.8, up: [0.5, 1.5], speed: [0.5, 1.5], life: [1, 1.6], size: [1.2, 2.6], color: COLORS.curseDark, alpha: 0.6, additive: false, count: 10, spin: [-1, 1] });
    this.particles.emit('star_04', { at: v1, radius: 0.8, up: [1, 3], life: [0.8, 1.4], size: [0.4, 0], color: COLORS.curse, count: 18 });
    this.particles.emit('light_01', { at: v1.copy(at).setY(at.y + 1.2), vel: v2.set(0, 1.6, 0), life: 1.6, size: [1.5, 0.4], color: COLORS.curse, fadeIn: 0.2 });
    this.flash(at, COLORS.curse, 15, 4);
  }
}
