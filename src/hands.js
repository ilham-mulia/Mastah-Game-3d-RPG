import * as THREE from 'three';
import { WeaponAura } from './vfx/weaponAura.js';

// The weapon and shield at the bottom of the picture when the player looks through the hero's
// eyes. They ride on the camera; every move has its own swing.
//   [how far into the clip this pose starts, x, y, z, tilt forward, turn, tilt left]
const REST = [0, 0.8, -0.86, -1.45, -0.75, 0, 0.3];
const SWINGS = {
  rest: [REST],
  slash0: [[0, 1.15, -0.3, -1.3, -0.7, 0, -1], [0.1, -1, -0.5, -1.4, -0.9, 0, 1.45]],
  slash1: [[0, -0.9, 0, -1.3, -0.5, 0, 0.9], [0.28, 1.1, -0.8, -1.4, -1, 0, -1.5]],
  slash2: [[0, 1.2, -0.3, -1.3, -0.7, 0, -1.1], [0.2, -1.1, -0.4, -1.4, -0.9, 0, 1.5], [0.32, 1.2, -0.4, -1.3, -0.8, 0, -1.2], [0.4, -1.1, -0.5, -1.4, -0.9, 0, 1.5]],
  stab: [[0, 0.5, -0.5, -0.7, -1.4, 0, 0], [0.14, 0.15, -0.35, -2.3, -1.5, 0, 0], [0.4, ...REST.slice(1)]],
  slam: [[0, 0.2, 0.15, -1.2, 0.35, 0, 0.1], [0.48, 0.1, -0.7, -1.6, -1.65, 0, 0], [0.75, ...REST.slice(1)]],
  ultimate: [[0, 0.35, -0.2, -1.5, -0.15, 0, 0.05]],
  dig: [[0, 0.45, 0, -1.2, 0.2, 0, 0.15], [0.24, 0.2, -0.8, -1.5, -1.35, 0, 0.05], [0.55, 0.45, 0, -1.2, 0.2, 0, 0.15]],
  away: [[0, 0.9, -1.7, -1.2, -0.4, 0, 0.3]],
};
SWINGS.finale = SWINGS.slam;
const { dig, away, slam, ultimate } = SWINGS, half = -Math.PI / 2;
const THRUST = [[0, 0.75, -0.45, -1, -0.5, 0, 0.2], [0.28, 0.4, -0.4, -1.9, -1.25, 0, 0.1], [0.6, ...REST.slice(1)]];
const AIM = [[0, -0.2, -0.36, -1.1, half, 0.12, half - 0.45], [0.44, -0.28, -0.4, -1.35, half, 0.12, half - 0.55]];
const SKYWARD = [[0, -0.25, -0.1, -1.15, half + 0.7, 0, half - 0.5]];
const SETS = {
  warrior: SWINGS,
  mage: { rest: [REST], slash0: THRUST, slash1: SWINGS.slash0, slash2: slam, stab: slam, slam: ultimate, ultimate, dig, away },
  archer: { rest: [[0, -0.62, -0.55, -1.4, half, 0.3, half - 0.75]], slash0: AIM, slash1: AIM, slash2: AIM, stab: AIM, slam: SKYWARD, ultimate: SKYWARD, dig, away: [[0, -0.8, -1.7, -1.3, half, 0, half]] },
};
const SHIELD = { rest: [-0.95, -1.1, -1.4, -0.2, 0.35, 0], block: [-0.28, -0.42, -1.15, 0, 0.08, 0], away: [-0.95, -1.8, -1.3, -0.2, 0.35, 0] };

export class Hands {
  constructor(camera, player) {
    this.player = player;
    this.group = new THREE.Group();
    this.aura = new WeaponAura();
    this.step = 0;
    this.was = player.position.clone();
    camera.add(this.group);
    player.onDress = () => this.hold();
    this.hold();
  }

  // Copies of what he carries now.
  hold() {
    const { weapon, guard, hoe, trail } = this.player;
    const copy = (original, size) => {
      const item = new THREE.Group();
      original.traverse((o) => {
        if (!o.isMesh || o.material.isShaderMaterial) return; // not the aura
        const mesh = new THREE.Mesh(o.geometry, o.material.clone()); // the one he really holds is hidden
        mesh.material.colorWrite = mesh.material.depthWrite = true;
        mesh.position.copy(o.position);
        mesh.quaternion.copy(o.quaternion);
        item.add(mesh);
      });
      item.scale.setScalar(size);
      this.group.add(item);
      return item;
    };
    this.group.clear();
    this.sword = copy(weapon, 0.8);
    this.shield = copy(guard, 0.85);
    this.hoe = copy(hoe, 0.75);
    this.aura.attach(this.sword, trail.baseLocal, trail.tipLocal);
  }

  swing() {
    const { action, combo, kind } = this.player, set = SETS[kind.id];
    if (action === 'slash') return set[`slash${combo}`];
    return set[action] ?? (action && action !== 'hit' && !this.player.blocking ? set.away : set.rest);
  }

  update(dt, visible) {
    const { position, grounded } = this.player;
    const speed = grounded ? position.distanceTo(this.was) / Math.max(dt, 0.001) : 0;
    this.was.copy(position);
    this.group.visible = visible;
    if (!visible) return;
    this.step += dt * speed * 1.5;
    const sway = Math.min(speed / 10, 1);
    this.group.position.set(Math.cos(this.step / 2) * 0.05 * sway, Math.sin(this.step) * 0.035 * sway, 0);

    const digging = this.player.action === 'dig';
    this.hoe.visible = digging;
    this.sword.visible = !digging;
    this.shield.visible = !digging && this.player.kind.hold.shield.slot !== 'chest'; // a quiver is on the back
    this.aura.set(this.player.hero);
    this.aura.update(dt);

    const swing = this.swing(), { rest, away: gone } = SETS[this.player.kind.id];
    const progress = this.player.anim.progress;
    const pose = swing === rest ? rest[0] : swing.findLast(([start]) => progress >= start);
    ease(digging ? this.hoe : this.sword, pose.slice(1), dt * (swing === rest ? 10 : 26));
    ease(this.shield, this.player.blocking ? SHIELD.block : swing === gone ? SHIELD.away : SHIELD.rest, dt * 16);
  }
}

function ease(item, [x, y, z, rx, ry, rz], rate) {
  const k = 1 - Math.exp(-rate), { position: p, rotation: r } = item;
  p.set(p.x + (x - p.x) * k, p.y + (y - p.y) * k, p.z + (z - p.z) * k);
  r.set(r.x + (rx - r.x) * k, r.y + (ry - r.y) * k, r.z + (rz - r.z) * k);
}
