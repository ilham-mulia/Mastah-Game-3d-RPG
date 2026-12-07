import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { sprite } from './vfx/textures.js';
import { ITEMS, makeItem } from './items.js';
import { METER } from './units.js';

// Things that fly out of skeletons and dug-up ground: gold coins fly to the hero when he is
// near, everything else is picked up by walking over it.
const COIN_REACH = 2.2 * METER;
const ITEM_REACH = 1.1 * METER;
const GRAVITY = 20;
const LIFETIME = 60;
const BLINK = 6;        // seconds of blinking before an item disappears
const REST_HEIGHT = 0.5;

const coinGeo = new THREE.CylinderGeometry(0.26, 0.26, 0.07, 24).rotateX(Math.PI / 2);
const rimGeo = new THREE.TorusGeometry(0.25, 0.045, 8, 28);
const gold = new THREE.MeshStandardMaterial({ color: 0xffc93a, emissive: 0xb06a00, emissiveIntensity: 0.45, roughness: 0.35 });
const goldRim = new THREE.MeshStandardMaterial({ color: 0xffe08a, emissive: 0xb07a10, emissiveIntensity: 0.4, roughness: 0.3 });

function makeCoin() {
  const coin = new THREE.Mesh(coinGeo, gold);
  coin.add(new THREE.Mesh(rimGeo, goldRim));
  coin.castShadow = true;
  return coin;
}

function makeDrop(id) {
  const { name, color } = ITEMS[id];
  const group = makeItem(id);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprite('light_01'), color, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.55 }));
  glow.scale.setScalar(2);
  glow.position.y = 0.35;
  const tag = document.createElement('div');
  tag.className = `loot-tag ${id}`;
  tag.textContent = name;
  const label = new CSS2DObject(tag);
  label.position.y = 1.35;
  group.add(glow, label);
  return group;
}

export class Loot {
  constructor(scene) {
    this.scene = scene;
    this.items = [];
  }

  // Scatters gold coins and items around a spot.
  drop(at, { gold: amount, items = [] }) {
    const coins = amount ? Math.min(6, Math.max(3, Math.round(amount / 5))) : 0;
    const start = Math.random() * Math.PI * 2;
    const total = coins + items.length;
    for (let i = 0; i < coins; i++) {
      // share the gold so the coins add up to the exact amount
      const value = Math.floor(amount / coins) + (i < amount % coins ? 1 : 0);
      this.toss(makeCoin(), at, start + (i / total) * Math.PI * 2, { kind: 'gold', value });
    }
    items.forEach((id, i) => this.toss(makeDrop(id), at, start + ((coins + i) / total) * Math.PI * 2, { kind: id, value: 1 }));
  }

  toss(mesh, at, angle, data) {
    const speed = 2 + Math.random() * 1.2;
    mesh.position.set(at.x, (at.y ?? 0) + 1, at.z);
    this.scene.add(mesh);
    this.items.push({ mesh, ...data, floor: at.y ?? 0, age: 0, grounded: false, vel: new THREE.Vector3(Math.sin(angle) * speed, 6 + Math.random() * 2, Math.cos(angle) * speed) });
  }

  update(dt, { player, world, fx, hud }) {
    this.items = this.items.filter((item) => {
      const { mesh, vel } = item;
      item.age += dt;
      const p = mesh.position;

      if (!item.grounded) {
        vel.y -= GRAVITY * dt;
        p.addScaledVector(vel, dt);
        world.resolveCollision(p, 0.3); // never lands inside a tent
        if (p.y <= item.floor + REST_HEIGHT && vel.y < 0) {
          p.y = item.floor + REST_HEIGHT;
          if (vel.y < -4) vel.set(vel.x * 0.5, -vel.y * 0.4, vel.z * 0.5);
          else item.grounded = true;
        }
      } else if (item.kind !== 'gold') {
        p.y = item.floor + 0.25 + Math.sin(item.age * 2.4) * 0.1;
      }
      mesh.rotation.y += dt * (item.kind === 'gold' ? 4 : 1.4);

      if (item.grounded && player.alive && Math.abs(player.position.y - item.floor) < 3) {
        const dx = player.position.x - p.x, dz = player.position.z - p.z;
        const dist = Math.hypot(dx, dz);
        if (item.kind === 'gold') {
          if (item.pulled || dist < COIN_REACH) {
            item.pulled = true;
            const step = Math.min(1, (14 * dt) / Math.max(dist, 0.01));
            p.x += dx * step;
            p.z += dz * step;
            p.y += (player.position.y + 1.2 - p.y) * Math.min(1, dt * 12);
            if (dist < 0.7) return this.take(item, player, fx, hud);
          }
        } else if (dist < ITEM_REACH) {
          const { name, max = Infinity } = ITEMS[item.kind];
          if (player.hero.has(item.kind) < max) return this.take(item, player, fx, hud);
          if (!item.refused) hud.toast(`Tas penuh: maksimal ${max} ${name}`);
          item.refused = true;
        } else {
          item.refused = false;
        }
      }

      const left = LIFETIME - item.age;
      mesh.visible = left > BLINK || Math.sin(left * 12) > -0.3;
      if (left <= 0) this.remove(item);
      return left > 0;
    });
  }

  take(item, { hero }, fx, hud) {
    const isGold = item.kind === 'gold';
    fx.particles.emit('star_04', { at: item.mesh.position, speed: [1.5, 3.5], up: [1, 2.5], life: [0.3, 0.55], size: [0.4, 0], color: isGold ? 0xffd36b : ITEMS[item.kind].color, count: 8 });
    if (isGold) hero.gold += item.value;
    else hero.add(item.kind);
    hud.gained(item.kind, item.value);
    const { egg, name } = ITEMS[item.kind] ?? {};
    if (egg && !hero.pets[egg]) hud.toast(`${name}! Tekan P untuk menetaskannya`, 'gold');
    this.remove(item);
    return false;
  }

  remove(item) {
    item.mesh.traverse((o) => {
      if (o.isCSS2DObject) o.element.remove(); // three leaves the HTML behind otherwise
    });
    item.mesh.removeFromParent();
  }
}
