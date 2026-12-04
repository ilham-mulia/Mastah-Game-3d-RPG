// The right hand walks with the arrows, the left hand fights on the letters around W, A, S, D.
// A move may have several keys; the first one is the one the game shows.
export const KEYS = {
  run: ['KeyW', 'ShiftLeft', 'ShiftRight'],
  slash: ['KeyA', 'KeyX', 'Mouse0'],
  block: ['KeyS'],              // also the right mouse button while the mouse is captured
  stab: ['KeyD'],
  slam: ['KeyE'],
  roll: ['KeyQ'],
  ultimate: ['KeyR'],
  jump: ['Space'],
  use: ['KeyF'],                // talk, pick up, dig
};

// Keyboard + mouse input. Keys use KeyboardEvent.code; mouse buttons are 'Mouse0'
// (left), 'Mouse1' (middle) and 'Mouse2' (right). `pressed` is true only on the frame
// a key or button went down, so call endFrame() once per frame after the game read it.
export class Input {
  constructor(element) {
    this.element = element;
    this.held = new Set();
    this.justPressed = new Set();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
    this.enabled = true;

    const press = (code) => {
      if (!this.held.has(code)) this.justPressed.add(code);
      this.held.add(code);
    };

    addEventListener('keydown', (e) => {
      press(e.code);
      if (this.enabled && (e.code === 'Space' || e.code === 'Tab')) e.preventDefault(); // menus need them
    });
    addEventListener('keyup', (e) => this.held.delete(e.code));
    addEventListener('blur', () => this.held.clear());

    element.addEventListener('mousedown', (e) => press(`Mouse${e.button}`));
    addEventListener('mouseup', (e) => this.held.delete(`Mouse${e.button}`));
    // Look around with pointer lock, or by holding the right button when it isn't available.
    addEventListener('mousemove', (e) => {
      if (!this.locked && !this.held.has('Mouse2')) return;
      this.mouseDX += e.movementX;
      this.mouseDY += e.movementY;
    });
    element.addEventListener('wheel', (e) => {
      this.wheel += e.deltaY;
      e.preventDefault();
    }, { passive: false });
    element.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  get locked() {
    return document.pointerLockElement === this.element;
  }

  down(...codes) {
    return this.enabled && codes.some((c) => this.held.has(c));
  }

  pressed(...codes) {
    return this.enabled && codes.some((c) => this.justPressed.has(c));
  }

  // Returns {x, y} in screen terms: x = right, y = forward. Normalized.
  moveAxis() {
    const x = this.down('ArrowRight') - this.down('ArrowLeft');
    const y = this.down('ArrowUp') - this.down('ArrowDown');
    const len = Math.hypot(x, y);
    return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
  }

  endFrame() {
    this.justPressed.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.wheel = 0;
  }
}
