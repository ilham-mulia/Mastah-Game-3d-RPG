// Keeps the game running smoothly on slower graphics cards: while frames take too long, the
// world is drawn with fewer pixels. The interface stays sharp, because that is HTML.
const SLOW = 1 / 50;     // seconds per frame that count as too slow
const LOWEST = 0.7;      // never fewer pixels than this, across and down
const SETTLE = 0.4, MEASURE = 1.5; // seconds to wait after a change, then to measure

export class Smooth {
  constructor(apply) {
    this.apply = apply;
    this.reset();
  }

  reset() {
    this.scale = 1;
    this.first = 0;      // how slow it was before any change
    this.done = false;
    this.begin();
  }

  begin() {
    this.time = -SETTLE;
    this.frames = 0;
  }

  set(scale) {
    this.scale = scale;
    this.apply();
    this.begin();
  }

  frame(dt) {
    if (this.done || dt > 0.25) return; // a hiccup or another tab says nothing about the speed
    this.time += dt;
    if (this.time > 0) this.frames++;
    if (this.time < MEASURE) return;
    const pace = this.time / this.frames;
    if (pace <= SLOW) return this.begin();
    this.first ||= pace;
    if (this.scale > LOWEST) return this.set(Math.max(LOWEST, this.scale - 0.1));
    this.done = true;
    if (pace > this.first * 0.9) this.set(1); // fewer pixels didn't help, so keep the sharp picture
  }
}
