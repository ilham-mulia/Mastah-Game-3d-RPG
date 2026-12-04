import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { createCharacter, Animator } from './characters/kaykit.js';
import { LOADOUT } from './assetList.js';

const GREET_RANGE = 7;   // turns to the hero and waves inside this distance
const LABEL_RANGE = 22;  // name tag only shows when the hero is near
const TURN_RATE = 5;

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// A character that stands in the world with a looping idle and a floating name tag.
// NPCs greet the hero when he comes near.
export class NPC {
  // `hold` overrides the model's default loadout, e.g. to give a shopkeeper a mug instead of a bow.
  static async create({ path, model, hold, name, role, idle = 'Idle_A', x, z, facing = 0 }) {
    const { root, clips } = await createCharacter(path, { hold: hold ?? LOADOUT[model] ?? {} });
    return new NPC(root, clips, { name, role, idle, x, z, facing });
  }

  constructor(root, clips, { name, role, idle, x, z, facing }) {
    this.root = root;
    this.name = name;
    this.role = role;
    this.marker = null;
    root.position.set(x, 0, z);
    root.rotation.y = facing;
    this.homeFacing = facing;
    this.near = false;

    this.anim = new Animator(root, clips, {
      idle: { clip: idle },
      wave: { clip: 'Waving', loop: false },
    });
    this.anim.play('idle', 0);
    // start idles at different points so a crowd doesn't move in lockstep
    const a = this.anim.action;
    if (a) a.time = Math.random() * a.getClip().duration;

    const tag = document.createElement('div');
    tag.className = 'npc-label';
    tag.innerHTML = `<b></b><span></span>`;
    tag.querySelector('b').textContent = name;
    tag.querySelector('span').textContent = role;
    this.label = tag;
    const label = new CSS2DObject(tag);
    label.position.set(0, 3.1, 0);
    root.add(label);
  }

  // Shows '!' (has a quest) or '?' (quest can be handed in) above the head, or nothing.
  setMarker(symbol) {
    if (!this.marker) {
      const el = document.createElement('div');
      el.className = 'quest-mark';
      this.marker = new CSS2DObject(el);
      this.marker.position.set(0, 4.3, 0);
      this.root.add(this.marker);
    }
    this.marker.element.textContent = symbol ?? '';
    this.marker.visible = !!symbol;
  }

  update(dt, heroPos) {
    const dx = heroPos.x - this.root.position.x;
    const dz = heroPos.z - this.root.position.z;
    const dist = Math.hypot(dx, dz);

    const near = dist < GREET_RANGE;
    if (near && !this.near) this.anim.play('wave', 0.2);
    if (this.anim.state === 'wave' && this.anim.done) this.anim.play('idle', 0.3);
    const target = near ? Math.atan2(dx, dz) : this.homeFacing;
    this.root.rotation.y += wrapAngle(target - this.root.rotation.y) * (1 - Math.exp(-dt * TURN_RATE));
    this.near = near;

    // CSS2DRenderer owns `display`, so fade with opacity instead.
    this.label.style.opacity = dist < LABEL_RANGE ? '1' : '0';
    this.anim.update(dt);
  }
}
