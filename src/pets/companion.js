import * as THREE from 'three';
import { sprite } from '../vfx/textures.js';
import { makeItem } from '../items.js';
import { wrapAngle } from '../enemy.js';
import { Creature } from './creature.js';
import { PETS, MAX_PET, petPower, eggOf } from './kinds.js';
import { SKILLS } from './skills.js';

// The pet at the hero's side. It trots along, and as soon as the hero strikes somebody it joins in:
// plain attacks, and its own skill whenever that is ready.
const SIDE = [2, 0.2];       // its place: at the hero's side, where it doesn't hide him
const NEST = [-1.8, -0.5];   // where an egg hatches
const LOOSE = 0.9;           // how far it may be from there before it follows
const ROOM = 1.5;            // how far it keeps from him when it walks past
const LOST = 15;             // farther away than this it appears next to the hero
const BOND = 19;             // it doesn't fight anyone farther from the hero
const REST = { attack: [1.4, 2], skill: [2, 2] }; // seconds until it does something again
const HUNTS = ['chase', 'attack', 'aim', 'loose', 'hit']; // states of an enemy that is after the hero
const ACTS = ['attack', 'skill', 'spawn', 'happy'];
const HATCH = 1.45;          // seconds an egg takes
const between = ([a, b]) => a + Math.random() * (b - a);
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const want = new THREE.Vector3();

export class Companion {
  constructor(scene) {
    this.scene = scene;
    this.body = null;   // a Creature, or nothing when the hero walks alone
    this.target = null; // the enemy it goes for
    this.ready = 0;     // seconds until its skill can be used…
    this.wait = 0;      // …and until it does anything again
  }

  get id() {
    return this.body?.id ?? '';
  }

  get root() {
    return this.body.root;
  }

  get position() {
    return this.body.root.position;
  }

  get mouth() {
    return this.body.mouth;
  }

  // Becomes the pet the hero has chosen, if any.
  wear(game) {
    const { pet } = game.player.hero;
    if (this.id === pet) return;
    if (this.body) {
      this.puff(game.fx);
      this.body.dispose();
      this.body = null;
    }
    this.target = null;
    this.ready = 2;
    if (!pet) return;
    this.body = new Creature(pet);
    this.root.scale.setScalar(0.52 + PETS[pet].size * 0.2); // big animals stay young ones
    this.scene.add(this.root);
    this.appear(game);
  }

  // Comes out of thin air next to the hero.
  appear({ player, world, fx }) {
    this.position.copy(this.seat(player));
    world.resolveCollision(this.position, 0.35);
    this.root.rotation.y = player.facing;
    this.body.play('spawn');
    this.body.update(0);
    this.puff(fx);
  }

  puff(fx) {
    const { color, spots } = PETS[this.id], at = this.position.clone().setY(0.9);
    fx.particles.emit('smoke_01', { at, radius: 0.3, speed: [0.8, 2], drag: 2, life: [0.5, 0.8], size: [0.8, 1.9], color: 0xffffff, alpha: 0.45, additive: false, spin: [-1, 1], count: 6 });
    fx.particles.emit('star_04', { at, radius: 0.3, speed: [1.5, 3.5], up: [0.5, 2], life: [0.4, 0.8], size: [0.4, 0], color: [color, spots], count: 10 });
  }

  // Where it wants to be when nothing happens.
  seat({ position: { x, z }, facing }, [side, ahead] = SIDE) {
    const sin = Math.sin(facing), cos = Math.cos(facing);
    return want.set(x - cos * side + sin * ahead, 0, z + sin * side + cos * ahead);
  }

  // The hero struck this enemy: go for it.
  sic(enemy) {
    if (this.body && enemy.alive) this.target = enemy;
  }

  hit(enemy, range, options) {
    if (!this.body) return; // taken off while its fireball was still flying
    const { player: { hero }, fx } = this.game;
    enemy.takeHit({ damage: Math.round(between(range) * hero.power * petPower(hero.pets[this.id])), from: this.position, quiet: true, knockback: 1.5, fx, ...options });
  }

  // Everyone its skills reach; animals that mind their own business are left alone.
  near(at, radius) {
    return this.game.enemies.filter((e) => e.alive && !(e.type.pet && e.state === 'idle') && flat(e.position, at) < radius + e.radius);
  }

  update(dt, game, fighting) {
    if (!this.body || dt === 0) return;
    this.game = game;
    const { player, enemies, world } = game, { body, position: at } = this;
    const shown = player.mesh.visible || player.action === 'roll', back = shown && !this.root.visible;
    this.root.visible = shown;
    if (back || flat(player.position, at) > LOST) return this.appear(game);
    this.ready = Math.max(0, this.ready - dt);
    this.wait = Math.max(0, this.wait - dt);

    const reachable = (e) => e.alive && flat(e.position, player.position) < BOND;
    if (!fighting || !player.alive) this.target = null;
    else if (this.target && !reachable(this.target)) {
      // on to whoever else is after the hero
      this.target = enemies.filter((e) => HUNTS.includes(e.state) && reachable(e)).sort((a, b) => flat(a.position, at) - flat(b.position, at))[0] ?? null;
    }
    const { target } = this, way = SKILLS[this.id], acting = ACTS.includes(body.state) && !body.done;
    const { speed, angle } = target ? this.fight(target, way, acting) : acting ? { speed: 0, angle: player.facing } : this.follow(player);

    if (speed) world.move(at, Math.sin(angle) * speed * dt, Math.cos(angle) * speed * dt, 0.35);
    this.root.rotation.y += wrapAngle(angle - this.root.rotation.y) * (1 - Math.exp(-dt * 10));
    if (!ACTS.includes(body.state) || body.done) body.play(speed > 7 ? 'chase' : speed > 0.6 ? 'walk' : 'idle');
    const skill = body.state === 'skill';
    if (target && !this.struck && (skill || body.state === 'attack') && body.progress >= (skill ? way.at : 0.5)) {
      this.struck = true;
      if (target.alive) (skill ? way.skill : way.blow)(this, target, game);
    }
    body.update(dt);
  }

  fight(target, { reach, at, leap }, acting) {
    const { body } = this, dx = target.position.x - this.position.x, dz = target.position.z - this.position.z;
    const gap = Math.hypot(dx, dz) - target.radius, angle = Math.atan2(dx, dz);
    let speed = 0;
    if (acting) {
      // a leap carries it to its target
      const left = (at - body.progress) * body.duration;
      if (leap && body.state === 'skill' && body.progress > 0.15 && left > 0 && gap > 0.6) speed = Math.min(16, gap / Math.max(0.1, left));
    } else if (this.wait === 0 && this.ready === 0 && gap < Math.max(reach, 7)) this.act('skill');
    else if (gap > reach) speed = Math.min(15, 6 + gap * 2);
    else if (this.wait === 0) this.act('attack');
    return { speed, angle };
  }

  follow(player) {
    const { x, z } = this.seat(player), at = this.position, dx = x - at.x, dz = z - at.z, off = Math.hypot(dx, dz);
    this.late = off > (this.late ? 0.25 : LOOSE);
    if (!this.late) return { speed: 0, angle: player.facing };
    // around the hero, not through him
    const hx = player.position.x - at.x, hz = player.position.z - at.z;
    const ahead = (dx * hx + dz * hz) / off, beside = (dx * hz - dz * hx) / off;
    const detour = ahead > 0 && ahead < off && Math.abs(beside) < ROOM ? Math.atan2(ROOM - Math.abs(beside), ahead) : 0;
    return { speed: Math.min(off * 4.5, 15), angle: Math.atan2(dx, dz) + (beside < 0 ? -detour : detour) };
  }

  act(move) {
    this.struck = false;
    this.body.play(move);
    this.wait = between(REST[move]);
    if (move !== 'skill') return;
    const { name, rest } = PETS[this.id].skill;
    this.ready = rest;
    this.game.fx.number(this.position.clone().setY(2.6), `${name}!`, 'pet');
  }

  // An egg from the bag hatches at the hero's free side. The animal comes along at once; one he
  // already has grows stronger instead. done() is called when it is out.
  hatch(id, game, done) {
    const { player, fx } = game, { hero } = player;
    const egg = makeItem(eggOf(id)), { color, spots } = PETS[id], glow = [color, spots, 0xffffff];
    const at = this.seat(player, NEST).clone();
    hero.add(eggOf(id), -1);
    egg.position.copy(at);
    egg.scale.setScalar(0.01);
    let age = 0;
    fx.ground(sprite('magic_02'), at, { size: [0.5, 4.6], life: 2, spin: 1.4, grow: 'back', growTime: 0.4, hold: 0.8, color });
    fx.repeat(HATCH, 0.05, () => fx.particles.emit('star_04', { at, radius: 1.3, flat: true, up: [1.4, 3.4], life: [0.5, 1], size: [0.4, 0], color: glow }));
    fx.add({
      mesh: egg,
      update(dt) {
        age += dt;
        const wild = Math.min(1, age / HATCH);
        egg.scale.setScalar(Math.min(1, age * 4) * (1.2 + wild * wild * 0.3));
        egg.rotation.z = Math.sin(age * (9 + wild * 26)) * 0.3 * wild;
        egg.position.y = Math.abs(Math.sin(age * (4 + wild * 9))) * 0.25 * wild;
        return age < HATCH;
      },
    });
    fx.after(HATCH, () => {
      const middle = at.clone().setY(0.8);
      fx.particles.emit('shard', { at: middle, radius: 0.4, speed: [3, 6], up: [2, 5], gravity: 15, life: [0.5, 0.9], size: [0.4, 0.2], color: glow, additive: false, spin: [-8, 8], count: 20 });
      fx.ground(sprite('circle_03'), at, { size: [0.5, 7], life: 0.6, growTime: 0.5, hold: 0.2, color });
      fx.pillar(at, { radius: 0.9, height: 8, life: 0.8, color });
      fx.flash(middle, color, 26, 6);
      hero.pets[id] = Math.min(MAX_PET, (hero.pets[id] ?? 0) + 1);
      hero.pet = id;
      if (this.id !== id) {
        this.wear(game);
        this.position.copy(at);
      }
      this.body.play('happy');
      player.refresh();
      game.quests.hatched();
      done();
    });
  }
}
