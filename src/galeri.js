import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { instance } from './assets.js';
import { CATEGORIES, LOADOUT, BUILDING_COLORS, building } from './assetList.js';
import { createCharacter } from './characters/kaykit.js';

// ---- scene ---------------------------------------------------------------------
const view = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
view.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
Object.assign(labelRenderer.domElement.style, { position: 'absolute', top: '0', pointerEvents: 'none' });
view.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdfe9ee);

const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 500);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxPolarAngle = Math.PI * 0.52;

scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9a7a, 1.8));
const sun = new THREE.DirectionalLight(0xfff4e0, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

const ground = new THREE.Mesh(new THREE.CircleGeometry(200, 64), new THREE.MeshStandardMaterial({ color: 0xcfd9c4 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
// 1 m grid so sizes can be judged at a glance
const grid = new THREE.GridHelper(60, 60, 0x9aa890, 0xb5c2aa);
grid.position.y = 0.002;
scene.add(grid);

const content = new THREE.Group();
scene.add(content);

// ---- state ---------------------------------------------------------------------
let mixers = [];
let loadToken = 0;
const current = { cat: CATEGORIES[0], item: CATEGORIES[0].items[0], all: false, color: 'red' };

const $ = (id) => document.getElementById(id);
const fmt = (v) => v.toLocaleString('id-ID', { maximumFractionDigits: 2 });

function setInfo(name, meta) {
  $('name').textContent = name;
  $('meta').textContent = meta;
}

const pathOf = (item) => (item.colored ? building(item.colored, current.color) : item.path);

async function load(cat, item) {
  if (!cat.animated) return instance(pathOf(item));
  const { root, clips } = await createCharacter(item.path, { hold: LOADOUT[item.name] ?? {} });
  const mixer = new THREE.AnimationMixer(root);
  root.userData.mixer = mixer;
  root.userData.clips = clips;
  playClip(root, 'Idle_A');
  return root;
}

function playClip(obj, name) {
  const { mixer, clips } = obj.userData;
  const clip = clips.get(name);
  if (!clip) return;
  mixer.stopAllAction();
  mixer.clipAction(clip).reset().play();
  mixer.update(0);
}

function measure(obj) {
  obj.updateMatrixWorld(true);
  return new THREE.Box3().setFromObject(obj);
}

function triangles(obj) {
  let n = 0;
  obj.traverse((o) => {
    if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  });
  return Math.round(n);
}

function clear() {
  content.clear(); // CSS2DObjects remove their DOM labels when detached
  mixers = [];
}

function addObject(obj) {
  content.add(obj);
  if (obj.userData.mixer) mixers.push(obj.userData.mixer);
}

function label(text, box) {
  const div = document.createElement('div');
  div.className = 'label';
  div.textContent = text;
  const tag = new CSS2DObject(div);
  tag.position.set((box.min.x + box.max.x) / 2, box.max.y + 0.15, (box.min.z + box.max.z) / 2);
  content.add(tag);
}

function frame(box) {
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const r = Math.max(sphere.radius, 0.4);
  const dist = (r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.05;
  controls.target.copy(sphere.center);
  camera.position.copy(sphere.center).add(new THREE.Vector3(0.5, 0.35, 1).normalize().multiplyScalar(dist));
  camera.near = dist / 200;
  camera.far = dist * 30;
  camera.updateProjectionMatrix();
  controls.update();

  sun.target.position.copy(sphere.center);
  sun.position.copy(sphere.center).add(new THREE.Vector3(0.6, 1, 0.8).multiplyScalar(r * 2.5));
  Object.assign(sun.shadow.camera, { left: -r * 1.6, right: r * 1.6, top: r * 1.6, bottom: -r * 1.6, near: 0.1, far: r * 8 });
  sun.shadow.camera.updateProjectionMatrix();
}

function setLoading(on) {
  $('loading').hidden = !on;
}

// ---- single model ------------------------------------------------------------------
async function showOne(cat, item) {
  const token = ++loadToken;
  Object.assign(current, { cat, item, all: false });
  highlight();
  setLoading(true);
  try {
    const obj = await load(cat, item);
    if (token !== loadToken) return;
    clear();
    addObject(obj);
    const box = measure(obj);
    frame(box);
    const size = box.getSize(new THREE.Vector3());
    setInfo(item.name, `${fmt(size.x)} × ${fmt(size.y)} × ${fmt(size.z)} m (lebar × tinggi × dalam) · ${triangles(obj).toLocaleString('id-ID')} segitiga`);
    showAnimations(cat.animated ? obj : null);
    showColors(cat);
  } catch (err) {
    setInfo(item.name, `Gagal dimuat: ${err.message}`);
  } finally {
    if (token === loadToken) setLoading(false);
  }
}

// ---- whole category side by side, with the Knight for scale ----------------------------------
async function showAll(cat) {
  const token = ++loadToken;
  Object.assign(current, { cat, item: null, all: true });
  highlight();
  setLoading(true);
  try {
    const entries = cat.items.map((item) => ({ name: item.name, promise: load(cat, item) }));
    if (cat.id !== 'karakter') entries.unshift({ name: 'Knight (acuan ukuran)', promise: load(CATEGORIES[0], CATEGORIES[0].items[0]) });
    const objs = await Promise.all(entries.map((e) => e.promise));
    if (token !== loadToken) return;
    clear();

    const boxes = objs.map(measure);
    const sizes = boxes.map((b) => b.getSize(new THREE.Vector3()));
    const gap = Math.max(0.5, Math.max(...sizes.map((s) => Math.max(s.x, s.z))) * 0.2);
    const cols = Math.ceil(Math.sqrt(objs.length * 1.8));
    let x = 0, z = 0, rowDepth = 0;
    objs.forEach((obj, i) => {
      if (i > 0 && i % cols === 0) {
        x = 0;
        z -= rowDepth + gap;
        rowDepth = 0;
      }
      const b = boxes[i];
      obj.position.x += x - b.min.x;
      obj.position.z += z - b.max.z;
      x += sizes[i].x + gap;
      rowDepth = Math.max(rowDepth, sizes[i].z);
      addObject(obj);
      label(entries[i].name, measure(obj));
    });

    const all = measure(content);
    const shift = all.getCenter(new THREE.Vector3()).setY(0);
    for (const child of content.children) child.position.sub(shift);
    frame(measure(content));
    setInfo(cat.label, `${cat.items.length} model · kotak lantai = 1 m`);
    showAnimations(null, cat.animated ? content.children.filter((c) => c.userData.mixer) : null);
    showColors(cat);
  } catch (err) {
    setInfo(cat.label, `Gagal dimuat: ${err.message}`);
  } finally {
    if (token === loadToken) setLoading(false);
  }
}

// ---- side panels -------------------------------------------------------------------
function showAnimations(obj, group) {
  const panel = $('anims');
  panel.replaceChildren();
  const targets = obj ? [obj] : group;
  panel.hidden = !targets?.length;
  if (panel.hidden) return;
  const names = [...targets[0].userData.clips.keys()].sort();
  for (const name of names) {
    const chip = document.createElement('button');
    chip.className = 'chip' + (name === 'Idle_A' ? ' on' : '');
    chip.textContent = name;
    chip.onclick = () => {
      for (const t of targets) playClip(t, name);
      for (const c of panel.children) c.classList.toggle('on', c === chip);
    };
    panel.appendChild(chip);
  }
}

function showColors(cat) {
  const box = $('colors');
  box.hidden = cat.id !== 'bangunan';
  if (box.hidden) return;
  box.replaceChildren();
  for (const color of BUILDING_COLORS) {
    const chip = document.createElement('button');
    chip.className = 'chip' + (color === current.color ? ' on' : '');
    chip.textContent = `atap ${color}`;
    chip.onclick = () => {
      current.color = color;
      if (current.all) showAll(current.cat);
      else showOne(current.cat, current.item);
    };
    box.appendChild(chip);
  }
}

function highlight() {
  for (const b of document.querySelectorAll('.items button')) {
    const on = current.all
      ? b.dataset.cat === current.cat.id && b.dataset.all === '1'
      : b.dataset.cat === current.cat.id && b.dataset.item === current.item?.name;
    b.classList.toggle('on', on);
  }
}

function buildSidebar() {
  const nav = $('cats');
  CATEGORIES.forEach((cat, i) => {
    const details = document.createElement('details');
    details.open = i === 0;
    details.innerHTML = `<summary>${cat.label}<span class="n">${cat.items.length}</span></summary>`;
    const list = document.createElement('div');
    list.className = 'items';
    const all = document.createElement('button');
    all.className = 'all';
    all.textContent = 'Bandingkan semua →';
    all.dataset.cat = cat.id;
    all.dataset.all = '1';
    all.onclick = () => showAll(cat);
    list.appendChild(all);
    for (const item of cat.items) {
      const b = document.createElement('button');
      b.textContent = item.name;
      b.dataset.cat = cat.id;
      b.dataset.item = item.name;
      b.onclick = () => showOne(cat, item);
      list.appendChild(b);
    }
    details.appendChild(list);
    nav.appendChild(details);
  });
}

// ---- loop ---------------------------------------------------------------------
function resize() {
  const w = view.clientWidth, h = view.clientHeight;
  renderer.setSize(w, h);
  labelRenderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const timer = new THREE.Timer();
timer.connect(document);
renderer.setAnimationLoop((time) => {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.05);
  for (const m of mixers) m.update(dt);
  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
});

buildSidebar();
showOne(current.cat, current.item);
