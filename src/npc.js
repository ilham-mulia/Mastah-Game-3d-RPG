import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { createCharacter, Animator } from './characters/kaykit.js';
import { LOADOUT } from './assetList.js';
import { createPerson } from './cast.js';

const GREET_RANGE = 7;   // turns to the hero and waves inside this distance
const LABEL_RANGE = 22;  // name tag only shows when the hero is near
const TURN_RATE = 5;
const STROLL = 1.9;      // walking speed of those who take a walk

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// A character that stands in the world with a looping idle and a floating name tag.
// NPCs greet the hero when he comes near. `walk` lists spots they stroll between, `seated` ones stay
// in their chair.
export class NPC {
  // `hold` overrides the model's default loadout, e.g. to give a shopkeeper a mug instead of a bow.
  static async create({ path, model, hold, size = 1, ...spot }) {
    const { root, clips } = spot.look ? await createPerson({ ...spot, hold }) : await createCharacter(path, { hold: hold ?? LOADOUT[model] ?? {} });
    root.scale.setScalar(size);
    return new NPC(root, clips, spot);
  }

  constructor(root, clips, { name, role, idle = 'Idle_A', x, z, y = 0, facing = 0, walk, seated, portal, guard }) {
    this.root = root;
    this.name = name;
    this.role = role;
    this.marker = null;
    root.position.set(x, y, z);
    this.route = walk?.map(([px, pz]) => ({ x: px, z: pz }));
    this.leg = 0;
    this.rest = 1;
    this.seated = seated;
    this.portal = portal;
    this.guard = guard; // fights the shadows at the town gate
    root.rotation.y = facing;
    this.homeFacing = facing;
    this.near = false;

    this.anim = new Animator(root, clips, {
      idle: { clip: idle },
      wave: { clip: 'Waving', loop: false },
      cheer: { clip: 'Cheering' },
      walk: { clip: 'Walking_A' },
      run: { clip: 'Running_A' },
      fall: { clip: 'Death_A', loop: false },
      ...(guard && {
        guard: { clip: 'Melee_Blocking' },
        fight: { clip: 'Melee_1H_Attack_Slice_Diagonal', loop: false },
        stab: { clip: 'Melee_1H_Attack_Stab', loop: false },
      }),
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

  // Plays a part in a scene, until relax().
  act(state) {
    this.acting = true;
    this.anim.play(state, 0.2);
  }

  relax() {
    if (!this.acting) return;
    this.acting = false;
    this.anim.play('idle', 0.2);
  }

  update(dt, heroPos) {
    if (this.acting) return this.anim.update(dt);
    const dx = heroPos.x - this.root.position.x;
    const dz = heroPos.z - this.root.position.z;
    const dist = Math.hypot(dx, dz);

    const near = dist < GREET_RANGE;
    if (near && !this.near && !this.seated && !this.follows) this.anim.play('wave', 0.2);
    if (this.anim.state === 'wave' && this.anim.done) this.anim.play('idle', 0.3);
    if (this.route && this.anim.state !== 'wave') this.stroll(dt, dist < GREET_RANGE * 0.6);
    const target = this.seated || (this.route && this.anim.state === 'walk') ? this.homeFacing : near && !this.mute ? Math.atan2(dx, dz) : this.homeFacing;
    this.root.rotation.y += wrapAngle(target - this.root.rotation.y) * (1 - Math.exp(-dt * TURN_RATE));
    this.near = near;

    // CSS2DRenderer owns `display`, so fade with opacity instead.
    this.label.style.opacity = dist < LABEL_RANGE ? '1' : '0';
    this.anim.update(dt);
  }

  // Goes from one spot of the route to the next, and stops for the hero.
  stroll(dt, stopped) {
    const at = this.root.position, goal = this.route[this.leg];
    const dx = goal.x - at.x, dz = goal.z - at.z, left = Math.hypot(dx, dz);
    this.rest -= dt;
    if (left < 0.2) {
      this.leg = (this.leg + 1) % this.route.length;
      this.rest = 1 + Math.random() * 4;
    }
    if (stopped || this.rest > 0 || left < 0.2) return this.anim.play('idle', 0.25);
    this.anim.play('walk', 0.25);
    this.homeFacing = Math.atan2(dx, dz);
    at.x += (dx / left) * Math.min(left, STROLL * dt);
    at.z += (dz / left) * Math.min(left, STROLL * dt);
  }
}
