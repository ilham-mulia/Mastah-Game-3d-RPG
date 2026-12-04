import './game.css';
import * as THREE from 'three';
import { CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { Loading } from './loading.js';
import { Input, KEYS } from './input.js';
import { Hero } from './hero.js';
import { World } from './world.js';
import { Player } from './player.js';
import { Enemy, rand } from './enemy.js';
import { wildlife } from './pets/wild.js';
import { Companion } from './pets/companion.js';
import { eggOf } from './pets/kinds.js';
import { Journey } from './journey.js';
import { Boss } from './boss.js';
import { Projectiles } from './projectiles.js';
import { Shots } from './shots.js';
import { Effects, COLORS } from './vfx/effects.js';
import { preloadSprites } from './vfx/textures.js';
import { prepare } from './vfx/elements.js';
import { Ambience } from './ambience.js';
import { Sky } from './world/sky.js';
import { Cutscene } from './cutscene.js';
import { Hud } from './hud.js';
import { Minimap } from './minimap.js';
import { Loot } from './loot.js';
import { Gather } from './gather.js';
import { Mining, KINDS } from './mining.js';
import { ITEMS } from './items.js';
import { drawIcons } from './icons.js';
import { Book } from './book.js';
import { Quests } from './quests.js';
import { Dialog } from './dialog.js';
import { Menu } from './menu.js';
import { Hands } from './hands.js';
import { Stage } from './stage.js';
import { Settings } from './settings.js';
import { Smooth } from './smooth.js';
import { VIEWS } from './views.js';
import { PLACES } from './map.js';
import { SMALL_TALK } from './data/story.js';
import { METER } from './units.js';

const loading = new Loading();

// --- renderer / scene ------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);

// Name tags above NPCs are HTML laid over the canvas.
const labelRenderer = new CSS2DRenderer();
labelRenderer.setSize(innerWidth, innerHeight);
labelRenderer.domElement.className = 'labels';
Object.assign(labelRenderer.domElement.style, { position: 'fixed', inset: '0', pointerEvents: 'none' });
renderer.domElement.after(labelRenderer.domElement);

const HAZE = 0xc3e4f2;
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(HAZE, 70, 270);
const sky = new Sky(scene, HAZE);

// --- lights ----------------------------------------------------------------
const glow = new THREE.HemisphereLight(0xdcefff, 0x6f8a4a, 1.5);
const sun = new THREE.DirectionalLight(0xffeccb, 2.9);
const SHADOW_REACH = 27;
Object.assign(sun.shadow.camera, { left: -SHADOW_REACH, right: SHADOW_REACH, top: SHADOW_REACH, bottom: -SHADOW_REACH, near: 1, far: 120 });
sun.shadow.bias = -0.0004;
sun.shadow.normalBias = 0.03;
sun.shadow.autoUpdate = false; // redrawn every other frame, which looks the same and costs half
scene.add(glow, sun, sun.target);
const SUN_OFFSET = new THREE.Vector3(-28, 45, 22);
const SUN_SIDE = new THREE.Vector3().crossVectors(THREE.Object3D.DEFAULT_UP, SUN_OFFSET).normalize();
const SUN_UP = new THREE.Vector3().crossVectors(SUN_OFFSET, SUN_SIDE).normalize();

// --- camera ------------------------------------------------------------------
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 520);
camera.rotation.order = 'YXZ';
const MOUSE_SENSITIVITY = 0.0017; // radians per pixel
const MOUSE_EASE = 15;            // the view glides after the mouse instead of jumping
const MOUSE_SPIKE = 140;          // browsers sometimes report one huge jump
const KEY_TURN = 1.55;            // radians per second
const FOCUS_HEIGHT = 1.15 * METER;
const TITLE = { dist: 3.9 * METER, height: FOCUS_HEIGHT * 0.86, side: 0, fov: 50, pitch: 0.1 };
const TALK = { dist: 4.4 * METER, height: FOCUS_HEIGHT * 0.55, side: 0, fov: 50 }; // aiming low lifts both speakers above the text
const BOOK = { dist: 3.5 * METER, height: FOCUS_HEIGHT * 0.84, side: 0, fov: 46 };
const TALK_ANGLE = 1.1;
const TALK_RANGE = 2.5 * METER;
const cam = { yaw: 0, pitch: TITLE.pitch, dist: TITLE.dist };
const rig = { ...TITLE };                  // what the camera uses now; glides toward the chosen view
const focus = new THREE.Vector3();
const look = { x: 0, y: 0, turn: 0 };      // mouse movement still to be shown, and key-turning speed
const clamp = THREE.MathUtils.clamp;
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const camDir = new THREE.Vector3();
let camReach = cam.dist; // distance actually used after obstacles pull the camera in
let heroAt = 0.5;        // where the hero stands across the screen, 0 (left) to 1 (right)
let homing = 0;          // seconds left of swinging back behind the hero
let clock = 0, frame = 0;

const input = new Input(renderer.domElement);
const fx = new Effects(scene, camera);
const hud = new Hud();
const dialog = new Dialog();
const cutscene = new Cutscene(camera);
const settings = new Settings();
const hero = new Hero(); // who is played, with level, bag, weapon, looks and quests, kept between visits
const SAVE_EVERY = 5;
let world, player, hands, boss, quests, stage, game, minimap, ambience, journey;
let view; // the entry of VIEWS in use
let mode = 'loading';
let cursorFree = false; // Tab shows the mouse cursor without pausing
let started = false;
let talkingTo = null;
let unsaved = 0;        // seconds since the last save

// Colours and skills on the screen belong to the character being played.
function introduce({ kind }) {
  document.body.dataset.hero = kind.id;
  hud.learn(kind);
}
introduce(hero);

const sharpness = () => renderer.setPixelRatio((Math.min(devicePixelRatio, 2) * settings.values.resolution * smooth.scale) / 100);
const smooth = new Smooth(sharpness);

settings.watch((s) => {
  smooth.reset();
  sharpness();
  sun.castShadow = s.shadows !== 'off';
  const size = s.shadows === 'high' ? 2048 : 1024;
  if (sun.shadow.mapSize.x !== size) {
    sun.shadow.mapSize.setScalar(size);
    sun.shadow.map?.dispose();
    sun.shadow.map = null; // three makes a new one at the new size
  }
  Object.assign(fx.options, { shake: s.shake, numbers: s.numbers, softFlashes: s.softFlashes });
  document.body.classList.toggle('soft', s.softFlashes);
  hud.fpsEl.hidden = !s.showFps;
  if (world) world.grass.mesh.visible = s.grass;
  if (view !== VIEWS[s.camera]) {
    view = VIEWS[s.camera] ?? VIEWS.free;
    if (started) useView();
  }
});

function useView() {
  cam.dist = view.dist[0];
  cam.pitch = view.pitch[0];
}

function nextView() {
  const ids = Object.keys(VIEWS);
  settings.set({ camera: ids[(ids.indexOf(settings.values.camera) + 1) % ids.length] });
  hud.toast(`Kamera: ${view.name}`);
}

function readCameraInput(dt) {
  const s = settings.values;
  look.x += clamp(input.mouseDX, -MOUSE_SPIKE, MOUSE_SPIKE);
  look.y += clamp(input.mouseDY, -MOUSE_SPIKE, MOUSE_SPIKE);
  const k = 1 - Math.exp(-dt * MOUSE_EASE);
  const dx = look.x * k, dy = look.y * k;
  look.x -= dx;
  look.y -= dy;
  const speed = (MOUSE_SENSITIVITY * s.sensitivity) / 100;

  // turning with the keys picks up and slows down softly
  const side = input.down('ArrowRight') - input.down('ArrowLeft');
  const wanted = game.controls.steer ? (side * KEY_TURN * s.turnSpeed) / 100 : 0;
  look.turn += (wanted - look.turn) * (1 - Math.exp(-dt * 9));

  cam.yaw -= dx * speed + look.turn * dt;
  cam.pitch = clamp(cam.pitch + dy * speed * (s.invertY ? -1 : 1), view.pitch[1], view.pitch[2]);
  cam.dist = clamp(cam.dist + input.wheel * 0.006, view.dist[1], view.dist[2]);
}

function placeCamera(dt) {
  const p = player.position;
  const partner = mode === 'talk' && talkingTo?.root.position;
  const toward = (rate) => 1 - Math.exp(-dt * rate);
  let want = { ...view, dist: cam.dist };
  if (mode === 'title') {
    // The hero walks about in front of a camera that only sways a little.
    cam.yaw = calm.matches ? 0 : Math.sin(clock * 0.25) * 0.07;
    cam.pitch = TITLE.pitch;
    want = { ...TITLE, dist: TITLE.dist * (menu.page ? 1.4 : 1) }; // step back when a page leaves less room or skills are shown
    focus.set(player.spawnPoint.x, 0, player.spawnPoint.z);
  } else {
    if (mode === 'book') {
      want = { ...BOOK, dist: BOOK.dist * (book.page === 'pet' ? 1.4 : 1) }; // he turns to the camera, the camera only comes closer
      cam.pitch += (0.12 - cam.pitch) * toward(5);
    } else if (partner) {
      // swing to the side so the hero doesn't hide who he is talking to
      want = TALK;
      const line = Math.atan2(p.x - partner.x, p.z - partner.z);
      const off = wrapAngle(cam.yaw - line);
      cam.yaw += wrapAngle(line + (off < 0 ? -1 : 1) * TALK_ANGLE - cam.yaw) * toward(4);
      cam.pitch += (0.22 - cam.pitch) * toward(4);
    } else if (homing > 0) {
      homing -= dt;
      cam.yaw += wrapAngle(player.facingTarget + Math.PI - cam.yaw) * toward(7);
      cam.pitch += (view.pitch[0] - cam.pitch) * toward(5);
    }
    // Follow closely on the ground but soften height, so jumps don't jolt the view.
    const close = view.dist[0] === 0 && !partner && mode !== 'book';
    const k = toward(partner || homing > 0 ? 7 : close ? 60 : 18);
    focus.x += ((partner ? (p.x + partner.x) / 2 : p.x) - focus.x) * k;
    focus.z += ((partner ? (p.z + partner.z) / 2 : p.z) - focus.z) * k;
    focus.y += (p.y - focus.y) * toward(close ? 25 : 6);
  }
  const glide = toward(partner ? 4 : 7);
  for (const key of ['dist', 'height', 'side', 'fov']) rig[key] += (want[key] - rig[key]) * glide;
  player.hideHead(rig.dist < 0.9);
  hands.update(dt, rig.dist < 0.9 && mode !== 'scene');

  camDir.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch));
  const aim = camera.position.copy(focus);
  aim.y += rig.height;
  aim.x += Math.cos(cam.yaw) * rig.side;
  aim.z -= Math.sin(cam.yaw) * rig.side;
  // If something solid sits between the hero and the camera, move the camera in front of it at
  // once; ease back out once the view is clear.
  const free = rig.dist < 1 ? rig.dist : Math.max(1.2, world.clearDistance(aim, camDir, rig.dist + 0.3) - 0.3);
  camReach = free < camReach ? free : camReach + (free - camReach) * toward(4);
  aim.addScaledVector(camDir, camReach).add(fx.shakeOffset);
  aim.y = Math.max(0.35, aim.y);
  camera.rotation.set(-cam.pitch, cam.yaw, 0);

  // Slide the picture sideways so the menu doesn't cover the hero.
  heroAt += ((mode === 'title' ? menu.freeCenter : mode === 'book' ? book.freeCenter : 0.5) - heroAt) * toward(5);
  camera.fov = rig.fov;
  camera.setViewOffset(innerWidth, innerHeight, (0.5 - heroAt) * innerWidth, 0, innerWidth, innerHeight);
  cutscene.update(dt);
  placeSun(cutscene.active ? cutscene.look : p);
}

// The shadow picture follows in whole pixels, so shadow edges don't shimmer.
function placeSun(p) {
  const pixel = (SHADOW_REACH * 2) / sun.shadow.mapSize.x;
  const side = p.dot(SUN_SIDE), up = p.dot(SUN_UP);
  sun.target.position.copy(p)
    .addScaledVector(SUN_SIDE, Math.round(side / pixel) * pixel - side)
    .addScaledVector(SUN_UP, Math.round(up / pixel) * pixel - up);
  sun.position.copy(sun.target.position).add(SUN_OFFSET);
}

// --- modes: loading → title → play ⇄ pause / talk / scene / book ---------------
function setMode(value) {
  mode = value;
  document.body.dataset.mode = value;
  input.enabled = value === 'play';
  input.justPressed.clear(); // the key that closed a menu or conversation shouldn't also act in the game
}

async function captureMouse() {
  setCursor(false);
  try {
    await renderer.domElement.requestPointerLock();
  } catch {
    // Refused (e.g. clicked again right after Esc): hold the right button to look around.
  }
}

function setCursor(free) {
  cursorFree = free;
  hud.hintEl.classList.toggle('on', free);
  hud.hintEl.textContent = free ? 'kembali bermain' : 'kursor';
}

function resume() {
  menu.hide();
  setMode('play');
  captureMouse();
}

const menu = new Menu(settings, hero, {
  onPlay() {
    if (!started) beginGame();
    resume();
  },
  onMove: (id) => mode === 'title' && stage.perform(id),
  onChoose: chooseHero,
  onLook: () => player.dress(),
  onBag() {
    menu.hide();
    openBook('bag');
  },
});

const book = new Book({
  onClose() {
    hero.save();
    if (view.steer) player.facingTarget = cam.yaw + Math.PI;
    resume();
  },
});

function openBook(page, options) {
  if (!player.alive) return;
  setMode('book');
  if (input.locked) document.exitPointerLock();
  player.facingTarget = cam.yaw;
  book.open(page, game, options);
}

// On the title page: whoever stands there becomes someone else and shows off.
async function chooseHero(id) {
  hero.load(id);
  introduce(hero);
  quests.load();
  stage.reset();
  await player.become();
  if (hero.kind.id !== id || mode !== 'title') return; // already someone else
  game.pet.wear(game);
  hero.kind.arrive(fx, player.chest);
  stage.perform(hero.kind.show);
}

// The hero vanishes in a flash and is summoned with the spawn effect.
function beginGame() {
  started = true;
  hero.save();
  hero.kind.arrive(fx, player.chest);
  player.position.copy(player.spawnPoint);
  player.facing = player.facingTarget = Math.PI;
  cam.yaw = 0;
  useView();
  player.beginSpawn(fx);
}

function pause(page) {
  hero.save();
  setMode('pause');
  menu.show('pause', page);
  if (input.locked) document.exitPointerLock();
}

document.addEventListener('pointerlockchange', () => {
  if (!input.locked && mode === 'play' && !cursorFree) pause();
});
// Clicking the world captures the mouse again if it got away. After Tab that click only goes
// back to playing; it doesn't attack.
renderer.domElement.addEventListener('mousedown', (e) => {
  if (mode !== 'play' || input.locked || e.button !== 0) return;
  if (cursorFree) e.stopImmediatePropagation();
  captureMouse();
}, { capture: true });
addEventListener('keydown', (e) => {
  if (mode !== 'play' || e.repeat) return;
  if (e.code === 'Escape') pause();
  else if (e.code === 'KeyM') pause('map');
  else if (e.code === 'KeyJ') pause('quests');
  else if (e.code === 'KeyV') nextView();
  else if (e.code === 'KeyT') hud.toggleQuest();
  else if (e.code === 'KeyG') quests.trackNext();
  else if (e.code === 'KeyI') openBook('bag');
  else if (e.code === 'KeyC') openBook('hero');
  else if (e.code === 'KeyP') openBook('pet');
  else if (e.code === 'Digit1') player.consume('hp', game);
  else if (e.code === 'Digit2') player.consume('mp', game);
  else if (e.code === 'Tab') {
    if (!input.locked) return captureMouse();
    setCursor(true);
    document.exitPointerLock();
  }
});
hud.onDrink = (item) => mode === 'play' && player.consume(item, game);
addEventListener('pagehide', () => started && hero.save());

// --- F: talk, pick up, dig, wake the king -------------------------------------
function findAction() {
  if (!player.alive || player.action || !player.grounded) return null;
  const distance = (at) => Math.hypot(at.x - player.position.x, at.z - player.position.z);
  const npc = world.npcs.filter((n) => distance(n.root.position) < TALK_RANGE).sort((a, b) => distance(a.root.position) - distance(b.root.position))[0];
  if (npc) return { text: `Bicara dengan ${npc.name}`, run: () => talkTo(npc) };
  const thing = game.gather.near(player.position);
  if (thing) return { text: `Ambil ${ITEMS[thing.item].name.toLowerCase()}`, run: () => game.gather.take(thing, game) };
  const spot = game.mining.near(player.position);
  if (spot) return { text: `Cangkul ${KINDS[spot.kind].name}`, run: () => player.dig(spot) };
  if (boss.state === 'dormant' && distance(world.altar) < 4.2) return { text: 'Cabut pedang Raja Tengkorak', run: wakeKing };
  return null;
}

function talkTo(npc) {
  talkingTo = npc;
  setMode('talk');
  if (input.locked) document.exitPointerLock();
  player.facingTarget = Math.atan2(npc.root.position.x - player.position.x, npc.root.position.z - player.position.z);
  let next; // what follows the conversation
  const forge = {
    'Pandai Besi': [{ text: 'Tempa senjata', run: () => (next = () => openBook('forge', { atForge: true })) }],
    'Penjaga Arunika': [{ text: 'Antar aku pulang ke desa', run: () => (next = goHome) }],
  }[npc.name] ?? [];
  const say = (lines, choices = [{ text: 'Selesai' }]) => dialog.open({ name: npc.name, role: npc.role, lines: lines.map((line) => line.replaceAll('{nama}', hero.name)), choices, onClose: () => endTalk(next) });
  const topic = quests.topic(npc);
  if (!topic) return say(SMALL_TALK[npc.name], [...forge, { text: 'Selesai' }]);

  const { quest, part } = topic;
  say(quest.talk[part], {
    available: [{ text: 'Terima misi', run: () => { quests.accept(quest); say(quest.talk.accepted); } }, ...forge, { text: 'Nanti dulu' }],
    active: [...forge, { text: 'Selesai' }],
    ready: [{ text: 'Ambil hadiah', run: () => quests.complete(quest, game) }],
    deliver: [{ text: 'Serahkan', run: () => quests.delivered(npc) }],
  }[part]);
}

function endTalk(next) {
  talkingTo = null;
  if (next) return next();
  if (view.steer) homing = 0.8;
  setMode('play');
  captureMouse();
}

// The guard at the closed city gate knows a short way back.
function goHome() {
  hero.kind.arrive(fx, player.chest);
  player.position.copy(journey.home);
  focus.copy(journey.home); // or the camera would fly along the whole road
  hero.kind.arrive(fx, player.chest);
  endTalk();
}

// The camera leaves the hero, watches the king rise, and comes back for the fight.
function wakeKing() {
  setMode('scene');
  const { x, z } = boss.home;
  const spot = (dx, y, dz) => new THREE.Vector3(x + dx, y, z + dz);
  player.facingTarget = Math.atan2(x - player.position.x, z - player.position.z);
  world.kingSword.visible = false;
  fx.bolt(world.altar.clone().setY(30), world.altar.clone().setY(1), { width: 1, life: 0.4, branches: 4, jag: 0.12, depth: 6, color: 0xb56bff });
  fx.flash(world.altar, 0xb56bff, 80, 5);
  fx.shake(0.6);
  cutscene.play({
    shots: [
      { time: 1.3, from: spot(-8, 4.4, -7), to: spot(-7, 3.6, -7), look: spot(0, 0.5, 0) },
      { time: 2.9, from: spot(-7, 3.6, -7), to: spot(-4.6, 2, -6.4), look: spot(0, 0.5, 0), lookTo: spot(0, 2.7, 0), start: () => boss.awaken(fx) },
      { time: 2.7, from: spot(-2.6, 0.9, -7.2), to: spot(-1.4, 1.3, -6), look: spot(0, 3.5, 0), card: [boss.name, boss.type.title], start() {
        boss.roar(fx);
        fx.flash(spot(-2.5, 2.2, -5), 0xe4d0ff, 70, 0.35); // lights up his face
      } },
    ],
    onEnd() {
      fx.flash(boss.home, COLORS.curse, 71, 8);
      boss.startFight();
      hud.showBoss(boss);
      homing = 0.8;
      setMode('play');
    },
  });
}

// --- start -------------------------------------------------------------------
// Where enemies lie in wait, measured from the middle of each place.
const { camp, ruins, mushrooms, tomb, mine } = PLACES;
const at = (place, type, dx, dz, facing = 0) => ({ type, x: place.x + dx, z: place.z + dz, facing, summoned: place === tomb });
const ENEMIES = [
  at(camp, 'kroco', -9, 10, -0.8), at(camp, 'prajurit', -4, 5, -0.8), at(camp, 'pencuri', 5, 7, -1.2), at(camp, 'penyihir', 2, -5, -0.4),
  at(ruins, 'prajurit', -8, 0, -1.6), at(ruins, 'pemanah', -3, -5, -1.6), at(ruins, 'pemanah', 2, 7, -1.9), at(ruins, 'penyihir', 2, -1, -1.6),
  at(mushrooms, 'kroco', -5, 1, 0.4), at(mushrooms, 'kroco', 5, 6, -0.6), at(mushrooms, 'pencuri', -2, 8, 0.2),
  at(mine, 'kroco', 6, 8, -0.6), at(mine, 'kroco', -8, 6, 0.6), at(mine, 'prajurit', 9, -3, -1.2),
  at(tomb, 'kroco', -7, 2), at(tomb, 'kroco', 7, 2), at(tomb, 'pemanah', 0, 9, 3.1),
];

async function start() {
  let enemies, projectiles;
  try {
    preloadSprites();
    [world, player, boss, projectiles, ...enemies] = await Promise.all([
      World.create(scene), Player.create(scene, hero), Boss.create(), Projectiles.create(scene), ...ENEMIES.map((e) => Enemy.create(e)),
    ]);
  } catch (err) {
    loading.fail();
    console.error(err);
    return;
  }
  boss.minions = enemies.filter((e) => e.summoned);
  enemies.push(boss, ...wildlife(world));
  player.position.copy(player.spawnPoint);
  focus.copy(player.spawnPoint);
  scene.add(player.mesh, ...enemies.map((e) => e.root));
  const loot = new Loot(scene);
  const gather = new Gather(scene, world), mining = new Mining(scene);
  quests = new Quests(scene, world, { hud, gather, mining, hero });
  stage = new Stage(player.spawnPoint);
  hands = new Hands(camera, player);
  scene.add(camera);
  minimap = new Minimap(hud.minimapEl, world);
  ambience = new Ambience(scene, world, { sun, glow, sky });
  journey = new Journey(player);
  game = { world, player, enemies, boss, projectiles, shots: new Shots(scene), fx, hud, loot, gather, mining, quests, pet: new Companion(scene), controls: {}, icons: drawIcons(renderer) };
  game.pet.wear(game);
  menu.game = game;
  world.grass.mesh.visible = settings.values.grass;
  for (const enemy of enemies) {
    enemy.onDeath = ({ position, type, summoned }) => {
      if (type.pet) {
        loot.drop(position.clone().setY(0), { gold: rand(type.gold), items: [eggOf(type.id), ...(Math.random() < 0.4 ? ['hp'] : [])] });
        return player.gainXp(type.xp, game);
      }
      const king = type.id === 'raja', parts = king ? 4 : 1; // the king leaves a whole pile
      for (let i = 0; i < parts && !summoned; i++) {
        const items = [Math.random() < 0.5 ? 'hp' : 'mp'];
        if (king || Math.random() < 0.6) items.push('tulang');
        if (king || Math.random() < type.core) items.push('inti');
        loot.drop(position.clone().setY(0), { gold: Math.round(rand(type.gold) / parts), items });
      }
      quests.enemyKilled(type.id);
      if (!summoned) player.gainXp(type.xp, game);
    };
  }

  // Prepare the graphics card while the loading screen still shows, so nothing stutters later.
  await loading.step(0.84, 'Melukis lembah');
  prepare(scene);
  placeCamera(0.016);
  await renderer.compileAsync(scene, camera);
  await loading.step(0.94, 'Membangunkan para pahlawan');
  player.appear();
  setMode('title');
  update(0.016);
  draw();
  menu.show('title');
  loading.finish();
  fx.after(0.9, () => hero.kind.arrive(fx, player.chest));

  // Handle for poking at the game from the browser console while developing. step(2) runs two
  // seconds of game at once, which also works while the tab is in the background.
  if (import.meta.env.DEV) {
    const step = (seconds) => {
      for (let t = 0; t < seconds; t += 1 / 60) update(1 / 60);
      draw();
    };
    window.__game = { ...game, hero, book, openBook, cam, rig, camera, scene, renderer, dialog, menu, cutscene, settings, smooth, step, wakeKing };
  }

  const timer = new THREE.Timer();
  timer.connect(document); // pauses the clock while the tab is hidden
  renderer.setAnimationLoop((time) => {
    timer.update(time);
    if (mode === 'play' && settings.values.smooth) smooth.frame(timer.getDelta());
    update(Math.min(timer.getDelta(), 0.05));
    draw();
    if (settings.values.showFps) hud.countFrame(timer.getDelta());
  });
}

function update(dt) {
  clock += dt;
  // Game time stops while paused and nearly stops during hit-stop.
  let gdt = mode === 'pause' ? 0 : dt;
  if (fx.freeze > 0) {
    fx.freeze -= dt;
    gdt *= 0.05;
  }

  const playing = mode === 'play';
  game.controls = { steer: playing && !!view.steer && homing <= 0, live: playing || mode === 'title' };
  if (playing) {
    readCameraInput(dt);
    const action = findAction();
    hud.showPrompt(action?.text);
    if (action && input.pressed(...KEYS.use)) action.run();
    unsaved += dt;
    if (unsaved > SAVE_EVERY) {
      unsaved = 0;
      hero.save();
    }
  }
  if (mode === 'title') stage.update(gdt, player, cam.yaw);
  player.update(gdt, mode === 'title' ? stage : input, cam.yaw, game);
  game.pet.update(gdt, game, playing);
  if (playing) {
    for (const e of game.enemies) e.update(gdt, game);
    journey.update(game);
  }
  if (mode === 'scene') boss.anim.update(gdt);
  if (hud.boss && (boss.state === 'dormant' || (boss.state === 'dead' && boss.timer > 1.6))) hud.showBoss(null);
  world.kingSword.visible = boss.state === 'dormant' && mode !== 'scene';
  game.projectiles.update(playing ? gdt : 0, game);
  game.shots.update(game.controls.live ? gdt : 0, game);
  game.loot.update(gdt, game);
  game.gather.update(gdt, player.position, fx);
  game.mining.update(gdt, player.position, fx);
  placeCamera(dt);
  quests.update(gdt, camera, view.close, game, (playing && !hud.boss) || mode === 'pause');
  world.update(gdt, focus, player.position);
  ambience.update(gdt, player, fx);
  fx.update(gdt);
  dialog.update(dt);
  hud.update(gdt, player);
  hud.showPet(game.pet, game.icons);
  if (playing) minimap.update(dt, cam.yaw, game);
  input.endFrame();
}

function draw() {
  sky.follow(camera);
  sun.shadow.needsUpdate = frame++ % 2 === 0;
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}
start();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  labelRenderer.setSize(innerWidth, innerHeight);
});
