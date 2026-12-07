import * as THREE from 'three';
import { Enemy } from './enemy.js';
import { instance } from './assets.js';
import { burst, column } from './vfx/elements.js';
import { sprite, crackDecal } from './vfx/textures.js';
import { craftedMaterial, part, join } from './world/props.js';

// Things in Arunika Lama that burst when struck: barrels, crates, sacks, carts, the chests on the
// islands and the three sealed lanterns of the garuda. They count as enemies, so every attack, every
// skill and every pet can hit them. Each one explodes in fire, throws its pieces about, burns a
// while, hurts whatever stands close (other barrels too, so they go off one after another) and
// stands there again later.
const KINDS = {
  barrel: { name: 'Tong', hp: 40, size: 0.75, wood: 0x8a5a30, blast: 3.6 },
  crate_A_big: { name: 'Peti', hp: 55, size: 0.95, wood: 0x9a6a3c, blast: 3 },
  crate_A_small: { name: 'Peti', hp: 35, size: 0.6, wood: 0x9a6a3c, blast: 2.6 },
  crate_B_small: { name: 'Peti', hp: 35, size: 0.6, wood: 0xa87746, blast: 2.6 },
  crate_long_A: { name: 'Peti panjang', hp: 50, size: 0.9, wood: 0x8a5c34, blast: 3 },
  sack: { name: 'Karung', hp: 25, size: 0.6, wood: 0xd9c49c, blast: 2.4 },
  wheelbarrow: { name: 'Gerobak', hp: 45, size: 0.85, wood: 0x7d5230, blast: 3 },
  chest: { name: 'Peti harta', hp: 80, size: 0.85, wood: 0xc49a3a, blast: 3, prize: true },
  lentera: { name: 'Lentera Garuda', hp: 320, size: 1, wood: 0x8d86a8, blast: 5, seal: true },
};
const COMES_BACK = 75;        // seconds, and only while the hero is away
const SEEN = 85;              // farther than this it isn't drawn
const GOLD_FIRE = { deep: 0x9c5a06, main: 0xffc23a, hot: 0xfff3c0 };
const CURSE_FIRE = { deep: 0x3a0a6e, main: 0xb36bff, hot: 0xf3e0ff };
const still = { play() {}, update() {}, progress: 1, done: true, duration: 1 };
const shard = new THREE.BoxGeometry(1, 1, 1);
const tmp = new THREE.Vector3();

// A stone post with a cage of gold, and the light of the garuda trapped in purple.
const lanternShape = () => join(
  part(new THREE.CylinderGeometry(0.9, 1.1, 0.5, 8), 0x4c465e, { at: [0, 0.25, 0], top: 0x7a7392 }),
  part(new THREE.CylinderGeometry(0.32, 0.42, 2.4, 8), 0x5c5672, { at: [0, 1.7, 0], top: 0x938cab }),
  part(new THREE.CylinderGeometry(0.75, 0.55, 0.3, 8), 0xc49a3a, { at: [0, 3, 0], top: 0xffe27a }),
  ...[0, 1, 2, 3, 4, 5].map((i) => part(new THREE.BoxGeometry(0.08, 1.5, 0.08), 0xc49a3a, { at: [Math.sin(i * 1.047) * 0.62, 3.85, Math.cos(i * 1.047) * 0.62], top: 0xffe27a })),
  part(new THREE.ConeGeometry(0.85, 0.7, 8), 0xc49a3a, { at: [0, 4.9, 0], top: 0xffe27a }));

export class Breakable extends Enemy {
  static async create({ kind, path, x, z, y = 0, rot = 0 }) {
    let root;
    if (kind === 'lentera') {
      root = new THREE.Group();
      const body = new THREE.Mesh(lanternShape(), craftedMaterial.clone());
      body.castShadow = true;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshStandardMaterial({ color: 0x8a3cff, emissive: 0xb36bff, emissiveIntensity: 1.6 }));
      orb.position.y = 3.85;
      orb.name = 'orb';
      // a pillar of cursed light, so the lantern can be found from anywhere in the old city
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.9, 60, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xb36bff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.y = 34;
      root.add(body, orb, beam);
    } else {
      root = await instance(path);
      root.scale.setScalar(5);
    }
    return new Breakable(root, kind, { x, z, y, rot });
  }

  constructor(root, kind, { x, z, y, rot }) {
    const type = { id: kind === 'lentera' ? 'lentera' : 'barang', name: KINDS[kind].name, ...KINDS[kind], prop: true, gold: [1, 4], xp: kind === 'lentera' ? 60 : 3 };
    super(root, still, type, { x, z, facing: rot });
    root.scale.setScalar(kind === 'lentera' ? 1 : 5); // `size` is how wide it is here, not how big to draw it
    this.kind = kind;
    this.home.y = y;
    root.position.copy(this.home);
    this.radius = type.size;
    this.shine = 0.8;
    this.label.position.y = kind === 'lentera' ? 5.6 : 2;
    if (!type.seal) this.tag.style.display = 'none'; // only the lanterns show their health
    this.state = 'whole';
    this.wobble = 0;
    this.orb = root.getObjectByName('orb');
  }

  get alive() {
    return this.state === 'whole';
  }

  get chest() {
    return new THREE.Vector3(this.position.x, this.position.y + this.radius * 1.1, this.position.z);
  }

  // Things don't flinch, freeze or get pushed about.
  chill() {}

  update(dt, game) {
    this.game = game;
    const { player } = game, far = Math.hypot(player.position.x - this.position.x, player.position.z - this.position.z);
    this.timer += dt;
    if (this.state === 'broken') {
      if (this.timer > COMES_BACK && far > 30) this.mend();
      return;
    }
    this.root.visible = this.type.seal || far < SEEN; // lanterns show from afar
    this.flash = Math.max(0, this.flash - dt * 6);
    for (const m of this.materials) m.emissive.setScalar(this.flash * this.shine);
    this.wobble = Math.max(0, this.wobble - dt * 3);
    this.root.rotation.z = Math.sin(this.timer * 40) * this.wobble * 0.12;
    if (this.orb) this.orb.scale.setScalar(1 + Math.sin(this.timer * 4) * 0.08);
    this.hpFill.style.width = `${(this.hp / this.type.hp) * 100}%`;
    this.tag.style.opacity = far < 22 ? '1' : '0';
    // solid, unless the hero is flying over it
    const gap = this.radius + player.radius, dx = player.position.x - this.position.x, dz = player.position.z - this.position.z, d = Math.hypot(dx, dz);
    if (d < gap && d > 1e-4 && Math.abs(player.position.y - this.position.y) < 1.4) game.world.move(player.position, (dx / d) * (gap - d), (dz / d) * (gap - d), player.radius);
  }

  takeHit({ damage, critical = false, tone = '', fx }) {
    if (!this.alive) return false;
    if (this.locked?.()) { // a lantern still guarded by the old seal
      if (this.timer - (this.warned ?? -9) > 1.5) {
        this.warned = this.timer;
        fx.number(this.chest.setY(this.position.y + 5), 'Tersegel', 'hit', 'curse');
      }
      fx.impactSparks(this.chest.setY(this.position.y + 3.9), 0.8, [0xb36bff, 0xffffff]);
      return false;
    }
    this.hp = Math.max(0, this.hp - damage);
    this.flash = 1;
    this.wobble = 1;
    fx.number(this.chest.setY(this.position.y + this.radius * 2 + 0.8), critical ? `${damage}!` : String(damage), critical ? 'big' : 'hit', tone);
    if (this.hp === 0) this.shatter(fx);
    return true;
  }

  shatter(fx) {
    this.state = 'broken';
    this.timer = 0;
    this.root.visible = false;
    const { blast, wood, seal, prize } = this.type, at = this.chest, colors = seal ? CURSE_FIRE : prize ? GOLD_FIRE : undefined;
    // the blast
    burst(fx, at, { size: blast * 0.75, colors });
    fx.flash(at, seal ? 0xb36bff : 0xff8a2c, 30 * blast, 7);
    fx.particles.emit('flame', { at, radius: this.radius, speed: [2, 6], up: [2, 6], drag: 2, life: [0.4, 0.9], size: [1.2, 0.2], color: seal ? [0xb36bff, 0xffffff] : [0xff7a1c, 0xffb02e, 0xffe08a], count: 18 });
    fx.particles.emit('star_04', { at, speed: [6, 12], up: [2, 6], gravity: 10, drag: 1.5, life: [0.5, 1], size: [0.35, 0.03], color: seal ? [0xd9a8ff, 0xffe27a] : [0xffb02e, 0xffe08a], count: 22 });
    fx.particles.emit('smoke_02', { at, radius: 0.6, up: [1.5, 3], speed: [0.5, 2], life: [1, 1.8], size: [1.4, 3.4], color: 0x2e2630, alpha: 0.5, additive: false, count: 6, spin: [-1, 1], fadeIn: 0.2 });
    fx.ground(sprite('circle_03'), this.home, { size: [0.5, blast * 2.6], life: 0.45, growTime: 0.45, hold: 0.15, color: seal ? 0xd9a8ff : 0xffc27a });
    fx.ground(crackDecal(), this.home, { size: [blast * 1.6, blast * 1.6], life: 5, additive: false, color: 0x140c08, opacity: 0.8, hold: 1 });
    fx.shake(seal ? 0.7 : 0.25);
    // it keeps burning a while
    column(fx, 'fire', this.home.clone(), { bottom: 0.7 * this.radius + 0.3, top: 0.15, height: 2.2 + blast * 0.3, life: 2.6, sway: 0.25, colors });
    fx.repeat(2.4, 0.1, () => fx.particles.emit('flame', { at: this.home, radius: this.radius * 0.8, flat: true, up: [1, 3], life: [0.4, 0.8], size: [0.8, 0.1], color: seal ? [0xb36bff, 0xd9a8ff] : [0xff7a1c, 0xffb02e], count: 2 }));
    this.scatter(fx, seal ? 0x8d86a8 : wood, seal ? 16 : 12);
    if (seal) this.release(fx);
    this.onDeath?.(this);
    // whatever stands close burns too
    const game = this.game;
    if (!game) return;
    for (const e of game.enemies) {
      if (e === this || !e.alive || e.type.pet && e.state === 'idle') continue;
      const d = Math.hypot(e.position.x - this.position.x, e.position.z - this.position.z);
      if (d > blast + e.radius) continue;
      fx.after(e.type.prop ? 0.18 + d * 0.05 : 0.05, () => e.takeHit({ damage: e.type.prop ? 999 : 30 + Math.round(blast * 8), from: this.position, knockback: 9, heavy: true, tone: 'fire', fx }));
    }
    const { player } = game;
    if (!seal && player.alive && Math.hypot(player.position.x - this.position.x, player.position.z - this.position.z) < blast * 0.6 && Math.abs(player.position.y - this.position.y) < 2) {
      player.push.set(player.position.x - this.position.x, 0, player.position.z - this.position.z).setLength(6);
    }
  }

  // Pieces fly away, bounce and fade.
  scatter(fx, color, count) {
    const group = new THREE.Group(), floor = this.home.y, pieces = [];
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.8, transparent: true });
    const ember = new THREE.MeshBasicMaterial({ color: 0xff8a2c });
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(shard, i % 4 === 0 ? ember : material);
      mesh.scale.set(0.12 + Math.random() * 0.3, 0.06 + Math.random() * 0.14, 0.1 + Math.random() * 0.4).multiplyScalar(this.radius * 1.4);
      mesh.position.copy(this.chest);
      mesh.castShadow = true;
      const a = Math.random() * 6.283, speed = 3 + Math.random() * 6;
      pieces.push({ mesh, v: new THREE.Vector3(Math.sin(a) * speed, 4 + Math.random() * 7, Math.cos(a) * speed), spin: new THREE.Vector3(Math.random() * 14, Math.random() * 14, Math.random() * 14) });
      group.add(mesh);
    }
    let age = 0;
    fx.add({
      mesh: group,
      update(dt) {
        age += dt;
        for (const p of pieces) {
          p.v.y -= 20 * dt;
          p.mesh.position.addScaledVector(p.v, dt);
          if (p.mesh.position.y < floor + 0.05) {
            p.mesh.position.y = floor + 0.05;
            p.v.y *= -0.35;
            p.v.x *= 0.6;
            p.v.z *= 0.6;
            p.spin.multiplyScalar(0.5);
          }
          p.mesh.rotation.x += p.spin.x * dt;
          p.mesh.rotation.y += p.spin.y * dt;
          p.mesh.rotation.z += p.spin.z * dt;
        }
        material.opacity = Math.min(1, (3.2 - age) / 0.8);
        return age < 3.2;
      },
      dispose() {
        material.dispose();
        ember.dispose();
      },
    });
  }

  // The garuda's light breaks free and flies home to the altar.
  release(fx) {
    const to = this.game?.world.garuda;
    if (!to) return;
    const from = this.position.clone().setY(this.position.y + 3.9), at = new THREE.Vector3();
    fx.pillar(this.position, { radius: 1.6, height: 26, life: 1.6, color: 0xffd36b });
    let age = 0;
    fx.add({
      update: (dt) => {
        age += dt;
        const t = Math.min(1, age / 2.2);
        at.lerpVectors(from, to, t * t * (3 - 2 * t)).y += Math.sin(t * Math.PI) * 12;
        fx.particles.emit('light_01', { at, size: [2.4, 0.4], life: 0.5, color: 0xffd36b });
        fx.particles.emit('star_04', { at, radius: 0.4, speed: [0.3, 1.2], life: [0.5, 1], size: [0.5, 0], color: [0xffd36b, 0xffffff] });
        if (t >= 1) {
          fx.impactSparks(tmp.copy(to), 2.4, [0xffd36b, 0xffffff]);
          fx.flash(to, 0xffd36b, 60, 3);
        }
        return t < 1;
      },
    });
  }

  mend() {
    if (this.type.seal) return; // a lantern once freed stays free
    this.state = 'whole';
    this.hp = this.type.hp;
    this.root.visible = true;
  }

  // Sets a lantern whole (sealed) or already freed, from the story.
  seal(whole) {
    this.state = whole ? 'whole' : 'broken';
    this.hp = this.type.hp;
    this.root.visible = whole;
  }

  vanish() {}
}
