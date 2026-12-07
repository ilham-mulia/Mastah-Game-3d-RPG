import * as THREE from 'three';
import { Enemy, rand } from './enemy.js';
import { DragonBody } from './dragonBody.js';
import { burst, column } from './vfx/elements.js';
import { sprite, crackDecal } from './vfx/textures.js';
import { NEST } from './map.js';

// Kalaraksa, the shadow dragon who burned Arunika Lama. He sleeps on the highest island and fights
// in the air: he circles, breathes shadow fire, dives at the hero and lets dark stars fall. Below
// half his health he is faster and does all of it more often. Reaching him takes wings.
const SIZE = 4.6;
const TYPE = { id: 'kalaraksa', name: 'Naga Kalaraksa', title: 'Penguasa Arunika Lama', hp: 5200, damage: [24, 30], gold: [600, 800], xp: 900, shade: true };
const [NX, NZ, NR, TOP] = NEST;
const HOME = new THREE.Vector3(NX, TOP, NZ - 4);
const WAKE = 26;              // he wakes when the hero comes this close…
const LEASH = 75;             // …and goes back to sleep when the hero flees this far
const DARK = { deep: 0x2a0a52, main: 0xa04dff, hot: 0xf0dcff };
const tmp = new THREE.Vector3();
const to = new THREE.Vector3();

export class Dragon extends Enemy {
  constructor() {
    const body = new DragonBody(); // the Black Dragon model, see dragonBody.js
    super(body.root, body, TYPE, { x: HOME.x, z: HOME.z, facing: 0 });
    this.body = body;
    this.root.scale.setScalar(SIZE);
    this.radius = 3.2;
    this.label.removeFromParent(); // his health is at the top of the screen
    this.home.copy(HOME);
    this.position.copy(HOME);
    this.state = 'dormant';
    this.wait = 0;
    this.angle = 0;
    this.from = new THREE.Vector3();
    this.goal = new THREE.Vector3();
  }

  get chest() {
    return this.body?.center ?? new THREE.Vector3(this.position.x, this.position.y + SIZE * 0.9, this.position.z);
  }

  get alive() {
    return !['dormant', 'dead', 'sleep'].includes(this.state);
  }

  get fury() {
    return this.hp < this.type.hp * 0.5;
  }

  chill(seconds) { // too big to freeze, but the cold slows him a little
    this.cold = Math.min(seconds, 1);
    this.pace = 0.6;
  }

  // Sleeping on his island, as the story wants him: hidden until the old city is reached.
  sleep() {
    this.state = 'sleep';
    this.hp = this.type.hp;
    this.root.visible = true;
    this.position.copy(HOME);
    this.root.rotation.set(0, 0, 0);
    this.body.play('idle');
  }

  wake(fx) {
    this.state = 'circle';
    this.wait = 3;
    this.roar(fx);
  }

  roar(fx) {
    this.body.play('taunt');
    fx.shake(0.9);
    fx.flash(this.chest, 0xa04dff, 80, 2);
    fx.particles.emit('smoke_01', { at: this.chest, radius: 3, speed: [3, 8], life: [0.8, 1.4], size: [3, 7], color: 0x2a1244, alpha: 0.5, additive: false, count: 14, spin: [-1, 1] });
  }

  update(dt, game) {
    const { player, fx } = game;
    this.cold = Math.max(0, this.cold - dt);
    const own = this.cold > 0 ? dt * this.pace : dt;
    this.timer += own;
    this.flash = Math.max(0, this.flash - dt * 6);
    for (const m of this.materials) m.emissive.setRGB(this.flash * 0.6 + 0.07, this.flash * 0.6 + 0.01, this.flash * 0.6 + 0.15);
    if (this.root.visible) this.body.update(own);
    if (this.state === 'dormant') return;
    if (this.state === 'dead') {
      this.position.y = Math.max(0, this.position.y - dt * 1.5); // sinks slowly; the story shows the fall
      this.root.rotation.z = Math.min(0.5, this.timer * 0.2);
      if (this.timer > 9) this.root.visible = false;
      return;
    }
    const far = Math.hypot(player.position.x - NX, player.position.z - NZ);
    if (this.state === 'sleep') {
      this.root.rotation.y += dt * 0.05;
      this.position.y = TOP + Math.sin(this.timer) * 0.1;
      if (this.watch && player.alive && far < WAKE && player.position.y > TOP - 8) this.onWake?.();
      return;
    }
    if (!player.alive || far > LEASH) return this.settle();
    this.think(own, game);
    if ((this.smoke -= dt) < 0) {
      this.smoke = 0.08;
      fx.particles.emit('smoke_01', { at: this.chest, radius: 3, up: [0.5, 1.5], life: [0.6, 1.2], size: [2, 4], color: 0x2a1244, alpha: 0.35, additive: false, spin: [-1, 1] });
    }
  }

  // Back to his nest, healed.
  settle() {
    this.sleep();
    this.onLeave?.();
  }

  // Where around the nest he flies now.
  orbit(dt, height, speed = 0.45) {
    this.angle += dt * speed * (this.fury ? 1.4 : 1);
    return to.set(NX + Math.sin(this.angle) * NR * 1.25, TOP + height, NZ + Math.cos(this.angle) * NR * 1.25);
  }

  fly(dt, goal, speed) {
    tmp.subVectors(goal, this.position);
    const d = tmp.length();
    if (d > 0.01) this.position.addScaledVector(tmp, Math.min(1, (speed * dt) / d));
    if (tmp.x || tmp.z) this.turnTo(Math.atan2(tmp.x, tmp.z), dt, 3);
    return d;
  }

  face(at, dt) {
    this.turnTo(Math.atan2(at.x - this.position.x, at.z - this.position.z), dt, 5);
  }

  think(dt, game) {
    const { player, fx } = game, hero = player.position, fast = this.fury ? 1.35 : 1;
    this.wait -= dt;
    switch (this.state) {
      case 'circle':
        this.body.play('chase');
        this.fly(dt, this.orbit(dt, 13), 16 * fast);
        if (this.wait > 0) break;
        this.state = ['breath', 'dive', 'breath', 'rain'][Math.floor(Math.random() * 4)];
        this.timer = 0;
        this.shots = 0;
        if (this.state === 'dive') {
          this.goal.copy(hero);
          fx.danger(this.goal, 4.5, 1.3);
          this.from.copy(this.position);
        }
        break;
      case 'breath': { // hovers near and pours out shadow fire
        tmp.set(hero.x - this.position.x, 0, hero.z - this.position.z);
        const d = tmp.length();
        this.goal.copy(hero).addScaledVector(tmp.normalize(), d > 13 ? -11 : -d).setY(Math.max(TOP - 2, hero.y + 6));
        this.fly(dt, this.goal, 12 * fast);
        this.face(hero, dt);
        if (this.timer < 0.9) {
          this.body.play('aim');
          break;
        }
        this.body.play('attack');
        if (this.timer > 0.9 + this.shots * 0.16 && this.shots < (this.fury ? 9 : 6)) {
          this.shots++;
          game.projectiles.fire('dark', this.body.mouth, { player, damage: rand(this.type.damage) });
          fx.particles.emit('flame', { at: this.body.mouth, radius: 0.6, speed: [1, 3], life: [0.3, 0.6], size: [1.6, 0.2], color: [0xa04dff, 0xf0dcff], count: 4 });
        }
        if (this.timer > 2.6) this.rest();
        break;
      }
      case 'dive': { // a warning circle, then he swoops through it
        const t = Math.min(1, (this.timer - 0.5) / 0.9);
        if (t < 0) {
          this.body.play('aim');
          this.face(this.goal, dt);
          break;
        }
        this.body.play('dive');
        this.position.lerpVectors(this.from, this.goal, t * t);
        this.position.y += Math.sin(t * Math.PI) * 3;
        if (t >= 1 && !this.landed) {
          this.landed = true;
          this.blast(this.goal, 4.5, [30, 38], game);
        }
        if (this.timer > 2) {
          this.landed = false;
          this.rest();
        }
        break;
      }
      case 'rain': // rises and lets dark stars fall around the hero
        this.body.play('taunt');
        this.fly(dt, this.orbit(dt, 16, 0.2), 10);
        if (this.timer > 0.4 + this.shots * 0.38 && this.shots < (this.fury ? 9 : 6)) {
          this.shots++;
          const a = Math.random() * 6.283, r = this.shots % 2 ? 0 : 2 + Math.random() * 6;
          this.star(tmp.set(hero.x + Math.sin(a) * r, 0, hero.z + Math.cos(a) * r).clone(), game);
        }
        if (this.timer > 4.4) this.rest();
        break;
    }
  }

  rest() {
    this.state = 'circle';
    this.wait = (this.fury ? 1.4 : 2.4) + Math.random();
    this.timer = 0;
  }

  // The ground (or island) under a spot.
  floor(at) {
    return Math.hypot(at.x - NX, at.z - NZ) < NR && at.y > TOP - 2 ? TOP : 0;
  }

  star(spot, game) {
    const { fx } = game, ground = spot.clone().setY(this.floor(game.player.position)), sky = ground.clone().add(new THREE.Vector3(6, 26, -4));
    fx.danger(ground, 3, 1);
    let age = 0;
    fx.add({
      update: (dt) => {
        age += dt;
        const t = Math.min(1, age / 1);
        tmp.lerpVectors(sky, ground, t * t);
        fx.particles.emit('light_01', { at: tmp, size: [3, 1], life: 0.12, color: 0xa04dff });
        fx.particles.emit('smoke_02', { at: tmp, radius: 0.5, life: [0.4, 0.8], size: [1, 2.6], color: 0x2a1244, alpha: 0.4, additive: false });
        if (t >= 1) this.blast(ground, 3, [20, 26], game);
        return t < 1;
      },
    });
  }

  blast(at, radius, damage, { player, fx }) {
    burst(fx, tmp.copy(at).setY(at.y + 1).clone(), { size: radius * 0.6, colors: DARK });
    column(fx, 'fire', at.clone(), { bottom: radius * 0.35, top: 0.2, height: 4, life: 1.2, sway: 0.2, colors: DARK });
    fx.ground(crackDecal(), at, { size: [radius * 2.4, radius * 2.4], life: 4, additive: false, color: 0x12081e, opacity: 0.85, hold: 0.8 });
    fx.ground(sprite('circle_03'), at, { size: [0.5, radius * 3], life: 0.45, growTime: 0.45, hold: 0.15, color: 0xd9a8ff });
    fx.shake(0.6);
    const near = Math.hypot(player.position.x - at.x, player.position.z - at.z) < radius + player.radius && Math.abs(player.position.y - at.y) < 3;
    if (near) player.receiveHit({ damage: rand(damage), from: tmp.copy(at).setY(player.position.y), fx });
  }

  takeHit(blow) {
    if (!this.alive) return false;
    const before = this.fury, counted = super.takeHit({ ...blow, knockback: 0, quiet: true });
    if (!counted) return false;
    if (this.hp === 0) {
      this.body.play('hitBig'); // stays whole: the story shows him fall
      return true;
    }
    if (this.fury && !before) {
      this.roar(blow.fx);
      blow.fx.number(this.chest.setY(this.position.y + SIZE * 2), 'Kalaraksa murka!', 'combo');
    }
    return true;
  }

  vanish() {}
  farewell() {}
}
