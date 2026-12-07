import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { sprite } from './vfx/textures.js';
import { ITEMS, makeItem } from './items.js';
import { PLACES, RIVER_HALF, riverX, seeded, distToRoad } from './map.js';

// Things lying in the world that Arka can pick up. Quest things only appear while their quest
// runs; apples and dew flowers grow back.
const { mushrooms: wood, farm } = PLACES;
const QUEST_SPOTS = {
  jamur: [[-3, -7], [4.5, -3], [-8, 0], [6, 10], [-4.5, 7], [1.5, 3.5], [-10, 10.5], [3, -13.5]].map(([x, z]) => [wood.x + x, wood.z + z]),
  palu: [[farm.x + 13.4, farm.z + 8.6]],
  // the library's pages, blown about the town by the shadows
  halaman: [[-21, 640], [24, 616], [-18, 700], [26, 690], [9, 662]],
};
const APPLES = 14;
const FLOWERS = 10;
const REGROW = 100;  // seconds
const REACH = 2.4;
const FAR = 60;      // beyond this they aren't drawn

export class Gather {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.list = []; // { item, at, mesh, label, glow }
    this.growing = []; // { item, x, z, wait }
    this.time = 0;

    const rnd = seeded(21);
    const trees = world.trees.filter(({ x, z }) => Math.abs(x) < 66 && Math.abs(z) < 66 && Math.hypot(x, z + 58) > 26);
    for (let i = 0; i < APPLES; i++) {
      const tree = trees[Math.floor((i + rnd() * 0.8) * (trees.length / APPLES))];
      const a = rnd() * 6.28, at = new THREE.Vector3(tree.x + Math.sin(a) * 1.9, 0, tree.z + Math.cos(a) * 1.9);
      this.put('apel', at.x, at.z);
    }
    for (let i = 0; i < FLOWERS; i++) {
      const z = -62 + i * 13.5 + rnd() * 4, side = i % 3 === 1 ? -1 : 1;
      const at = new THREE.Vector3(riverX(z) + side * (RIVER_HALF + 2.4), 0, z);
      if (distToRoad(at.x, at.z) > 3) this.put('embun', at.x, at.z);
    }
  }

  put(item, x, z) {
    const { name, color } = ITEMS[item];
    const mesh = makeItem(item);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprite('light_01'), color, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
    glow.scale.setScalar(ITEMS[item].quest ? 2.6 : 1.9);
    glow.position.y = 0.5;
    const tag = document.createElement('div');
    tag.className = 'loot-tag item';
    tag.textContent = name;
    const label = new CSS2DObject(tag);
    label.position.y = 1.6;
    mesh.add(glow, label);
    mesh.position.set(x, 0, z);
    this.world.resolveCollision(mesh.position, 0.6); // never inside a rock
    this.scene.add(mesh);
    this.list.push({ item, at: mesh.position, mesh, label, glow });
  }

  // Lays out everything one quest asks for.
  spread(item) {
    for (const [x, z] of QUEST_SPOTS[item]) this.put(item, x, z);
  }

  // The thing within the hero's reach, if any.
  near(position) {
    return this.list.find((thing) => thing.at.distanceTo(position) < REACH);
  }

  closest(item, position) {
    return this.list.filter((thing) => thing.item === item).sort((a, b) => a.at.distanceTo(position) - b.at.distanceTo(position))[0];
  }

  // Arka bends down; the thing flies up to him.
  take(thing, { player, fx, quests, hud }) {
    const { item, at } = thing, { color, quest } = ITEMS[item];
    this.list.splice(this.list.indexOf(thing), 1);
    player.pickUp(at);
    thing.label.removeFromParent();
    if (quest) quests.picked(item);
    else {
      this.growing.push({ item, x: at.x, z: at.z, wait: REGROW });
      player.hero.add(item);
      hud.gained(item, 1);
    }
    fx.after(0.35, () => {
      thing.mesh.removeFromParent();
      const chest = player.chest;
      fx.particles.emit('star_04', { at: at.clone().setY(0.5), radius: 0.4, speed: [1, 3], up: [2, 4], life: [0.5, 0.9], size: [0.55, 0], color: [color, 0xffffff], count: 18 });
      fx.particles.emit('light_01', { at: chest, size: [1, 4], life: 0.4, alpha: 0.6, color });
      fx.ground(sprite('circle_03'), at, { size: [0.5, 4.5], life: 0.5, growTime: 0.45, hold: 0.2, color });
    });
  }

  // Whatever the finished quest no longer needs disappears.
  clear(item) {
    this.list = this.list.filter((thing) => {
      if (thing.item !== item) return true;
      thing.label.removeFromParent();
      thing.mesh.removeFromParent();
      return false;
    });
  }

  update(dt, heroPos, fx) {
    this.time += dt;
    this.growing = this.growing.filter((spot) => {
      spot.wait -= dt;
      if (spot.wait <= 0) this.put(spot.item, spot.x, spot.z);
      return spot.wait > 0;
    });
    for (const { item, at, mesh, label, glow } of this.list) {
      const dist = at.distanceTo(heroPos);
      mesh.visible = dist < FAR;
      glow.material.opacity = 0.55 + Math.sin(this.time * 3 + at.x) * 0.25;
      label.element.style.opacity = dist < (ITEMS[item].quest ? 16 : 8) ? '1' : '0';
      if (ITEMS[item].quest && dist < 40 && Math.random() < dt * 5) {
        fx.particles.emit('star_04', { at, radius: 0.7, flat: true, up: [0.6, 1.6], life: [0.7, 1.3], size: [0.4, 0], color: [0xffd54a, 0xfff6c9] });
      }
    }
  }
}
