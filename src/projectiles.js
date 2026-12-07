import * as THREE from 'three';
import { instance } from './assets.js';
import { COLORS } from './vfx/effects.js';

// Arrows and magic orbs fired at the hero. A shield facing them stops them, a roll slips
// through, and walls, trees and pillars catch them.
const KINDS = {
  arrow: { speed: 21, reach: 0.75 },
  orb: { speed: 9.5, reach: 0.95, turn: 0.7, color: COLORS.curse }, // turn: rad/s it bends toward the hero
  bone: { speed: 11, reach: 0.95, color: 0xff6bd6 },                // the king's volleys fly straight
  ember: { speed: 10, reach: 0.95, turn: 0.4, color: 0xff7a2c },    // a wild dragon's breath
  spark: { speed: 13, reach: 0.8, color: 0xffd25a },                // a wild fox's lightning
  dark: { speed: 17, reach: 1.4, turn: 0.55, color: 0xa04dff, scale: 2.2 }, // Kalaraksa's shadow fire
};
const LIFE = 4;
const AIM_HEIGHT = 1.25;

const step = new THREE.Vector3();
const want = new THREE.Vector3();
const FORWARD = new THREE.Vector3(0, 0, 1);

export class Projectiles {
  static async create(scene) {
    return new Projectiles(scene, await instance('weapons/arrow_bow.gltf'));
  }

  constructor(scene, arrow) {
    this.scene = scene;
    this.arrow = arrow;
    this.list = [];
  }

  // Aims at the hero unless `dir` is given.
  fire(kind, from, { player, damage, dir }) {
    const flight = (dir ?? player.position.clone().setY(player.position.y + AIM_HEIGHT).sub(from)).clone().normalize();
    let mesh;
    if (kind === 'arrow') {
      mesh = new THREE.Group();
      const arrow = this.arrow.clone();
      arrow.scale.setScalar(1.25);
      mesh.add(arrow);
      mesh.quaternion.setFromUnitVectors(FORWARD, flight);
      mesh.position.copy(from);
      this.scene.add(mesh);
    }
    this.list.push({ ...KINDS[kind], kind, mesh, at: from.clone(), start: from.clone(), dir: flight, damage, age: 0, spark: 0 });
  }

  clear() {
    for (const shot of this.list) shot.mesh?.removeFromParent();
    this.list = [];
  }

  update(dt, { player, world, fx }) {
    if (dt === 0) return;
    this.list = this.list.filter((shot) => {
      shot.age += dt;
      if (shot.turn && shot.age < 1.4) {
        want.copy(player.position).setY(player.position.y + AIM_HEIGHT).sub(shot.at).normalize();
        shot.dir.lerp(want, Math.min(1, shot.turn * dt)).normalize();
      }
      const length = shot.speed * dt;
      const open = world.clearDistance(shot.at, shot.dir, length + 0.2) > length;
      shot.at.addScaledVector(shot.dir, length);
      this.draw(shot, dt, fx);

      const dx = player.position.x - shot.at.x, dz = player.position.z - shot.at.z;
      const height = shot.at.y - player.position.y;
      if (!shot.dodged && player.alive && Math.hypot(dx, dz) < shot.reach && height > -0.3 && height < 2.6) {
        const result = player.receiveHit({ damage: shot.damage, from: step.copy(shot.at).addScaledVector(shot.dir, -3), fx, ranged: true });
        if (result !== 'dodged') return this.burst(shot, fx);
        shot.dodged = true; // flies on past him
      }
      if (!open || shot.at.y < 0.05 || shot.age > LIFE) return this.burst(shot, fx);
      return true;
    });
  }

  draw(shot, dt, fx) {
    const p = fx.particles;
    if (shot.mesh) {
      shot.mesh.position.copy(shot.at);
      p.emit('light_01', { at: shot.at, size: [0.3, 0.05], life: 0.22, alpha: 0.7, color: 0xfff0c4 });
      return;
    }
    const { color, scale = 1 } = shot;
    p.emit('light_01', { at: shot.at, size: [1.9 * scale, 1.5 * scale], life: 0.07, color, fadeIn: 0.01 });
    p.emit('light_01', { at: shot.at, size: [0.8 * scale, 0.7 * scale], life: 0.07, color: 0xffffff, fadeIn: 0.01 });
    shot.spark -= dt;
    if (shot.spark > 0) return;
    shot.spark = 0.035;
    p.emit('star_04', { at: shot.at, radius: 0.25, speed: [0.2, 1], life: [0.3, 0.55], size: [0.45, 0], color });
    p.emit('twirl_01', { at: shot.at, size: [1.5, 0.6], life: 0.3, alpha: 0.5, color, spin: 9 });
  }

  burst(shot, fx) {
    shot.mesh?.removeFromParent();
    if (shot.mesh) fx.particles.emit('star_04', { at: shot.at, speed: [2, 4], gravity: 9, life: [0.2, 0.4], size: [0.25, 0], color: 0xffe0a0, count: 6 });
    else fx.impactSparks(shot.at, 0.8, [shot.color, 0xffffff]);
    return false;
  }
}
