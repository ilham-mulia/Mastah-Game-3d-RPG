import * as THREE from 'three';
import { createCharacter, Animator } from './characters/kaykit.js';
import { KEYS } from './input.js';
import { METER } from './units.js';
import { CRITICAL } from './hero.js';
import { HEROES } from './heroes/index.js';
import { ITEMS } from './items.js';
import { Wardrobe } from './look.js';
import { WeaponTrail } from './vfx/trail.js';
import { WeaponAura } from './vfx/weaponAura.js';
import { ShieldDome } from './vfx/shield.js';
import { sprite } from './vfx/textures.js';
import { craftedMaterial, hoe } from './world/props.js';

// Numbers from the PRD (combat sections), in metres.
const WALK_SPEED = 4 * METER;
const RUN_SPEED = 6.5 * METER;
const GRAVITY = 18 * METER;
const JUMP_VELOCITY = 6.6 * METER;   // peak height v²/2g ≈ 1.2 m
const ROLL_DISTANCE = 3 * METER;
const ATTACK_MOVE = 0.25;            // movement multiplier while slashing
const BACK_MOVE = 0.7;               // walking backwards
const COMBO_GRACE = 0.5;             // seconds after a slash in which the next press still continues the combo
const TURN_RATE = 14;
const RADIUS = 0.35 * METER;
const BLOCK_ARC = 1.75;              // blocks hits coming from within ±100° of facing
const AIM_ARC = 0.6;                 // how far beside the camera's direction a shot still finds an enemy
const RESPAWN_DELAY = 2.8;
const MP_REGEN = 0.02;               // share of the MP per second: one cheap skill every 10 s without potions
const DIG_AT = 0.36;                 // progress of the swing when the hoe hits the ground

// KayKit clip names for each state. Every character adds attacks of its own and may replace
// some of these; those are kept as 'archer.slash1' and so on.
const STATES = {
  idle: { clip: 'Idle_A' },
  walk: { clip: 'Walking_A', speed: 1.15 },
  run: { clip: 'Running_A', speed: 1.1 },
  jumpStart: { clip: 'Jump_Start', loop: false, speed: 1.6 },
  jumpAir: { clip: 'Jump_Idle' },
  jumpLand: { clip: 'Jump_Land', loop: false, speed: 1.6 },
  roll: { clip: 'Dodge_Forward', loop: false, speed: 0.85 }, // ≈0.5 s, so the dodge reads on screen
  back: { clip: 'Walking_Backwards', speed: 1.1 },
  rollBack: { clip: 'Dodge_Backward', loop: false, speed: 0.85 },
  rollLeft: { clip: 'Dodge_Left', loop: false, speed: 0.85 },
  rollRight: { clip: 'Dodge_Right', loop: false, speed: 0.85 },
  pick: { clip: 'PickUp', loop: false, speed: 1.5 },
  dig: { clip: 'Chopping', loop: false, speed: 1.35 },
  cheer: { clip: 'Cheering', loop: false, speed: 1.1 },
  raise: { clip: 'Ranged_Magic_Raise', loop: false, speed: 1.05 },
  block: { clip: 'Melee_Blocking' },
  blockHit: { clip: 'Melee_Block_Hit', loop: false, speed: 1.6 },
  hit: { clip: 'Hit_A', loop: false, speed: 1.2 },
  death: { clip: 'Death_A', loop: false, speed: 0.9 },
  spawn: { clip: 'Spawn_Ground', loop: false, speed: 0.9 },
};
for (const { id, states } of Object.values(HEROES)) {
  for (const [state, def] of Object.entries(states)) STATES[`${id}.${state}`] = def;
}

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const rand = (a, b) => Math.round(a + Math.random() * (b - a));
const tmp = new THREE.Vector3();

export class Player {
  static async create(scene, hero) {
    const { root, clips } = await createCharacter('characters/Knight.glb');
    const player = new Player(scene, root, clips, hero);
    player.wardrobe = await Wardrobe.create(root);
    await player.become();
    return player;
  }

  constructor(scene, root, clips, hero) {
    this.hero = hero; // level, points, bag and looks: what stays between visits
    this.mesh = root;
    this.anim = new Animator(root, clips, STATES);
    this.play('idle', 0);
    this.radius = RADIUS;
    this.facing = Math.PI;    // start looking away from the camera
    this.facingTarget = Math.PI;
    this.vy = 0;
    this.grounded = true;
    this.spawnPoint = new THREE.Vector3(0, 0, 12);
    this.push = new THREE.Vector3(); // knockback velocity
    this.rollX = 0;
    this.rollZ = 0;
    this.skyTime = 0;                // how long the sky stays dark for the ultimate

    // Hidden until appear() or the spawn effect brings the hero in.
    this.action = 'spawn';
    root.visible = false;

    this.trail = new WeaponTrail(scene);
    this.aura = new WeaponAura();
    this.shield = new ShieldDome(root);
    this.hoe = new THREE.Mesh(hoe(), craftedMaterial.clone());
    this.hoe.castShadow = true;
    root.getObjectByName('handslotr').add(this.hoe);
  }

  // Archer, mage or warrior: see heroes/.
  get kind() {
    return this.hero.kind;
  }

  // Turns into the character the hero has become.
  async become() {
    if (this.action !== 'spawn') this.action = null;
    this.cooldowns = { stab: 0, slam: 0, ultimate: 0 };
    this.slashQueued = 0;
    this.combo = 0;                  // which attack of the combo is (or was last) running
    this.comboTime = 0;              // time left to continue it
    this.target = null;              // the enemy a shot goes to
    this.hp = this.maxHp;
    this.mp = this.maxMp;
    this.shield.wear(this.kind.shield);
    await this.dress();
  }

  // Puts on the clothes and weapons the player chose.
  async dress() {
    const turn = (this.dressing = {}); // when choices follow quickly, only the last one counts
    const { kind } = this;
    const { weapon, guard, hidden } = await this.wardrobe.wear(this.hero.look, kind, () => turn === this.dressing);
    if (turn !== this.dressing) return;
    this.weapon = weapon;
    this.guard = guard;
    this.headParts = [...hidden, this.hoe.material];
    this.hideHead(!!this.ownEyes);
    this.trail.clear();
    this.trail.follow(weapon);
    this.aura.attach(weapon, this.trail.baseLocal, this.trail.tipLocal);
    this.onDress?.(); // the hands in the first-person view
    this.refresh();
  }

  get maxHp() {
    return this.hero.stat('hp');
  }

  get maxMp() {
    return this.hero.stat('mp');
  }

  // Call after points, weapon level or aura changed.
  refresh() {
    const { pace } = this.hero;
    for (const state of ['walk', 'run', 'slash1', 'slash2', 'slash3']) {
      const name = this.stateOf(state);
      this.anim.actions[name].timeScale = (STATES[name].speed ?? 1) * pace;
    }
    this.aura.set(this.hero);
    this.hp = Math.min(this.hp, this.maxHp);
    this.mp = Math.min(this.mp, this.maxMp);
  }

  // Unseen parts still cast their shadow.
  hideHead(hidden) {
    this.ownEyes = hidden;
    for (const m of this.headParts) m.colorWrite = m.depthWrite = !hidden;
  }

  // The character's own version of a movement, or the common one.
  stateOf(state) {
    const own = `${this.kind.id}.${state}`;
    return own in STATES ? own : state;
  }

  play(state, fade) {
    this.pose = state;
    this.anim.play(this.stateOf(state), fade);
  }

  get position() {
    return this.mesh.position;
  }

  get forward() {
    return new THREE.Vector3(Math.sin(this.facing), 0, Math.cos(this.facing));
  }

  get alive() {
    return this.action !== 'dead' && this.action !== 'spawn';
  }

  get blocking() {
    return this.action === 'block' || this.action === 'blockHit';
  }

  // The move being carried out: timings of the current attack, or undefined.
  get move() {
    return this.action === 'slash' ? this.kind.combo[this.combo] : this.kind.skills[this.action];
  }

  // May the player turn the hero right now? (Skills and rolls commit to a direction.)
  get canTurn() {
    return !this.action || (this.action === 'slash' && !this.target) || this.blocking;
  }

  get chest() {
    return new THREE.Vector3(this.position.x, this.position.y + 1.3, this.position.z);
  }

  // Simply there, as on the title screen.
  appear() {
    this.action = null;
    this.mesh.visible = true;
  }

  // Each character enters the world in their own way and calls rise() on the way.
  beginSpawn(fx) {
    this.action = 'spawn';
    this.mesh.visible = false;
    this.hp = this.maxHp;
    this.mp = this.maxMp;
    this.play('idle', 0);
    this.kind.emerge(fx, this);
  }

  rise() {
    this.mesh.visible = true;
    this.play('spawn', 0);
  }

  // `cameraYaw` makes "forward" on the keyboard mean "away from the camera".
  update(dt, input, cameraYaw, game) {
    const { world, fx, hud } = game;
    const { steer, live } = game.controls;
    if (live) {
      if (this.alive) this.mp = Math.min(this.maxMp, this.mp + this.maxMp * MP_REGEN * dt);
      for (const k in this.cooldowns) this.cooldowns[k] = Math.max(0, this.cooldowns[k] - dt);
    }
    this.skyTime = Math.max(0, this.skyTime - dt);

    // In some views the hero always faces where the camera looks: down walks backwards, and the
    // side arrows turn the camera. Only rolls still go sideways.
    const arrows = input.moveAxis();
    const sin = Math.sin(cameraYaw), cos = Math.cos(cameraYaw);
    const toWorld = (x, y) => [x * cos - y * sin, -x * sin - y * cos];
    const [dx, dz] = steer ? toWorld(0, Math.sign(arrows.y)) : toWorld(arrows.x, arrows.y);
    const moving = dx !== 0 || dz !== 0;
    const aim = steer ? cameraYaw + Math.PI : Math.atan2(dx, dz); // where the hero looks when moving
    const back = steer && arrows.y < 0;
    if (steer && this.canTurn) this.facingTarget = aim;
    const running = input.down(...KEYS.run);
    // Right mouse blocks while the mouse is captured; without capture it turns the camera.
    const blockHeld = input.down(...KEYS.block) || (input.locked && input.down('Mouse2'));

    if (this.action === 'dead') {
      this.deadTime += dt;
      if (this.deadTime > RESPAWN_DELAY) {
        this.position.copy(this.spawnPoint);
        this.beginSpawn(fx);
      }
      this.finishFrame(dt, false);
      return;
    }
    if (this.action === 'spawn') {
      if (this.mesh.visible && this.pose === 'spawn' && this.anim.done) this.action = null;
      this.finishFrame(dt, false);
      return;
    }

    // --- start a new action -------------------------------------------------------------
    const skill = this.move;
    const attack = input.pressed(...KEYS.slash);
    this.comboTime = Math.max(0, this.comboTime - dt);
    const free = !this.action && this.grounded;
    // Once a blow has landed, the rest of the swing can be cancelled into another move.
    const cancellable = skill && !skill.next && this.anim.progress >= skill.hits.at(-1) + 0.08;
    const before = this.action;
    const cast = (name) => {
      if (!input.pressed(...KEYS[name])) return false;
      if (this.cooldowns[name] > 0) {
        if (name === 'ultimate') hud.toast(`${this.kind.moves.ultimate.name} siap dalam ${Math.ceil(this.cooldowns.ultimate)} detik`, 'mana');
        return false;
      }
      if (this.mp >= this.kind.skills[name].cost) return true;
      hud.lowMana(name);
      return false;
    };
    const start = (name) => this.startSkill(name, moving ? aim : null, game);
    if (free || cancellable) {
      if (free && attack) this.startSlash(this.comboTime > 0 ? this.combo + 1 : 0, start);
      else if (cast('stab')) start('stab');
      else if (cast('slam')) start('slam');
      else if (cast('ultimate')) start('ultimate');
      else if (input.pressed(...KEYS.roll)) {
        const way = !steer ? '' : back ? 'Back' : arrows.y > 0 || !arrows.x ? '' : arrows.x < 0 ? 'Left' : 'Right';
        this.startRoll(arrows.x || arrows.y ? toWorld(arrows.x, arrows.y) : null, way, fx);
      } else if (free && blockHeld) this.startBlock();
      else if (free && input.pressed(...KEYS.jump)) {
        this.vy = JUMP_VELOCITY;
        this.grounded = false;
        this.play('jumpStart', 0.08);
      }
    }

    // --- carry on with the current action -----------------------------------------------
    let speed = 0, mx = dx, mz = dz;
    let trailOn = false;
    const current = this.move;
    if (current) {
      const p = this.anim.progress;
      const { trail, lunge } = current;
      trailOn = !!trail && p >= trail[0] && p <= trail[1];
      if (p >= current.hits[this.blows]) {
        this.blows++;
        this.kind.strike(this.action, this, game);
      }
      if (lunge && p >= lunge[0] && p <= lunge[1]) {
        const [a, b, distance] = lunge;
        speed = distance / ((b - a) * this.anim.duration);
        mx = Math.sin(this.facing);
        mz = Math.cos(this.facing);
      } else if (this.action === 'slash' && moving) {
        speed = WALK_SPEED * (this.kind.strafe ?? ATTACK_MOVE) * this.hero.pace;
      }
      if (this.action === 'slash') {
        // Every press during a slash queues one more, so three quick taps give the whole combo.
        // (The press that started this slash doesn't count.)
        const last = this.kind.combo.length - 1;
        if (attack && before === 'slash') this.slashQueued = Math.min(this.slashQueued + 1, last - this.combo);
        if (this.slashQueued && p >= current.chainAt) {
          const queued = this.slashQueued - 1;
          this.startSlash(this.combo + 1, start);
          this.slashQueued = queued;
        } else if (this.anim.done || p >= current.endAt) {
          this.action = null;
          this.comboTime = this.combo < last ? COMBO_GRACE : 0;
        }
      } else if (this.anim.done) {
        this.action = null;
        if (current.next) this.startSkill(current.next, null, game);
      }
    } else if (this.action === 'dig') {
      if (moving || attack) this.action = null;
      else if (!this.struck && this.anim.progress >= DIG_AT) {
        this.struck = true;
        this.digMore = game.mining.strike(this.digging, game);
      } else if (this.anim.done) {
        if (this.digMore) this.swingHoe();
        else this.action = null;
      }
    } else if (this.action === 'roll') {
      const { dash } = this.kind;
      mx = this.rollX;
      mz = this.rollZ;
      speed = (ROLL_DISTANCE * (dash?.reach ?? 1)) / this.anim.duration;
      dash?.trail(fx, this.chest);
      if (this.anim.done) {
        this.action = null;
        dash?.start(fx, this.chest);
      }
    } else if (this.action === 'block') {
      // The shield points where the camera looks.
      if (!steer) this.facingTarget = cameraYaw + Math.PI;
      if (!blockHeld) this.action = null;
    } else if (this.action === 'blockHit') {
      if (this.anim.done) {
        if (blockHeld) this.startBlock();
        else this.action = null;
      }
    } else if (this.action === 'hit' || this.action === 'pick' || this.action === 'cheer') {
      if (this.anim.done) this.action = null;
    } else if (moving) {
      speed = (back ? WALK_SPEED * BACK_MOVE : running ? RUN_SPEED : WALK_SPEED) * this.hero.pace;
      this.facingTarget = aim;
    }

    world.move(this.position, (mx * speed + this.push.x) * dt, (mz * speed + this.push.z) * dt, this.radius);
    this.push.multiplyScalar(Math.exp(-dt * 7));

    let landed = false;
    if (!this.grounded) {
      this.vy -= GRAVITY * dt;
      this.position.y += this.vy * dt;
      if (this.position.y <= 0) {
        this.position.y = 0;
        this.vy = 0;
        this.grounded = true;
        landed = true;
      }
    }

    this.facing += wrapAngle(this.facingTarget - this.facing) * (1 - Math.exp(-dt * TURN_RATE));
    this.mesh.rotation.y = this.facing;

    if (!this.action) this.pickLocomotion(moving && (back ? 'back' : running ? 'run' : 'walk'), landed);
    this.mesh.visible = !(this.action === 'roll' && this.kind.dash);
    this.finishFrame(dt, trailOn);
  }

  finishFrame(dt, trailOn) {
    this.anim.update(dt);
    this.hoe.visible = this.action === 'dig';
    this.weapon.visible = !this.hoe.visible;
    this.guard.visible = this.weapon.visible || this.kind.hold.shield.slot === 'chest';
    this.aura.update(dt, !this.ownEyes);
    this.mesh.updateMatrixWorld(true);
    this.trail.update(dt, trailOn);
    this.shield.update(dt, this.blocking);
  }

  // gait: 'walk', 'run', 'back', or false when standing.
  pickLocomotion(gait, landed) {
    if (!this.grounded) {
      if (this.pose !== 'jumpStart' || this.anim.done) this.play('jumpAir', 0.12);
    } else if (gait) {
      this.play(gait);
    } else if (landed) {
      this.play('jumpLand', 0.05);
    } else if (this.pose !== 'jumpLand' || this.anim.done) {
      this.play('idle', 0.2);
    }
  }

  startSlash(step, start) {
    this.combo = step;
    start('slash');
  }

  // Each attack may turn toward the direction being held. Archers and mages turn to an enemy.
  startSkill(name, aim, game) {
    const { kind } = this, skill = kind.skills[name];
    this.action = name;
    this.blows = 0; // how many of its hits have landed
    this.slashQueued = 0;
    this.target = kind.range ? this.findTarget(game, aim ?? this.facing) : null;
    if (this.target) aim = Math.atan2(this.target.position.x - this.position.x, this.target.position.z - this.position.z);
    if (aim !== null) {
      this.facingTarget = aim;
      if (name !== 'slash') this.facing = aim; // skills commit to a direction
    }
    if (skill.cooldown) this.cooldowns[name] = skill.cooldown;
    if (skill.sky) this.skyTime = skill.sky;
    this.mp -= skill.cost;
    if (skill.color) this.trail.color = skill.color;
    this.play(name === 'slash' ? `slash${this.combo + 1}` : name, 0.06);
    kind.begin(name, this, game);
    if (name === 'ultimate') game.fx.number(this.chest.setY(this.position.y + 3.2), `${kind.moves.ultimate.name}!`, 'combo');
  }

  // The nearest enemy in range; one in the direction the hero looks counts as closer.
  findTarget({ enemies, controls }, toward) {
    let best = null, least = Infinity;
    for (const e of enemies) {
      if (!e.alive) continue;
      const dx = e.position.x - this.position.x, dz = e.position.z - this.position.z, far = Math.hypot(dx, dz) - e.radius;
      const off = Math.abs(wrapAngle(Math.atan2(dx, dz) - toward));
      if (far > this.kind.range || (controls.steer && off > AIM_ARC)) continue;
      if (far * (1 + off) < least) [best, least] = [e, far * (1 + off)];
    }
    return best;
  }

  // Where a shot leaves the hero, `ahead` of the chest, and which way it flies.
  aim(ahead) {
    const from = this.chest;
    from.y += this.ownEyes ? 0.35 : 0.1;
    const dir = this.target?.alive ? this.target.chest.sub(from).normalize() : this.forward;
    return { from: from.addScaledVector(dir, ahead), dir };
  }

  // Hurts one enemy; now and then it is a critical hit. Returns whether it counted.
  hurt(enemy, [low, high], { fx, pet }, options) {
    const critical = Math.random() * 100 < this.hero.stat('luck');
    const damage = Math.round(rand(low, high) * this.hero.power * (critical ? CRITICAL : 1));
    pet.sic(enemy);
    return enemy.takeHit({ damage, critical, from: this.position, fx, ...options });
  }

  // Drinks or eats something from the bag.
  consume(item, { fx, hud }) {
    if (!this.alive) return;
    const { name, heal, color } = ITEMS[item];
    const [[kind, share]] = Object.entries(heal);
    const max = kind === 'hp' ? this.maxHp : this.maxMp;
    if (!this.hero.has(item)) return hud.toast(`${name} habis`);
    if (this[kind] >= max - 0.5) return hud.toast(`${kind.toUpperCase()} masih penuh`);
    const gain = Math.round(Math.min(max * share, max - this[kind]));
    this[kind] = Math.min(max, this[kind] + max * share);
    this.hero.add(item, -1);
    const head = this.chest.setY(this.position.y + 2.8);
    fx.number(head, `+${gain} ${kind.toUpperCase()}`, `heal-${kind}`);
    fx.ground(sprite('circle_03'), this.position, { size: [0.6, 4], life: 0.6, growTime: 0.5, hold: 0.2, color });
    fx.repeat(0.6, 0.05, () => fx.particles.emit('star_04', {
      at: this.position, radius: 1, flat: true, up: [2, 4], life: [0.5, 0.9], size: [0.45, 0.05], color: [color, 0xffffff], count: 2,
    }));
  }

  // Bends down for something on the ground.
  pickUp(at) {
    this.action = 'pick';
    this.facing = this.facingTarget = Math.atan2(at.x - this.position.x, at.z - this.position.z);
    this.play('pick', 0.1);
  }

  // Digs with the hoe until nothing is left, or until the player moves on.
  dig(spot) {
    this.digging = spot;
    this.facing = this.facingTarget = Math.atan2(spot.at.x - this.position.x, spot.at.z - this.position.z);
    this.swingHoe();
  }

  swingHoe() {
    this.action = 'dig';
    this.struck = false;
    this.play('dig', 0.08);
  }

  // A gesture outside of fights.
  cheer(clip = 'cheer') {
    this.action = 'cheer';
    this.play(clip, 0.15);
  }

  gainXp(amount, { fx, hud }) {
    const levels = this.hero.gainXp(amount);
    if (!levels) return;
    this.hp = this.maxHp;
    this.mp = this.maxMp;
    fx.levelUp(this.position);
    fx.number(this.chest.setY(this.position.y + 3.2), `Level ${this.hero.level}!`, 'combo');
    hud.toast(`Naik ke level ${this.hero.level}! Tekan C untuk membagi ${this.hero.points} poin`, 'gold');
  }

  startBlock() {
    this.action = 'block';
    this.play('block', 0.1);
  }

  // Rolls toward the held direction, or straight ahead when no key is held.
  // `way` ('Back', 'Left', 'Right') hops that way without turning.
  startRoll(direction, way, fx) {
    [this.rollX, this.rollZ] = direction ?? [Math.sin(this.facing), Math.cos(this.facing)];
    if (!way) this.facing = this.facingTarget = Math.atan2(this.rollX, this.rollZ); // a dodge snaps to its direction
    this.action = 'roll';
    this.play(`roll${way}`, 0.05);
    this.kind.dash?.start(fx, this.chest);
  }

  // Called by enemies. Returns 'blocked', 'dodged', 'hit' or 'ignored'.
  receiveHit({ damage, from, fx }) {
    if (!this.alive || this.move?.safe) return 'ignored';
    damage = Math.max(1, Math.round(damage * this.hero.toughness));
    const chest = this.chest;
    if (this.action === 'roll') {
      fx.number(chest.setY(chest.y + 1), 'Hindar!', 'miss');
      return 'dodged';
    }
    const toAttacker = Math.atan2(from.x - this.position.x, from.z - this.position.z);
    tmp.subVectors(this.position, from).setY(0).normalize();
    if (this.blocking && Math.abs(wrapAngle(toAttacker - this.facing)) < BLOCK_ARC) {
      const contact = chest.clone().addScaledVector(tmp, -0.9);
      this.shield.hit(contact);
      fx.blockSpark(contact, this.kind.shield.color);
      fx.number(chest.setY(chest.y + 1), 'Tertahan!', 'block');
      this.push.copy(tmp).multiplyScalar(3);
      this.action = 'blockHit';
      this.play('blockHit', 0.05);
      return 'blocked';
    }

    this.hp = Math.max(0, this.hp - damage);
    fx.number(chest.setY(chest.y + 1), `-${damage}`, 'hurt');
    fx.particles.emit('star_04', { at: this.chest, speed: [3, 6], life: [0.2, 0.4], size: [0.3, 0], color: 0xff6b5a, count: 10 });
    fx.shake(0.35);
    this.push.copy(tmp).multiplyScalar(5);
    this.trail.clear();
    if (this.hp === 0) {
      this.action = 'dead';
      this.deadTime = 0;
      this.play('death', 0.1);
    } else {
      this.action = 'hit';
      this.play('hit', 0.05);
    }
    return 'hit';
  }
}
