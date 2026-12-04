import * as THREE from 'three';
import { CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { QUESTS } from './data/story.js';
import { ITEMS } from './items.js';
import { PLACES, isWild } from './map.js';
import { METER } from './units.js';

const ARRIVED = 4.5; // the arrow hides once the hero is this close to the target

// Chunky gold arrow lying flat, pointing toward +Z.
function makeArrow() {
  const shape = new THREE.Shape([[0, 0.62], [0.5, 0.02], [0.2, 0.02], [0.2, -0.5], [-0.2, -0.5], [-0.2, 0.02], [-0.5, 0.02]]
    .map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.12, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  geo.translate(0, 0, -0.06).rotateX(Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffc93a, emissive: 0xe08a00, emissiveIntensity: 0.55, roughness: 0.4, fog: false });
  const arrow = new THREE.Mesh(geo, mat);
  arrow.scale.setScalar(0.85);
  return arrow;
}

// All quests of the map. Several can run at once; the tracked one is shown in full and has the
// arrow above the hero's head. Each quest goes locked → available → active → ready → done.
export class Quests {
  constructor(scene, world, { hud, gather, mining, hero }) {
    this.hud = hud;
    this.gather = gather;
    this.mining = mining;
    this.hero = hero;
    this.npcs = world.npcs;
    this.time = 0;

    // The outer group leans the arrow toward the camera so it reads like a compass needle.
    this.guide = new THREE.Group();
    this.guide.rotation.order = 'YXZ';
    this.arrow = makeArrow();
    this.guide.add(this.arrow);
    this.tag = document.createElement('div');
    this.tag.className = 'guide-tag';
    const label = new CSS2DObject(this.tag);
    label.position.y = 1;
    this.guide.add(label);
    scene.add(this.guide);
    this.load();
  }

  // Picks up where this hero left off.
  load() {
    const { quests } = this.hero, done = (id) => quests[id]?.state === 'done';
    for (const { goal } of this.list ?? []) if (goal.item) this.gather.clear(goal.item);
    this.list = QUESTS.map((quest) => ({ ...quest, count: 0, state: !quest.after || done(quest.after) ? 'available' : 'locked', ...quests[quest.id] }));
    for (const { state, goal } of this.list) if (state === 'active' && goal.item) this.gather.spread(goal.item);
    this.tracked = this.running[0] ?? null;
    this.refresh();
  }

  npc(name) {
    return this.npcs.find((n) => n.name === name);
  }

  get running() {
    return this.list.filter((q) => q.state === 'active' || q.state === 'ready');
  }

  get choices() {
    return this.list.filter((q) => q.state !== 'locked' && q.state !== 'done');
  }

  // What this villager wants to talk about: { quest, part } or undefined.
  topic(npc) {
    const delivery = this.list.find((q) => q.state === 'active' && q.goal.to === npc.name);
    if (delivery) return { quest: delivery, part: 'deliver' };
    for (const part of ['ready', 'available', 'active']) {
      const quest = this.list.find((q) => q.giver === npc.name && q.state === part);
      if (quest) return { quest, part };
    }
  }

  refresh() {
    this.hero.quests = Object.fromEntries(this.list.filter((q) => q.state !== 'locked').map(({ id, state, count }) => [id, { state, count }]));
    for (const npc of this.npcs) npc.setMarker({ ready: '?', deliver: '?', available: '!' }[this.topic(npc)?.part]);
    if (!this.tracked || this.tracked.state === 'done') {
      this.tracked = this.running[0] ?? this.list.find((q) => q.state === 'available') ?? null;
    }
    this.hud.showQuests(this);
  }

  progress(quest) {
    return quest.state === 'active' && quest.goal.count > 1 ? `${quest.count}/${quest.goal.count}` : '';
  }

  track(quest) {
    this.tracked = quest;
    this.refresh();
  }

  trackNext() {
    const { choices } = this;
    if (choices.length) this.track(choices[(choices.indexOf(this.tracked) + 1) % choices.length]);
  }

  accept(quest) {
    quest.state = 'active';
    if (quest.goal.item) this.gather.spread(quest.goal.item);
    this.hud.toast(`Misi diterima: ${quest.title}`, 'gold');
    this.track(quest);
  }

  // Counts one step for every running quest that `fits`.
  advance(fits) {
    for (const quest of this.list) {
      if (quest.state !== 'active' || !fits(quest.goal)) continue;
      quest.count++;
      if (quest.count < quest.goal.count) {
        if (quest.goal.item) this.hud.toast(`${ITEMS[quest.goal.item].name} ${this.progress(quest)}`, 'gold');
      } else {
        quest.state = 'ready';
        if (quest.goal.item) this.gather.clear(quest.goal.item);
        if (quest.goal.kind !== 'deliver') this.hud.toast(`Tujuan tercapai! Kembali ke ${quest.giver}`, 'gold');
      }
    }
    this.refresh();
  }

  enemyKilled(type) {
    this.advance((goal) => goal.kind === 'kill' && (!goal.of || goal.of.includes(type)));
  }

  picked(item) {
    this.advance((goal) => goal.item === item);
  }

  dug(kind) {
    this.advance((goal) => goal.kind === 'dig' && goal.of === kind);
  }

  delivered(npc) {
    this.advance((goal) => goal.to === npc.name);
  }

  complete(quest, game) {
    const { hero } = this, { xp, gold, items = {}, honed = 0 } = quest.reward;
    hero.gold += gold;
    hero.honed += honed;
    this.hud.gained('gold', gold);
    for (const [item, count] of Object.entries(items)) {
      hero.add(item, count);
      this.hud.gained(item, count);
    }
    this.hud.toast(`Misi selesai: ${quest.title}`, 'gold');
    quest.state = 'done';
    for (const next of this.list) if (next.after === quest.id) next.state = 'available';
    this.refresh();
    game.player.gainXp(xp, game);
  }

  // Where a quest leads now: { at, name }, or null when nothing is left to do.
  target(quest, player, enemies) {
    if (!quest || quest.state === 'done') return null;
    const { kind, of, place, name, item, to } = quest.goal;
    const person = quest.state !== 'active' ? quest.giver : kind === 'deliver' ? to : null;
    if (person) return { at: this.npc(person).root.position, name: person };
    if (kind === 'gather') return { at: this.gather.closest(item, player.position).at, name: ITEMS[item].name };
    const home = PLACES[place];
    if (kind === 'dig') return { at: this.mining.closest(of, player.position, home).at, name };
    const distance = (e) => Math.hypot(e.position.x - player.position.x, e.position.z - player.position.z);
    // lead to the place first, then to the nearest enemy there
    const near = Math.hypot(home.x - player.position.x, home.z - player.position.z) < home.r * 2.2
      && enemies.filter((e) => !e.summoned && !e.type.pet && e.state !== 'dead' && (!of || of.includes(e.type.id))).sort((a, b) => distance(a) - distance(b))[0];
    return { at: near && near.state !== 'dormant' ? near.position : home, name };
  }

  // `close`: the camera is right at the hero, so the arrow floats ahead of it instead of above him.
  update(dt, camera, close, { player, enemies }, visible) {
    this.time += dt;
    this.goal = this.target(this.tracked, player, enemies); // the minimap shows it too
    const dx = this.goal ? this.goal.at.x - player.position.x : 0;
    const dz = this.goal ? this.goal.at.z - player.position.z : 0;
    const dist = Math.hypot(dx, dz);
    this.guide.visible = visible && player.alive && dist > ARRIVED && isWild(player.position) === isWild(this.goal.at); // no errands on a journey
    if (!this.guide.visible) return;
    const bob = Math.sin(this.time * 3) * 0.07;
    if (close) camera.localToWorld(this.guide.position.set(0, 1.9 + bob * 0.5, -6));
    else this.guide.position.copy(player.position).y += 3.5 + bob;
    this.guide.scale.setScalar(close ? 0.6 : 1);
    this.guide.rotation.set(0.75, camera.rotation.y, 0);
    this.arrow.rotation.y = Math.atan2(dx, dz) - camera.rotation.y;
    this.tag.textContent = `${this.goal.name} ${Math.round(dist / METER)} m`;
  }
}
