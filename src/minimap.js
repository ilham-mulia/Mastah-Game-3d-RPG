import { HOUSES, TOWN, BRIDGES, LAVA, PLACES, riverX, riverHalf, regionOf } from './map.js';
import { SHEETS, SEAM, GATE_SEAM } from './world/ground.js';
import { ITEMS } from './items.js';

// The round map in the corner. It turns with the camera, so up is always where you look.
const SIZE = 184;         // CSS pixels
const VIEW = 66;          // game units from side to side
const BAKED = 5;          // pixels per game unit

// The painted grounds with water, trees and roofs drawn on; also used for the map page.
// Returns [{ image, x, z, w, h }], the place each one covers.
let baked;
export const bakeMaps = (world) => (baked ??= SHEETS.map((sheet, i) => ({ ...sheet, image: bakeMap(world, world.paintings[i], sheet) })));

function bakeMap(world, painting, { x: mx, z: mz, w, h }) {
  const c = document.createElement('canvas');
  c.width = w * BAKED;
  c.height = h * BAKED;
  const g = c.getContext('2d');
  g.drawImage(painting, 0, 0, c.width, c.height);
  g.setTransform(BAKED, 0, 0, BAKED, (w / 2 - mx) * BAKED, (h / 2 - mz) * BAKED);
  g.fillStyle = '#3f9cc4';
  g.beginPath();
  for (let z = mz - h / 2; z <= mz + h / 2; z += 2) g.lineTo(riverX(z) - riverHalf(z), z);
  for (let z = mz + h / 2; z >= mz - h / 2; z -= 2) g.lineTo(riverX(z) + riverHalf(z), z);
  g.fill();
  g.fillStyle = '#a87746';
  for (const { x, z, half, length } of BRIDGES) g.fillRect(x - length / 2, z - half, length, half * 2);
  g.fillStyle = '#ff8a2c';
  for (const [x, z, r] of LAVA) {
    g.beginPath();
    g.arc(x, z, r, 0, 7);
    g.fill();
  }
  g.fillStyle = '#4f8a35';
  g.strokeStyle = '#3a6b28';
  g.lineWidth = 0.35;
  for (const { x, z, scale } of world.trees) {
    g.beginPath();
    g.arc(x, z, 1.5 * scale, 0, 7);
    g.fill();
    g.stroke();
  }
  g.strokeStyle = '#4a1f10';
  g.lineWidth = 0.5;
  for (const [, color, x, z, , size = 6] of [...HOUSES, ...TOWN]) {
    g.fillStyle = { red: '#c2492f', blue: '#3d6fb8', yellow: '#dba032', green: '#4e9a55' }[color];
    g.beginPath();
    g.roundRect(x - size * 0.47, z - size * 0.47, size * 0.94, size * 0.94, 0.8);
    g.fill();
    g.stroke();
  }
  return c;
}

export class Minimap {
  constructor(canvas, world) {
    this.maps = bakeMaps(world);
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = canvas.height = SIZE * ratio;
    this.g = canvas.getContext('2d');
    this.ratio = ratio;
    this.wait = 0;
  }

  update(dt, yaw, { player, enemies, quests, gather, world }) {
    this.wait -= dt;
    if (this.wait > 0) return; // 20 times a second is smooth enough
    this.wait = 0.05;
    const { g } = this, mid = SIZE / 2, zoom = SIZE / VIEW;
    const { x: px, z: pz } = player.position;
    const inside = regionOf(player.position) === 'room';
    g.canvas.style.visibility = inside ? 'hidden' : ''; // nothing to find indoors
    if (inside) return;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const reach = mid - 9;

    g.setTransform(this.ratio, 0, 0, this.ratio, 0, 0);
    g.clearRect(0, 0, SIZE, SIZE);
    g.save();
    g.beginPath();
    g.arc(mid, mid, mid - 2, 0, 7);
    g.clip();
    const lama = pz > 1500; // the old city has no painted map: dark stone, its islands and the altar
    g.fillStyle = lama ? '#2b2838' : '#7cb342';
    g.fillRect(0, 0, SIZE, SIZE);
    g.translate(mid, mid);
    g.rotate(yaw);
    g.scale(zoom, zoom);
    if (lama) {
      g.fillStyle = '#5b4f86';
      g.strokeStyle = '#b36bff';
      g.lineWidth = 0.5;
      for (const { x, z, r } of world.islands) {
        g.beginPath();
        g.arc(x - px, z - pz, r, 0, 7);
        g.fill();
        g.stroke();
      }
      g.fillStyle = '#e0a52e';
      g.beginPath();
      g.arc(PLACES.altar.x - px, PLACES.altar.z - 3 - pz, 5, 0, 7);
      g.fill();
    }
    for (const [i, { image, x, z, w, h }] of lama ? [] : this.maps.entries()) {
      const top = Math.max(0, [-Infinity, SEAM, GATE_SEAM][i] - z + h / 2); // where two cover the ground, the northern one counts
      if (Math.abs(px - x) < w / 2 + VIEW && Math.abs(pz - z) < h / 2 + VIEW) g.drawImage(image, 0, top * BAKED, image.width, image.height - top * BAKED, x - w / 2 - px, z - h / 2 + top - pz, w, h - top);
    }
    g.restore();

    // Puts something on the map. `stay` keeps it at the rim when it is out of view.
    const mark = (at, draw, stay) => {
      const dx = (at.x - px) * zoom, dz = (at.z - pz) * zoom;
      let x = dx * cos - dz * sin, y = dx * sin + dz * cos;
      const dist = Math.hypot(x, y);
      if (dist > reach) {
        if (!stay) return;
        x *= reach / dist;
        y *= reach / dist;
      }
      g.save();
      g.translate(mid + x, mid + y);
      draw();
      g.restore();
    };
    const dot = (color, r) => () => {
      g.fillStyle = color;
      g.strokeStyle = '#1d1008';
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(0, 0, r, 0, 7);
      g.fill();
      g.stroke();
    };
    const letter = (text, color) => () => {
      g.font = '400 21px "Lilita One", sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineWidth = 4;
      g.strokeStyle = '#3a2008';
      g.strokeText(text, 0, 1);
      g.fillStyle = color;
      g.fillText(text, 0, 1);
    };

    for (const { item, at } of gather.list) if (ITEMS[item].quest) mark(at, dot('#ffd54a', 3.5));
    for (const e of enemies) if (e.alive && (!e.type.prop || e.type.seal)) mark(e.position, e.type.pet ? dot('#ff9ad8', 4) : e.type.seal ? dot('#ffd36b', 5) : ['raja', 'kalaraksa', 'ksatria'].includes(e.type.id) ? dot('#b45cff', 7) : dot('#f0432f', 4));
    for (const npc of world.npcs) {
      if (regionOf(npc.root.position) === 'room') continue;
      const symbol = npc.marker?.visible && npc.marker.element.textContent;
      mark(npc.root.position, symbol ? letter(symbol, '#ffd23f') : dot('#8fe0ff', 3.5));
    }
    if (quests.goal) {
      mark(quests.goal.at, () => {
        g.fillStyle = '#ffd23f';
        g.strokeStyle = '#3a2008';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(0, -8);
        g.lineTo(7, 0);
        g.lineTo(0, 8);
        g.lineTo(-7, 0);
        g.closePath();
        g.fill();
        g.stroke();
      }, true);
    }
    // north on the rim
    mark({ x: px, z: pz - 1000 }, letter('U', '#fff3d8'), true);

    // Arka
    g.save();
    g.translate(mid, mid);
    g.rotate(yaw + Math.PI - player.facing);
    g.fillStyle = '#2aa0ff';
    g.strokeStyle = '#fff';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, -9);
    g.lineTo(6.5, 7);
    g.lineTo(0, 3.5);
    g.lineTo(-6.5, 7);
    g.closePath();
    g.fill();
    g.stroke();
    g.restore();
  }
}
