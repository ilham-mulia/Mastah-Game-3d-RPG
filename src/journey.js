import { PLACES, CAMPS, isWild } from './map.js';
import { sprite } from './vfx/textures.js';

// The long road south: the name of every land the hero walks into, and the campfires. Whoever
// falls gets up again at the last fire he passed.
const FIRE_REACH = 9;
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const lands = Object.values(PLACES).filter((place) => place.home);

export class Journey {
  constructor(player) {
    this.home = player.spawnPoint.clone();
    this.land = null;
    this.fire = null;
  }

  update({ player, hud, fx }) {
    const { position: at, spawnPoint } = player;
    if (!player.alive) return;
    if (!isWild(at)) {
      if (at.z < 60 && this.fire) { // back home
        this.fire = null;
        spawnPoint.copy(this.home);
      }
      this.land = null;
      return;
    }
    const land = lands.find((place) => far(at, place) < place.r);
    if (land && land !== this.land) {
      this.land = land;
      hud.enter(land);
    }
    const fire = CAMPS.find((camp) => far(at, camp) < FIRE_REACH);
    if (!fire || fire === this.fire) return;
    this.fire = fire;
    spawnPoint.copy(at).setY(0);
    player.hp = player.maxHp;
    player.mp = player.maxMp;
    fx.ground(sprite('circle_03'), at, { size: [0.6, 6], life: 0.8, growTime: 0.6, hold: 0.2, color: 0xffb54a });
    hud.toast('Api unggun: HP dan MP pulih, kamu bangkit di sini kalau tumbang', 'gold');
  }
}
