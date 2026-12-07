// The left hand walks with W, A, S, D (the arrows work too) and fights on the number row; the
// mouse aims, and its buttons fight too. A move may have several keys; the first one is shown.
export const KEYS = {
  run: ['ShiftLeft', 'ShiftRight'], // while flying: sink
  slash: ['Digit1', 'Numpad1', 'Mouse0'],   // left button; held, the combo goes on
  stab: ['Digit2', 'Numpad2', 'Mouse2'],    // right button
  slam: ['Digit3', 'Numpad3', 'Mouse3'],    // the side buttons of the mouse
  ultimate: ['Digit4', 'Numpad4', 'Mouse4'],
  block: ['Digit5', 'Numpad5', 'Mouse1'],   // the wheel button, unless it turns the camera
  roll: ['KeyQ'],
  jump: ['Space'],               // while flying: rise
  use: ['KeyF'],                 // talk, pick up, dig
  wings: ['KeyR'],               // open or fold the wings, only in Arunika Lama
};
export const LEFT = ['ArrowLeft', 'KeyA'], RIGHT = ['ArrowRight', 'KeyD'];
const UP = ['ArrowUp', 'KeyW'], DOWN = ['ArrowDown', 'KeyS'];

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
    this.cursor = false;                  // playing with a free cursor: the wheel button drags the view
    this.pointer = { x: 0, y: 0 };        // where the cursor is, -1…1 across the picture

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

    element.addEventListener('mousedown', (e) => {
      press(`Mouse${e.button}`);
      if (e.button > 0) e.preventDefault(); // no scrolling with the wheel button
    });
    addEventListener('mouseup', (e) => {
      this.held.delete(`Mouse${e.button}`);
      if (e.button > 2 && e.target === element) e.preventDefault(); // side buttons: no going back a page
    });
    // Look around with pointer lock, or with a free cursor by dragging with the wheel button.
    addEventListener('mousemove', (e) => {
      const box = element.getBoundingClientRect();
      this.pointer.x = ((e.clientX - box.left) / box.width) * 2 - 1;
      this.pointer.y = -((e.clientY - box.top) / box.height) * 2 + 1;
      if (!this.locked && !(this.cursor && this.held.has('Mouse1'))) return;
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
    return this.enabled && codes.some((c) => this.held.has(c) && !(c === 'Mouse1' && this.cursor));
  }

  pressed(...codes) {
    return this.enabled && codes.some((c) => this.justPressed.has(c));
  }

  // Returns {x, y} in screen terms: x = right, y = forward. Normalized.
  moveAxis() {
    const x = this.down(...RIGHT) - this.down(...LEFT);
    const y = this.down(...UP) - this.down(...DOWN);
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
