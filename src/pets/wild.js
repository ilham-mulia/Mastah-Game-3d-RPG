import * as THREE from 'three';
import { Enemy, wrapAngle } from '../enemy.js';
import { sprite } from '../vfx/textures.js';
import { PLACES, LAVA, CAMPS, seeded, distToRoad, nearestWay } from '../map.js';
import { METER } from '../units.js';
import { Creature } from './creature.js';
import { PETS } from './kinds.js';

// An animal in the wild. It roams around its home and only fights back when it is hurt (dragons
// start it themselves). Beaten, it vanishes in a puff and leaves its egg.
const NEAR = 64;        // beyond this it isn't there at all
const ROAM = 8;         // how far it strolls from home
const NOTICE = 10;
const COMES_BACK = 30;  // seconds after it was beaten

export class Wild extends Enemy {
  constructor(id, spot) {
    const body = new Creature(id), { name, wild, size } = PETS[id];
    super(body.root, body, { id, name, pet: true, ...wild }, spot);
    this.root.scale.setScalar(size);
    this.radius = 0.45 * size;
    this.shine = 0.28;
    this.tall = size * (1.1 + body.fly);
    this.label.position.y = 2.1 + body.fly;
    this.tag.classList.add('wild');
    this.rest = Math.random() * 4;
    this.goal = this.home.clone();
  }

  get chest() {
    return new THREE.Vector3(this.position.x, this.position.y + this.tall * 0.75, this.position.z);
  }

  weaponTip() {
    return this.anim.mouth;
  }

  appear() {
    this.position.copy(this.home);
    this.root.rotation.y = Math.random() * 6.28;
    this.root.visible = true;
    this.hp = this.type.hp;
    this.cold = 0;
    this.state = 'spawn';
    this.anim.play('spawn');
  }

  think(dt, dist, game) {
    const { player } = game;
    if (this.state === 'dormant') {
      if (dist < NEAR) this.appear();
    } else if (this.state === 'idle') {
      if (dist > NEAR * 1.15) this.vanish();
      else if (this.type.fierce && player.alive && dist < NOTICE) this.setState('taunt');
      else this.stroll(dt, dist, game);
    } else if (this.state === 'dead') {
      if (this.timer > 1) this.root.visible = false;
      if (this.timer > COMES_BACK) this.vanish();
    } else super.think(dt, dist, game);
  }

  // Walks about, stops to look around, and looks at the hero when he is close.
  stroll(dt, dist, { player }) {
    const dx = this.goal.x - this.position.x, dz = this.goal.z - this.position.z;
    this.rest -= dt;
    if (this.rest > 0) {
      this.anim.play('idle');
      if (dist < 6) this.turnTo(Math.atan2(player.position.x - this.position.x, player.position.z - this.position.z), dt, 3);
    } else if (Math.hypot(dx, dz) < 0.6 || this.rest < -7) {
      this.rest = 1.5 + Math.random() * 4;
      const a = Math.random() * 6.28, far = Math.sqrt(Math.random()) * ROAM;
      this.goal.set(this.home.x + Math.sin(a) * far, 0, this.home.z + Math.cos(a) * far);
    } else {
      const angle = Math.atan2(dx, dz);
      this.anim.play('walk');
      this.turnTo(angle, dt, 4);
      if (Math.abs(wrapAngle(angle - this.root.rotation.y)) < 1) this.move = { speed: this.type.speed * METER * 0.42, angle };
    }
  }

  // Whoever hurts it, however lightly, has a fight on their hands.
  takeHit(blow) {
    const counted = super.takeHit(blow);
    if (counted && this.state === 'idle') this.setState('chase');
    return counted;
  }

  farewell(fx) {
    const at = this.chest, { color, spots } = PETS[this.type.id];
    fx.after(0.55, () => {
      fx.particles.emit('smoke_01', { at, radius: 0.5, speed: [1, 2.6], drag: 2, life: [0.6, 1], size: [1.2, 2.6], color: 0xffffff, alpha: 0.5, additive: false, spin: [-1, 1], count: 9 });
      fx.particles.emit('star_04', { at, radius: 0.4, speed: [2, 5], up: [1, 3], gravity: 5, life: [0.6, 1.1], size: [0.5, 0], color: [color, spots, 0xffffff], count: 18 });
      fx.ground(sprite('circle_03'), this.position, { size: [0.5, 5], life: 0.5, growTime: 0.45, hold: 0.2, color });
    });
  }
}

// Every animal of the wilds, each with a free place to live.
export function wildlife(world) {
  const rnd = seeded(5), list = [];
  for (const [id, { home: [place, count] }] of Object.entries(PETS)) {
    const { x, z, r } = PLACES[place];
    for (let i = 0, tries = 0; i < count && tries < 400; tries++) {
      const a = (i / count) * 6.28 + rnd() * 0.9 + id.length, far = r * (0.3 + rnd() * 0.65), way = nearestWay(x + Math.sin(a) * far, z + Math.cos(a) * far);
      const spot = { x: x + Math.sin(a) * far, z: z + Math.cos(a) * far, facing: a };
      if (way.dist > way.room - 4 || distToRoad(spot.x, spot.z) < (id === 'naga' ? 9 : 4)) continue;
      if (CAMPS.some((camp) => Math.hypot(camp.x - spot.x, camp.z - spot.z) < 13)) continue;
      if (LAVA.some(([lx, lz, lr]) => Math.hypot(lx - spot.x, lz - spot.z) < lr + 3) || list.some((w) => Math.hypot(w.home.x - spot.x, w.home.z - spot.z) < 7)) continue;
      const before = { x: spot.x, z: spot.z };
      world.resolveCollision(spot, 1.1); // out of trees and water
      if (Math.hypot(spot.x - before.x, spot.z - before.z) > 3) continue;
      list.push(new Wild(id, spot));
      i++;
    }
  }
  return list;
}
