import { CAGE } from './world/magic.js';

const SIDE = -2.1, BACK = 0.5; // her place next to the hero; a pet walks on his other side
const LOST = 16;               // farther away than this she simply is there again
const VILLAGE = { x: 1.8, z: 6, turn: 0 };

// Putri Kirana is somewhere else in every chapter: caged behind the altar, at the hero's heels,
// guest in the village, and finally home in her palace.
export class Princess {
  constructor(npc) {
    this.npc = npc;
    const { x, y, z } = npc.root.position;
    this.palace = { x, y, z, turn: npc.homeFacing };
  }

  get position() {
    return this.npc.root.position;
  }

  settle(place) {
    const { npc } = this;
    npc.relax();
    if (place === this.place) return;
    this.place = place;
    npc.topic = { cage: null, hero: 'Putri Kirana (ikut)', village: 'Putri Kirana (desa)' }[place];
    npc.mute = place === 'cage';
    npc.follows = place === 'hero';
    if (place === 'hero') return;
    const { x, y = 0, z, turn = 0 } = { cage: CAGE, village: VILLAGE, palace: this.palace }[place];
    this.position.set(x, y, z);
    npc.homeFacing = npc.root.rotation.y = turn;
  }

  update(dt, player, world) {
    const { npc } = this;
    if (this.place !== 'hero' || npc.acting || !player.alive) return;
    const at = this.position, { x, z } = player.position, sin = Math.sin(player.facing), cos = Math.cos(player.facing);
    const seat = { x: x - cos * SIDE - sin * BACK, z: z + sin * SIDE - cos * BACK };
    const dx = seat.x - at.x, dz = seat.z - at.z, far = Math.hypot(dx, dz);
    if (far > LOST) {
      at.set(seat.x, 0, seat.z);
      world.resolveCollision(at, 0.5);
      return;
    }
    this.going = far > (this.going ? 0.25 : 1.3);
    if (!this.going) {
      npc.homeFacing = player.facing;
      return npc.anim.play('idle', 0.2);
    }
    npc.homeFacing = Math.atan2(dx, dz);
    const pace = 2 + far * 3.2; // the farther behind, the faster
    npc.anim.play(pace > 5.5 ? 'run' : 'walk', 0.2);
    const step = Math.min(far, dt * pace);
    world.move(at, (dx / far) * step, (dz / far) * step, 0.5);
  }
}
