// Player preferences, kept in the browser between visits.
const KEY = 'arka.pengaturan';

const DEFAULTS = {
  resolution: 100,    // % of the screen's own resolution
  smooth: true,       // draw fewer pixels when the game runs slowly
  shadows: 'high',    // off | low | high
  grass: true,
  showFps: false,
  camera: 'free',     // one of VIEWS in views.js
  sensitivity: 100,   // mouse, %
  turnSpeed: 100,     // turning with the keys, %
  invertY: false,
  mouseAim: true,     // attacks go where the mouse points
  cursorPlay: false,  // play with a free cursor instead of a captured mouse
  shake: true,
  numbers: true,
  softFlashes: false,
};

// The quality buttons are shortcuts that set several values at once.
export const PRESETS = {
  low: { resolution: 60, shadows: 'off', grass: false },
  medium: { resolution: 80, shadows: 'low', grass: true },
  high: { resolution: 100, shadows: 'high', grass: true },
};

export class Settings {
  constructor() {
    this.values = { ...DEFAULTS };
    this.listeners = [];
    try {
      const saved = JSON.parse(localStorage.getItem(KEY)) ?? {};
      if (saved.cameraBehind) saved.camera ??= 'behind'; // this used to be a switch
      for (const k in DEFAULTS) if (typeof saved[k] === typeof DEFAULTS[k]) this.values[k] = saved[k];
    } catch {
      // Storage blocked or damaged: play with the defaults.
    }
  }

  get preset() {
    const match = Object.entries(PRESETS).find(([, p]) => Object.keys(p).every((k) => p[k] === this.values[k]));
    return match?.[0] ?? null;
  }

  // Calls fn now and again after every change.
  watch(fn) {
    this.listeners.push(fn);
    fn(this.values);
  }

  set(changes) {
    Object.assign(this.values, changes);
    try {
      localStorage.setItem(KEY, JSON.stringify(this.values));
    } catch {
      // Not saved, but it still applies to this visit.
    }
    for (const fn of this.listeners) fn(this.values);
  }
}
