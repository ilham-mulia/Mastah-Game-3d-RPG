import { DOORS, ROOMS, PORTALS, REGIONS, regionOf } from './map.js';
import { PORTAL_TALK } from './data/story.js';

const REACH = 2.4; // how close to a door he must stand
const ROOM_HOMES = Object.entries(ROOMS);

// Through doors and portals. `go` moves the hero behind a veil: go({ x, z, turn, enter, color }).
export class Travel {
  constructor({ magic }, go) {
    this.magic = magic;
    this.go = go;
  }

  // What F does here, if the hero stands at a door.
  action(at) {
    if (regionOf(at) === 'room') {
      const [id, room] = ROOM_HOMES.find(([, { x, hx }]) => Math.abs(at.x - x) <= hx);
      if (at.z < room.z + room.hz - REACH - 0.4 || Math.abs(at.x - room.x) > REACH) return null;
      const { x, z, out } = DOORS.find((door) => door.room === id);
      return { text: 'Keluar ke kota', run: () => this.go({ x: x + Math.sin(out) * 2.7, z: z + Math.cos(out) * 2.7, turn: out }) };
    }
    const door = DOORS.find(({ x, z }) => Math.hypot(x - at.x, z - at.z) < REACH);
    if (!door) return null;
    const { x, z, hz, name, note } = ROOMS[door.room];
    return { text: `Masuk ke ${name}`, run: () => this.go({ x, z: z + hz - 4.6, turn: Math.PI, enter: { name, home: note } }) };
  }

  // What the keeper of a portal says and offers: { lines, choices }, see dialog.js.
  offer({ name }, then) {
    const open = Object.entries(PORTALS).filter(([id, { keeper }]) => keeper !== name && this.magic.awake.includes(id));
    if (!open.length) return { lines: PORTAL_TALK.none };
    const closed = !this.magic.awake.includes('city');
    return {
      lines: [...PORTAL_TALK.hello, ...(closed ? [PORTAL_TALK.closed] : [])].reverse().slice(0, 2).reverse(),
      choices: [...open.map(([id, { x, z, turn }]) => ({
        text: REGIONS[id],
        run: () => then(() => this.go({ x: x + Math.sin(turn) * 6.4, z: z + Math.cos(turn) * 6.4, turn, color: 'white', portal: true })),
      })), { text: 'Tidak jadi' }],
    };
  }
}
