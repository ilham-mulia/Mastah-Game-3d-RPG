import * as THREE from 'three';
import { METER } from '../units.js';

const STORM_REACH = 12;
const fwd = new THREE.Vector3();
const tmp = new THREE.Vector3();

// Arka: sword, shield and lightning. He fights up close.
export const warrior = {
  id: 'warrior',
  job: 'Warrior',
  name: 'Arka',
  element: 'Petir',
  about: 'Bertarung dari dekat dengan pedang petir. HP paling banyak, jadi paling mudah untuk pemula.',
  save: 'arka.simpanan',
  base: {},
  colors: { main: 0x6fc8ff, light: 0xbfeaff, sky: 0x141c3c },
  show: 'slam',

  look: { head: 'Knight', hair: '', skin: '', hat: 'Knight_Helmet', body: 'Knight', cloth: '', cape: 'Knight_Cape', sword: 'weapons/sword_1handed', shield: 'weapons/shield_badge_color', aura: '#58b8ff' },
  weapons: { name: 'Senjata', options: { 'weapons/sword_1handed': 'Pedang ksatria', 'weapons/sword_2handed': 'Pedang besar', 'weapons/sword_2handed_color': 'Pedang bangsawan', 'skeletons/weapons/Skeleton_Blade': 'Pedang tulang' } },
  guards: { name: 'Perisai', options: { 'weapons/shield_badge_color': 'Lambang', 'weapons/shield_round_color': 'Bundar', 'weapons/shield_square_color': 'Persegi', 'weapons/shield_spikes_color': 'Berduri', 'weapons/shield_round_barbarian': 'Kayu' } },
  hold: { sword: { slot: 'handslotr' }, shield: { slot: 'handslotl' } },
  shield: { color: 0xffd36b, style: 0 },

  moves: {
    slash: { name: 'Tebasan 3x', note: 'Tekan sampai 3 kali untuk kombo. Klik kiri juga bisa',
      icon: '<path d="M4 20l3-3m0 0l10-10 3-3v3l-3 3-10 10m0-3l3 3M6 15l3 3"/><path d="M3 9c3-4 8-6 13-5" class="glow"/>' },
    stab: { name: 'Tusukan Petir', note: 'Petir lurus yang menembus semua musuh di depan', icon: '<path d="M13 2L5 13h6l-1 9 9-12h-6l1-8z" class="fill"/>' },
    slam: { name: 'Hantaman Petir', note: 'Lompat dan menghantam semua musuh di sekitar', icon: '<path d="M12 2v9m-3.5-3.5L12 11l3.5-3.5"/><path d="M3 15h18M7 15l-2 5m6-5l-1 5m4-5l1 5m4-5l2 5" class="glow"/>' },
    ultimate: { name: 'Badai Petir', note: 'Langit gelap, petir memburu musuh, lalu satu hantaman raksasa',
      icon: '<path d="M6.5 11.5a3.6 3.6 0 0 1 .3-7.1 5 5 0 0 1 9.5-.4 3.8 3.8 0 0 1 1.4 7.4"/><path d="M12.5 7.5l-3.6 6h3l-1.2 7 5-8.6h-3l1.3-4.4z" class="fill"/><path d="M5.5 15l-1.4 3.4M19 15l-1.4 3.4" class="glow"/>' },
    block: { name: 'Bertahan', note: 'Tahan untuk mengangkat perisai energi', icon: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3z"/><path d="M12 7v10M8 11h8" class="glow"/>' },
    roll: { name: 'Guling', note: 'Kebal serangan selama berguling', icon: '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>' },
  },

  states: {
    slash1: { clip: 'Melee_1H_Attack_Slice_Horizontal', loop: false, speed: 1.4 },
    slash2: { clip: 'Melee_1H_Attack_Slice_Diagonal', loop: false, speed: 1.4 },
    slash3: { clip: 'Melee_2H_Attack_Spin', loop: false, speed: 2.1 },
    stab: { clip: 'Melee_1H_Attack_Stab', loop: false, speed: 1.5 },
    slam: { clip: 'Melee_1H_Attack_Jump_Chop', loop: false, speed: 1 },
    ultimate: { clip: 'Ranged_Magic_Raise', loop: false, speed: 1.05 },
    finale: { clip: 'Melee_1H_Attack_Jump_Chop', loop: false, speed: 0.9 },
  },

  // Progress values are fractions of the clip, measured from where the sword tip moves fastest:
  //   hits: the moments a blow lands · trail: [start, end] of the sword trail
  //   lunge: [start, end, distance] the hero travels forward during the swing
  //   cost: MP spent · next: goes straight on to this one · safe: nothing can hurt the hero
  skills: {
    slash: { cooldown: 0, cost: 0, color: 0x8fe3ff },
    stab: { cooldown: 4, cost: 20, hits: [0.24], trail: [0.17, 0.34], lunge: [0.1, 0.25, 2.2 * METER], color: 0xd6f2ff },
    slam: { cooldown: 8, cost: 35, hits: [0.55], trail: [0.42, 0.62], lunge: [0.08, 0.5, 1.3 * METER], color: 0x6fc8ff },
    ultimate: { cooldown: 100, cost: 100, hits: [0.24, 0.31, 0.38, 0.45, 0.52, 0.59], color: 0xffe27a, next: 'finale', safe: true, sky: 3.4 },
    finale: { cooldown: 0, cost: 0, hits: [0.55], trail: [0.42, 0.62], color: 0xffe27a, safe: true },
  },
  // The slash is a combo of three. Pressing attack again goes on to the next one at `chainAt`.
  //   endAt: the hero is free again here · around: hits everyone nearby, not only in front
  combo: [
    { hits: [0.2], trail: [0.08, 0.3], chainAt: 0.42, damage: [18, 24], knockback: 4 },
    { hits: [0.39], trail: [0.3, 0.5], lunge: [0.2, 0.42, 0.5 * METER], chainAt: 0.56, damage: [20, 26], knockback: 4 },
    { hits: [0.28, 0.46], trail: [0.22, 0.6], lunge: [0.2, 0.55, 1.1 * METER], endAt: 0.7, damage: [18, 24], knockback: 3, around: true },
  ],

  // A flash of his element: on the title page, when he sets off, when the forge works.
  arrive(fx, at) {
    fx.bolt(tmp.set(at.x + 3, 30, at.z - 4).clone(), at, { width: 0.9, life: 0.35, branches: 3, jag: 0.1, depth: 6 });
    fx.impactSparks(at, 1.5);
    fx.flash(at, 0x9fdcff, 60, 7);
  },

  emerge(fx, player) {
    fx.heroSpawn(player.position, () => {
      player.rise();
      fx.aura(player.mesh, 2.6);
    });
  },

  // Lightning crackles over the knight while he winds up a skill.
  begin(name, player, { fx }) {
    if (name === 'stab') fx.aura(player.mesh, 0.55);
    if (name === 'slam') fx.aura(player.mesh, 0.85);
    if (name === 'ultimate') {
      fx.aura(player.mesh, 3.4, 0xffe27a);
      fx.stormCall(player.position);
    }
  },

  // The moment a blow lands: find enemies in its shape and hurt them.
  strike(name, player, game) {
    const { enemies, fx } = game;
    const hurt = (e, range, options) => player.hurt(e, range, game, options);
    fwd.set(Math.sin(player.facing), 0, Math.cos(player.facing));
    const targets = enemies.filter((e) => e.alive);
    let hits = 0;

    if (name === 'slash') {
      const { combo } = player, { damage, knockback, around } = this.combo[combo], { color } = this.skills.slash;
      const last = player.blows === this.combo[combo].hits.length;
      if (around) fx.spinSlash(player.position, player.facing, last);
      else fx.crescent(player.position, player.facing, color, { tilt: combo === 1 ? 0.6 : 0, y: player.ownEyes ? 1.5 : 1.1 });
      for (const e of targets) {
        tmp.subVectors(e.position, player.position).setY(0);
        const dist = tmp.length();
        if (dist > (around ? 3.6 : 2.9) + e.radius) continue;
        if (!around && dist > 0.8 && tmp.normalize().dot(fwd) < Math.cos(1.25)) continue;
        if (hurt(e, damage, { knockback: around && last ? 10 : knockback })) {
          fx.slashHit(e.chest, color);
          hits++;
        }
      }
      if (hits) {
        fx.hitstop(0.05);
        fx.shake(around ? 0.35 : 0.15);
        if (combo > 0 && last) fx.number(player.chest.setY(player.position.y + 2.9), `Kombo ${combo + 1}x`, 'combo');
      }
    } else if (name === 'stab') {
      const length = 8.5;
      const from = player.chest.addScaledVector(fwd, 0.9);
      from.y -= 0.1;
      fx.stabLightning(from, fwd, length);
      for (const e of targets) {
        tmp.subVectors(e.position, player.position).setY(0);
        const along = tmp.dot(fwd);
        const across = tmp.addScaledVector(fwd, -along).length();
        if (along < -0.3 || along > length + 0.5 || across > 1.1 + e.radius) continue;
        if (hurt(e, [34, 40], { knockback: 8, heavy: true })) {
          fx.impactSparks(e.chest, 1.2);
          hits++;
        }
      }
      if (hits) fx.hitstop(0.06);
    } else if (name === 'slam') {
      const center = player.position.clone().addScaledVector(fwd, 1.7).setY(0);
      fx.groundSlam(center);
      for (const e of targets) {
        tmp.subVectors(e.position, center).setY(0);
        if (tmp.length() > 5 + e.radius) continue;
        hurt(e, [48, 56], { from: center, knockback: 11, heavy: true });
      }
    } else if (name === 'ultimate') {
      // lightning picks out enemies around him, or just the ground when there are none left
      const near = targets.filter((e) => e.position.distanceTo(player.position) < STORM_REACH);
      const struck = near.sort(() => Math.random() - 0.5).slice(0, 3);
      for (const e of struck) {
        fx.skyBolt(e.position);
        hurt(e, [26, 32], { knockback: 2, heavy: true });
      }
      for (let i = struck.length; i < 2; i++) {
        const a = Math.random() * 6.28, far = 3 + Math.random() * 6;
        fx.skyBolt(tmp.set(player.position.x + Math.sin(a) * far, 0, player.position.z + Math.cos(a) * far));
      }
    } else if (name === 'finale') {
      fx.stormFall(player.position);
      for (const e of targets) {
        if (e.position.distanceTo(player.position) < STORM_REACH * 0.75 + e.radius) hurt(e, [100, 120], { knockback: 14, heavy: true });
      }
    }
  },
};
