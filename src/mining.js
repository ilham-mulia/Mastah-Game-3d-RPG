import * as THREE from 'three';
import { craftedMaterial, part, join } from './world/props.js';
import { ITEMS, crystal, lump } from './items.js';
import { DIGS } from './map.js';
import { sprite } from './vfx/textures.js';

// Places to dig with the hoe. The stone itself belongs to the world (and stays solid); what is
// drawn here is the part worth digging for, which grows back after a while.
//   blows: how often to strike · gives: [least, most] of each item · luck: chance of one more thing
const ball = new THREE.SphereGeometry(1, 10, 7);
const speck = (x, y, z, size, seed) => lump(0xc9571f, { seed, size: [size, size, size], at: [x, y, z], top: 0xffb878 });
export const KINDS = {
  bijih: {
    name: 'batu bijih', blows: 3, gives: { bijih: [2, 3] }, luck: { kristal: 0.15 }, xp: 5, regrow: 70, chip: [0xff9a4d, 0xffd0a0], height: 1,
    stone: () => join(lump(0x5f656e, { seed: 1, size: [1.15, 0.95, 1.05], at: [0, 0.55, 0], top: 0xa9b0ba }), lump(0x5a6068, { seed: 4, size: [0.6, 0.5, 0.6], at: [0.95, 0.25, 0.45], top: 0x959ca6 })),
    shape: () => join(speck(0.6, 1.1, 0.6, 0.24, 1), speck(-0.5, 1.25, 0.5, 0.27, 2), speck(0.1, 0.7, 1.04, 0.22, 3), speck(-0.95, 0.65, 0.45, 0.2, 5), speck(1, 0.75, -0.3, 0.22, 6), speck(0.1, 1.5, -0.05, 0.22, 7), speck(-0.6, 0.9, -0.75, 0.25, 8), speck(0.5, 0.8, -0.9, 0.21, 9)),
  },
  kristal: {
    name: 'kristal petir', blows: 4, gives: { kristal: [1, 2] }, luck: { bijih: 0.4 }, xp: 8, regrow: 110, chip: [0x7fe0ff, 0xffffff], height: 1.4,
    stone: () => lump(0x4c5570, { seed: 3, size: [1.1, 0.45, 1], at: [0, 0.15, 0], top: 0x8089a8 }),
    shape: () => join(...[[0, 0, 2.5], [0.42, 0.25, 1.7], [-0.45, 0.2, 1.9], [0.15, -0.45, 1.5], [-0.25, 0.55, 1.2], [0.65, -0.25, 1.1]].flatMap(([x, z, size]) => crystal(x, z, size, 0x1f86d8, 0x9fecff))),
  },
  tanah: {
    name: 'gundukan tanah', blows: 3, gives: {}, gold: [14, 32], luck: { hp: 0.3, mp: 0.3, bijih: 0.5, tulang: 0.5 }, xp: 4, regrow: 80, chip: [0x8a6238, 0xc79a62], height: 0.5,
    shape: () => join(part(ball, 0x6d4a28, { size: [1, 0.48, 0.9], top: 0xa87846 }), part(ball, 0x7a5430, { at: [0.6, 0, 0.5], size: [0.5, 0.26, 0.45], top: 0xa87846 }),
      ...[[0.2, 0.47, 0.1, 0.75], [0.2, 0.47, 0.1, -0.75]].map(([x, y, z, turn]) => part(new THREE.BoxGeometry(0.75, 0.06, 0.16), 0xb5411f, { at: [x, y, z], turn: [0, turn, 0], top: 0xe0683a }))),
  },
};
const REACH = 2.7;
const rand = ([a, b]) => a + Math.floor(Math.random() * (b - a + 1));
const matrix = new THREE.Matrix4(), turn = new THREE.Quaternion(), size = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export class Mining {
  constructor(scene) {
    this.list = Object.entries(DIGS).flatMap(([kind, spots]) => {
      const mesh = new THREE.InstancedMesh(KINDS[kind].shape(), craftedMaterial, spots.length);
      mesh.castShadow = mesh.receiveShadow = true;
      scene.add(mesh);
      return spots.map(([x, z], i) => {
        const spot = { kind, i, mesh, at: new THREE.Vector3(x, 0, z), left: KINDS[kind].blows, size: 1, wait: 0 };
        this.draw(spot);
        return spot;
      });
    });
  }

  draw({ mesh, i, at, size: s }) {
    mesh.setMatrixAt(i, matrix.compose(at, turn.setFromAxisAngle(UP, at.x), size.setScalar(Math.max(s, 0.001))));
    mesh.instanceMatrix.needsUpdate = true;
  }

  near(position) {
    return this.list.find((spot) => spot.left > 0 && spot.at.distanceTo(position) < REACH);
  }

  // The nearest one that can be dug now, or just `otherwise`.
  closest(kind, position, otherwise) {
    const ready = this.list.filter((spot) => spot.kind === kind && spot.left > 0);
    return ready.sort((a, b) => a.at.distanceTo(position) - b.at.distanceTo(position))[0] ?? { at: otherwise };
  }

  // One blow of the hoe. Returns whether there is still something left to dig.
  strike(spot, game) {
    const { player, fx, hud, loot, quests } = game;
    const { gives, gold, luck, xp, chip, height } = KINDS[spot.kind];
    spot.left--;
    const at = spot.at.clone().setY(height);
    fx.particles.emit('star_04', { at, speed: [3, 7], up: [2, 5], gravity: 14, life: [0.35, 0.6], size: [0.4, 0.05], color: chip, count: 14 });
    fx.particles.emit('dirt_01', { at, speed: [2, 4], up: [3, 6], gravity: 20, life: [0.5, 0.8], size: [0.35, 0.3], color: spot.kind === 'tanah' ? 0x7a5430 : 0x8a8f98, additive: false, count: 6, spin: [-6, 6] });
    fx.shake(0.12);
    if (spot.left > 0) return true;

    spot.wait = KINDS[spot.kind].regrow;
    fx.dustRing(spot.at, 8, 0.6);
    fx.ground(sprite('circle_03'), spot.at, { size: [0.5, 5], life: 0.5, growTime: 0.45, hold: 0.2, color: chip[0] });
    for (const [item, range] of Object.entries(gives)) {
      const count = rand(range);
      player.hero.add(item, count);
      hud.gained(item, count);
    }
    const extra = Object.keys(luck).filter((item) => Math.random() < luck[item]);
    if (gold || extra.length) loot.drop(spot.at, { gold: gold && rand(gold), items: extra.slice(0, 2) });
    player.gainXp(xp, game);
    quests.dug(spot.kind);
    return false;
  }

  update(dt, heroPos, fx) {
    for (const spot of this.list) {
      if (spot.left <= 0) {
        spot.wait -= dt;
        // grows back once he has walked away
        if (spot.wait <= 0 && spot.at.distanceTo(heroPos) > 5) spot.left = KINDS[spot.kind].blows;
      }
      const want = spot.left > 0 ? 0.6 + (0.4 * spot.left) / KINDS[spot.kind].blows : 0;
      if (Math.abs(want - spot.size) > 0.002) {
        spot.size += (want - spot.size) * (1 - Math.exp(-dt * 9));
        this.draw(spot);
      }
      if (spot.kind === 'kristal' && spot.left > 0 && Math.random() < dt * 1.2 && spot.at.distanceTo(heroPos) < 35) {
        fx.particles.emit('star_04', { at: spot.at, radius: 1, up: [0.5, 1.2], life: [0.8, 1.3], size: [0.35, 0], color: ITEMS.kristal.color });
      }
    }
  }
}
