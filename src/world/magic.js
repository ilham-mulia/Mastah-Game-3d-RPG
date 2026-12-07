import * as THREE from 'three';
import { PLACES, ROAD_LOCK, PORTALS, WILD_END } from '../map.js';
import { PETS } from '../pets/kinds.js';
import { sprite } from '../vfx/textures.js';
import { instance } from '../assets.js';
import { part, join } from './props.js';

// What magic keeps shut, and what it opens: the curse across the southern road, the princess's
// cage, the town gate with its six crystals, and the portals.
const VERTEX = /* glsl */ `
  varying vec2 vUv; varying vec3 vAt;
  void main() {
    vUv = uv; vAt = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float flow(vec2 p) { return noise(p) * 0.55 + noise(p * 2.1 + 7.0) * 0.3 + noise(p * 4.3) * 0.15; }`;
const glowing = (time, uniforms, body) => new THREE.ShaderMaterial({
  uniforms: { uTime: time, uShow: { value: 1 }, ...uniforms },
  vertexShader: VERTEX,
  fragmentShader: `uniform float uTime, uShow; varying vec2 vUv; varying vec3 vAt; ${NOISE}\n${body}`,
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
});

const ball = new THREE.SphereGeometry(1, 10, 7);
const OPEN = 1.75;          // how far the doors of the town swing
export const CAGE = new THREE.Vector3(PLACES.tomb.x, 0, PLACES.tomb.z - 12.4);
const GATE = new THREE.Vector3(0, 0, WILD_END + 2);

const cageBars = () => join(
  ...Array.from({ length: 10 }, (_, i) => part(new THREE.CylinderGeometry(0.05, 0.05, 3.3, 6), 0x6a2fb0, { at: [Math.sin(i * 0.628) * 1.35, 1.75, Math.cos(i * 0.628) * 1.35], top: 0xe0a8ff })),
  ...[0.14, 3.4].map((y) => part(new THREE.TorusGeometry(1.35, 0.1, 6, 24), 0x7a3fc4, { at: [0, y, 0], turn: [Math.PI / 2, 0, 0] })),
  ...Array.from({ length: 5 }, (_, i) => part(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 6), 0xa860f0, { at: [Math.sin(i * 1.257) * 0.68, 3.82, Math.cos(i * 1.257) * 0.68], turn: [Math.cos(i * 1.257) * -1, 0, Math.sin(i * 1.257) * 1] })),
  part(ball, 0xd58bff, { at: [0, 4.3, 0], size: [0.22, 0.3, 0.22] }));

const ringStones = () => join(
  part(new THREE.CylinderGeometry(2.6, 2.9, 0.3, 10), 0x7f8799, { at: [0, 0.15, 0], top: 0xb0b7c6 }),
  ...Array.from({ length: 13 }, (_, i) => {
    const a = ((i + 0.5) / 14) * 6.283 + 0.22 - Math.PI;
    return part(new THREE.BoxGeometry(0.62, 0.95, 0.75), i % 2 ? 0x8d95a8 : 0x767e92, { at: [Math.sin(a) * 1.95, 2.35 + Math.cos(a) * 1.95, 0], turn: [0, 0, -a + Math.PI / 2], top: 0xc2c9d6 });
  }),
  ...[-1, 1].map((side) => part(new THREE.OctahedronGeometry(0.26), 0x2f9fe8, { at: [side * 2.15, 0.75, 0.2], size: [1, 1.5, 1], top: 0xc8f2ff })));

export class Magic {
  static async create(world, scene) {
    const gate = await instance('medieval/buildings/neutral/wall_straight_gate.gltf');
    return new Magic(world, scene, gate);
  }

  constructor(world, scene, gate) {
    this.world = world;
    this.time = 0;
    const { time } = world;
    const lock = (spot) => {
      const collider = { hz: 0.9, cos: 1, sin: 0, h: 0, off: false, ...spot };
      world.colliders.push(collider);
      return collider;
    };

    // the curse across the road
    this.roadLock = lock({ x: 0, z: ROAD_LOCK, hx: 11 });
    this.curse = new THREE.Group();
    this.curse.position.set(0, 0, ROAD_LOCK);
    const veil = glowing(time, {}, /* glsl */ `
      void main() {
        vec2 p = vec2(vAt.x * 0.32, vAt.y * 0.42 - uTime * 0.35);
        float n = flow(p + flow(p * 1.7 + uTime * 0.1) * 1.4);
        float edge = smoothstep(0.0, 0.16, vUv.x) * smoothstep(1.0, 0.84, vUv.x) * smoothstep(1.0, 0.45, vUv.y);
        float lines = smoothstep(0.07, 0.0, abs(n - 0.5));
        vec3 color = mix(vec3(0.30, 0.06, 0.62), vec3(0.95, 0.62, 1.0), lines);
        gl_FragColor = vec4(color, clamp(0.3 + n * 0.4 + lines * 0.5, 0.0, 0.9) * edge * uShow);
      }`);
    veil.blending = THREE.NormalBlending;
    this.veil = veil;
    for (const z of [-0.5, 0.5]) {
      const sheet = new THREE.Mesh(new THREE.PlaneGeometry(22, 8).translate(0, 4, 0), veil);
      sheet.position.z = z;
      this.curse.add(sheet);
    }

    // the princess's cage
    this.cage = new THREE.Group();
    this.cage.position.copy(CAGE);
    this.cage.add(new THREE.Mesh(cageBars(), new THREE.MeshBasicMaterial({ vertexColors: true })));
    this.cage.add(new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.35, 3.3, 24, 1, true).translate(0, 1.75, 0), glowing(time, {}, /* glsl */ `
      void main() {
        float n = flow(vec2(vUv.x * 9.0, vUv.y * 3.0 - uTime * 0.6));
        gl_FragColor = vec4(vec3(0.55, 0.25, 0.95) * pow(n, 2.0) * 0.8 * uShow, 1.0);
      }`)));
    this.cageLock = lock({ x: CAGE.x, z: CAGE.z, hx: 1.3, hz: 1.3, h: 3 });

    // the gate of the town
    gate.position.copy(GATE);
    gate.scale.setScalar(8);
    this.doors = [gate.getObjectByName('wall_straight_gate_door_left'), gate.getObjectByName('wall_straight_gate_door_right')];
    this.swing = 0;
    this.cityLock = lock({ x: GATE.x, z: GATE.z, hx: 5, hz: 1.6, h: 8 });
    this.crystals = Object.entries(PETS).map(([id, { color }], i) => {
      const material = new THREE.MeshStandardMaterial({ color: 0x5a6070, emissive: color, emissiveIntensity: 0, roughness: 0.25 });
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62), material);
      gem.scale.y = 1.6;
      const turn = (i - 2.5) * 0.36;
      gem.position.set(GATE.x - Math.sin(turn) * 8.2, 7 + Math.cos(turn) * 6.4, GATE.z - 4.6);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: sprite('light_01'), color, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
      halo.scale.setScalar(6);
      halo.position.copy(gem.position);
      scene.add(gem, halo);
      return { id, gem, halo, material, lit: 0 };
    });
    scene.add(this.curse, this.cage, gate);

    // the portals
    const stones = ringStones();
    this.portals = Object.entries(PORTALS).map(([id, { x, z, turn }]) => {
      world.craft(stones, { x, z, rot: turn });
      world.colliders.push({ x, z, hx: 2.3, hz: 0.55, cos: Math.cos(turn), sin: Math.sin(turn), h: 4.4 });
      const pool = new THREE.Mesh(new THREE.CircleGeometry(1.62, 40), glowing(time, { uColor: { value: new THREE.Color({ valley: 0x49d0ff, wild: 0x7df58a, city: 0xffb94a }[id]) } }, /* glsl */ `
        uniform vec3 uColor;
        void main() {
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p), a = atan(p.y, p.x) + r * 4.0 - uTime * 1.3;
          float arms = flow(vec2(cos(a), sin(a)) * 2.2 + r * 3.0 - uTime * 0.5);
          float light = pow(arms, 2.2) * 2.4 + smoothstep(0.7, 1.0, r) * 0.9 + smoothstep(0.35, 0.0, r) * 0.7;
          gl_FragColor = vec4(mix(uColor, vec3(1.0), smoothstep(0.9, 1.8, light)) * light * uShow, 1.0);
        }`));
      pool.position.set(x, 2.35, z);
      pool.rotation.y = turn;
      scene.add(pool);
      return { id, pool, show: pool.material.uniforms.uShow };
    });
  }

  // How things stand in the hero's story.
  set({ road, freed, city, awake }) {
    this.curse.visible = !road;
    this.roadLock.off = road;
    this.veil.uniforms.uShow.value = 1;
    this.cage.visible = !freed;
    this.cageLock.off = freed;
    this.cityLock.off = this.open = city;
    this.swing = city ? 1 : 0;
    this.awake = awake;
    for (const { id, show } of this.portals) show.value = awake.includes(id) ? 1 : 0.16;
  }

  update(dt, { hero, focus }) {
    this.time += dt;
    this.swing += ((this.open ? 1 : 0) - this.swing) * (1 - Math.exp(-dt * 1.1));
    this.doors.forEach((door, i) => (door.rotation.y = (i ? -OPEN : OPEN) * this.swing));
    for (const crystal of this.crystals) {
      const lit = this.allLit || hero.pets[crystal.id] ? 1 : 0;
      crystal.lit += (lit - crystal.lit) * (1 - Math.exp(-dt * 3));
      crystal.material.emissiveIntensity = crystal.lit * (1.1 + Math.sin(this.time * 2 + crystal.gem.position.x) * 0.25);
      crystal.halo.material.opacity = crystal.lit * 0.6;
      crystal.gem.rotation.y = this.time * 0.8;
    }
    if (this.cage.visible) this.cage.children[0].rotation.y = this.time * 0.15;
    for (const { pool } of this.portals) pool.visible = Math.abs(pool.position.z - focus.z) < 120;
  }
}
