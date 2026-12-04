import { KEYS } from './input.js';

// On the title screen the hero is an actor: this object stands in for the keyboard and mouse, so
// any move is demonstrated with the same code (and effects) as in play.
const MOVES = {
  walk: { walk: 1.1 },
  run: { walk: 0.9, hold: 'run' },
  jump: { press: 'jump' },
  slash: { press: 'slash', taps: 3 }, // the whole combo
  stab: { press: 'stab' },
  slam: { press: 'slam' },
  ultimate: { press: 'ultimate' },
  block: { hold: 'block', time: 1.5 },
  roll: { press: 'roll' },
};
const POSE = -0.25;       // faces the visitor, turned slightly toward the menu
const ACTION = 2.9;       // moves go into the scene, so they stay in view

export class Stage {
  constructor(home) {
    this.home = home.clone();
    this.locked = false;
    this.reset();
  }

  reset() {
    this.move = null;      // the demonstration now running
    this.age = 0;
    this.taps = 0;
    this.axis = { x: 0, y: 0 };
  }

  perform(id) {
    this.reset();
    this.move = MOVES[id];
  }

  update(dt, player, cameraYaw) {
    this.axis = { x: 0, y: 0 };
    this.fire = false;
    const move = this.move;
    const toHome = { x: this.home.x - player.position.x, z: this.home.z - player.position.z };
    const away = Math.hypot(toHome.x, toHome.z);

    if (move) {
      const before = this.age;
      this.age += dt;
      player.mp = player.maxMp;
      for (const k in player.cooldowns) player.cooldowns[k] = 0;
      if (move.walk) this.walk(Math.sin(ACTION), Math.cos(ACTION), cameraYaw);
      else if (this.age < 0.2) player.facingTarget = ACTION;
      // turn first, then strike; wait if the previous move is still finishing
      if (move.press && before >= 0.2) {
        const comboGoesOn = this.taps > 0 && player.combo === this.taps - 1 && !player.slashQueued;
        this.fire = this.taps === 0 ? !player.action : comboGoesOn;
        if (this.fire) this.taps++;
      }
      if (this.taps === (move.taps ?? 1) || this.age > (move.walk ?? move.time ?? Infinity)) this.move = null;
    } else if (!player.action && player.grounded) {
      if (away > 0.3) this.walk(toHome.x / away, toHome.z / away, cameraYaw);
      else player.facingTarget = POSE;
    }
    this.pressing = this.fire ? move.press : null;
  }

  // Same mapping as the player's own controls, the other way round.
  walk(dx, dz, yaw) {
    this.axis = { x: dx * Math.cos(yaw) - dz * Math.sin(yaw), y: -dx * Math.sin(yaw) - dz * Math.cos(yaw) };
  }

  moveAxis() {
    return this.axis;
  }

  pressed(...codes) {
    return !!this.pressing && codes.includes(KEYS[this.pressing][0]);
  }

  down(...codes) {
    return !!this.move?.hold && codes.includes(KEYS[this.move.hold][0]) && this.age > 0.2;
  }
}
