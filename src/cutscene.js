import * as THREE from 'three';

const GLIDE_IN = 1.3, GLIDE_OUT = 1.2; // seconds the camera takes to leave the hero and to come back
const HALF = 0.45;                     // seconds the veil takes to close, and again to open
const PATIENCE = 0.6;                  // keys pressed earlier than this still belong to the conversation
const ease = (t) => t * t * (3 - 2 * t);

// Takes the camera away from the hero to tell a piece of the story. Shots without a veil glide in
// from wherever the camera is; a shot with a `veil` fades through it first, which also hides a jump
// to somewhere else. F goes to the next shot, Space skips the whole scene.
export class Cutscene {
  constructor(camera) {
    this.camera = camera;
    this.active = false;
    this.card = document.getElementById('scene-title');
    this.line = document.getElementById('scene-line');
    this.veil = document.getElementById('veil');
    this.at = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.eye = new THREE.Object3D();
    this.eye.isCamera = true; // makes lookAt() point it the way a camera looks
    this.moves = [];
    addEventListener('keydown', (e) => {
      const skip = ['Space', 'Escape'].includes(e.code), next = ['Enter', 'KeyF'].includes(e.code);
      if (!this.active || (!skip && !next)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat || this.age < PATIENCE || this.leaving || this.fade) return;
      if (skip) this.through(() => this.end());
      else this.nextShot();
    });
  }

  // Is the camera somewhere else than with the hero?
  get away() {
    return this.active && this.weight > 0.5;
  }

  // shots: [{ time, from, to, look, lookTo, path, fov, veil, card, say, start, events }]
  //   path: a curve to fly along instead of from → to · veil: 'black' or 'white' · say: [name, words]
  //   events: [[seconds, what happens then]]
  // onEnd() must leave everything as the story needs it, also after a skip. `back`: a veil for the
  // way home instead of flying there.
  play({ shots, onEnd, back }) {
    Object.assign(this, { shots, onEnd, back, index: -1, clock: 0, age: 0, weight: 0, active: true, leaving: false });
    this.nextShot();
  }

  nextShot() {
    for (const [, event] of this.events ?? []) event(); // whatever was still to come
    this.events = null;
    const shot = this.shots[this.index + 1];
    if (!shot) return this.leave();
    if (!shot.veil) return this.begin(shot);
    this.through(() => {
      this.weight = 1;
      this.begin(shot);
    }, shot.veil);
  }

  begin(shot) {
    this.index++;
    this.clock = 0;
    this.events = [...(shot.events ?? [])];
    shot.start?.();
    this.show(shot);
  }

  show({ card, say } = {}) {
    this.card.hidden = !card;
    if (card) [this.card.children[0].textContent, this.card.children[1].textContent] = card;
    this.line.hidden = !say;
    if (say) [this.line.children[0].textContent, this.line.children[1].textContent] = say;
  }

  leave() {
    this.leaving = true;
    if (this.back) return this.through(() => this.end(), this.back);
    this.show();
  }

  end() {
    this.active = false;
    this.events = null;
    this.moves.length = 0;
    this.show();
    this.onEnd();
  }

  // Closes the veil, does something behind it, and opens it again.
  through(act, color = 'black', stay = 0) {
    this.fade = { act, time: 0, stay };
    this.veil.dataset.color = color;
  }

  // Calls step(0…1) during the next `seconds`.
  animate(seconds, step) {
    this.moves.push({ seconds, step, time: 0 });
  }

  updateVeil(dt) {
    const { fade } = this;
    if (!fade) return;
    fade.time += dt;
    if (fade.act && fade.time >= HALF) {
      const { act } = fade;
      fade.act = null;
      act();
    }
    if (this.fade !== fade) return;
    const open = fade.time - HALF - fade.stay;
    this.veil.style.opacity = open < 0 ? Math.min(1, fade.time / HALF) : Math.max(0, 1 - open / HALF);
    if (open >= HALF) this.fade = null;
  }

  // Call after the normal camera has been placed.
  update(dt) {
    this.updateVeil(dt);
    if (!this.active) return;
    this.age += dt;
    this.clock += dt;
    this.moves = this.moves.filter((move) => {
      move.time += dt;
      move.step(Math.min(1, move.time / move.seconds));
      return move.time < move.seconds;
    });
    const shot = this.shots[this.index];
    if (!shot) return; // the veil is still closing for the first one
    while (this.events?.length && this.clock >= this.events[0][0]) this.events.shift()[1]();
    const t = ease(Math.min(1, this.clock / shot.time));
    if (shot.path) shot.path.getPoint(t, this.at);
    else this.at.lerpVectors(shot.from, shot.to, t);
    this.look.lerpVectors(shot.look, shot.lookTo ?? shot.look, t);
    if (this.clock >= shot.time && !this.leaving && !this.fade) this.nextShot();

    if (!this.back || !this.leaving) this.weight += this.leaving ? -dt / GLIDE_OUT : dt / GLIDE_IN;
    if (this.weight <= 0 && this.leaving) return this.end();
    this.weight = Math.min(1, this.weight);
    this.eye.position.copy(this.at); // and it breathes a little
    this.eye.position.x += Math.sin(this.age * 0.9) * 0.035;
    this.eye.position.y += Math.sin(this.age * 1.3) * 0.025;
    this.eye.lookAt(this.look);
    const k = ease(this.weight), { camera } = this;
    camera.position.lerp(this.eye.position, k);
    camera.quaternion.slerp(this.eye.quaternion, k);
    camera.fov += ((shot.fov ?? 46) - camera.fov) * k;
    camera.updateProjectionMatrix();
  }
}
