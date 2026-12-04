import * as THREE from 'three';
import { column, streak, Garuda, WIND, GALE } from '../vfx/elements.js';
import { sprite, runeCircle } from '../vfx/textures.js';

const MINT = 0x7df5bb;
const BREEZE = [0xbfffe0, 0xffffff, 0x9df5cf];
const LEAVES = [0x8fd64a, 0x5fb93a, 0xc9ea6a, 0xffd65c];
const RAIN = { radius: 4.8, far: 8, time: 1.7, arrows: 44 };
const FLIGHT = { radius: 6.2, height: 2.5, time: 4.4 };
const GARUDA_REACH = 10;

const tmp = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

// Leaves torn loose and whirled around.
const leaves = (fx, at, count, options) => fx.particles.emit('leaf', {
  at, radius: 0.6, speed: [2, 6], up: [1, 4], gravity: 4, drag: 1.6, life: [0.7, 1.4], size: [0.42, 0.3], color: LEAVES, additive: false, spin: [-9, 9], count, ...options,
});

function gust(fx, at, size = 1) {
  fx.particles.emit('twirl_01', { at, size: [1 * size, 3.4 * size], life: 0.28, color: MINT, spin: 14 });
  fx.particles.emit('star_08', { at, size: [2.4 * size, 0], life: 0.15 });
  fx.particles.emit('star_04', { at, speed: [4, 9], drag: 3, life: [0.2, 0.45], size: [0.32, 0.03], color: BREEZE, count: Math.round(9 * size) });
  leaves(fx, at, Math.round(5 * size));
  fx.flash(at, MINT, 14, 12);
}

function arrow(game, options) {
  const mesh = new THREE.Group(), model = game.projectiles.arrow.clone();
  model.scale.setScalar(1.3);
  mesh.add(model, streak(options));
  return mesh;
}

// Laras: a bow, the wind and everything that grows. Fights from afar and is quick on their feet.
export const archer = {
  id: 'archer',
  job: 'Archer',
  name: 'Laras',
  element: 'Angin dan alam',
  about: 'Menyerang dari jauh dan paling lincah. Panahnya mencari musuh terdekat sendiri.',
  save: 'mastah.archer',
  base: { hp: 85, speed: 58, luck: 10 },
  range: 17,          // turns to enemies this close by itself
  strafe: 0.55,       // moves this fast while shooting
  colors: { main: MINT, light: 0xd9ffe9, sky: 0x12383a },
  show: 'stab',

  look: { head: 'Rogue', hair: '', skin: '', hat: 'none', body: 'Ranger', cloth: '#3fa34d', cape: 'Rogue_Cape', sword: 'weapons/bow_withString', shield: 'weapons/quiver', aura: '#4fe08a' },
  weapons: { name: 'Busur', options: { 'weapons/bow_withString': 'Busur pemburu', 'weapons/bow': 'Busur roh' } },
  guards: { name: 'Tabung panah', options: { 'weapons/quiver': 'Kulit', 'skeletons/weapons/Skeleton_Quiver': 'Tulang' } },
  hold: { sword: { slot: 'handslotl', turn: [0, Math.PI, 0] }, shield: { slot: 'chest', at: [-0.2, 0.15, -0.62], turn: [0, 0, -0.6], size: 1.25 } },
  shield: { color: MINT, style: 1 },

  moves: {
    slash: { name: 'Panah Beruntun', note: 'Tekan sampai 3 kali: satu panah, dua panah, lalu lima sekaligus',
      icon: '<path d="M5 19L20 4m0 0h-6m6 0v6M5 19l-2.5-.5M5 19l.5 2.5M8 16l-2.5-.5M8 16l.5 2.5"/><path d="M3 11C4 6 7 3.5 11 3" class="glow"/>' },
    stab: { name: 'Panah Topan', note: 'Pusaran angin yang menembus dan menyeret semua musuh di jalurnya',
      icon: '<path d="M3 12h18m0 0l-4-3.5M21 12l-4 3.5"/><path d="M5 8c4-4 10-3 10 4s-6 8-10 4M4.5 10.5c3-2 6-1 6 1.5s-3 3.5-6 1.5" class="glow"/>' },
    slam: { name: 'Hujan Panah', note: 'Puluhan panah turun dari langit dan memperlambat musuh',
      icon: '<path d="M6 3v9m-2.5-2.5L6 12l2.5-2.5M12 5v12m-2.5-2.5L12 17l2.5-2.5M18 3v9m-2.5-2.5L18 12l2.5-2.5"/><path d="M4 20c5-1.8 11-1.8 16 0" class="glow"/>' },
    ultimate: { name: 'Garuda Angin', note: 'Memanggil Garuda raksasa yang menyapu musuh, lalu menukik jadi badai',
      icon: '<path d="M12 9C10 5 6 3.5 1.5 4c1 3 2.2 4.7 3.8 5.6-.8.5-1.6.6-2.3.4 1.7 3 4.6 4.4 7.3 4L12 20.5l1.7-6.5c2.7.4 5.6-1 7.3-4-.7.2-1.5.1-2.3-.4C20.3 8.7 21.5 7 22.5 4 18 3.5 14 5 12 9z" class="fill"/><path d="M7 19c3 2.5 7 2.5 10 0" class="glow"/>' },
    block: { name: 'Kubah Angin', note: 'Tahan untuk memutar angin yang menepis serangan',
      icon: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3z"/><path d="M8 9.5c2-1.5 6-1.5 6 .8 0 2-3 1.9-3.4.5M8.5 14.5c3.5 0 6-.8 7-3" class="glow"/>' },
    roll: { name: 'Guling', note: 'Kebal serangan selama berguling', icon: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>' },
  },

  // Each shot is drawn and let go within one clip: [clip, from, to, speed], in seconds.
  states: {
    slash1: { parts: [['Ranged_Bow_Draw', 0.5, 1.2, 3.4], ['Ranged_Bow_Release', 0, 0.5, 1.8]] },
    slash2: { parts: [['Ranged_Bow_Draw', 0.5, 1.2, 3.2], ['Ranged_Bow_Release', 0, 0.5, 1.8]] },
    slash3: { parts: [['Ranged_Bow_Draw', 0.4, 1.33, 2.8], ['Ranged_Bow_Release', 0, 0.75, 1.7]] },
    stab: { parts: [['Ranged_Bow_Draw', 0.4, 1.33, 2.1], ['Ranged_Bow_Release', 0, 0.7, 1.5]] },
    slam: { parts: [['Ranged_Bow_Draw_Up', 0.5, 1.33, 2.2], ['Ranged_Bow_Release_Up', 0, 0.7, 1.6]] },
    ultimate: { parts: [['Ranged_Bow_Draw_Up', 0.3, 1.33, 1], ['Ranged_Bow_Release_Up', 0, 0.9, 1.2]] },
    spawn: { clip: 'Spawn_Air', loop: false, speed: 1.1 },
  },
  skills: {
    slash: { cooldown: 0, cost: 0 },
    stab: { cooldown: 4, cost: 20, hits: [0.49] },
    slam: { cooldown: 8, cost: 35, hits: [0.47] },
    ultimate: { cooldown: 100, cost: 100, hits: [0.59], safe: true, sky: 7 },
  },
  combo: [
    { hits: [0.43], chainAt: 0.72, damage: [17, 22] },
    { hits: [0.44, 0.6], chainAt: 0.78, damage: [11, 14] },
    { hits: [0.43], damage: [13, 17], fan: 5 },
  ],

  arrive(fx, at) {
    const ground = tmp.copy(at).setY(0).clone();
    column(fx, 'wind', ground, { bottom: 0.5, top: 2, height: 5, life: 1.1 });
    leaves(fx, at, 22, { radius: 1.2 });
    fx.flash(at, MINT, 30, 6);
  },

  // A whirlwind sets the archer down.
  emerge(fx, player) {
    const at = player.position.clone();
    fx.ground(runeCircle(), at, { size: [0.5, 7], life: 3, spin: -1.4, grow: 'back', growTime: 0.5, hold: 0.7, color: 0x9df5cf, additive: false });
    fx.ground(sprite('twirl_01'), at, { size: [2, 9], life: 2.6, spin: -5, growTime: 1, hold: 0.6, color: MINT, opacity: 0.8 });
    column(fx, 'wind', at, { bottom: 0.7, top: 3.2, height: 9, life: 2.4, rise: 0.6, sway: 0.5 });
    column(fx, 'wind', at, { bottom: 1.2, top: 4.4, height: 6, life: 2, rise: 0.8, colors: GALE });
    fx.repeat(1.7, 0.05, (t) => leaves(fx, tmp.set(at.x + Math.sin(t * 9) * 1.8, 0.3 + t * 1.6, at.z + Math.cos(t * 9) * 1.8), 2, { gravity: -1 }));
    fx.after(0.8, () => player.rise());
    fx.after(1.35, () => {
      fx.ground(sprite('circle_03'), at, { size: [0.5, 11], life: 0.55, growTime: 0.55, hold: 0.2, color: 0xc9ffe4 });
      fx.dustRing(at, 14);
      leaves(fx, at, 26, { radius: 1, speed: [4, 9] });
      fx.shake(0.3);
    });
  },

  begin(name, player, { fx }) {
    if (name === 'slash') return;
    const at = player.position.clone(), long = name === 'ultimate';
    fx.repeat(long ? 1 : 0.4, 0.05, (t) => {
      tmp.set(at.x + Math.sin(t * 16) * 1.3, 0.3 + t * 2, at.z + Math.cos(t * 16) * 1.3);
      leaves(fx, tmp, 1, { speed: [0.5, 1.5], gravity: -2 });
      fx.particles.emit('light_01', { at: tmp, size: [0.7, 0], life: 0.4, color: MINT });
    });
    if (name !== 'stab') fx.ground(runeCircle(), at, { size: [0.5, long ? 9 : 5], life: long ? 2 : 1, spin: -2, grow: 'back', growTime: 0.35, hold: 0.6, color: 0x9df5cf, additive: false, opacity: 0.9 });
    if (long) column(fx, 'wind', at, { bottom: 1.4, top: 3.4, height: 6, life: 2 });
  },

  strike(name, player, game) {
    const { fx, shots } = game;
    const { from, dir } = player.aim(0.9);

    if (name === 'slash') {
      const { damage, fan } = this.combo[player.combo], last = !!fan;
      fx.particles.emit('star_09', { at: from, size: [1.6, 0.2], life: 0.14, color: BREEZE });
      let cheered = false;
      for (let i = 0; i < (fan ?? 1); i++) {
        const turned = dir.clone().applyAxisAngle(UP, fan ? (i - (fan - 1) / 2) * 0.13 : 0);
        shots.fire({
          from, dir: turned, speed: 38, mesh: arrow(game, { length: last ? 3.6 : 2.8, color: last ? 0xffe9a0 : 0x9dffd0 }), target: fan ? null : player.target, turn: 3,
          hit(e, { at }) {
            if (!player.hurt(e, damage, game, { knockback: last ? 7 : 2.5, tone: 'wind' })) return;
            gust(fx, at, last ? 1.1 : 0.85);
            fx.hitstop(0.03);
            if (last && !cheered) fx.number(player.chest.setY(player.position.y + 2.9), 'Kombo 3x', 'combo');
            cheered = true;
          },
          end: ({ at }) => fx.particles.emit('star_04', { at, speed: [2, 4], gravity: 9, life: [0.2, 0.4], size: [0.25, 0], color: BREEZE, count: 4 }),
        });
      }
      if (last) {
        fx.crescent(player.position, player.facing, MINT, { radius: 2.2, width: 0.8, span: 0.9, life: 0.22, y: 1.3 });
        fx.shake(0.12);
      }
    } else if (name === 'stab') this.whirl(player, game, from, dir);
    else if (name === 'slam') this.rain(player, game);
    else if (name === 'ultimate') this.callGaruda(player, game, from);
  },

  // An arrow inside a lying whirlwind. It drags along whoever it goes through.
  whirl(player, game, from, dir) {
    const { fx, shots } = game, back = dir.clone().negate();
    let dust = 0;
    const tunnel = [WIND, GALE].map((colors, i) => column(fx, 'wind', from, { bottom: 0.25, top: 1.5 + i * 0.5, height: 4.6 - i, curve: 0.8, sway: 0.12, life: 0.95, rise: 0.12, up: back, colors }));
    shots.fire({
      from, dir, speed: 24, life: 0.85, reach: 1.5, pierce: true, mesh: arrow(game, { length: 5, width: 0.5, color: 0xd9ffe9 }),
      hit(e, { at }) {
        if (!player.hurt(e, [34, 40], game, { knockback: 13, heavy: true, tone: 'wind' })) return;
        gust(fx, at, 1.4);
        fx.hitstop(0.05);
      },
      fly(dt, shot) {
        for (const { mesh } of tunnel) mesh.position.copy(shot.at).addScaledVector(dir, 0.8);
        dust += dt;
        if (dust < 0.03) return;
        dust = 0;
        leaves(fx, shot.at, 2, { radius: 1.2 });
        fx.particles.emit('smoke_01', { at: tmp.copy(shot.at).setY(0.3), radius: 0.8, flat: true, up: [0.5, 2], life: [0.5, 0.9], size: [0.8, 2.4], color: 0xd9f0dc, alpha: 0.35, additive: false, spin: [-2, 2] });
      },
      end({ at }) {
        gust(fx, at, 1.8);
        fx.ground(sprite('circle_03'), at.clone().setY(0), { size: [0.5, 6], life: 0.4, growTime: 0.4, hold: 0.2, color: 0xc9ffe4 });
      },
    });
    fx.crescent(player.position, player.facing, MINT, { radius: 2.4, width: 1, span: 1.1, life: 0.28, y: 1.3 });
    fx.flash(from, MINT, 35, 9);
    fx.shake(0.25);
  },

  rain(player, game) {
    const { fx, enemies, shots } = game;
    const up = player.chest;
    for (let i = -1; i <= 1; i++) shots.fire({ from: up, dir: tmp.set(Math.sin(player.facing) * 0.25 + i * 0.14, 1, Math.cos(player.facing) * 0.25), speed: 42, life: 0.4, ghost: true, mesh: arrow(game, { length: 5 }) });
    fx.flash(up, MINT, 20, 9);

    const goal = player.target?.alive ? player.target.position : tmp.copy(player.position).addScaledVector(player.forward, RAIN.far);
    const at = goal.clone().setY(0);
    fx.ground(runeCircle(), at, { size: [1, RAIN.radius * 2.1], life: RAIN.time + 0.9, spin: 0.8, grow: 'back', growTime: 0.4, hold: 0.8, color: 0x7dffc0, additive: false, opacity: 0.8 });
    fx.ground(sprite('light_02'), at, { size: [2, RAIN.radius * 2.2], life: RAIN.time + 0.8, hold: 0.7, color: 0x2fb87a, opacity: 0.55 });
    for (let i = 0; i < RAIN.arrows; i++) {
      const a = Math.random() * 6.28, far = Math.sqrt(Math.random()) * RAIN.radius;
      fx.after(0.4 + (i / RAIN.arrows) * RAIN.time, () => this.drop(game, at.x + Math.sin(a) * far, at.z + Math.cos(a) * far));
    }
    for (let i = 0; i < 5; i++) {
      fx.after(0.62 + (i / 5) * RAIN.time, () => {
        for (const e of enemies) {
          if (!e.alive || Math.hypot(e.position.x - at.x, e.position.z - at.z) > RAIN.radius + e.radius) continue;
          e.chill(1.6, 0.45);
          if (player.hurt(e, [13, 17], game, { from: at, knockback: 0.5, tone: 'wind' })) gust(fx, e.chest, 0.6);
        }
        fx.shake(0.12);
      });
    }
  },

  // One arrow of the rain: falls, sticks in the ground for a while, sinks in.
  drop({ fx, projectiles }, x, z) {
    const mesh = new THREE.Group(), line = streak({ length: 8, width: 0.55, color: 0x6dffb8 });
    const model = projectiles.arrow.clone();
    model.scale.setScalar(1.9);
    mesh.add(model, line);
    mesh.rotation.x = Math.PI / 2 - 0.12;
    mesh.rotation.z = Math.random() * 6;
    let height = 15, age = 0;
    fx.add({
      mesh,
      update(dt) {
        if (height > 0.5) {
          height = Math.max(0.5, height - dt * 36);
          if (height === 0.5) {
            line.visible = false;
            fx.particles.emit('dirt_01', { at: tmp.set(x, 0.2, z), radius: 0.2, up: [2, 4], speed: [0.5, 2], gravity: 14, life: [0.3, 0.5], size: [0.5, 0.3], color: 0x6b5032, additive: false, count: 2, spin: [-5, 5] });
            fx.particles.emit('star_08', { at: tmp, size: [2.6, 0], life: 0.18, color: BREEZE });
            fx.ground(sprite('circle_03'), tmp, { size: [0.3, 2.6], life: 0.35, growTime: 0.35, hold: 0.1, color: MINT });
            fx.particles.emit('leaf', { at: tmp, speed: [1, 3], up: [2, 4], gravity: 6, drag: 1, life: [0.5, 0.9], size: [0.4, 0.3], color: LEAVES, additive: false, spin: [-9, 9], count: 2 });
          }
        } else age += dt;
        mesh.position.set(x, height - Math.max(0, age - 0.9) * 2.4, z);
        return age < 1.3;
      },
      dispose: () => line.material.dispose(),
    });
  },

  // An arrow of light opens the sky. The bird sweeps twice around the place, climbs, and dives.
  callGaruda(player, game, from) {
    const { fx, enemies, shots } = game;
    shots.fire({ from, dir: UP, speed: 46, life: 0.4, ghost: true, mesh: arrow(game, { length: 8, width: 0.7, color: 0xfff0b0 }) });
    fx.shake(0.3);
    const at = (player.target?.alive ? player.target.position : tmp.copy(player.position).addScaledVector(player.forward, 5)).clone().setY(0);
    const start = player.facing + Math.PI, point = (a, r, y) => new THREE.Vector3(at.x + Math.sin(a) * r, y, at.z + Math.cos(a) * r);
    const path = [point(start - 0.5, 24, 17), point(start - 0.2, 13, 8)];
    for (let i = 0; i <= 11; i++) path.push(point(start + 0.5 + i * 0.95, FLIGHT.radius, FLIGHT.height + (i % 2) * 0.3));
    path.push(point(start + 12.3, 5, 7), point(start + 13.3, 2, 11.5), point(start + 14, 0.4, 10), point(0, 0, 0.6));
    const curve = new THREE.CatmullRomCurve3(path, false, 'centripetal');

    const bird = new Garuda(1.15), ahead = new THREE.Vector3(), side = new THREE.Vector3();
    let age = 0, feather = 0, sweep = 0, roll = 0;
    fx.after(0.35, () => {
      fx.ground(runeCircle(), at, { size: [1, 21], life: 5, spin: -0.5, grow: 'back', growTime: 0.6, hold: 0.85, color: 0x7dffc0, additive: false, opacity: 0.55 });
      fx.ground(sprite('twirl_01'), at, { size: [4, 18], life: 4.8, spin: -4, growTime: 1.5, hold: 0.8, color: 0x3fd08a, opacity: 0.5 });
      fx.flash(tmp.copy(at).setY(8), 0xfff0b0, 60, 3);
      fx.add({
        mesh: bird.mesh,
        update(dt) {
          age += dt;
          const t = Math.min(1, age / FLIGHT.time);
          if (t >= 1) return false;
          // faster in the dive
          curve.getPointAt(Math.min(1, t * 0.94 + 0.06 * t ** 6), bird.mesh.position);
          curve.getPointAt(Math.min(1, t + 0.012), ahead);
          if (ahead.distanceToSquared(bird.mesh.position) > 1e-4) bird.mesh.lookAt(ahead);
          const circling = t > 0.2 && t < 0.78;
          roll += ((circling ? -0.6 : 0) - roll) * Math.min(1, dt * 5);
          bird.mesh.rotateZ(roll);
          bird.flap(dt, t > 0.9 ? 0.15 : circling ? 0.65 : 1);
          feather -= dt;
          if (feather < 0) {
            feather = 0.035;
            const tail = bird.mesh.position;
            fx.particles.emit('feather', { at: tail, radius: 1.8, speed: [0.5, 2], gravity: 1.6, drag: 1, life: [0.9, 1.6], size: [0.75, 0.5], color: [0xffe58a, 0xb9ffe0, 0xffffff], additive: false, spin: [-3, 3] });
            fx.particles.emit('light_01', { at: tail, radius: 1.2, size: [2.4, 0.4], life: 0.5, alpha: 0.35, color: [MINT, 0xffe58a] });
          }
          sweep -= dt;
          if (circling && sweep < 0) {
            sweep = 0.3;
            fx.shake(0.14);
            fx.crescent(tmp.copy(bird.mesh.position).setY(0.2), Math.atan2(side.subVectors(ahead, bird.mesh.position).x, side.z), MINT, { radius: 3.6, width: 1.4, span: 1.3, life: 0.35, y: 0.9 });
            for (const e of enemies) {
              const dx = at.x - e.position.x, dz = at.z - e.position.z, far = Math.hypot(dx, dz);
              if (!e.alive || far > GARUDA_REACH + e.radius) continue;
              // the wind pulls everyone toward the middle
              if (player.hurt(e, [19, 24], game, { from: tmp.set(e.position.x - dx, 0, e.position.z - dz), knockback: Math.min(7, far * 1.6), heavy: true, tone: 'wind' })) gust(fx, e.chest, 0.8);
            }
          }
          return true;
        },
        dispose: () => {
          bird.dispose();
          this.landGaruda(player, game, at);
        },
      });
    });
  },

  landGaruda(player, game, at) {
    const { fx, enemies } = game;
    column(fx, 'wind', at, { bottom: 1.2, top: 6.5, height: 13, life: 2, rise: 0.3, sway: 0.8 });
    column(fx, 'wind', at, { bottom: 2.6, top: 8.5, height: 7, life: 1.6, rise: 0.25, sway: 0.4, colors: GALE });
    fx.pillar(at, { radius: 2, life: 1, color: 0x9df5cf });
    fx.ground(sprite('circle_03'), at, { size: [1, 28], life: 0.8, growTime: 0.8, hold: 0.2, color: 0xfff0b0 });
    fx.ground(sprite('circle_02'), at, { size: [1, 18], life: 0.55, growTime: 0.55, hold: 0.2, color: 0xc9ffe4 });
    fx.dustRing(at, 30, 2);
    leaves(fx, tmp.copy(at).setY(1), 60, { radius: 2.5, speed: [6, 15], up: [3, 10], life: [1.2, 2.4] });
    fx.particles.emit('feather', { at: tmp, radius: 2, speed: [4, 10], up: [4, 11], gravity: 5, drag: 1.5, life: [1.4, 2.6], size: [0.9, 0.6], color: [0xffe58a, 0xb9ffe0, 0xffffff], additive: false, spin: [-4, 4], count: 26 });
    fx.flash(at, 0xd9ffe9, 80, 4);
    fx.hitstop(0.12);
    fx.shake(1.1);
    for (const e of enemies) {
      if (e.alive && Math.hypot(e.position.x - at.x, e.position.z - at.z) < GARUDA_REACH + e.radius) player.hurt(e, [105, 125], game, { from: at, knockback: 15, heavy: true, tone: 'wind' });
    }
  },
};
