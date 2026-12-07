import * as THREE from 'three';
import { HEROES } from './index.js';
import { burst, column, fireball, Garuda } from '../vfx/elements.js';
import { sprite, runeCircle, crackDecal } from '../vfx/textures.js';
import { WING_LEVELS } from '../vfx/wings.js';

// The winged form ("Wujud Sayap"): with the wings of the garuda open, every hero fights with magic
// from afar in the colours of their element, and the ultimate becomes the Garuda Storm. It is the
// hero's own kind with these moves on top (Object.create), so walking, dodging and the shield stay.
const PALETTES = {
  warrior: { deep: 0x1c5fb0, main: 0x6fc8ff, hot: 0xffffff, tone: '' },
  archer: { deep: 0x1c9a78, main: 0x7df5bb, hot: 0xffffff, tone: 'wind' },
  mage: { deep: 0xa81f06, main: 0xff8a2c, hot: 0xffe38a, tone: 'fire' },
};
const DAWN = 0xffd36b;
const BEAM = 34;      // how far the spear of dawn reaches
const RAIN = { count: 16, radius: 5.5, time: 1.5 };
const STORM = 10;     // the garuda's blast
const tmp = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

const ICONS = {
  slash: '<path d="M20 3.5C11.5 4.5 6 10 4.8 19.2M20 3.5c-1 6.4-5.4 10.6-12.6 12.4M20 3.5l-9.4 9.4"/><path d="M3 21l2.6-2.6M14 9l3 1M11 12l3 1.4" class="glow"/>',
  stab: '<path d="M3 21L18.5 5.5M14.5 3.5h6v6"/><path d="M6 14.5l3.5 3.5M1.5 11.5h4M12.5 1.5v4" class="glow"/>',
  slam: '<path d="M6 2.5v7M12 1.5v9M18 2.5v7"/><path d="M3.5 14.5l2.2 3M9.5 15.5l2.2 3M15.5 14.5l2.2 3M5 21.5h14" class="glow"/>',
  ultimate: '<path d="M12 6c-2.8 0-4.6 1.8-4.8 4.6L2 7.6c.8 5 4 8.4 10 9.4 6-1 9.2-4.4 10-9.4l-5.2 3C16.6 7.8 14.8 6 12 6z" class="fill"/><path d="M12 17v5M9 3l3 2.5L15 3" class="glow"/>',
};

function winged(base) {
  const c = PALETTES[base.id];
  const glow = (fx, at, count = 6, options) => fx.particles.emit('star_04', { at, radius: 0.4, speed: [1, 4], up: [0.5, 2], life: [0.4, 0.9], size: [0.5, 0], color: [c.main, DAWN, 0xffffff], count, ...options });
  const harm = (player, e, [low, high], game, options) => {
    const k = WING_LEVELS[player.hero.wings || 1].power;
    return player.hurt(e, [low * k, high * k], game, { tone: c.tone, ...options });
  };
  // Where a spell lands: on the target, or ahead of the hero on the ground below.
  const landing = (player, ahead) => player.spot(ahead);

  return Object.assign(Object.create(base), {
    id: `${base.id}_sayap`,
    base,
    winged: true,
    range: 32,
    strafe: 0.85,
    moves: {
      ...base.moves,
      slash: { name: 'Bulu Cahaya', note: 'Tekan sampai 3 kali. Bulu yang ketiga pecah jadi lima dan mengejar musuh', icon: ICONS.slash },
      stab: { name: 'Tombak Fajar', note: 'Sinar panjang yang menembus semua musuh di jalurnya', icon: ICONS.stab },
      slam: { name: 'Hujan Bulu', note: 'Bulu cahaya berjatuhan dari langit di sekitar musuh', icon: ICONS.slam },
      ultimate: { name: 'Badai Garuda', note: 'Garuda fajar menukik dan meledak sebesar alun-alun', icon: ICONS.ultimate },
    },
    states: {
      slash1: { clip: 'Ranged_Magic_Shoot', loop: false, speed: 1.9 },
      slash2: { clip: 'Ranged_Magic_Shoot', loop: false, speed: 1.9 },
      slash3: { clip: 'Throw', loop: false, speed: 1.7 },
      stab: { clip: 'Ranged_Magic_Shoot', loop: false, speed: 1.15 },
      slam: { clip: 'Ranged_Magic_Raise', loop: false, speed: 1.4 },
      ultimate: { clip: 'Ranged_Magic_Summon', loop: false, speed: 1.05 },
    },
    skills: {
      slash: { cooldown: 0, cost: 0 },
      stab: { cooldown: 3, cost: 18, hits: [0.45] },
      slam: { cooldown: 7, cost: 30, hits: [0.55] },
      ultimate: { cooldown: 90, cost: 100, hits: [0.5], safe: true, sky: 6 },
    },
    combo: [
      { hits: [0.42], chainAt: 0.62, damage: [26, 32] },
      { hits: [0.42], chainAt: 0.62, damage: [26, 32] },
      { hits: [0.5], damage: [24, 30], big: true },
    ],

    begin(name, player, { fx }) {
      const at = player.position.clone(), big = name === 'ultimate';
      fx.ground(runeCircle(), at, { size: [0.5, big ? 9 : name === 'slash' ? 2.6 : 4.5], life: big ? 2.2 : 0.8, spin: 1.8, grow: 'back', growTime: 0.3, hold: 0.5, color: c.main, opacity: 0.9 });
      fx.ground(sprite('magic_02'), at, { size: [0.5, big ? 7 : 3], life: big ? 2 : 0.7, spin: -2.4, grow: 'back', growTime: 0.3, hold: 0.5, color: DAWN });
      if (name !== 'slash') fx.repeat(big ? 1 : 0.4, 0.04, (t) => glow(fx, tmp.set(at.x + Math.sin(t * 14) * 1.1, at.y + 0.3 + t * 2.6, at.z + Math.cos(t * 14) * 1.1), 2, { speed: [0.2, 0.8] }));
      if (big) {
        fx.pillar(at, { radius: 1.4, height: 30, life: 1.4, color: c.main });
        fx.flash(tmp.copy(at).setY(at.y + 2), c.main, 50, 3);
      }
    },

    strike(name, player, game) {
      const { from, dir } = player.aim(1.1);
      if (name === 'slash') this.feathers(player, game, from, dir);
      else if (name === 'stab') this.spear(player, game, from, dir);
      else if (name === 'slam') this.rain(player, game);
      else if (name === 'ultimate') this.storm(player, game);
    },

    // Bolts of light that find their enemy.
    feathers(player, game, from, dir) {
      const { fx, shots, enemies } = game, { damage, big } = this.combo[player.combo];
      fx.flash(from, c.main, big ? 30 : 16, 10);
      fx.particles.emit('star_08', { at: from, size: [big ? 3.2 : 2, 0.2], life: 0.15, color: c.hot });
      const others = enemies.filter((e) => e.alive && !e.type.prop && e !== player.target && e.position.distanceTo(player.position) < this.range).sort((a, b) => a.position.distanceTo(player.position) - b.position.distanceTo(player.position));
      const count = big ? 5 : 1;
      for (let i = 0; i < count; i++) {
        const ball = fireball({ size: big ? 0.3 : 0.38, tail: 2.6, colors: c }), spread = count > 1 ? (i - 2) * 0.28 : 0;
        const way = dir.clone().applyAxisAngle(UP, spread).add(tmp.set(0, count > 1 ? 0.25 : 0, 0)).normalize();
        let next = 0;
        shots.fire({
          from, dir: way, speed: 34, life: 1.3, reach: 0.7, mesh: ball.mesh, target: i === 0 || !others.length ? player.target : others[(i - 1) % others.length], turn: big ? 5 : 4,
          fly(dt, { at }) {
            ball.update(dt);
            if ((next -= dt) > 0) return;
            next = 0.035;
            glow(fx, at, 1, { speed: [0.2, 0.8], life: [0.3, 0.6] });
          },
          hit: (e, { at }) => {
            if (!harm(player, e, damage, game, { knockback: big ? 4 : 2.5 })) return;
            burst(fx, at.clone(), { size: big ? 1.1 : 0.8, colors: c });
            glow(fx, at, 8);
            fx.hitstop(0.025);
          },
          end: ({ at }) => {
            ball.dispose();
            glow(fx, at, 4);
          },
        });
      }
    },

    // A long beam: everything in its path is pierced.
    spear(player, game, from, dir) {
      const { fx, enemies, world } = game, length = Math.min(BEAM, world.clearDistance(from, dir, BEAM));
      const end = from.clone().addScaledVector(dir, length);
      for (let d = 0; d < length; d += 0.7) {
        tmp.copy(from).addScaledVector(dir, d);
        fx.particles.emit('light_01', { at: tmp, size: [1.9, 0.3], life: 0.4, color: d % 2 < 0.7 ? c.main : DAWN });
        if (d % 2.1 < 0.7) fx.particles.emit('star_04', { at: tmp, radius: 0.35, speed: [0.5, 2], life: [0.3, 0.7], size: [0.4, 0], color: [c.hot, DAWN] });
      }
      burst(fx, end, { size: 1.6, colors: c });
      fx.flash(from, c.main, 40, 8);
      fx.flash(end, DAWN, 40, 6);
      fx.shake(0.35);
      for (const e of enemies) {
        if (!e.alive) continue;
        const middle = e.chest, along = tmp.subVectors(middle, from).dot(dir);
        if (along < 0 || along > length + e.radius) continue;
        if (tmp.copy(from).addScaledVector(dir, along).distanceTo(middle) > 1.6 + e.radius) continue;
        fx.after(along / 120, () => {
          if (harm(player, e, [58, 70], game, { knockback: 6, heavy: true })) glow(fx, e.chest, 10);
        });
      }
    },

    // Feathers of light fall around the target.
    rain(player, game) {
      const { fx, enemies } = game, center = landing(player, 10);
      fx.ground(runeCircle(), center, { size: [1, RAIN.radius * 2.4], life: RAIN.time + 0.8, spin: 0.7, grow: 'back', growTime: 0.4, hold: 0.6, color: c.main, opacity: 0.8 });
      fx.ground(sprite('light_02'), center, { size: [2, RAIN.radius * 2.2], life: RAIN.time + 0.6, hold: 0.4, color: DAWN, opacity: 0.6 });
      for (let i = 0; i < RAIN.count; i++) {
        fx.after((i / RAIN.count) * RAIN.time, () => {
          const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * RAIN.radius;
          const spot = new THREE.Vector3(center.x + Math.sin(a) * r, center.y, center.z + Math.cos(a) * r), sky = spot.clone().add(tmp.set(1.5, 16, -1.5));
          const ball = fireball({ size: 0.3, tail: 3, colors: c });
          ball.point(spot.clone().sub(sky).normalize());
          let age = 0;
          fx.add({
            mesh: ball.mesh,
            update(dt) {
              age += dt;
              ball.update(dt);
              ball.mesh.position.lerpVectors(sky, spot, Math.min(1, age / 0.35));
              return age < 0.35;
            },
            dispose() {
              ball.dispose();
              burst(fx, spot.clone().setY(spot.y + 0.5), { size: 0.9, colors: c });
              fx.ground(sprite('circle_03'), spot, { size: [0.3, 3.4], life: 0.35, growTime: 0.35, hold: 0.1, color: c.hot });
              for (const e of enemies) {
                if (e.alive && Math.hypot(e.position.x - spot.x, e.position.z - spot.z) < 1.9 + e.radius) harm(player, e, [20, 26], game, { from: spot, knockback: 2, quiet: true });
              }
            },
          });
        });
      }
    },

    // The garuda of dawn dives out of the sky onto the target and bursts.
    storm(player, game) {
      const { fx, enemies } = game, at = landing(player, 8), bird = new Garuda(1.7);
      const sky = new THREE.Vector3(at.x - Math.sin(player.facing) * 30, at.y + 28, at.z - Math.cos(player.facing) * 30), ahead = new THREE.Vector3();
      fx.ground(runeCircle(), at, { size: [1, STORM * 2.4], life: 3.4, spin: -0.6, grow: 'back', growTime: 0.5, hold: 0.8, color: c.main, opacity: 0.85 });
      fx.danger(at, STORM * 0.8, 1.5);
      let age = 0, trail = 0;
      fx.add({
        mesh: bird.mesh,
        update(dt) {
          age += dt;
          const t = Math.min(1, age / 1.5), dive = t * t;
          bird.mesh.position.lerpVectors(sky, at, dive);
          bird.mesh.position.y += Math.sin(t * Math.PI) * 6;
          ahead.lerpVectors(sky, at, Math.min(1, dive + 0.05));
          if (ahead.distanceToSquared(bird.mesh.position) > 1e-4) bird.mesh.lookAt(ahead);
          bird.flap(dt, t > 0.7 ? 0.1 : 1);
          if ((trail -= dt) < 0) {
            trail = 0.03;
            fx.particles.emit('feather', { at: bird.mesh.position, radius: 1.6, speed: [0.5, 2], gravity: 1.4, life: [0.8, 1.4], size: [0.75, 0.5], color: [c.main, DAWN, 0xffffff], additive: false, spin: [-3, 3] });
            fx.particles.emit('light_01', { at: bird.mesh.position, radius: 1.4, size: [3, 0.5], life: 0.45, alpha: 0.4, color: [c.main, DAWN] });
          }
          return t < 1;
        },
        dispose: () => {
          bird.dispose();
          this.blast(player, game, at, enemies);
        },
      });
    },

    blast(player, game, at, enemies) {
      const { fx } = game;
      burst(fx, tmp.copy(at).setY(at.y + 1.5).clone(), { size: 6, colors: c });
      column(fx, 'fire', at.clone(), { bottom: 3, top: 0.6, height: 12, life: 1.4, rise: 0.12, colors: c });
      fx.pillar(at, { radius: 4, height: 40, life: 1.6, color: DAWN });
      fx.flash(tmp.copy(at).setY(at.y + 4), c.main, 120, 2);
      fx.ground(crackDecal(), at, { size: [STORM * 2, STORM * 2], life: 5, additive: false, color: 0x14100c, opacity: 0.8, hold: 1 });
      fx.shake(1.2);
      fx.hitstop(0.12);
      fx.dustRing(at, 26, 2);
      for (let k = 0; k < 3; k++) {
        fx.after(k * 0.28, () => {
          fx.ground(sprite('circle_03'), at, { size: [1, STORM * (2.4 + k * 0.6)], life: 0.5, growTime: 0.5, hold: 0.15, color: k % 2 ? DAWN : c.main });
          for (const e of enemies) {
            const far = Math.hypot(e.position.x - at.x, e.position.z - at.z);
            if (e.alive && far < STORM + k * 1.5 + e.radius) harm(player, e, k ? [30, 40] : [170, 210], game, { from: at, knockback: k ? 6 : 14, heavy: true });
          }
        });
      }
      glow(fx, at, 40, { radius: 3, speed: [4, 10], up: [3, 8] });
    },
  });
}

// One winged form for every hero, made once: { warrior: …, archer: …, mage: … }.
export const WINGED = Object.fromEntries(Object.entries(HEROES).map(([id, kind]) => [id, winged(kind)]));
