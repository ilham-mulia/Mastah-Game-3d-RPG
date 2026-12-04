import * as THREE from 'three';
import { column, burst, fireball, spikes } from '../vfx/elements.js';
import { sprite, runeCircle, crackDecal } from '../vfx/textures.js';

const EMBER = [0xff7a1c, 0xffb02e, 0xff4d12, 0xffe08a];
const FROST = [0xbfefff, 0xffffff, 0x7fd0ff];
const ICE = { length: 12, width: 1.5, freeze: 2.4 };
const RING = 6.4;
const METEORS = { count: 11, reach: 12, radius: 3 };

const tmp = new THREE.Vector3();

const embers = (fx, at, count, options) => fx.particles.emit('flame', {
  at, radius: 0.4, speed: [1, 3.5], up: [1, 3.5], drag: 2, life: [0.35, 0.75], size: [0.9, 0.15], color: EMBER, spin: [-3, 3], count, ...options,
});

// Scorched, cracked ground that still glows.
function scorch(fx, at, size) {
  fx.ground(crackDecal(), at, { size: [size, size], life: 4.5, additive: false, color: 0x1c0f08, opacity: 0.85, hold: 0.6 });
  fx.ground(crackDecal(), at, { size: [size, size], life: 1.8, color: 0xff6a12, hold: 0.3 });
}

function explode(fx, at, size) {
  burst(fx, at, { size });
  embers(fx, at, Math.round(9 * size), { speed: [3, 8] });
  fx.particles.emit('star_04', { at, speed: [5, 11], up: [1, 4], gravity: 9, drag: 2, life: [0.4, 0.8], size: [0.35, 0.03], color: EMBER, count: Math.round(8 * size) });
  fx.particles.emit('smoke_02', { at, radius: size * 0.4, up: [1, 2.5], speed: [0.5, 2], life: [0.8, 1.5], size: [size, size * 2], color: 0x3a2a26, alpha: 0.4, additive: false, count: Math.round(3 * size), spin: [-1, 1], fadeIn: 0.25 });
  fx.flash(at, 0xff9a3c, 26 * size, 8);
}

// Keeps burning for a while.
function ignite(e, player, game) {
  const { fx } = game, fire = (e.burning = {});
  const still = () => e.alive && e.burning === fire;
  fx.repeat(2.2, 0.08, () => still() && embers(fx, tmp.copy(e.chest), 1, { radius: e.radius + 0.1 }));
  for (let i = 1; i <= 4; i++) fx.after(i * 0.55, () => still() && player.hurt(e, [5, 7], game, { knockback: 0, quiet: true, tone: 'fire' }));
}

// Fire hits a frozen enemy half as hard again and shatters the ice.
function scald(e, [low, high], player, game, options) {
  const frozen = e.frozen, more = frozen ? 1.5 : 1;
  if (!player.hurt(e, [low * more, high * more], game, { tone: 'fire', ...options })) return false;
  if (frozen) {
    e.thaw();
    game.fx.number(tmp.copy(e.chest).setY(e.chest.y + 2.2), 'Pecah!', 'combo');
  }
  if (e.alive) ignite(e, player, game);
  return true;
}

// Maya: a staff, fire and ice. Fragile, but nothing hits harder.
export const mage = {
  id: 'mage',
  job: 'Penyihir',
  name: 'Maya',
  element: 'Api dan es',
  about: 'Membakar dan membekukan dari jauh. Musuh beku terluka lebih parah oleh api.',
  save: 'mastah.penyihir',
  base: { hp: 75, mp: 130, attack: 54 },
  range: 15,
  strafe: 0.45,
  colors: { main: 0xff8a2c, light: 0xffd9a0, sky: 0x3d1216 },
  show: 'slam',

  look: { head: 'Mage', hair: '', skin: '', hat: 'Mage_Hat', body: 'Mage', cloth: '', cape: 'Mage_Cape', sword: 'weapons/staff', shield: 'weapons/spellbook_open', aura: '#ff5a36' },
  weapons: { name: 'Tongkat', options: { 'weapons/staff': 'Tongkat kristal', 'weapons/wand': 'Tongkat kecil', 'skeletons/weapons/Skeleton_Staff': 'Tongkat tulang' } },
  guards: { name: 'Kitab', options: { 'weapons/spellbook_open': 'Terbuka', 'weapons/spellbook_closed': 'Tertutup' } },
  hold: { sword: { slot: 'handslotr' }, shield: { slot: 'handslotl' } },
  shield: { color: 0x9fe0ff, style: 2 },

  moves: {
    slash: { name: 'Bola Api', note: 'Tekan sampai 3 kali. Bola ketiga besar dan meledak',
      icon: '<path d="M12 2.5c1 4 6 6 6 11.5a6 6 0 0 1-12 0c0-2.4 1.3-4 2.6-5.2.2 2 1 3 2 3.4-.4-3.6 0-6.8 1.4-9.7z" class="fill"/><path d="M3 12c-.6 4.5 1.5 8 5 9.5M21 12c.6 4.5-1.5 8-5 9.5" class="glow"/>' },
    stab: { name: 'Paku Es', note: 'Barisan es dari tanah yang membekukan musuh 2 detik',
      icon: '<path d="M2.5 20l3-8 3 8M8 20l4.5-17L17 20M15.5 20l3-9 3 9z"/><path d="M12.5 8v7M2 20.5h20" class="glow"/>' },
    slam: { name: 'Cincin Api', note: 'Lingkaran api menyebar dari badanmu dan membakar semua musuh',
      icon: '<path d="M12 2.5c.8 2.8 3.2 4.2 3.2 7a3.2 3.2 0 0 1-6.4 0c0-2.8 2.4-4.2 3.2-7z" class="fill"/><path d="M6 13.5c-5 3 0 7.5 6 7.5s11-4.5 6-7.5M3 8c0 2 1 3.2 2.5 3.8M21 8c0 2-1 3.2-2.5 3.8" class="glow"/>' },
    ultimate: { name: 'Hujan Meteor', note: 'Batu berapi berjatuhan dari langit, yang terakhir sebesar rumah',
      icon: '<circle cx="8" cy="16" r="5" class="fill"/><path d="M12 11l9-9M13.5 15L21 8M8 9.5L14 3" class="glow"/>' },
    block: { name: 'Perisai Es', note: 'Tahan untuk membuat dinding es di depanmu',
      icon: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3z"/><path d="M12 7v9M8 9.3l8 4.5M16 9.3l-8 4.5" class="glow"/>' },
    roll: { name: 'Kelebat Api', note: 'Menghilang jadi api dan muncul di tempat lain. Kebal serangan',
      icon: '<path d="M14 3.5c.7 2.6 3.5 4 3.5 7.5a4.5 4.5 0 0 1-9 0c0-1.8 1-3 2-4 .2 1.5.7 2.2 1.5 2.5-.3-2.3.5-4.3 2-6z"/><path d="M2 12h3.5M1.5 16h6M3 20h10" class="glow"/>' },
  },

  states: {
    slash1: { parts: [['Ranged_Magic_Shoot', 0.05, 0.85, 1.7]] },
    slash2: { parts: [['Melee_1H_Attack_Slice_Diagonal', 0.06, 0.85, 1.7]] },
    slash3: { parts: [['Throw', 0.12, 1.25, 2]] },
    stab: { parts: [['Melee_2H_Attack_Chop', 0.15, 1.45, 2.1]] },
    slam: { parts: [['Ranged_Magic_Raise', 0, 2, 2]] },
    ultimate: { parts: [['Ranged_Magic_Summon', 2.1, 4.2, 1.25]] },
  },
  skills: {
    slash: { cooldown: 0, cost: 0 },
    stab: { cooldown: 4, cost: 20, hits: [0.58] },
    slam: { cooldown: 8, cost: 35, hits: [0.4] },
    ultimate: { cooldown: 100, cost: 100, hits: [0.5], safe: true, sky: 6.5 },
  },
  combo: [
    { hits: [0.36], chainAt: 0.62, damage: [18, 23] },
    { hits: [0.45], chainAt: 0.68, damage: [18, 23] },
    { hits: [0.55], damage: [34, 42], big: true },
  ],

  // Rolls as a streak of fire, half as far again.
  dash: {
    reach: 1.5,
    start(fx, at) {
      explode(fx, at, 0.9);
      embers(fx, at, 16, { radius: 0.8 });
    },
    trail(fx, at) {
      embers(fx, at, 3, { radius: 0.5, speed: [0.3, 1.2], size: [1.3, 0.2] });
      fx.particles.emit('light_01', { at, size: [2.2, 0.6], life: 0.3, alpha: 0.6, color: 0xff7a1c });
    },
  },

  arrive(fx, at) {
    explode(fx, at, 1.6);
    column(fx, 'fire', tmp.copy(at).setY(0).clone(), { bottom: 0.9, top: 0.4, height: 4.5, life: 1 });
  },

  // Flames part and the ice breaks open.
  emerge(fx, player) {
    const at = player.position.clone();
    fx.ground(runeCircle(), at, { size: [0.5, 7.5], life: 3.2, spin: 0.9, grow: 'back', growTime: 0.55, hold: 0.7, color: 0xffc98a, additive: false });
    fx.ground(sprite('magic_02'), at, { size: [0.5, 5], life: 3, spin: -1.4, grow: 'back', growTime: 0.6, hold: 0.7, color: 0xff7a1c });
    fx.ground(sprite('light_02'), at, { size: [2, 7.5], life: 2.6, hold: 0.5, opacity: 0.7, color: 0xff5a1c });
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * 6.283;
      fx.after(0.25 + i * 0.06, () => column(fx, 'fire', tmp.set(at.x + Math.sin(a) * 2.3, 0, at.z + Math.cos(a) * 2.3), { bottom: 0.45, top: 0.12, height: 2.4, life: 1.5, sway: 0.2 }));
    }
    fx.repeat(1, 0.05, () => embers(fx, at, 2, { radius: 2.2, flat: true, up: [2, 5] }));
    fx.after(0.85, () => {
      player.rise();
      column(fx, 'fire', at, { bottom: 1.5, top: 0.5, height: 8, life: 0.9, rise: 0.1 });
      this.crystals(fx, at, 2.1, 9, 1.1);
      explode(fx, tmp.copy(at).setY(1).clone(), 2);
      fx.ground(sprite('circle_03'), at, { size: [0.5, 11], life: 0.6, growTime: 0.6, hold: 0.2, color: 0xffd9a0 });
      fx.dustRing(at, 12);
      fx.shake(0.45);
    });
  },

  // A ring of ice crystals leaning outwards.
  crystals(fx, at, radius, count, height, options) {
    return spikes(fx, Array.from({ length: count }, (_, i) => {
      const a = (i / count) * 6.283 + Math.random() * 0.4, tall = height * (0.6 + Math.random() * 0.6);
      return { x: at.x + Math.sin(a) * radius, z: at.z + Math.cos(a) * radius, height: tall, width: 0.5 + tall * 0.35, lean: [Math.sin(a) * 0.45, Math.cos(a) * 0.45], delay: Math.random() * 0.08 };
    }), options);
  },

  begin(name, player, { fx }) {
    if (name === 'slash') return;
    const at = player.position.clone(), cold = name === 'stab', long = name === 'ultimate';
    fx.ground(runeCircle(), at, { size: [0.5, long ? 10 : 4.5], life: long ? 2.4 : 0.9, spin: 1.6, grow: 'back', growTime: 0.35, hold: 0.6, color: cold ? 0xbfefff : 0xffb46a, additive: false, opacity: 0.9 });
    if (long) fx.ground(sprite('magic_01'), at, { size: [0.5, 14], life: 2.4, spin: -0.8, grow: 'back', growTime: 0.5, hold: 0.7, color: 0xff5a1c });
    fx.repeat(long ? 1.1 : 0.35, 0.04, (t) => {
      tmp.set(at.x + Math.sin(t * 13) * 1.2, 0.2 + t * 2.4, at.z + Math.cos(t * 13) * 1.2);
      if (cold) fx.particles.emit('star_04', { at: tmp, radius: 0.2, up: [0.5, 1.5], life: [0.3, 0.6], size: [0.5, 0], color: FROST, count: 2 });
      else embers(fx, tmp, 2, { radius: 0.2, speed: [0.2, 1] });
    });
  },

  strike(name, player, game) {
    const { from, dir } = player.aim(1.1);
    if (name === 'slash') this.throwFire(player, game, from, dir);
    else if (name === 'stab') this.freezeLine(player, game, dir);
    else if (name === 'slam') this.fireRing(player, game);
    else if (name === 'ultimate') this.meteors(player, game);
  },

  throwFire(player, game, from, dir) {
    const { fx, shots } = game, { damage, big } = this.combo[player.combo];
    const ball = fireball({ size: big ? 0.62 : 0.34, tail: big ? 3.4 : 2 });
    let next = 0;
    fx.particles.emit('star_08', { at: from, size: [big ? 3.4 : 2.2, 0.2], life: 0.15, color: 0xffd08a });
    fx.flash(from, 0xff8a2c, big ? 26 : 14, 11);
    shots.fire({
      from, dir, speed: big ? 24 : 29, life: 0.85, reach: big ? 0.8 : 0.55, mesh: ball.mesh, target: player.target, turn: 3.5,
      fly(dt, { at }) {
        ball.update(dt);
        next -= dt;
        if (next > 0) return;
        next = 0.03;
        embers(fx, at, big ? 2 : 1, { radius: 0.25, speed: [0.2, 1], size: [big ? 1.2 : 0.8, 0.1] });
      },
      hit: (e, { at }) => {
        if (!big && scald(e, damage, player, game, { knockback: 3 })) {
          explode(fx, at, 0.9);
          fx.hitstop(0.03);
        }
      },
      end: ({ at }) => {
        ball.dispose();
        if (!big) return embers(fx, at, 5);
        const spot = at.clone();
        explode(fx, spot, 2.3);
        fx.ground(sprite('circle_03'), spot.clone().setY(0), { size: [0.5, 8], life: 0.4, growTime: 0.4, hold: 0.2, color: 0xffc27a });
        if (spot.y < 3) scorch(fx, spot.clone().setY(0), 4);
        fx.shake(0.35);
        let hits = 0;
        for (const e of game.enemies) {
          if (e.alive && Math.hypot(e.position.x - spot.x, e.position.z - spot.z) < 3.1 + e.radius && scald(e, damage, player, game, { from: spot, knockback: 8, heavy: true })) hits++;
        }
        if (!hits) return;
        fx.hitstop(0.05);
        fx.number(player.chest.setY(player.position.y + 2.9), 'Kombo 3x', 'combo');
      },
    });
  },

  // Ice shoots out of the ground in a line and holds whoever it catches.
  freezeLine(player, game, dir) {
    const { fx, enemies, world } = game, flat = dir.clone().setY(0).normalize(), start = player.position.clone().setY(0);
    const length = Math.min(ICE.length, world.clearDistance(player.chest, flat, ICE.length));
    const list = [];
    for (let d = 1.6; d < length; d += 0.62) {
      const grown = 0.55 + (d / ICE.length) * 0.75;
      for (const side of [-1, 1]) {
        const off = side * (0.15 + Math.random() * 0.75), height = grown * (1.3 + Math.random() * 1.2) * (Math.abs(off) < 0.5 ? 1.25 : 0.8);
        list.push({ x: start.x + flat.x * d + flat.z * off, z: start.z + flat.z * d - flat.x * off, height, width: 0.55 + height * 0.3, lean: [flat.x * 0.3 + flat.z * off * 0.35, flat.z * 0.3 - flat.x * off * 0.35], delay: (d - 1.6) / 32 });
      }
      fx.after((d - 1.6) / 32, () => {
        tmp.set(start.x + flat.x * d, 0.3, start.z + flat.z * d);
        fx.particles.emit('smoke_01', { at: tmp, radius: 0.6, flat: true, up: [0.4, 1.6], speed: [0.5, 2], life: [0.7, 1.3], size: [0.9, 2.6], color: 0xd9f4ff, alpha: 0.45, additive: false, spin: [-1, 1] });
        fx.particles.emit('star_04', { at: tmp, radius: 0.7, up: [2, 6], gravity: 7, life: [0.4, 0.8], size: [0.5, 0], color: FROST, count: 3 });
      });
    }
    if (list.length) spikes(fx, list, { life: 1.9 });
    fx.ground(sprite('light_02'), tmp.copy(start).addScaledVector(flat, length / 2), { size: [3, 11], life: 1.4, color: 0x2a8fe0, opacity: 0.7, hold: 0.3 });
    fx.flash(tmp.copy(start).addScaledVector(flat, 3), 0x8fe0ff, 45, 6);
    fx.shake(0.4);
    for (const e of enemies) {
      if (!e.alive) continue;
      tmp.subVectors(e.position, start).setY(0);
      const along = tmp.dot(flat), across = tmp.addScaledVector(flat, -along).length();
      if (along < -0.3 || along > length + 0.6 || across > ICE.width + e.radius) continue;
      fx.after(Math.max(0, along - 1.6) / 32, () => {
        if (!player.hurt(e, [32, 38], game, { knockback: 1, heavy: true, tone: 'ice' }) || !e.alive) return;
        e.chill(ICE.freeze, 0);
        this.crystals(fx, e.position, e.radius + 0.25, e.radius > 1 ? 12 : 8, 1.5 * (e.radius > 1 ? 1.5 : 1), { life: ICE.freeze, gone: () => !e.alive || !(e.cold > 0) });
        fx.hitstop(0.05);
      });
    }
  },

  // A circle of flames races outwards.
  fireRing(player, game) {
    const { fx, enemies } = game, at = player.position.clone().setY(0);
    const run = 0.5;
    for (const [height, tongues, inner] of [[4, 44, 1], [2.4, 34, 0.9]]) {
      column(fx, 'fire', at, {
        bottom: inner, top: inner * 0.92, height, tongues, life: 1.4, rise: 0.15, sway: 0,
        move: (dt, mesh, age) => {
          mesh.scale.x = mesh.scale.z = 1 + (RING - 1) * (1 - (1 - Math.min(1, age / run)) ** 2);
          mesh.rotation.y = age * 0.6;
        },
      });
    }
    column(fx, 'fire', at, { bottom: 1.6, top: 0.3, height: 6.5, life: 0.75, rise: 0.08 });
    explode(fx, tmp.copy(at).setY(1).clone(), 2.6);
    fx.ground(sprite('circle_03'), at, { size: [1, RING * 2.6], life: 0.55, growTime: 0.55, hold: 0.3, color: 0xffa04a });
    fx.ground(sprite('light_02'), at, { size: [3, RING * 2.5], life: 1.6, growTime: 0.5, hold: 0.4, color: 0xff5212, opacity: 0.8 });
    scorch(fx, at, RING * 1.9);
    fx.repeat(1, 0.04, () => embers(fx, at, 2, { radius: RING, flat: true, up: [2, 5], speed: 0 }));
    fx.hitstop(0.07);
    fx.shake(0.8);
    for (const e of enemies) {
      const far = Math.hypot(e.position.x - at.x, e.position.z - at.z);
      if (e.alive && far < RING + 0.8 + e.radius) fx.after((far / RING) * run * 0.6, () => scald(e, [46, 54], player, game, { from: at, knockback: 10, heavy: true }));
    }
  },

  meteors(player, game) {
    const { fx, enemies } = game, home = player.position.clone().setY(0);
    const goal = (player.target?.alive ? player.target.position : tmp.copy(home).addScaledVector(player.forward, 6)).clone().setY(0);
    fx.flash(tmp.copy(goal).setY(9), 0xff7a2c, 60, 2);
    fx.shake(0.4);
    for (let i = 0; i < METEORS.count; i++) {
      fx.after(0.2 + i * 0.27, () => {
        // every other one finds an enemy
        const near = enemies.filter((e) => e.alive && e.position.distanceTo(goal) < METEORS.reach);
        const a = Math.random() * 6.283, far = 1.5 + Math.random() * 7;
        const spot = i % 2 === 0 && near.length ? near[Math.floor(Math.random() * near.length)].position.clone().setY(0) : new THREE.Vector3(goal.x + Math.sin(a) * far, 0, goal.z + Math.cos(a) * far);
        this.meteor(player, game, spot, { size: 0.75 + Math.random() * 0.35, radius: METEORS.radius, damage: [34, 42] });
      });
    }
    fx.after(0.2 + METEORS.count * 0.27 + 0.35, () => {
      fx.danger(goal, 6, 0.95);
      this.meteor(player, game, goal, { size: 2.7, radius: 9, damage: [110, 130], fall: 0.95, last: true });
    });
  },

  meteor(player, game, spot, { size, radius, damage, fall = 0.55, last }) {
    const { fx, enemies } = game, sky = new THREE.Vector3(spot.x + 11, 26, spot.z - 9), dir = spot.clone().sub(sky).normalize();
    const rock = fireball({ size, heat: 0.12, tail: size * 8 });
    rock.point(dir);
    let age = 0, next = 0;
    fx.add({
      mesh: rock.mesh,
      update(dt) {
        age += dt;
        rock.update(dt);
        rock.mesh.position.lerpVectors(sky, spot, Math.min(1, age / fall));
        next -= dt;
        if (next < 0) {
          next = 0.025;
          embers(fx, rock.mesh.position, last ? 3 : 1, { radius: size * 0.8, speed: [0.5, 2], size: [size * 1.8, 0.2] });
          fx.particles.emit('smoke_02', { at: rock.mesh.position, radius: size * 0.4, life: [0.6, 1.1], size: [size, size * 2.6], color: 0x43302c, alpha: 0.45, additive: false, spin: [-1, 1], fadeIn: 0.3 });
        }
        return age < fall;
      },
      dispose: () => {
        rock.dispose();
        explode(fx, tmp.copy(spot).setY(size * 0.7).clone(), last ? 7 : 2.1 + size);
        scorch(fx, spot, last ? 17 : 5.5);
        fx.ground(sprite('circle_03'), spot, { size: [1, last ? 28 : 9], life: last ? 0.8 : 0.45, growTime: last ? 0.8 : 0.45, hold: 0.2, color: 0xffc27a });
        fx.particles.emit('dirt_02', { at: spot, radius: size, flat: true, outward: true, speed: [3, 7], up: [5, 11], gravity: 24, life: [0.8, 1.1], size: [0.6, 0.45], color: 0x4a3527, additive: false, count: last ? 26 : 8, spin: [-8, 8] });
        for (let i = 0; i < (last ? 9 : 1); i++) {
          const a = i * 0.7, far = last ? 2 + (i % 3) * 1.8 : 0;
          column(fx, 'fire', tmp.set(spot.x + Math.sin(a) * far, 0, spot.z + Math.cos(a) * far), { bottom: last ? 1.1 : 0.9, top: 0.25, height: last ? 3.6 : 2, life: 1.2 + Math.random() * 0.8, sway: 0.25 });
        }
        fx.shake(last ? 1.2 : 0.3);
        if (last) {
          fx.dustRing(spot, 30, 2);
          fx.hitstop(0.12);
        }
        for (const e of enemies) {
          if (e.alive && Math.hypot(e.position.x - spot.x, e.position.z - spot.z) < radius + e.radius) scald(e, damage, player, game, { from: spot, knockback: last ? 15 : 5, heavy: true });
        }
      },
    });
  },
};
