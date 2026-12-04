import * as THREE from 'three';

const GLIDE_IN = 1.3, GLIDE_OUT = 1.2; // seconds the camera takes to leave the hero and to come back
const ease = (t) => t * t * (3 - 2 * t);

// Takes the camera away from the hero for a moment. It flies from where it is to the first
// shot, plays the shots, then flies back to the hero. Any of the usual keys skips to the end.
export class Cutscene {
  constructor(camera) {
    this.camera = camera;
    this.active = false;
    this.card = document.getElementById('scene-title');
    this.at = new THREE.Vector3();
    this.look = new THREE.Vector3();
    this.eye = new THREE.Object3D();
    this.eye.isCamera = true; // makes lookAt() point it the way a camera looks
    addEventListener('keydown', (e) => {
      if (!this.active || e.repeat || !['Space', 'Enter', 'Escape', 'KeyF'].includes(e.code)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.skip();
    });
  }

  // shots: [{ time, from, to, look, lookTo, start }]; positions are Vector3, start() runs once.
  play({ shots, onEnd }) {
    Object.assign(this, { shots, onEnd, index: -1, clock: 0, weight: 0, active: true, leaving: false });
    this.nextShot();
  }

  nextShot() {
    this.index++;
    this.clock = 0;
    const shot = this.shots[this.index];
    if (!shot) return this.leave();
    shot.start?.();
    this.card.hidden = !shot.card;
    if (shot.card) [this.card.children[0].textContent, this.card.children[1].textContent] = shot.card;
  }

  leave() {
    this.leaving = true;
    this.card.hidden = true;
  }

  // Runs what later shots would have started, so the story still happens.
  skip() {
    while (!this.leaving) this.nextShot();
  }

  // Call after the normal camera has been placed.
  update(dt) {
    if (!this.active) return;
    const shot = this.shots[Math.min(this.index, this.shots.length - 1)];
    this.clock += dt;
    if (!this.leaving) {
      const t = ease(Math.min(1, this.clock / shot.time));
      this.at.lerpVectors(shot.from, shot.to, t);
      this.look.lerpVectors(shot.look, shot.lookTo ?? shot.look, t);
      if (this.clock >= shot.time) this.nextShot();
    }
    this.weight += this.leaving ? -dt / GLIDE_OUT : dt / GLIDE_IN;
    if (this.weight <= 0 && this.leaving) {
      this.active = false;
      this.onEnd();
      return;
    }
    this.weight = Math.min(1, this.weight);
    this.eye.position.copy(this.at);
    this.eye.lookAt(this.look);
    const k = ease(this.weight);
    this.camera.position.lerp(this.eye.position, k);
    this.camera.quaternion.slerp(this.eye.quaternion, k);
  }
}
