import * as THREE from 'three';
import { createCharacter, Animator } from './characters/kaykit.js';
import { Enemy, rand, wrapAngle } from './enemy.js';
import { COLORS } from './vfx/effects.js';
import { sprite } from './vfx/textures.js';
import { crown, craftedMaterial } from './world/props.js';
import { PLACES } from './map.js';
import { METER } from './units.js';

const SIZE = 2.05;
const LEASH = 27;            // leave the tomb this far and the king goes back to sleep
const TYPE = { id: 'raja', name: 'Raja Tengkorak', title: 'Penguasa Makam Tua', hp: 1300, damage: [15, 19], speed: 2.5, gold: [280, 340], xp: 320 };

const STATES = {
  idle: { clip: 'Melee_2H_Idle' },
  walk: { clip: 'Walking_A', speed: 0.8 },
  spawn: { clip: 'Skeletons_Spawn_Ground', loop: false, speed: 1.25 },
  roar: { clip: 'Skeletons_Taunt_Longer', loop: false, speed: 1.25 },
  sweep: { clip: 'Melee_2H_Attack_Slice', loop: false, speed: 0.62 },
  slam: { clip: 'Melee_2H_Attack_Chop', loop: false, speed: 1 },
  volley: { clip: 'Ranged_Magic_Spellcasting_Long', loop: false, speed: 1.1 },
  summon: { clip: 'Ranged_Magic_Summon', loop: false, speed: 1.9 },
  spin: { clip: 'Melee_2H_Attack_Spinning' },
  death: { clip: 'Death_B', loop: false, speed: 0.8 },
};

// What he can do: when he may start it (distance), how long he rests afterwards.
const MOVES = {
  sweep: { range: [0, 5.2], rest: 0.9, hitAt: 0.37, reach: 5.6, arc: 1.5 },
  slam: { range: [3, 15], rest: 1.2, hitAt: 0.54, radius: 4.2, damage: [24, 29] },
  volley: { range: [5, 22], rest: 1, waves: [0.36, 0.5, 0.64] },
  spin: { range: [0, 11], rest: 1.6, time: 2.6, radius: 4.1, damage: [9, 12] },
};
const SUMMON_AT = [0.7, 0.35]; // shares of his health at which he calls helpers
const FURY_AT = 0.5;           // below this he is faster and starts to spin

const tmp = new THREE.Vector3();

export class Boss extends Enemy {
  static async create() {
    const { root, clips } = await createCharacter('skeletons/characters/Skeleton_Warrior.glb', { hold: { right: 'weapons/axe_2handed.gltf' } });
    return new Boss(root, clips);
  }

  constructor(root, clips) {
    const { x, z } = PLACES.tomb;
    super(root, new Animator(root, clips, STATES), TYPE, { x, z: z + 3, facing: Math.PI });
    root.scale.setScalar(SIZE);
    this.label.removeFromParent(); // his health is shown at the top of the screen instead
    this.radius = 1.3;
    this.minions = [];           // set by the game: skeletons he can call
    const helmet = root.getObjectByName('Skeleton_Warrior_Helmet');
    if (helmet) helmet.visible = false;
    const hat = new THREE.Mesh(crown(), craftedMaterial);
    hat.castShadow = true;
    hat.position.set(0, 0.95, 0);
    root.getObjectByName('head').add(hat);
    root.traverse((o) => {
      if (/Cloak|Cape/.test(o.name) && o.isMesh) o.material.color.set(0x9a5fd0);
    });
  }

  get fury() {
    return this.hp < this.type.hp * FURY_AT;
  }

  get chest() {
    return new THREE.Vector3(this.position.x, 2.4, this.position.z);
  }

  // Climbs out of the ground in front of the hero; the cutscene calls roar() afterwards.
  awaken(fx) {
    this.state = 'spawn';
    this.hp = this.type.hp;
    this.summons = 0;
    this.last = null;
    this.position.copy(this.home);
    this.root.rotation.y = this.homeFacing;
    this.root.visible = true;
    this.anim.play('spawn', 0);
    fx.enemySpawn(this.home, 2.6);
    for (const t of [0.1, 0.5, 0.9]) {
      fx.after(t, () => {
        const hit = this.home.clone().add(tmp.set((Math.random() - 0.5) * 6, 0, (Math.random() - 0.5) * 6));
        fx.bolt(hit.clone().setY(32), hit, { width: 0.8, life: 0.35, branches: 3, jag: 0.12, depth: 6, color: COLORS.curse });
        fx.impactSparks(hit, 1.2, [COLORS.curse, 0xffffff]);
        fx.flash(hit, COLORS.curse, 70, 6);
        fx.shake(0.4);
      });
    }
    fx.after(1.4, () => fx.dustRing(this.home, 22, 1.5));
  }

  roar(fx) {
    this.anim.play('roar', 0.2);
    fx.after(0.35, () => {
      fx.shake(0.9);
      fx.ground(sprite('circle_03'), this.position, { size: [1, 26], life: 0.9, growTime: 0.9, hold: 0.2, color: COLORS.curse });
      fx.dustRing(this.position, 26, 1.8);
    });
  }

  startFight() {
    this.cooldown = 0.8;
    this.setState('chase');
  }

  // Back under the stones, as if nothing happened.
  sleep({ projectiles }) {
    this.vanish();
    for (const m of this.minions) m.vanish();
    projectiles.clear();
  }

  think(dt, dist, game) {
    const { player, fx } = game;
    const toward = Math.atan2(player.position.x - this.position.x, player.position.z - this.position.z);
    const p = this.anim.progress;
    const pace = this.fury ? 1.25 : 1;

    switch (this.state) {
      case 'chase': {
        const tomb = Math.hypot(player.position.x - this.home.x, player.position.z - this.home.z);
        if (tomb > LEASH || player.action === 'spawn') {
          this.sleep(game);
          game.hud.toast(player.action === 'spawn' ? 'Raja Tengkorak menunggumu di makamnya' : 'Raja Tengkorak kembali tidur', 'danger');
          break;
        }
        if (!player.alive) {
          this.anim.play('idle', 0.3);
          break;
        }
        this.turnTo(toward, dt, 4);
        if (this.cooldown <= 0) {
          const next = this.chooseMove(dist);
          if (next) {
            this.begin(next, game);
            break;
          }
        }
        if (dist > 4) {
          this.anim.play('walk', 0.25);
          this.move = { speed: this.type.speed * METER * pace, angle: toward };
        } else this.anim.play('idle', 0.25);
        break;
      }
      case 'sweep':
        if (p < 0.25) this.turnTo(toward, dt, 6);
        this.warnAt(p, 0.14, fx);
        if (!this.struck && p >= MOVES.sweep.hitAt) {
          this.struck = true;
          fx.crescent(this.position, this.root.rotation.y, COLORS.curse, { radius: 5.4, width: 2, span: 1.5, life: 0.32, y: 1.5 });
          fx.shake(0.3);
          if (dist < MOVES.sweep.reach && Math.abs(wrapAngle(toward - this.root.rotation.y)) < MOVES.sweep.arc) this.hurt(player, this.type.damage, fx);
        }
        break;
      case 'slam':
        // leaps onto the marked spot
        if (p > 0.22 && p < MOVES.slam.hitAt) {
          const left = (MOVES.slam.hitAt - p) * this.anim.duration;
          tmp.subVectors(this.target, this.position).setY(0);
          this.position.addScaledVector(tmp, Math.min(1, dt / Math.max(left, dt)));
          this.position.y = Math.sin(((p - 0.22) / (MOVES.slam.hitAt - 0.22)) * Math.PI) * 2.6;
        } else this.position.y = 0;
        if (!this.struck && p >= MOVES.slam.hitAt) {
          this.struck = true;
          this.quake(fx);
          if (player.grounded && Math.hypot(player.position.x - this.position.x, player.position.z - this.position.z) < MOVES.slam.radius + player.radius) this.hurt(player, MOVES.slam.damage, fx);
        }
        break;
      case 'volley':
        this.turnTo(toward, dt, 5);
        if (p >= MOVES.volley.waves[this.blows]) {
          this.blows++;
          const hand = this.weaponTip().setY(1.9), count = this.fury ? 7 : 5;
          for (let i = 0; i < count; i++) {
            const a = toward + (i - (count - 1) / 2) * 0.3 + (this.blows % 2 ? 0 : 0.15);
            game.projectiles.fire('bone', hand, { player, damage: rand([9, 12]), dir: tmp.set(Math.sin(a), -0.04, Math.cos(a)) });
          }
          fx.flash(hand, COLORS.curse, 30, 8);
        }
        break;
      case 'spin':
        this.move = { speed: this.type.speed * METER * 1.15, angle: toward };
        this.blows += dt;
        if (this.blows > 0.42) {
          this.blows = 0;
          for (const turn of [0, Math.PI]) fx.crescent(this.position, this.timer * 9 + turn, COLORS.curse, { radius: 4.4, width: 1.6, span: 1.5, life: 0.3, y: 1.5 });
          if (dist < MOVES.spin.radius + player.radius) this.hurt(player, MOVES.spin.damage, fx);
        }
        break;
      case 'summon':
        if (!this.struck && p > 0.45) {
          this.struck = true;
          this.callMinions(game);
        }
        break;
      case 'dead':
        if (this.timer > 4) this.position.y -= dt * 0.8;
        if (this.timer > 9) this.vanish();
        break;
    }

    const move = MOVES[this.state];
    if ((move || this.state === 'summon') && (this.state === 'spin' ? this.timer > move.time : this.anim.done)) {
      this.cooldown = (move?.rest ?? 0.6) / pace;
      this.position.y = 0;
      this.setState('chase');
    }
  }

  chooseMove(dist) {
    if (this.hp < this.type.hp * SUMMON_AT[this.summons]) return 'summon';
    const options = Object.keys(MOVES).filter((name) => name !== this.last && (name !== 'spin' || this.fury) && dist >= MOVES[name].range[0] && dist <= MOVES[name].range[1]);
    return options[Math.floor(Math.random() * options.length)];
  }

  begin(name, { player, fx }) {
    this.last = name;
    this.setState(name);
    this.blows = 0;
    this.anim.play(name, 0.15);
    if (name === 'summon') this.summons++;
    if (name === 'slam') {
      this.target = player.position.clone().setY(0);
      this.root.rotation.y = Math.atan2(this.target.x - this.position.x, this.target.z - this.position.z);
      fx.danger(this.target, MOVES.slam.radius, this.anim.duration * MOVES.slam.hitAt);
    }
    if (name === 'spin') fx.warn(this.chest);
    if (name === 'volley' || name === 'summon') {
      fx.ground(sprite('magic_01'), this.position, { size: [1, 8], life: this.anim.duration, spin: 1.5, hold: 0.7, color: COLORS.curse });
      fx.warn(this.weaponTip());
    }
  }

  hurt(player, damage, fx) {
    player.receiveHit({ damage: rand(damage), from: this.position, fx });
  }

  quake(fx) {
    const at = this.position.clone().setY(0);
    fx.crater(at, MOVES.slam.radius);
    fx.shake(0.9);
    fx.flash(at, COLORS.curse, 70, 6);
  }

  callMinions({ fx, hud }) {
    hud.toast('Raja memanggil pengikutnya!', 'danger');
    for (const m of this.minions) if (m.state === 'dormant') m.rise(fx);
  }

  // Ice only slows him.
  chill(seconds, pace) {
    super.chill(seconds, Math.max(pace, 0.55));
  }

  // Nothing makes the king flinch.
  takeHit({ damage, heavy = false, critical = false, tone = '', fx }) {
    if (!this.alive) return false;
    this.hp = Math.max(0, this.hp - damage);
    this.flash = 0.8;
    fx.number(this.chest.setY(4.6), critical ? `${damage}!` : String(damage), heavy || critical ? 'big' : 'hit', tone);
    if (this.hp === 0) {
      this.state = 'dead';
      this.timer = 0;
      this.position.y = 0;
      this.cold = 0;
      this.anim.play('death', 0.2);
      for (let t = 0; t < 1.8; t += 0.3) fx.after(t, () => fx.deathSoul(this.position.clone().add(tmp.set((Math.random() - 0.5) * 3, Math.random() * 2, (Math.random() - 0.5) * 3))));
      fx.hitstop(0.35);
      fx.shake(1);
      for (const m of this.minions) if (m.alive) m.takeHit({ damage: 9999, from: this.position, fx });
      this.onDeath?.(this);
    }
    return true;
  }
}
