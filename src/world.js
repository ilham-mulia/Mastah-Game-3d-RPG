import * as THREE from 'three';
import { instance, loadGLTF, packMaterial } from './assets.js';
import { building, TREES, BUSHES, ROCKS } from './assetList.js';
import { HALF, PLACES, HOUSES, HILLS, DIGS, SIGNS, GATE_Z, BRIDGES, RIVER_HALF, PORTALS, riverX, riverHalf, seeded, nearestWay, keepInside } from './map.js';
import { Batch, placement } from './world/batch.js';
import { paintValley, paintWilds, paintTown, valleyMask, wildsMask, buildLands, buildRiver, buildLava, buildFloors, bridgeCovers, isOpenGround } from './world/ground.js';
import { buildWilds } from './world/wilds.js';
import { buildCity, carriage } from './world/city.js';
import { buildRooms } from './world/rooms.js';
import { buildDungeon } from './world/dungeon.js';
import { Magic } from './world/magic.js';
import { PEOPLE } from './data/people.js';
import { SAKURA, AUTUMN } from './world/leaves.js';
import { Grass } from './world/grass.js';
import * as props from './world/props.js';
import { buildSigns } from './world/signs.js';
import { Butterflies } from './world/butterflies.js';
import { KINDS } from './mining.js';
import { NPC } from './npc.js';

const BUILDING_SCALE = 6;    // the medieval pack is board-game sized
const PROP_SCALE = 5;
const WALL_SCALE = 4;
const medieval = (path) => `medieval/${path}.gltf`;
const deco = (name) => medieval(`decoration/props/${name}`);

// The geometry of a model, ready to be copied into a batch.
const stills = new Map();
function still(path) {
  if (!stills.has(path)) {
    stills.set(path, loadGLTF(path).then((gltf) => {
      gltf.scene.updateMatrixWorld(true);
      const meshes = [];
      gltf.scene.traverse((o) => o.isMesh && meshes.push({ geometry: o.geometry, matrix: o.matrixWorld.clone() }));
      return { meshes, box: new THREE.Box3().setFromObject(gltf.scene) };
    }));
  }
  return stills.get(path);
}

const between = new THREE.Vector3();
const HERO_TOP = 2.2; // what hangs higher than this doesn't stop him
const POST = 0.8;     // distance between the posts of an outline
const CELL = 8;       // colliders are looked up in squares of this size

// The world is drawn in strips from north to south; those far from the hero are left out.
const STRIPS = [-Infinity, -2, 62, 100, 215, 330, 445, 590, 820, 1500, Infinity];
const SEE = 125;
const HIDDEN = { 0: 74, 1: 50, 6: 40 }; // from the south, walls and forest hide these earlier
const MEET = 78;         // villagers farther away than this aren't there
const stripAt = (z) => STRIPS.findIndex((from, i) => z < STRIPS[i + 1]);

// Nothing random grows on top of these.
const RESERVED = [...Object.values(DIGS).flat().map(([x, z]) => [x, z, 3.2]), ...HILLS.map(([, x, z, size]) => [x, z, size * 1.15]), ...SIGNS.map(({ x, z }) => [x, z, 2]), [8.5, 58, 4], [PORTALS.valley.x, PORTALS.valley.z, 5]];

export class World {
  static async create(scene) {
    const world = new World(scene);
    await world.build();
    return world;
  }

  constructor(scene) {
    this.scene = scene;
    // { circle: true, x, z, r, h } or oriented boxes { x, z, hx, hz, cos, sin, h }, with `round` corners
    this.colliders = [];
    this.npcs = [];
    this.clouds = [];
    this.spinners = [];   // windmill and watermill: { part, speed, axis }
    this.fires = [];      // places that burn, smoke or glow: { kind, at }, drawn by ambience.js
    this.trees = [];      // for the map page
    this.meadows = [];    // where flowers grow and butterflies fly
    this.rnd = seeded(42);
    this.time = { value: 0 };
    this.hero = { value: new THREE.Vector3() };
    // Everything that stands still is drawn in a few batches.
    this.strips = STRIPS.slice(1).map(() => ({
      trees: new Batch(), plants: new Batch({ castShadow: false }),
      built: new Batch(), scenery: new Batch({ castShadow: false }), crafted: new Batch(),
    }));
    this.horizon = new Batch({ castShadow: false }); // mountains, always there
  }

  batch(name, { z = 0 }) {
    return name === 'horizon' ? this.horizon : this.strips[stripAt(z)][name];
  }

  async build() {
    const valley = paintValley();
    this.paintings = [valley, paintWilds(valley), paintTown()];
    this.grounds = buildLands(this.scene, this.paintings);
    buildRiver(this.scene, this.time);
    buildLava(this.scene, this.time);
    buildFloors(this.scene);
    this.grass = new Grass(this.scene, this.grounds, [valleyMask(), wildsMask()], this.time);
    await Promise.all([
      this.buildVillage(), this.buildPeople(), this.buildRiverside(), this.buildFarm(), this.buildCamp(),
      this.buildRuins(), this.buildTomb(), this.buildMushrooms(), this.buildMine(), this.buildForest(), this.buildHorizon(), buildWilds(this), buildCity(this), buildDungeon(this),
    ]);
    buildRooms(this);
    this.magic = await Magic.create(this, this.scene);
    for (const [kind, { stone }] of Object.entries(KINDS)) {
      const geometry = stone?.();
      for (const [x, z] of geometry ? DIGS[kind] : []) this.craft(geometry, { x, z, rot: x, collide: 'round' });
    }
    buildSigns(this.scene, SIGNS, (geometry, spot) => this.craft(geometry, spot));
    this.butterflies = new Butterflies(this.scene, this.meadows, this.time);
    const nature = packMaterial('nature'), medievalPack = packMaterial('medieval');
    this.letTreesFade(nature);
    const materials = { trees: nature, plants: nature, built: medievalPack, scenery: medievalPack, crafted: props.craftedMaterial };
    this.meshes = this.strips.map((strip) => Object.entries(strip).map(([name, batch]) => batch.build(this.scene, materials[name])).filter(Boolean));
    this.horizon.build(this.scene, medievalPack);
  }

  // ---- helpers -------------------------------------------------------------------

  // A still copy of a model. collide: 'box', 'round' (a box without corners), 'outline' (follows its
  // walls, for odd shapes) or a radius.
  async put(batch, path, spot) {
    const { meshes, box } = await still(path);
    const matrix = placement(spot).clone();
    for (const part of meshes) this.batch(batch, spot).add(part.geometry, matrix.clone().multiply(part.matrix), spot.color);
    if (spot.collide === 'outline') for (const part of meshes) this.addOutline(part.geometry, matrix.clone().multiply(part.matrix));
    else if (spot.collide) this.addCollider(box, spot);
  }

  // A model made `wide` units wide, at most `most` times its size. Wider than `solid` blocks the way.
  async putWide(batch, path, wide, { solid = 0, most = 2.2, ...spot }) {
    const { min, max } = (await still(path)).box;
    return this.put(batch, path, { ...spot, scale: Math.min(most, wide / Math.max(max.x - min.x, max.z - min.z)), collide: wide > solid && 'round' });
  }

  // The same for something built in props.js.
  craft(geometry, spot) {
    this.batch('crafted', spot).add(geometry, placement(spot), spot.color);
    if (spot.collide === 'outline') this.addOutline(geometry, placement(spot));
    else if (spot.collide) {
      geometry.computeBoundingBox();
      this.addCollider(geometry.boundingBox, spot);
    }
  }

  // Something that moves or must be reachable later, as its own object.
  async place(path, { x, z, y = 0, rot = 0, scale = 1, collide }) {
    const obj = await instance(path);
    obj.scale.setScalar(scale);
    obj.position.set(x, y, z);
    obj.rotation.y = rot;
    this.scene.add(obj);
    if (collide) this.addCollider((await still(path)).box, { x, z, rot, scale, collide });
    return obj;
  }

  addCollider(box, { x, z, rot = 0, scale = 1, collide, pad = 0 }) {
    const h = box.max.y * scale;
    if (typeof collide === 'number') return this.colliders.push({ circle: true, x, z, r: collide, h });
    const lx = ((box.min.x + box.max.x) / 2) * scale, lz = ((box.min.z + box.max.z) / 2) * scale;
    const hx = ((box.max.x - box.min.x) / 2) * scale + pad, hz = ((box.max.z - box.min.z) / 2) * scale + pad;
    const cos = Math.cos(rot), sin = Math.sin(rot);
    const cx = x + lx * cos + lz * sin, cz = z - lx * sin + lz * cos;
    if (collide === 'round') {
      const round = Math.min(hx, hz);
      this.colliders.push({ x: cx, z: cz, hx: hx - round, hz: hz - round, round: round * 0.94, cos, sin, h });
    } else this.colliders.push({ x: cx, z: cz, hx, hz, cos, sin, h });
  }

  // Small posts along every wall that a character would bump into.
  addOutline({ attributes: { position }, index }, matrix) {
    const corner = [0, 1, 2].map(() => new THREE.Vector3()), p = new THREE.Vector3();
    const posts = new Map(); // "x z" → { top, solid }
    for (let i = 0; i < (index ?? position).count; i += 3) {
      corner.forEach((v, k) => v.fromBufferAttribute(position, index ? index.getX(i + k) : i + k).applyMatrix4(matrix));
      const [a, b, c] = corner;
      const n = Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / (POST * 0.7));
      for (let u = 0; u <= n; u++) {
        for (let v = 0; v <= n - u; v++) {
          p.set(0, 0, 0).addScaledVector(a, u / n).addScaledVector(b, v / n).addScaledVector(c, (n - u - v) / n);
          if (p.y < 0.4) continue;
          const x = Math.round(p.x / POST) * POST, z = Math.round(p.z / POST) * POST, key = `${x} ${z}`;
          if (!posts.has(key)) posts.set(key, { circle: true, x, z, r: POST * 0.6, h: 0, solid: false });
          const post = posts.get(key);
          post.h = Math.max(post.h, p.y);
          post.solid ||= p.y < HERO_TOP;
        }
      }
    }
    this.colliders.push(...[...posts.values()].filter((post) => post.solid));
  }

  // Random point that keeps clear of roads, the river and the given circles.
  freeSpot({ minRoad = 3, avoid = [], range = HALF - 2 }) {
    for (let tries = 0; tries < 40; tries++) {
      const x = (this.rnd() * 2 - 1) * range, z = (this.rnd() * 2 - 1) * range;
      if (!isOpenGround(x, z, minRoad) || RESERVED.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r) || avoid.some(([ax, az, r]) => Math.hypot(x - ax, z - az) < r)) continue;
      return { x, z, rot: this.rnd() * 6.28 };
    }
    return null;
  }

  // Trees bend a little in the wind, and those between the camera and the hero turn see-through.
  letTreesFade(material) {
    material.roughness = 0.85;
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uHero = this.hero;
      shader.uniforms.uTime = this.time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform float uTime;')
        .replace('#include <begin_vertex>', /* glsl */ `#include <begin_vertex>
          vec4 at = vec4(transformed, 1.0);
          #ifdef USE_BATCHING
            at = batchingMatrix * at;
          #endif
          vAt = (modelMatrix * at).xyz;
          transformed.xz += sin(uTime * 1.2 + vAt.x * 0.13 + vAt.z * 0.09) * transformed.y * transformed.y * vec2(0.0022, 0.0012);`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform vec3 uHero;')
        .replace('#include <color_fragment>', /* glsl */ `
          #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
            if (max(vColor.r, max(vColor.g, vColor.b)) > 1.01) {
              float leaf = smoothstep(0.01, 0.07, diffuseColor.g - diffuseColor.r);
              diffuseColor.rgb = mix(diffuseColor.rgb, vColor.rgb * dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)), leaf);
            } else diffuseColor *= vColor;
          #endif`)
        .replace('#include <clipping_planes_fragment>', /* glsl */ `#include <clipping_planes_fragment>
          vec3 sight = uHero - cameraPosition;
          float along = dot(vAt - cameraPosition, sight) / dot(sight, sight);
          float hide = 0.0;
          if (along > 0.0 && along < 0.93) {
            hide = 0.86 - 0.86 * smoothstep(0.9, 2.3, distance(vAt, cameraPosition + sight * along));
          }
          hide = max(hide, 1.0 - smoothstep(2.0, 5.0, distance(vAt, cameraPosition))); // leaves right at the lens vanish
          if (fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(0.0671, 0.00584)))) < hide) discard;`);
    };
  }

  // ---- village --------------------------------------------------------------------------

  async buildVillage() {
    const jobs = [];
    const prop = (name, x, z, rot = 0, collide = 'round', scale = PROP_SCALE) => jobs.push(this.put('built', deco(name), { x, z, rot, scale, collide }));
    // Buildings face the well at the centre of the plaza.
    for (const [type, color, x, z] of HOUSES) {
      jobs.push(this.put('built', building(type, color), { x, z, rot: Math.atan2(-x, -z), scale: BUILDING_SCALE, collide: 'box' }));
      if (type !== 'market' && type !== 'church') this.fires.push({ kind: 'chimney', at: new THREE.Vector3(x, 6.2, z) });
    }
    jobs.push(this.put('built', medieval('buildings/blue/building_well_blue'), { x: 0, z: 0, scale: 4, collide: 'round' }));
    // tavern yard, market goods, forge, practice range at the gate
    prop('barrel', -14.5, -5.5); prop('barrel', -15.6, -6.8); prop('crate_A_big', -14.2, -8.1, 0.4); prop('crate_B_small', -13.3, -3.9, 0.9);
    prop('crate_long_A', 14.5, -14, 0.7, 'box'); prop('sack', 14, -16.6, 0.3); prop('sack', 14.8, -17.4, 1.2); prop('crate_open', 26, -12, 0.3);
    prop('wheelbarrow', 12.5, -19.5, 2.2, 'box'); prop('bucket_water', 15.6, -11.8); prop('weaponrack', 17.5, 10.5, 1.9, 'box');
    prop('resource_stone', 28.5, 10, 0.5); prop('bucket_arrows', 8.5, 30.5); prop('target', 13, 30, 2.7); prop('target', 16.5, 30.4, 2.9);

    // stone wall with a gate to the south
    const wall = { z: GATE_Z, scale: WALL_SCALE, collide: 'box' };
    for (const x of [-24, -16, -8, 8, 16]) jobs.push(this.put('built', medieval('buildings/neutral/wall_straight'), { ...wall, x }));
    for (const x of [-30.5, 22.5]) jobs.push(this.put('built', building('tower_A', 'blue'), { x, z: GATE_Z, rot: Math.PI, scale: 5, collide: 'round' }));
    jobs.push(this.place(medieval('buildings/neutral/wall_straight_gate'), { x: 0, z: GATE_Z, scale: WALL_SCALE }).then((gate) => {
      gate.getObjectByName('wall_straight_gate_door_left').rotation.y = 1.9;
      gate.getObjectByName('wall_straight_gate_door_right').rotation.y = -1.9;
    }));
    for (const x of [-3.1, 3.1]) this.colliders.push({ x, z: GATE_Z, hx: 1.1, hz: 1.6, cos: 1, sin: 0, h: 5 });
    for (const x of [-4.4, 4.4]) prop('flag_blue', x, GATE_Z - 2.6, 0, 0.25, 8);

    for (const [x, z] of [[-6.5, 7], [7, -7], [-7.5, -6], [3.2, 18], [-3.2, 27], [16, -5.6], [-27, -10.6], [13.5, 15], [5, -20], [29, -8.2], [-3.4, 41]]) this.addLantern(x, z);
    for (const [x, z, kind] of [[-11, 8, 0], [10.5, 8.5, 3], [-29, 12, 4], [27, -2, 1], [-5, -17, 6]]) jobs.push(this.addTree(TREES[kind].path, { x, z, scale: 1, color: SAKURA[kind % 3] }));
    this.dressPlaza();
    this.carriage = carriage();
    this.craft(this.carriage.clone().rotateZ(0.42), { x: 8.5, z: 57, y: 0.1, rot: 0.9, collide: 1.7 }); // what is left of the attack
    await Promise.all(jobs);
  }

  // Strings of little flags over the plaza and flowers around it.
  dressPlaza() {
    const posts = [0.55, 1.2, 1.99, 2.64, 3.7, 4.2, 5.1, 5.75].map((a) => new THREE.Vector3(Math.sin(a) * 10.6, 4.1, Math.cos(a) * 10.6));
    const pole = props.pole();
    for (const { x, z } of posts) this.craft(pole, { x, z, collide: 0.2 });
    posts.forEach((from, i) => this.craft(props.bunting(from, posts[(i + 1) % posts.length]), {}));
    const petals = [0xff7fa8, 0xffffff, 0xffb13d, 0x8f8bff].map((hex) => props.flower(hex));
    for (let i = 0; i < 150; i++) {
      const a = this.rnd() * 6.28, d = 10.2 + this.rnd() * 1.5, x = Math.sin(a) * d, z = Math.cos(a) * d;
      if (isOpenGround(x, z, 2.5)) this.craft(petals[Math.floor(a * 1.9) % 4], { x, z, rot: a * 7, scale: 1 + this.rnd() * 0.5 });
    }
  }

  addLantern(x, z) {
    const rot = Math.atan2(z, -x); // the lamp hangs toward the middle of the village
    this.lanternGeo ??= props.lantern();
    this.craft(this.lanternGeo, { x, z, rot, collide: 0.2 });
    this.fires.push({ kind: 'lantern', at: props.LANTERN_GLASS.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, rot).add(new THREE.Vector3(x, 0, z)) });
  }

  // Everyone who lives here, see data/people.js.
  async buildPeople() {
    const npcs = await Promise.all(PEOPLE.map((p) => NPC.create({ ...p, path: `characters/${p.model}.glb` })));
    for (const npc of npcs) {
      this.scene.add(npc.root);
      this.npcs.push(npc);
      if (!npc.route && npc.name !== 'Putri Kirana') this.colliders.push({ circle: true, x: npc.root.position.x, z: npc.root.position.z, r: 0.7, h: 0 });
    }
  }

  // ---- around the village ------------------------------------------------------------------

  async buildRiverside() {
    const [{ z, half, length }] = BRIDGES;
    const wood = props.bridge(length, half);
    for (const { x, z } of BRIDGES) {
      this.craft(wood, { x, z });
      for (const side of [-1, 1]) this.colliders.push({ x, z: z + side * (half + 0.15), hx: length / 2, hz: 0.15, cos: 1, sin: 0, h: 1.1 });
    }

    const jobs = [];
    jobs.push(this.place(building('watermill', 'blue'), { x: riverX(12) + RIVER_HALF + 0.7, z: 12, rot: Math.PI / 2, scale: BUILDING_SCALE, collide: 'box' }).then((mill) =>
      this.spinners.push({ part: mill.getObjectByName('building_watermill_wheel_blue'), speed: 0.8, axis: 'z' })));
    for (let i = 0; i < 46; i++) {
      const pz = (this.rnd() * 2 - 1) * HALF, side = this.rnd() < 0.5 ? -1 : 1;
      if (Math.abs(pz - z) < 6) continue;
      const lily = this.rnd() < 0.45;
      jobs.push(this.put('scenery', medieval(`decoration/nature/${lily ? 'waterlily' : 'waterplant'}_${'AB'[i % 2]}`), {
        x: riverX(pz) + side * (RIVER_HALF - (lily ? 1 + this.rnd() * 1.6 : 0.3)), y: lily ? -0.32 : -0.4, z: pz, rot: this.rnd() * 6, scale: lily ? 7 : 8,
      }));
    }
    await Promise.all(jobs);
  }

  async buildFarm() {
    const { x, z } = PLACES.farm;
    const jobs = [this.place(building('windmill', 'red'), { x: x - 7, z: z + 16, rot: Math.PI + 0.5, scale: 7, collide: 'box' }).then((mill) =>
      this.spinners.push({ part: mill.getObjectByName('building_windmill_top_fan_red'), speed: 0.9, axis: 'z' }))];
    const wheat = props.wheat();
    for (let row = 0; row < 15; row++) {
      for (let i = 0; i < 34; i++) {
        const dx = -10 + i * 0.7 + (this.rnd() - 0.5) * 0.3;
        if (Math.abs(dx - 1.5) < 1.5) continue; // a path through the middle
        this.craft(wheat, { x: x + dx, z: z - 7.9 + row * 1.3 + (this.rnd() - 0.5) * 0.25, rot: this.rnd() * 6, scale: 0.95 + this.rnd() * 0.35 });
      }
    }
    // fence with an opening toward the road
    const fence = (px, pz, rot) => jobs.push(this.put('built', medieval('buildings/neutral/fence_wood_straight'), { x: px, z: pz, rot, scale: 3, collide: 'box', pad: 0.1 }));
    for (let i = 0; i < 8; i++) {
      fence(x - 10 + i * 3.45, z + 11.4, Math.PI / 2);
      if (i > 1) fence(x - 10 + i * 3.45, z - 9.6, Math.PI / 2);
    }
    for (let i = 0; i < 6; i++) {
      fence(x + 15.6, z - 7.8 + i * 3.45, 0);
      if (i > 1) fence(x - 11.7, z - 7.8 + i * 3.45, 0);
    }
    jobs.push(
      this.put('built', deco('wheelbarrow'), { x: x - 14, z: z + 4, rot: 0.6, scale: PROP_SCALE, collide: 'box' }),
      this.put('built', deco('sack'), { x: x - 13.6, z: z + 7.4, scale: PROP_SCALE, collide: 'round' }),
      this.put('built', deco('sack'), { x: x - 14.6, z: z + 8, rot: 1, scale: PROP_SCALE, collide: 'round' }),
    );
    await Promise.all(jobs);
  }

  async buildCamp() {
    const { x, z } = PLACES.camp;
    this.craft(props.campfire(), { x, z, scale: 1.2, collide: 1 });
    this.fires.push({ kind: 'fire', at: new THREE.Vector3(x, 0.5, z) });
    const camp = (name, dx, dz, rot, scale, collide) => this.put('built', deco(name), { x: x + dx, z: z + dz, rot, scale, collide });
    await Promise.all([
      camp('tent', 6, -5, -0.6, 6, 'box'), camp('tent', -7, -4, 0.7, 6, 'box'), camp('tent', 8.5, 5, -1.8, 5.4, 'box'),
      camp('flag_red', -1, -9, 0, 9, 0.28), camp('resource_lumber', 3.6, 1.6, 0.3, 4, 'round'), camp('weaponrack', -2.5, -8, 0.2, PROP_SCALE, 'box'),
      camp('barrel', 4.5, -9, 0, PROP_SCALE, 'round'), camp('crate_A_big', 2.7, -9.4, 0.5, PROP_SCALE, 'box'),
    ]);
  }

  // An old watchtower where the archers and mages keep a lookout.
  async buildRuins() {
    const { x, z } = PLACES.ruins;
    const ruin = (path, dx, dz, rot, scale) => this.put('built', path, { x: x + dx, z: z + dz, rot, scale, collide: 'box' });
    const broken = props.pillar(2.4), tall = props.pillar(4.6);
    for (const [geo, dx, dz] of [[tall, -7.5, -6], [broken, -7.5, 5.5], [broken, 1, -9.6], [tall, 8, -7.5]]) {
      this.craft(geo, { x: x + dx, z: z + dz, rot: dx, scale: 0.85, collide: 'box' });
    }
    for (const [dx, dz] of [[-4, -8.2], [-4.6, 7.6]]) this.addBrazier(x + dx, z + dz);
    this.beacon = { kind: 'fire', at: new THREE.Vector3(x + 4.3, 9.9, z + 0.6), off: true }; // burns once the tower is won
    this.fires.push(this.beacon);
    await Promise.all([
      ruin(building('tower_B', 'red'), 7, 2.5, -1.4, 5.5),
      ruin(medieval('buildings/neutral/building_destroyed'), 3, 9.5, 2.8, BUILDING_SCALE),
      ruin(medieval('buildings/neutral/wall_straight'), 10.5, -4.5, Math.PI / 2, 3),
      ruin(deco('crate_A_big'), 1.5, 4.8, 0.4, PROP_SCALE),
      ruin(deco('bucket_arrows'), 2.2, -1.8, 0, PROP_SCALE),
    ]);
  }

  addBrazier(x, z) {
    this.brazierGeo ??= props.brazier();
    this.craft(this.brazierGeo, { x, z, collide: 0.5 });
    this.fires.push({ kind: 'curse', at: new THREE.Vector3(x, 1.6, z) });
  }

  // The boss arena: a ring of broken pillars, graves, and the king's sword in its stone.
  async buildTomb() {
    const { x, z, r } = PLACES.tomb;
    this.altar = new THREE.Vector3(x, 0, z - 7);
    this.craft(props.altar(), { x, z: z - 7, scale: 0.8, collide: 2.6 });
    const heights = [5.2, 3, 5.2, 1.6, 4.4, 2.2, 5.2, 3.4, 1.4, 5.2, 2.6];
    heights.forEach((h, i) => {
      if (i === 5) return; // the princess's cage stands here
      const a = ((i + 1) / (heights.length + 1)) * Math.PI * 2; // open toward the road in the south
      this.craft(props.pillar(h), { x: x + Math.sin(a) * r, z: z + Math.cos(a) * r, rot: a, collide: 'box' });
    });
    for (const [dx, dz] of [[-7, -7.5], [7, -7.5], [-8.5, 6.5], [8.5, 6.5], [-2.8, 13.6], [2.8, 13.6]]) this.addBrazier(x + dx, z + dz);
    const stones = [0, 1, 2].map(props.gravestone);
    for (let i = 0; i < 26; i++) {
      const a = 0.6 + (i / 26) * 5.1, far = r + 3.4 + (i % 3) * 2.2;
      const px = x + Math.sin(a) * far, pz = z + Math.cos(a) * far;
      if (Math.abs(pz) > HALF || !isOpenGround(px, pz)) continue;
      this.craft(stones[i % 3], { x: px, z: pz, rot: a + Math.PI + (this.rnd() - 0.5) * 0.5, scale: 1 + this.rnd() * 0.4, collide: 0.45 });
    }
    const bare = TREES.filter((t) => t.name.startsWith('Tree_Bare'));
    const dark = TREES.filter((t) => !/Bare|_3_C|_2_E/.test(t.name));
    await Promise.all([
      ...Array.from({ length: 30 }, (_, i) => { // a cursed wood closes the arena off in the north
        const a = 2 + (i / 29) * 2.3, far = r + 8.5 + (i % 3) * 4 + this.rnd() * 2;
        return this.addTree(dark[(i * 5) % dark.length].path, { x: x + Math.sin(a) * far, z: z + Math.cos(a) * far, rot: i, scale: 1.25 + this.rnd() * 0.6, color: [0x8d7fae, 0x7a7299, 0xa08bb5][i % 3] });
      }),
      this.place('weapons/sword_2handed.gltf', { x, z: z - 7, y: 2.6, scale: 1.6 }).then((sword) => {
        sword.rotation.z = Math.PI;
        this.kingSword = sword;
      }),
      ...[0.9, 1.6, 2.3, 3.6, 4.3, 5.1, 5.7].map((a, i) =>
        this.addTree(bare[i % bare.length].path, { x: x + Math.sin(a) * (r + 5.6), z: z + Math.cos(a) * (r + 5.6), rot: a, scale: 1.5, color: 0xb9a9c4 })),
    ]);
  }

  // Giant mushrooms among the trees, with small ones around their feet.
  async buildMushrooms() {
    const { x, z, r } = PLACES.mushrooms;
    const kinds = [props.mushroom(), props.mushroom({ cap: 0x2f9ec4, dots: 0xd8fbff }), props.mushroom({ cap: 0xe08a2c })];
    for (const [dx, dz, scale, kind] of [[-9, -8, 9, 0], [7, -9.5, 7, 1], [-10, 5, 7.5, 1], [8.6, 7, 9.5, 0], [-3, 12.5, 8, 2], [10.5, -14, 6, 2]]) {
      this.craft(kinds[kind], { x: x + dx, z: z + dz, rot: dx, scale, collide: 'outline' });
      this.fires.push({ kind: 'spores', at: new THREE.Vector3(x + dx, scale * 0.4, z + dz) });
    }
    for (let i = 0; i < 90; i++) {
      const a = this.rnd() * 6.28, d = Math.sqrt(this.rnd()) * (r + 6);
      const px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
      if (px < -HALF || !isOpenGround(px, pz, 2)) continue;
      const scale = 0.4 + this.rnd() * 0.9;
      this.craft(kinds[i % 3], { x: px, z: pz, rot: a, scale, collide: scale > 0.6 && 0.44 * scale });
    }
  }

  // The old mine in the north-west: a rock full of ore with a yard in front of it.
  async buildMine() {
    const { x, z } = PLACES.mine;
    const yard = (name, dx, dz, rot, collide = 'round', scale = PROP_SCALE) => this.put('built', deco(name), { x: x + dx, z: z + dz, rot, scale, collide });
    this.addLantern(x - 4.2, z + 1);
    this.addLantern(x + 4.4, z - 1.2);
    await Promise.all([
      this.put('built', building('mine', 'red'), { x, z: z - 8, scale: 7, collide: 'outline' }),
      yard('wheelbarrow', 3.4, 2.6, 2.4, 'box'), yard('resource_stone', -5.4, -1.8, 0.4, 'round', 7), yard('resource_stone', 6.6, 3.4, 1.2, 'round', 6),
      yard('crate_A_big', -6.6, 2.2, 0.5, 'box'), yard('barrel', -5.6, 3.6), yard('resource_lumber', 7.4, -1, 1.4, 'round', 4), yard('bucket_empty', 1.7, 0.4),
      ...HILLS.map(([name, hx, hz, scale, rot]) => this.put('built', medieval(`decoration/nature/hills_${name}_trees`), { x: hx, z: hz, rot, scale, collide: 'outline', color: 0xd2e8c4 })),
    ]);
  }

  // ---- forest ---------------------------------------------------------------------------

  async buildForest() {
    const { village, camp, ruins, tomb, mushrooms, farm, mine } = PLACES;
    const circle = ({ x, z, r }, extra = 0) => [x, z, r + extra];
    const keepOut = [circle(village), circle(camp, 1), circle(ruins, 1), circle(tomb, 7), circle(farm, 5), circle(mine, 2), [0, 42, 8]];
    const pick = (list) => list[Math.floor(this.rnd() * list.length)].path;
    const leafy = TREES.filter((t) => !/Bare|_3_C|_2_E/.test(t.name));
    const bare = TREES.filter((t) => t.name.startsWith('Tree_Bare'));
    const greens = [0xffffff, 0xf4ffd9, 0xfff0b8, 0xdcf5d8, 0xffdf9e];
    // cherry trees south of the village, autumn colours in the east; elsewhere it stays green
    const leafColor = ({ x, z }, i) => {
      const sakura = Math.hypot(x - 6, z - 56) < 26, autumn = Math.hypot(x - 62, z + 14) < 27;
      return sakura && i % 4 ? SAKURA[i % 3] : autumn && i % 5 ? AUTUMN[i % 3] : greens[i % 5];
    };
    const jobs = [];
    for (let i = 0; i < 175; i++) {
      const spot = this.freeSpot({ minRoad: 4.4, avoid: [...keepOut, [mushrooms.x, mushrooms.z, 10]] });
      if (spot) jobs.push(this.addTree(this.rnd() < 0.08 ? pick(bare) : pick(leafy), { ...spot, scale: 0.85 + this.rnd() * 0.55, color: leafColor(spot, i) }));
    }
    // A thick forest outside the walkable area hides the edge of the map.
    for (let i = 0; i < 560; i++) {
      const x = (this.rnd() * 2 - 1) * (HALF + 34), z = (this.rnd() * 2 - 1) * (HALF + 34);
      if ((Math.abs(x) < HALF + 1 && Math.abs(z) < HALF + 1) || !isOpenGround(x, z, 3.5)) continue;
      if (z > HALF && nearestWay(x, z).dist < nearestWay(x, z).room + 1) continue;
      jobs.push(this.put('trees', pick(leafy), { x, z, rot: this.rnd() * 6.28, scale: 1 + this.rnd() * 0.8, color: leafColor({ x, z }, i) }));
    }

    // Sprinkles `count` models about, each between `width[0]` and `width[1]` wide. Those wider than
    // `solid` can't be walked through.
    const some = async (batch, list, count, width, { minRoad = 2.8, avoid = [[0, 0, 13], circle(tomb, 4), circle(mine, -2)], range = HALF + 8, solid = 0 } = {}) => {
      const spots = Array.from({ length: count }, () => {
        const spot = this.freeSpot({ minRoad, avoid, range });
        const wide = width[0] + this.rnd() * (width[1] - width[0]);
        return spot && { ...spot, path: pick(list), wide, solid };
      });
      for (const { path, wide, ...spot } of spots.filter(Boolean)) await this.putWide(batch, path, wide, spot);
    };
    const named = (list, start) => list.filter((m) => m.name.startsWith(start));
    jobs.push(
      some('plants', BUSHES, 210, [0.7, 2.3], { minRoad: 3.2, solid: 0.85 }),
      some('plants', named(ROCKS, 'Rock_1'), 60, [0.5, 1.4], { minRoad: 3.2 }),
      // Big rocks stay out of the way of roads and fights.
      some('trees', named(ROCKS, 'Rock_3'), 34, [2, 4.6], { minRoad: 7, avoid: [...keepOut, circle(mushrooms)] }),
      some('trees', named(ROCKS, 'Rock_2'), 36, [1, 2.4], { minRoad: 5, avoid: keepOut }),
    );

    // meadows of flowers, each in one colour
    const flowers = [0xffffff, 0xff7fa8, 0x8f8bff, 0xffb13d, 0xff5d4a].map((petal) => props.flower(petal));
    for (let patch = 0; patch < 42; patch++) {
      const spot = this.freeSpot({ minRoad: 3.4, avoid: [[0, 0, 12], circle(tomb, 8), circle(camp), circle(farm, 3)] });
      if (!spot) continue;
      this.meadows.push(spot);
      for (let i = 0; i < 9; i++) {
        const a = this.rnd() * 6.28, d = Math.sqrt(this.rnd()) * 2.6;
        const x = spot.x + Math.sin(a) * d, z = spot.z + Math.cos(a) * d;
        if (isOpenGround(x, z)) this.craft(flowers[patch % 5], { x, z, rot: a, scale: 1 + this.rnd() * 0.6 });
      }
    }
    await Promise.all(jobs);
  }

  addTree(path, spot) {
    this.trees.push(spot);
    return this.put('trees', path, { ...spot, collide: 0.45 * spot.scale });
  }

  // ---- far scenery ----------------------------------------------------------------------

  async buildHorizon() {
    const far = (name, spot) => this.put('horizon', medieval(name), spot);
    const peaks = ['mountain_A_grass_trees', 'mountain_B_grass_trees', 'mountain_C_grass_trees', 'mountain_B', 'hills_A_trees', 'hills_C_trees'];
    const jobs = [];
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2 + this.rnd() * 0.15, r = 165 + this.rnd() * 45;
      const x = Math.sin(a) * r, z = Math.cos(a) * r;
      const spot = { x, z, rot: this.rnd() * 6.28, scale: 24 + this.rnd() * 16 };
      if (Math.abs(x - riverX(z)) < 34) continue; // the river runs out between the mountains
      if (z < 60) jobs.push(far(`decoration/nature/${peaks[i % 6]}`, spot));
    }
    // along both sides of the wilds
    for (let i = 0; i < 28; i++) {
      const side = i % 2 ? 1 : -1, z = 80 + i * 18;
      jobs.push(far(`decoration/nature/${peaks[(i * 5) % 6]}`, { x: side * (178 + this.rnd() * 30), z, rot: this.rnd() * 6.28, scale: 24 + this.rnd() * 14 }));
    }
    // the capital on its hill, a landmark to the north-east
    jobs.push(far('decoration/nature/hill_single_A', { x: 58, z: -150, scale: 34 }), far('buildings/blue/building_castle_blue', { x: 58, z: -150, y: 6, rot: -0.35, scale: 13 }));
    const fluff = (this.cloudMaterial = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x9fb4c8, emissiveIntensity: 0.75 }));
    for (let i = 0; i < 12; i++) {
      const spot = { x: (this.rnd() * 2 - 1) * 180, z: (this.rnd() * 2 - 1) * 180, y: 44 + this.rnd() * 18, rot: this.rnd() * 6.28, scale: 7 + this.rnd() * 5 };
      jobs.push(this.place(medieval(`decoration/nature/cloud_${i % 2 ? 'big' : 'small'}`), spot).then((cloud) => {
        cloud.traverse((o) => {
          o.castShadow = o.receiveShadow = false;
          if (o.isMesh) o.material = fluff;
        });
        this.clouds.push(cloud);
      }));
    }
    await Promise.all(jobs);
  }

  // ---- collisions -----------------------------------------------------------------------

  // Walks `pos` by dx, dz without ever passing through something solid, however fast it goes.
  move(pos, dx, dz, radius) {
    const steps = Math.ceil(Math.hypot(dx, dz) / (radius * 0.6)) || 1;
    for (let i = 0; i < steps; i++) {
      pos.x += dx / steps;
      pos.z += dz / steps;
      this.resolveCollision(pos, radius);
    }
  }

  // Push a circle out of every collider and the river, and keep it inside the map. Being pushed
  // out of one thing may push it into the next, so it looks twice.
  resolveCollision(pos, radius) {
    if (this.pushOut(pos, radius)) this.pushOut(pos, radius);
    const river = riverX(pos.z), off = pos.x - river, shore = riverHalf(pos.z) + radius;
    // the river only runs through the open world, not through the rooms and Arunika Lama beyond z 900
    if (pos.z < 900 && Math.abs(off) < shore && !bridgeCovers(pos.x, pos.z)) pos.x = river + (off < 0 ? -shore : shore);
    keepInside(pos);
  }

  // Colliders that may touch a character standing here, from a table made on first use.
  collidersAt({ x, z }) {
    if (!this.nearby) {
      this.nearby = new Map();
      for (const c of this.colliders) {
        const reach = (c.circle ? c.r : Math.hypot(c.hx, c.hz) + (c.round ?? 0)) + 2;
        for (let i = Math.floor((c.x - reach) / CELL); i <= (c.x + reach) / CELL; i++) {
          for (let j = Math.floor((c.z - reach) / CELL); j <= (c.z + reach) / CELL; j++) {
            const key = i * 1000 + j;
            if (!this.nearby.has(key)) this.nearby.set(key, []);
            this.nearby.get(key).push(c);
          }
        }
      }
    }
    return this.nearby.get(Math.floor(x / CELL) * 1000 + Math.floor(z / CELL)) ?? [];
  }

  pushOut(pos, radius) {
    const { x, z } = pos;
    for (const c of this.collidersAt(pos)) {
      if (c.off || pos.y > c.h + 0.1) continue; // jumped or flew over it
      const dx = pos.x - c.x, dz = pos.z - c.z;
      if (c.circle) {
        const min = radius + c.r;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && d2 > 1e-9) {
          const dist = Math.sqrt(d2);
          pos.x = c.x + (dx / dist) * min;
          pos.z = c.z + (dz / dist) * min;
        }
        continue;
      }
      // oriented box, perhaps with round corners: work in the box's own axes
      const lx = dx * c.cos - dz * c.sin, lz = dx * c.sin + dz * c.cos;
      const reach = radius + (c.round ?? 0);
      if (Math.abs(lx) > c.hx + reach || Math.abs(lz) > c.hz + reach) continue;
      const qx = Math.max(-c.hx, Math.min(c.hx, lx)), qz = Math.max(-c.hz, Math.min(c.hz, lz));
      let ox = lx - qx, oz = lz - qz;
      const dist = Math.hypot(ox, oz);
      let push;
      if (dist > 1e-6) {
        if (dist >= reach) continue;
        push = (reach - dist) / dist;
      } else {
        // centre inside the box: leave through the nearest side
        const ex = c.hx - Math.abs(lx), ez = c.hz - Math.abs(lz);
        if (ex < ez) { ox = Math.sign(lx) || 1; oz = 0; push = ex + reach; }
        else { ox = 0; oz = Math.sign(lz) || 1; push = ez + reach; }
      }
      ox *= push;
      oz *= push;
      pos.x += ox * c.cos + oz * c.sin;
      pos.z += -ox * c.sin + oz * c.cos;
    }
    return pos.x !== x || pos.z !== z;
  }

  // How far a line from `from` along the unit vector `dir` runs before something solid, up to `far`.
  clearDistance(from, dir, far) {
    let best = far, before;
    for (let way = 0; way < best + 3; way += 3) { // whatever the line touches is in the squares it passes
      const near = this.collidersAt(between.copy(from).addScaledVector(dir, Math.min(way, best)));
      if (near !== before) best = this.clearOf(near, from, dir, best);
      before = near;
    }
    return best;
  }

  clearOf(colliders, from, dir, best) {
    for (const c of colliders) {
      if (c.off) continue;
      const dx = from.x - c.x, dz = from.z - c.z;
      let near, exit;
      if (c.circle) {
        const a = dir.x * dir.x + dir.z * dir.z, b = dx * dir.x + dz * dir.z;
        const root = b * b - a * (dx * dx + dz * dz - c.r * c.r);
        if (root <= 0 || a < 1e-6) continue;
        near = (-b - Math.sqrt(root)) / a;
        exit = (-b + Math.sqrt(root)) / a;
      } else {
        const ox = dx * c.cos - dz * c.sin, oz = dx * c.sin + dz * c.cos;
        const vx = dir.x * c.cos - dir.z * c.sin || 1e-9, vz = dir.x * c.sin + dir.z * c.cos || 1e-9;
        const hx = c.hx + (c.round ?? 0), hz = c.hz + (c.round ?? 0);
        const x1 = (-hx - ox) / vx, x2 = (hx - ox) / vx, z1 = (-hz - oz) / vz, z2 = (hz - oz) / vz;
        near = Math.max(Math.min(x1, x2), Math.min(z1, z2));
        exit = Math.min(Math.max(x1, x2), Math.max(z1, z2));
        if (near > exit) continue;
      }
      if (exit < 0 || near > best) continue;
      near = Math.max(0, near);
      // the line may pass over the top
      if (Math.min(from.y + dir.y * near, from.y + dir.y * Math.min(exit, best)) < c.h) best = near;
    }
    return best;
  }

  // ---- per frame ------------------------------------------------------------------------

  update(dt, focus, hero, heroPos) {
    this.time.value += dt;
    this.hero.value.copy(focus);
    this.grass.update(focus);
    this.magic.update(dt, { hero, focus });
    this.meshes.forEach((meshes, i) => {
      const seen = focus.z > STRIPS[i] - (STRIPS[i] > 800 ? 0 : SEE) && focus.z < STRIPS[i + 1] + (HIDDEN[i] ?? SEE);
      for (const mesh of meshes) mesh.visible = seen;
    });
    for (const npc of this.npcs) {
      npc.root.visible = !npc.away && Math.hypot(npc.root.position.x - focus.x, npc.root.position.z - focus.z) < MEET;
      if (npc.root.visible) npc.update(dt, heroPos);
    }
    for (const { x, z, mesh } of this.rooms) mesh.visible = Math.abs(x - focus.x) < 34 && Math.abs(z - focus.z) < 60;
    for (const { part, speed, axis } of this.spinners) part.rotation[axis] += dt * speed;
    for (const cloud of this.clouds) {
      cloud.position.x += dt * 1.2;
      for (const axis of ['x', 'z']) { // they stay around the hero
        const off = cloud.position[axis] - focus[axis];
        if (Math.abs(off) > 190) cloud.position[axis] -= Math.sign(off) * 380;
      }
    }
  }
}
