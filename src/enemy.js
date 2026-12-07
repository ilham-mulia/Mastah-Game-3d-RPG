import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { createCharacter, Animator } from './characters/kaykit.js';
import { ownMaterials } from './assets.js';
import { LOADOUT } from './assetList.js';
import { METER } from './units.js';

// Melee skeletons run up and swing; those with `shoot` keep their distance and fire.
//   shoot: projectile · keep: [steps back when closer, comes closer when farther]
//   xp: what beating it teaches · core: chance to leave an Inti kutukan
//   wind, loose: clips for taking aim and letting go · at: progress of `loose` when it flies
export const TYPES = {
  kroco: { model: 'Skeleton_Minion', name: 'Tengkorak Kroco', hp: 80, damage: [7, 10], speed: 3.1, gold: [8, 14], xp: 16 },
  pencuri: { model: 'Skeleton_Rogue', name: 'Tengkorak Pencuri', hp: 95, damage: [9, 12], speed: 3.8, gold: [16, 26], xp: 22,
    hold: { right: 'skeletons/weapons/Skeleton_Blade.gltf' } },
  prajurit: { model: 'Skeleton_Warrior', name: 'Prajurit Tengkorak', hp: 140, damage: [12, 16], speed: 3.4, gold: [18, 28], xp: 30, core: 0.2 },
  pemanah: { model: 'Skeleton_Rogue', name: 'Pemanah Tengkorak', hp: 75, damage: [9, 13], speed: 3.2, gold: [16, 24], xp: 22,
    hold: { left: 'weapons/bow_withString.gltf' }, shoot: 'arrow', keep: [6, 15], wind: 'draw', loose: 'release', at: 0.06, pause: 1.3 },
  penyihir: { model: 'Skeleton_Mage', name: 'Penyihir Tengkorak', hp: 85, damage: [13, 17], speed: 2.8, gold: [18, 28], xp: 28, core: 0.25,
    shoot: 'orb', keep: [5.5, 13], wind: 'raise', loose: 'cast', at: 0.35, pause: 1.8 },
  // shadows of the soldiers of Arunika Lama (shade: dark, with purple smoke); see story.js, chapter 3
  bayang: { model: 'Skeleton_Minion', name: 'Bayang Kroco', hp: 160, damage: [12, 16], speed: 3.4, gold: [16, 26], xp: 34, shade: true },
  bayang_prajurit: { model: 'Skeleton_Warrior', name: 'Prajurit Bayang', hp: 270, damage: [16, 21], speed: 3.5, gold: [24, 36], xp: 50, core: 0.3, shade: true },
  bayang_pemanah: { model: 'Skeleton_Rogue', name: 'Pemanah Bayang', hp: 160, damage: [14, 18], speed: 3.3, gold: [22, 32], xp: 42, shade: true,
    hold: { left: 'weapons/bow_withString.gltf' }, shoot: 'arrow', keep: [6, 16], wind: 'draw', loose: 'release', at: 0.06, pause: 1.2 },
  bayang_penyihir: { model: 'Skeleton_Mage', name: 'Penyihir Bayang', hp: 180, damage: [17, 22], speed: 2.9, gold: [26, 38], xp: 48, core: 0.35, shade: true,
    shoot: 'orb', keep: [5.5, 14], wind: 'raise', loose: 'cast', at: 0.35, pause: 1.6 },
  ksatria: { model: 'Skeleton_Warrior', name: 'Ksatria Bayang', hp: 1400, damage: [22, 28], speed: 3.2, gold: [160, 220], xp: 280, core: 1, shade: true, size: 1.6,
    hold: { right: 'weapons/axe_2handed.gltf' } },
};
export const SHADES = ['bayang', 'bayang_prajurit', 'bayang_pemanah', 'bayang_penyihir'];
const RETURN_SPEED = 2.2 * METER;
const WAKE_RANGE = 26;       // the skeleton first rises when the hero comes this close
const AGGRO_RANGE = 12;
const SIGHT_RANGE = 17;      // shooters notice him from farther away
const LEASH_RANGE = 28;      // gives up the chase this far from home
const ATTACK_RANGE = 2.3;    // starts a swing inside this distance
const HIT_RANGE = 3.1;       // the swing connects if the hero is still this close…
const HIT_ARC = 1.2;         // …and within ±70° of where the skeleton faces
const HIT_AT = 0.56;         // progress of the chop when the blade lands (measured)
const WARN_AT = 0.25;        // red glint ≈0.4 s before the blow, time to block or roll
const ATTACK_COOLDOWN = 1.2;
const RESPAWN_DELAY = 90;    // seconds until a beaten skeleton may come back
const TURN_RATE = 8;

const STATES = {
  idle: { clip: 'Skeletons_Idle' },
  chase: { clip: 'Running_A', speed: 0.85 },
  walk: { clip: 'Skeletons_Walking', speed: 1.3 },
  back: { clip: 'Walking_Backwards' },
  taunt: { clip: 'Skeletons_Taunt', loop: false, speed: 1.3 },
  attack: { clip: 'Melee_1H_Attack_Chop', loop: false, speed: 0.8 },
  draw: { clip: 'Ranged_Bow_Draw', loop: false, speed: 1.15 },
  release: { clip: 'Ranged_Bow_Release', loop: false, speed: 1.5 },
  raise: { clip: 'Ranged_Magic_Raise', loop: false, speed: 1.7 },
  cast: { clip: 'Ranged_Magic_Shoot', loop: false },
  hit: { clip: 'Hit_A', loop: false, speed: 1.3 },
  hitBig: { clip: 'Hit_B', loop: false, speed: 1.2 },
  death: { clip: 'Skeletons_Death', loop: false, speed: 1.1 },
  spawn: { clip: 'Skeletons_Spawn_Ground', loop: false, speed: 1.6 },
};

export const rand = ([a, b]) => a + Math.round(Math.random() * (b - a));
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const introduced = new Set();
const toHero = new THREE.Vector3();
const tmp = new THREE.Vector3();

// A hostile skeleton. It sleeps underground until the hero comes near, climbs out, fights with
// a red warning glint before every attack, and rises again some time after dying.
export class Enemy {
  static async create({ type, ...spot }) {
    const { model, hold } = TYPES[type];
    const { root, clips } = await createCharacter(`skeletons/characters/${model}.glb`, { hold: hold ?? LOADOUT[model] });
    if (hold?.left) root.getObjectByName('handslotl').children[0].rotation.y = Math.PI; // the bow curves away from him
    return new Enemy(root, new Animator(root, clips, STATES), { id: type, ...TYPES[type] }, spot);
  }

  constructor(root, anim, type, { x, z, facing = 0, summoned = false, foe }) {
    ownMaterials(root); // so the hit flash only lights up this one
    this.root = root;
    this.type = type;
    this.name = type.name;
    this.summoned = summoned;    // called by the king: rises on command, leaves nothing behind
    this.foe = foe;              // a gate guard it fights while the hero is away
    this.spar = Math.random() * 2;
    this.onDeath = null;         // set by the game: drops loot and counts for quests
    this.home = new THREE.Vector3(x, 0, z);
    this.homeFacing = facing;
    root.position.copy(this.home);
    root.rotation.y = facing;
    root.visible = false;
    this.anim = anim;
    this.anim.play('idle', 0);
    this.radius ??= 0.6;
    this.hp = type.hp;
    this.state = 'dormant';
    this.timer = 0;
    this.cooldown = 0;
    this.push = new THREE.Vector3();
    this.cold = 0;               // seconds left of being slowed or frozen…
    this.pace = 1;               // …to this share of its speed
    this.flash = 0;
    this.shine = 0.55;           // how bright it flashes when it is hit
    this.materials = [];
    root.traverse((o) => {
      if (o.isMesh) this.materials.push(...[o.material].flat().filter((m) => m.emissive));
    });
    this.glow = [0, 0, 0];           // how it shines by itself
    if (type.shade) {
      // they keep their own colours, a little darker; the shadow shows in the smoke and a faint glow
      for (const m of this.materials) m.color.multiplyScalar(0.78);
      this.glow = [0.01, 0, 0.025];
      this.smoke = 0;
    }
    if (type.size) {
      root.scale.setScalar(type.size);
      this.radius = 0.6 * type.size;
    }

    const tag = document.createElement('div');
    tag.className = 'enemy-tag';
    tag.innerHTML = '<b></b><div class="hp"><i></i></div>';
    tag.querySelector('b').textContent = type.name;
    this.hpFill = tag.querySelector('i');
    this.tag = tag;
    const label = (this.label = new CSS2DObject(tag));
    label.position.set(0, 3.2 / (type.size ?? 1) + (type.size ? 0.6 : 0), 0);
    root.add(label);
  }

  get position() {
    return this.root.position;
  }

  get alive() {
    return this.state !== 'dormant' && this.state !== 'dead' && this.state !== 'spawn';
  }

  get chest() {
    return new THREE.Vector3(this.position.x, this.position.y + 1.3, this.position.z);
  }

  get frozen() {
    return this.cold > 0 && this.pace === 0;
  }

  // Slows it down for a while; a pace of 0 freezes it.
  chill(seconds, pace) {
    if (this.frozen && pace > 0) return;
    this.cold = seconds;
    this.pace = pace;
  }

  thaw() {
    this.cold = 0;
  }

  rise(fx) {
    this.state = 'spawn';
    this.cold = 0;
    this.position.copy(this.home);
    this.root.rotation.y = this.homeFacing;
    this.root.visible = true;
    this.hp = this.type.hp;
    this.anim.play('spawn', 0);
    fx.enemySpawn(this.home, this.anim.duration);
  }

  // Sinks back into the ground without dying.
  vanish() {
    this.state = 'dormant';
    this.root.visible = false;
    this.position.y = 0;
  }

  update(dt, game) {
    const { player, enemies, world } = game;
    this.cold = Math.max(0, this.cold - dt);
    const own = this.cold > 0 ? dt * this.pace : dt; // how much time passes for it
    this.timer += own;
    this.cooldown -= own;
    toHero.subVectors(player.position, this.position).setY(0);
    const dist = toHero.length();
    this.move = null; // { speed, angle }, set by think()
    if (own > 0) this.think(own, dist, game);

    const { speed = 0, angle = 0 } = this.move ?? {};
    const dx = Math.sin(angle) * speed * own + this.push.x * dt, dz = Math.cos(angle) * speed * own + this.push.z * dt;
    if (dx || dz) world.move(this.position, dx, dz, this.radius);
    this.push.multiplyScalar(Math.exp(-dt * 6));
    if (this.root.visible && this.state !== 'dead') {
      // keep out of the hero's personal space
      const minGap = this.radius + player.radius, near = player.alive && player.position.y - this.position.y < 2;
      if (dist < minGap && dist > 1e-4 && near) {
        this.position.x -= (toHero.x / dist) * (minGap - dist);
        this.position.z -= (toHero.z / dist) * (minGap - dist);
      }
      // and don't stand inside each other
      for (const other of enemies) {
        if (other === this || !other.alive) continue;
        const ox = this.position.x - other.position.x, oz = this.position.z - other.position.z;
        const gap = Math.hypot(ox, oz), room = this.radius + other.radius + 0.7;
        if (gap > 1e-4 && gap < room) {
          this.position.x += (ox / gap) * (room - gap) * 0.5;
          this.position.z += (oz / gap) * (room - gap) * 0.5;
        }
      }
      world.resolveCollision(this.position, this.radius);
      // with his back to a wall he holds his ground, and the hero has to stop
      toHero.subVectors(player.position, this.position).setY(0);
      const gap = toHero.length(), inside = minGap - gap;
      if (inside > 0.02 && gap > 1e-4 && near) world.move(player.position, (toHero.x / gap) * inside, (toHero.z / gap) * inside, player.radius);
    }

    this.flash = Math.max(0, this.flash - dt * 6);
    const glow = this.flash * this.shine, blue = this.frozen ? 0.5 : 0, [r, g, b] = this.glow;
    for (const m of this.materials) m.emissive.setRGB(glow + blue * 0.1 + r, glow + blue * 0.5 + g, glow + blue + b);
    if (this.type.shade && this.root.visible && this.state !== 'dead' && dist < 40 && (this.smoke -= dt) < 0) {
      this.smoke = 0.12;
      game.fx.particles.emit('smoke_01', { at: this.chest, radius: this.radius * 0.8, up: [0.4, 1.2], life: [0.6, 1.1], size: [0.6 * (this.type.size ?? 1), 1.6 * (this.type.size ?? 1)], color: 0x2a1244, alpha: 0.45, additive: false, spin: [-1, 1] });
      game.fx.particles.emit('star_04', { at: this.chest, radius: this.radius, up: [0.3, 1], life: [0.4, 0.8], size: [0.25, 0], color: 0xb36bff });
    }
    if (this.gate && !this.gate() && this.state !== 'dormant' && this.state !== 'dead') this.vanish();
    this.hpFill.style.width = `${(this.hp / this.type.hp) * 100}%`;
    this.tag.style.opacity = this.root.visible && this.state !== 'dead' && dist < 30 ? '1' : '0';
    if (this.root.visible) this.anim.update(own);
  }

  think(dt, dist, game) {
    const { player, enemies, fx, hud } = game;
    const { shoot, keep } = this.type;
    const homeDist = Math.hypot(this.position.x - this.home.x, this.position.z - this.home.z);
    const toward = Math.atan2(toHero.x, toHero.z);
    const notice = shoot ? SIGHT_RANGE : AGGRO_RANGE;

    switch (this.state) {
      case 'dormant':
        if (this.summoned || !player.alive || dist > (this.wakeRange ?? WAKE_RANGE) || (this.gate && !this.gate())) break;
        this.rise(fx);
        if (!introduced.has(this.name)) hud.toast(`${this.name} bangkit!`, 'danger'); // only the first of each kind
        introduced.add(this.name);
        break;
      case 'spawn':
        if (this.anim.done) this.setState(this.summoned ? 'chase' : 'idle');
        break;
      case 'idle':
        if (player.alive && dist < notice) this.setState('taunt');
        else if (this.foe) this.besiege(dt, fx);
        else this.turnTo(this.homeFacing, dt);
        break;
      case 'taunt':
        this.turnTo(toward, dt);
        if (this.anim.done) this.setState('chase');
        break;
      case 'chase': {
        if (!player.alive || (homeDist > LEASH_RANGE && !this.summoned)) {
          this.setState('return');
          break;
        }
        this.turnTo(toward, dt);
        const run = () => {
          this.anim.play('chase', 0.2);
          this.move = { speed: this.type.speed * METER, angle: toward };
        };
        if (shoot) {
          // take turns, so the hero never faces several shots at once
          const ready = this.cooldown <= 0 && !enemies.some((e) => e.state === 'aim');
          if (dist > keep[1] || (ready && !this.canSee(dist, game))) run();
          else if (ready) this.setState('aim');
          else if (dist < keep[0] && this.cooldown > 0.3) {
            this.anim.play('back', 0.2);
            this.move = { speed: this.type.speed * METER * 0.6, angle: toward + Math.PI };
          } else this.anim.play('idle', 0.2);
        } else if (dist <= ATTACK_RANGE + player.radius) {
          if (this.cooldown <= 0 && !enemies.some((e) => e.state === 'attack')) this.setState('attack');
          else this.anim.play('idle', 0.2);
        } else run();
        break;
      }
      case 'attack': {
        const p = this.anim.progress;
        if (p < 0.4) this.turnTo(toward, dt); // commits to the swing after the wind-up
        this.warnAt(p, WARN_AT, fx);
        if (!this.struck && p >= HIT_AT) {
          this.struck = true;
          const inArc = Math.abs(wrapAngle(toward - this.root.rotation.y)) < HIT_ARC;
          if (dist < HIT_RANGE + player.radius && inArc) player.receiveHit({ damage: rand(this.type.damage), from: this.position, fx });
        }
        if (this.anim.done) {
          this.cooldown = ATTACK_COOLDOWN;
          this.setState('chase');
        }
        break;
      }
      case 'aim':
        this.turnTo(toward, dt);
        this.warnAt(this.anim.progress, 0.55, fx);
        if (this.anim.done) this.setState('loose');
        break;
      case 'loose':
        if (!this.struck && this.anim.progress >= this.type.at) {
          this.struck = true;
          const from = this.chest.add(tmp.set(Math.sin(this.root.rotation.y), 0.25, Math.cos(this.root.rotation.y)));
          game.projectiles.fire(shoot, from, { player, damage: rand(this.type.damage) });
        }
        if (this.anim.done) {
          this.cooldown = this.type.pause + Math.random() * 0.8;
          this.setState('chase');
        }
        break;
      case 'hit':
        if (this.anim.done) this.setState(player.alive ? 'chase' : 'return');
        break;
      case 'return':
        this.hp = Math.min(this.type.hp, this.hp + dt * 40);
        if (player.alive && dist < notice * 0.6 && homeDist < LEASH_RANGE * 0.7) this.setState('chase');
        else if (homeDist < 0.6) this.setState('idle');
        else {
          const angle = Math.atan2(this.home.x - this.position.x, this.home.z - this.position.z);
          this.turnTo(angle, dt);
          this.move = { speed: RETURN_SPEED, angle };
        }
        break;
      case 'dead':
        // lie still, then sink into the ground and come back later
        if (this.timer > 1.8) this.position.y -= dt * 0.7;
        if (this.timer > (this.summoned ? 4 : RESPAWN_DELAY)) this.vanish();
        break;
    }
  }

  // Swings at its gate guard now and then. Only for show: nobody gets hurt.
  besiege(dt, fx) {
    this.turnTo(this.homeFacing, dt);
    if (this.anim.state === 'attack') {
      if (!this.struck && this.anim.progress >= HIT_AT) {
        this.struck = true;
        const { x, z } = this.foe, gap = Math.hypot(x - this.position.x, z - this.position.z) || 1;
        fx.impactSparks(tmp.set(x - ((x - this.position.x) / gap) * 0.7, 1.3, z - ((z - this.position.z) / gap) * 0.7), 0.5, 0xb36bff);
      }
      if (this.anim.done) this.anim.play('idle', 0.25);
      return;
    }
    if ((this.spar -= dt) > 0) return;
    this.spar = 1.8 + Math.random() * 2;
    this.struck = false;
    this.anim.play('attack', 0.15);
  }

  canSee(dist, { world }) {
    return world.clearDistance(this.chest, tmp.copy(toHero).divideScalar(dist || 1), dist) >= dist - 0.5;
  }

  warnAt(progress, at, fx) {
    if (this.warned || progress < at) return;
    this.warned = true;
    fx.warn(this.weaponTip());
  }

  setState(state) {
    this.state = state;
    this.timer = 0;
    if (state !== 'loose') this.warned = false;
    this.struck = false;
    const clip = { idle: 'idle', taunt: 'taunt', chase: 'chase', attack: 'attack', aim: this.type.wind, loose: this.type.loose, return: 'walk' }[state];
    if (clip) this.anim.play(clip, 0.15);
  }

  turnTo(angle, dt, rate = TURN_RATE) {
    const r = this.root.rotation;
    r.y += wrapAngle(angle - r.y) * (1 - Math.exp(-dt * rate));
  }

  farewell(fx) {
    fx.deathSoul(this.position);
  }

  weaponTip() {
    const slot = this.root.getObjectByName(this.type.hold?.left ? 'handslotl' : 'handslotr');
    const at = slot ? slot.getWorldPosition(new THREE.Vector3()) : this.chest;
    at.y += 0.5;
    return at;
  }

  // Returns false if the blow didn't count (already dead, still rising…).
  //   quiet: it doesn't flinch · tone: colours the number (fire, ice, wind)
  takeHit({ damage, from, knockback = 3, heavy = false, critical = false, quiet = false, tone = '', fx }) {
    if (!this.alive) return false;
    this.hp = Math.max(0, this.hp - damage);
    this.flash = 1;
    const big = heavy || critical;
    fx.number(this.chest.setY(this.position.y + 2.6), critical ? `${damage}!` : String(damage), big ? 'big' : 'hit', tone);
    tmp.subVectors(this.position, from).setY(0).normalize();
    if (knockback) this.push.copy(tmp).multiplyScalar(knockback);
    if (this.hp === 0) {
      this.state = 'dead';
      this.cold = 0;
      this.timer = 0;
      this.anim.play('death', 0.1);
      this.farewell(fx);
      this.onDeath?.(this);
      return true;
    }
    // Light hits don't interrupt a swing that is already falling; heavy ones do.
    if (!quiet && (this.state !== 'attack' || big || this.anim.progress < 0.4)) {
      this.state = 'hit';
      this.timer = 0;
      this.anim.play(big ? 'hitBig' : 'hit', 0.05);
    }
    return true;
  }
}
