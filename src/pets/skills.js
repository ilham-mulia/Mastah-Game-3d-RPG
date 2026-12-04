import * as THREE from 'three';
import { sprite, crackDecal } from '../vfx/textures.js';
import { column, burst, fireball, spikes, WIND, GALE } from '../vfx/elements.js';

// What each pet does in a fight.
//   reach: how close it wants to be · blow: its plain attack, when the body strikes
//   at: how far into the skill's movement it happens · skill: its own special
// `pet` offers hit(enemy, [low, high], options), near(at, radius) and mouth.
const BLOOM = { deep: 0xc93a94, main: 0xff8fcb, hot: 0xffe6f5 };
const tmp = new THREE.Vector3();
const floor = (enemy) => enemy.position.clone().setY(0);
const toward = (from, to) => tmp.subVectors(to, from).normalize().clone();

export const SKILLS = {
  kupu: {
    reach: 7, at: 0.5,
    blow(pet, target, { shots, fx }) {
      const sparkle = { radius: 0.15, speed: [0.2, 0.8], life: [0.3, 0.5], size: [0.5, 0], color: [0xff8fcb, 0xffe98a, 0xb8a2ff] };
      shots.fire({
        from: pet.mouth, dir: toward(pet.mouth, target.chest), speed: 15, reach: 0.6, life: 1.2, target, turn: 9,
        fly: (dt, { at }) => fx.particles.emit('star_04', { at, ...sparkle, count: 2 }),
        hit: (enemy, { at }) => {
          pet.hit(enemy, [7, 10], { tone: 'bloom' });
          fx.impactSparks(at, 0.6, [0xff8fcb, 0xffe98a]);
        },
      });
    },
    skill(pet, target, { fx, player }) {
      const at = floor(target);
      fx.ground(sprite('magic_02'), at, { size: [1, 9.5], life: 1.3, spin: 1.2, grow: 'back', growTime: 0.35, hold: 0.5, color: 0xff8fcb });
      fx.ground(sprite('circle_03'), at, { size: [1, 11], life: 0.6, growTime: 0.55, hold: 0.2, color: 0xffe0f2 });
      column(fx, 'wind', at, { bottom: 1.7, top: 3.6, height: 3.6, curve: 0.8, life: 1.2, colors: BLOOM });
      fx.repeat(0.7, 0.04, () => {
        fx.particles.emit('leaf', { at, radius: 4, flat: true, up: [1.5, 5], speed: [0.3, 1.4], life: [0.8, 1.4], size: [0.5, 0.36], color: [0xff6fbf, 0xffb3e0, 0xffe98a], additive: false, spin: [-5, 5], count: 2 });
        fx.particles.emit('star_04', { at, radius: 4, flat: true, up: [1, 4], life: [0.6, 1.1], size: [0.7, 0], color: [0xff8fcb, 0xffe98a], count: 2 });
      });
      for (const enemy of pet.near(at, 4.6)) pet.hit(enemy, [22, 29], { tone: 'bloom', knockback: 2 });
      const heal = Math.round(Math.min(player.maxHp * 0.12, player.maxHp - player.hp));
      if (!player.alive || heal < 1) return;
      player.hp += heal;
      fx.number(player.chest.setY(player.position.y + 2.8), `+${heal} HP`, 'heal-hp');
      fx.ground(sprite('circle_03'), player.position, { size: [0.6, 4], life: 0.6, growTime: 0.5, hold: 0.2, color: 0xff9ad0 });
    },
  },

  kelinci: {
    reach: 1.5, at: 0.48,
    blow(pet, target, { fx }) {
      pet.hit(target, [8, 12], { tone: 'ice' });
      fx.impactSparks(target.chest, 0.8, [0x8fd8ff, 0xffffff]);
    },
    skill(pet, target, { fx }) {
      const at = floor(target), list = [{ x: at.x, z: at.z, height: 3, width: 1.5 }];
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4, far = 1 + Math.sqrt(i) * 0.85, lean = 0.34;
        list.push({ x: at.x + Math.sin(a) * far, z: at.z + Math.cos(a) * far, height: 2.3 - far * 0.3, width: 1.1, lean: [Math.sin(a) * lean, Math.cos(a) * lean], delay: far * 0.05 });
      }
      spikes(fx, list, { life: 1.7 });
      fx.ground(sprite('circle_03'), at, { size: [0.5, 10], life: 0.5, growTime: 0.45, hold: 0.2, color: 0x9fe0ff });
      fx.flash(at, 0x7fd0ff, 26, 8);
      for (const enemy of pet.near(at, 4.2)) {
        pet.hit(enemy, [20, 27], { tone: 'ice', knockback: 0 });
        enemy.chill(1.7, 0);
      }
    },
  },

  burung: {
    reach: 1.6, at: 0.45,
    blow(pet, target, { fx }) {
      pet.hit(target, [8, 11], { tone: 'wind' });
      fx.crescent(target.chest.setY(target.chest.y - 1.1), pet.root.rotation.y, 0x86f7bd, { radius: 1.5, width: 0.6, life: 0.2 });
      fx.particles.emit('feather', { at: target.chest, speed: [1, 3], up: [0.5, 2], gravity: 2.5, drag: 1.5, life: [0.7, 1.2], size: [0.36, 0.3], color: [0x5fd6e8, 0xffc23a], additive: false, spin: [-4, 4], count: 4 });
    },
    skill(pet, target, { fx }) {
      const at = floor(target);
      column(fx, 'wind', at, { bottom: 0.7, top: 2.8, height: 6, life: 2.2, colors: GALE });
      column(fx, 'wind', at, { bottom: 0.4, top: 1.7, height: 4.6, life: 2.2, colors: WIND });
      fx.repeat(2, 0.06, () => fx.particles.emit('leaf', { at, radius: 2.4, flat: true, up: [2, 6], speed: [0.5, 2], life: [0.6, 1.1], size: [0.42, 0.32], color: [0xb9ffe0, 0xd9ff9a, 0x5fd6e8], additive: false, spin: [-8, 8] }));
      fx.repeat(2, 0.33, () => {
        for (const enemy of pet.near(at, 3.4)) {
          pet.hit(enemy, [6, 8], { tone: 'wind', knockback: 0 });
          enemy.push.subVectors(at, enemy.position).setY(0).multiplyScalar(1.6); // pulled into the middle
        }
      });
    },
  },

  rubah: {
    reach: 7.5, at: 0.45,
    blow(pet, target, { fx }) {
      fx.bolt(pet.mouth, target.chest, { width: 0.26, life: 0.2, branches: 1, depth: 4, color: 0xffd25a });
      fx.impactSparks(target.chest, 0.7, [0xffe27a, 0xffffff]);
      pet.hit(target, [9, 12], { tone: 'spark', knockback: 1 });
    },
    skill(pet, target, { fx }) {
      const struck = new Set();
      let from = pet.mouth, next = target;
      for (let i = 0; i < 5 && next; i++) {
        struck.add(next);
        const enemy = next, start = from;
        fx.after(i * 0.09, () => {
          const end = enemy.chest;
          fx.bolt(start, end, { width: 0.55, life: 0.34, branches: 3, depth: 5, color: 0xffd25a });
          fx.bolt(start, end, { width: 0.3, life: 0.26, branches: 1, depth: 5, color: 0xffffff });
          fx.impactSparks(end, 1.1, [0xffe27a, 0xffffff]);
          fx.ground(sprite('circle_03'), enemy.position, { size: [0.5, 5], life: 0.4, growTime: 0.35, hold: 0.2, color: 0xffd25a });
          fx.flash(end, 0xffd25a, 24, 10);
          pet.hit(enemy, [24, 32], { tone: 'spark', knockback: 2 });
        });
        from = enemy.chest;
        next = pet.near(enemy.position, 7).filter((e) => !struck.has(e)).sort((a, b) => a.position.distanceToSquared(enemy.position) - b.position.distanceToSquared(enemy.position))[0];
      }
    },
  },

  kura: {
    reach: 1.7, at: 0.73, leap: true,
    blow(pet, target, { fx }) {
      pet.hit(target, [10, 14], { tone: 'earth', knockback: 5 });
      fx.impactSparks(target.chest, 0.9, [0xbff59a, 0xffffff]);
    },
    skill(pet, target, { fx }) {
      const at = pet.position.clone().setY(0);
      fx.ground(sprite('circle_03'), at, { size: [0.5, 13], life: 0.55, growTime: 0.5, hold: 0.2, color: 0xbff59a });
      fx.ground(crackDecal(), at, { size: [7.5, 7.5], life: 3.5, additive: false, color: 0x1e140c, opacity: 0.8, hold: 0.6 });
      fx.ground(crackDecal(), at, { size: [7.5, 7.5], life: 1.1, color: 0x7fe07a, hold: 0.3 });
      fx.particles.emit('dirt_02', { at, radius: 1, flat: true, outward: true, speed: [3, 6], up: [5, 9], gravity: 24, life: [0.7, 1], size: [0.5, 0.4], color: 0x6b5032, additive: false, count: 14, spin: [-8, 8] });
      fx.dustRing(at, 16, 1.1);
      fx.shake(0.4);
      for (const enemy of pet.near(at, 5)) {
        pet.hit(enemy, [26, 35], { tone: 'earth', knockback: 6, heavy: true });
        enemy.chill(2.5, 0.45);
      }
    },
  },

  naga: {
    reach: 8, at: 0.42,
    blow(pet, target, { shots, fx }) {
      const ball = fireball({ size: 0.3, tail: 1.5 });
      shots.fire({
        from: pet.mouth, dir: toward(pet.mouth, target.chest), mesh: ball.mesh, speed: 17, reach: 0.6, life: 1.1, target, turn: 6,
        fly: (dt) => ball.update(dt),
        hit: (enemy) => pet.hit(enemy, [12, 16], { tone: 'fire' }),
        end: ({ at }) => {
          burst(fx, at, { size: 1.5, life: 0.45 });
          fx.flash(at, 0xff8a3c, 18, 10);
          ball.dispose();
        },
      });
    },
    skill(pet, target, { fx }) {
      const from = pet.mouth, dir = toward(from, target.chest.setY(target.position.y + 0.8)), far = 8.5;
      column(fx, 'fire', from, { bottom: 0.25, top: 1.9, height: far, curve: 0.9, sway: 0.25, life: 1.25, rise: 0.2, up: dir, tongues: 8 });
      const spot = (d) => from.clone().addScaledVector(dir, d);
      fx.repeat(1, 0.05, () => {
        fx.particles.emit('flame', { at: spot(2 + Math.random() * 6), radius: 0.8, speed: [0.5, 2], up: [0.5, 2], life: [0.3, 0.6], size: [0.9, 0.2], color: [0xff7a1c, 0xffb04a] });
        fx.particles.emit('star_04', { at: spot(far * Math.random()), radius: 0.7, speed: [1, 3], up: [1, 3], life: [0.4, 0.8], size: [0.28, 0], color: 0xffc45a });
      });
      fx.flash(spot(4), 0xff8a3c, 30, 3);
      fx.repeat(1, 0.24, () => {
        for (const enemy of pet.near(spot(far / 2), far)) {
          const along = enemy.chest.sub(from).dot(dir);
          if (along > 0 && along < far + 0.8 && enemy.chest.sub(spot(along)).length() < 1.4 + enemy.radius) pet.hit(enemy, [10, 13], { tone: 'fire', knockback: 1 });
        }
      });
    },
  },
};
