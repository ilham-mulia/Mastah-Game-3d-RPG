import * as THREE from 'three';
import { part, join } from '../world/props.js';

// Shapes made of wind, fire, ice and light. Each function adds one short-lived thing to the
// effects and returns it; `move(dt, mesh, age)` may carry it around while it lives.

const NOISE = /* glsl */ `
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float hash3(vec3 p) { return fract(sin(dot(p, vec3(41.3, 289.1, 113.7))) * 43758.5); }
// Repeats after n steps sideways, so it closes around a tube.
float ring(vec2 p, float n) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float l = mod(i.x, n), r = mod(i.x + 1.0, n);
  return mix(mix(hash(vec2(l, i.y)), hash(vec2(r, i.y)), f.x), mix(hash(vec2(l, i.y + 1.0)), hash(vec2(r, i.y + 1.0)), f.x), f.y);
}
float cloud(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  vec2 e = vec2(0.0, 1.0);
  return mix(
    mix(mix(hash3(i), hash3(i + e.yxx), f.x), mix(hash3(i + e.xyx), hash3(i + e.yyx), f.x), f.y),
    mix(mix(hash3(i + e.xxy), hash3(i + e.yxy), f.x), mix(hash3(i + e.xyy), hash3(i + e.yyy), f.x), f.y), f.z);
}`;

const TUBE = /* glsl */ `
uniform float uTime, uBottom, uTop, uHeight, uCurve, uSway;
varying vec2 vUv; varying float vSide;
void main() {
  vUv = uv;
  float r = mix(uBottom, uTop, pow(uv.y, uCurve));
  vec3 p = vec3(position.x * r, uv.y * uHeight, position.z * r);
  p.xz += vec2(sin(uv.y * 5.0 - uTime * 6.0), cos(uv.y * 4.2 - uTime * 5.0)) * uSway * uv.y;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  vSide = abs(dot(normalize(normalMatrix * vec3(position.x, 0.0, position.z)), normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;

const BALL = /* glsl */ `
uniform float uSeed, uBumps;
varying vec3 vAt; varying float vRim;
void main() {
  vAt = position;
  float bump = sin(position.x * 5.0 + uSeed) * sin(position.y * 6.0 + uSeed * 1.3) + sin(position.z * 5.5 + uSeed * 0.7);
  vec4 mv = modelViewMatrix * vec4(position * (1.0 + bump * uBumps), 1.0);
  vRim = abs(dot(normalize(normalMatrix * position), normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`;

const END = /* glsl */ `
  #include <colorspace_fragment>
}`;

const make = (uniforms, vertexShader, fragmentShader, options) => new THREE.ShaderMaterial({
  uniforms: Object.fromEntries(Object.entries(uniforms).map(([key, value]) => [key, { value }])),
  vertexShader, fragmentShader: NOISE + fragmentShader + END, ...options,
});
const tube = { uTime: 0, uFade: 1, uBottom: 1, uTop: 1, uHeight: 1, uCurve: 1, uSway: 0, uTongues: 7, uDeep: new THREE.Color(), uMain: new THREE.Color(), uHot: new THREE.Color() };
const sheer = { transparent: true, depthWrite: false, side: THREE.DoubleSide };

const MATERIALS = {
  wind: make(tube, TUBE, /* glsl */ `
uniform float uTime, uFade; uniform vec3 uDeep, uMain, uHot;
varying vec2 vUv; varying float vSide;
void main() {
  float swirl = ring(vec2(vUv.x * 7.0 + vUv.y * 3.5 - uTime * 6.0, vUv.y * 4.0 - uTime * 1.5), 7.0);
  float fine = ring(vec2(vUv.x * 14.0 + vUv.y * 8.0 - uTime * 11.0, vUv.y * 9.0), 14.0);
  float band = smoothstep(0.46, 0.74, swirl * 0.68 + fine * 0.32);
  float ends = smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.62, vUv.y);
  vec3 col = mix(mix(uDeep, uMain, band), uHot, smoothstep(0.55, 0.9, band * swirl + 0.12));
  gl_FragColor = vec4(col, (band * 0.82 + 0.1) * ends * uFade * mix(1.0, 0.55, vSide));`, sheer),

  fire: make(tube, TUBE, /* glsl */ `
uniform float uTime, uFade, uTongues; uniform vec3 uDeep, uMain, uHot;
varying vec2 vUv; varying float vSide;
void main() {
  float n = uTongues;
  float lick = ring(vec2(vUv.x * n, vUv.y * 1.3 - uTime * 2.6), n) * 0.6 + ring(vec2(vUv.x * n * 2.0 + 3.0, vUv.y * 3.0 - uTime * 4.8), n * 2.0) * 0.4;
  float body = lick + (1.0 - vUv.y) * 1.05 - 0.8 - (1.0 - uFade) * 0.95 - smoothstep(0.12, 0.0, vUv.y) * 0.5;
  body -= n < 10.0 ? pow(1.0 - vSide, 2.0) * 0.5 : 0.13; // a single flame is ragged at its sides, a wall has gaps
  if (body < 0.0) discard;
  vec3 col = mix(uDeep, uMain, smoothstep(0.03, 0.2, body));
  col = mix(col, uHot, smoothstep(0.2, 0.55, body));
  gl_FragColor = vec4(col, smoothstep(0.0, 0.06, body) * 0.94);`, sheer),

  // An explosion: puffs of fire that cool down.
  burst: make({ uTime: 0, uSeed: 0, uDeep: new THREE.Color(), uMain: new THREE.Color(), uHot: new THREE.Color() }, /* glsl */ `
varying vec3 vAt; varying float vRim;
void main() {
  vec4 p = vec4(position, 1.0);
  vec3 n = position;
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
    n = mat3(instanceMatrix) * n;
  #endif
  vAt = p.xyz;
  vec4 mv = modelViewMatrix * p;
  vRim = max(0.0, dot(normalize(normalMatrix * n), normalize(-mv.xyz)));
  gl_Position = projectionMatrix * mv;
}`, /* glsl */ `
uniform float uTime, uSeed; uniform vec3 uDeep, uMain, uHot;
varying vec3 vAt; varying float vRim;
void main() {
  vec3 q = vAt + vec3(uSeed, -uTime * 0.7, 0.0);
  float lumps = cloud(q * 4.5) * 0.6 + cloud(q * 10.0) * 0.4;
  if (lumps < uTime * 1.4 - 0.65) discard;
  float heat = vRim * 0.45 + lumps * 1.1 - 0.12 - uTime * 1.1;
  vec3 col = mix(vec3(0.028, 0.016, 0.014), uDeep, smoothstep(-0.55, -0.1, heat));
  col = mix(col, uMain, smoothstep(-0.05, 0.28, heat));
  gl_FragColor = vec4(mix(col, uHot, smoothstep(0.42, 0.85, heat)), 1.0);`),

  // Glowing rock: dark crust over hot cracks. uHeat 1 is all fire.
  lava: make({ uTime: 0, uSeed: 0, uBumps: 0.1, uHeat: 0, uDeep: new THREE.Color(), uMain: new THREE.Color(), uHot: new THREE.Color() }, BALL, /* glsl */ `
uniform float uTime, uHeat; uniform vec3 uDeep, uMain, uHot;
varying vec3 vAt; varying float vRim;
void main() {
  float n = cloud(vAt * 2.6 + vec3(0.0, uTime * 2.0, 0.0)), m = cloud(vAt * 5.5 - vec3(uTime * 1.5));
  float heat = clamp(smoothstep(0.17, 0.0, abs(n - 0.5)) + uHeat * (0.35 + m), 0.0, 1.0);
  vec3 rock = vec3(0.05, 0.028, 0.03) * (0.6 + vRim);
  vec3 col = mix(rock, uMain, smoothstep(0.1, 0.6, heat));
  gl_FragColor = vec4(mix(col, uHot, smoothstep(0.6, 1.0, heat)) + uMain * pow(1.0 - vRim, 2.0) * 0.6, 1.0);`),

  ice: make({}, /* glsl */ `
varying vec3 vAt; varying float vTip;
void main() {
  vec4 p = vec4(position, 1.0);
  #ifdef USE_INSTANCING
    p = instanceMatrix * p;
  #endif
  p = modelMatrix * p;
  vAt = p.xyz;
  vTip = position.y;
  gl_Position = projectionMatrix * viewMatrix * p;
}`, /* glsl */ `
varying vec3 vAt; varying float vTip;
void main() {
  vec3 n = normalize(cross(dFdx(vAt), dFdy(vAt))), v = normalize(cameraPosition - vAt);
  float rim = pow(1.0 - abs(dot(n, v)), 2.0), light = 0.6 + 0.4 * dot(n, normalize(vec3(-0.5, 0.7, 0.4)));
  vec3 col = mix(vec3(0.07, 0.36, 0.78), vec3(0.6, 0.9, 1.0), smoothstep(0.0, 0.95, vTip)) * light;
  col += rim * vec3(0.3, 0.5, 0.6) + smoothstep(0.8, 1.0, vTip) * 0.35;
  gl_FragColor = vec4(col, 0.93);`, { transparent: true }),

  // The bright line behind something fast.
  streak: make({ uColor: new THREE.Color(), uFade: 1 }, /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`, /* glsl */ `
uniform vec3 uColor; uniform float uFade;
varying vec2 vUv;
void main() {
  float across = 1.0 - abs(vUv.x * 2.0 - 1.0), along = vUv.y * vUv.y;
  gl_FragColor = vec4(mix(uColor, vec3(1.0), pow(across, 3.0) * along), across * along * uFade);`, { ...sheer, blending: THREE.AdditiveBlending }),

  spirit: new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, transparent: true, fog: false }),
};

const ring = new THREE.CylinderGeometry(1, 1, 1, 28, 10, true).translate(0, 0.5, 0);
const ball = new THREE.IcosahedronGeometry(1, 4);
const puff = new THREE.IcosahedronGeometry(1, 3);
const place = new THREE.Matrix4();
const flatStreak = new THREE.PlaneGeometry(1, 1).rotateX(Math.PI / 2).translate(0, 0, -0.5); // runs back along −z
const crossed = join(...[0, Math.PI / 2].map((turn) => part(flatStreak, 0xffffff, { turn: [0, 0, turn] })));
crossed.setAttribute('uv', new THREE.Float32BufferAttribute([...flatStreak.attributes.uv.array, ...flatStreak.attributes.uv.array], 2));
const spike = new THREE.LatheGeometry([[0.26, 0], [0.34, 0.14], [0.24, 0.72], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y)), 6);

export const FIRE = { deep: 0xa81f06, main: 0xff6a12, hot: 0xffe38a };
export const WIND = { deep: 0x1c9a78, main: 0x7df5bb, hot: 0xffffff };
export const GALE = { deep: 0x2a9c5e, main: 0xbdf58a, hot: 0xfff3b0 };
// A copy of a material with its own colours and numbers.
function mix(name, { deep, main, hot }, values = {}) {
  const material = MATERIALS[name].clone(), u = material.uniforms;
  u.uDeep.value.set(deep);
  u.uMain.value.set(main);
  u.uHot.value.set(hot);
  for (const key in values) u[key].value = values[key];
  return material;
}

const UP = new THREE.Vector3(0, 1, 0);
const FORWARD = new THREE.Vector3(0, 0, 1);
const ease = (t) => 1 - (1 - t) * (1 - t);
const overshoot = (t) => 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;

// Keeps one of everything in the scene, unseen, so the graphics card prepares them while the
// game loads and the first spell doesn't stutter.
export function prepare(scene) {
  const all = new THREE.Group();
  all.visible = false;
  for (const [name, material] of Object.entries(MATERIALS)) all.add(name === 'ice' || name === 'burst' ? new THREE.InstancedMesh(spike, material, 1) : new THREE.Mesh(ball, material));
  scene.add(all);
}

// A standing whirlwind ('wind') or flame ('fire').
//   bottom, top: radius at each end · curve: how late it widens · sway: how far it bends
//   rise: seconds it takes to grow up · up: which way it points · tongues: of flame, all around
export function column(fx, kind, pos, { bottom = 0.6, top = 2, height = 5, curve = 1.4, sway = 0.3, life = 1.5, rise = 0.18, tongues = 7, colors = kind === 'fire' ? FIRE : WIND, up = UP, move } = {}) {
  const material = mix(kind, colors, { uBottom: bottom, uTop: top, uHeight: height, uCurve: curve, uSway: sway, uTongues: tongues }), u = material.uniforms;
  const mesh = new THREE.Mesh(ring, material);
  mesh.position.copy(pos);
  mesh.quaternion.setFromUnitVectors(UP, up);
  mesh.frustumCulled = false;
  mesh.renderOrder = kind === 'fire' ? 16 : 17;
  const seed = Math.random() * 20;
  let age = 0;
  return fx.add({
    mesh,
    update(dt) {
      age += dt;
      if (age >= life) return false;
      u.uTime.value = seed + age;
      u.uFade.value = kind === 'fire' ? 1 - ease(Math.max(0, age / life - 0.45) / 0.55) : Math.min(1, age / 0.15, (life - age) / Math.min(0.5, life * 0.4));
      mesh.scale.y = rise ? ease(Math.min(1, age / rise)) : 1;
      move?.(dt, mesh, age);
      return true;
    },
    dispose: () => material.dispose(),
  });
}

// An explosion: puffs shoot outwards, cool down and shrink to nothing.
export function burst(fx, pos, { size = 2, life = 0.55, colors = FIRE } = {}) {
  const material = mix('burst', colors, { uSeed: Math.random() * 30 });
  const count = size > 4 ? 16 : 9;
  const puffs = Array.from({ length: count }, (_, i) => {
    // spread evenly over a ball, a little higher than wide
    const y = 1 - (2 * i + 1) / count, r = Math.sqrt(1 - y * y), a = i * 2.4 + Math.random() * 0.6;
    return { dir: new THREE.Vector3(Math.sin(a) * r, y * 0.8 + 0.25, Math.cos(a) * r).multiplyScalar(0.5 + Math.random() * 0.25), size: 0.34 + Math.random() * 0.22, late: Math.random() * 0.22 };
  });
  const mesh = new THREE.InstancedMesh(puff, material, puffs.length);
  mesh.position.copy(pos);
  mesh.scale.setScalar(size);
  mesh.frustumCulled = false;
  let age = 0;
  return fx.add({
    mesh,
    update(dt) {
      age += dt;
      const t = age / life;
      if (t >= 1) return false;
      material.uniforms.uTime.value = t;
      puffs.forEach(({ dir, size: wide, late }, i) => {
        const far = 0.3 + 0.7 * ease(t), grown = Math.min(1, t * 5 + 0.35) * Math.max(0.001, 1 - Math.max(0, t - 0.25 - late) / (0.75 - late)) ** 0.8;
        mesh.setMatrixAt(i, place.makeScale(wide * grown, wide * grown, wide * grown).setPosition(dir.x * far, dir.y * far + t * 0.2, dir.z * far));
      });
      mesh.instanceMatrix.needsUpdate = true;
      return true;
    },
    dispose() {
      mesh.dispose();
      material.dispose();
    },
  });
}

// A ball of fire (heat 1) or a burning rock (heat 0) with a tail of flame. The caller moves it.
export function fireball({ size = 0.4, heat = 1, tail = 2.2, colors = FIRE } = {}) {
  const group = new THREE.Group();
  const core = mix('lava', colors, { uHeat: heat, uSeed: Math.random() * 30 });
  const flame = mix('fire', colors, { uBottom: size * 1.15, uTop: size * 0.3, uHeight: tail });
  const rock = new THREE.Mesh(ball, core), fire = new THREE.Mesh(ring, flame);
  rock.scale.setScalar(size);
  fire.rotation.x = -Math.PI / 2; // back along −z
  fire.position.z = size * 0.35;
  fire.frustumCulled = false;
  fire.renderOrder = 16;
  group.add(fire, rock);
  let age = Math.random() * 9;
  return {
    mesh: group,
    point: (dir) => group.quaternion.setFromUnitVectors(FORWARD, dir),
    update(dt) {
      age += dt;
      core.uniforms.uTime.value = flame.uniforms.uTime.value = age;
      rock.rotation.x += dt * 5;
      rock.rotation.y += dt * 3;
    },
    dispose() {
      group.removeFromParent();
      core.dispose();
      flame.dispose();
    },
  };
}

// Ice crystals shooting out of the ground. list: { x, z, height, width, lean: [x, z], delay }
// `gone()` may melt them earlier than `life`.
export function spikes(fx, list, { life = 1.8, gone } = {}) {
  const mesh = new THREE.InstancedMesh(spike, MATERIALS.ice, list.length);
  mesh.frustumCulled = false;
  const at = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3(), matrix = new THREE.Matrix4(), euler = new THREE.Euler();
  const turns = list.map(() => Math.random() * 6);
  let age = 0, shrink = 0;
  return fx.add({
    mesh,
    update(dt) {
      age += dt;
      if (!shrink && (age > life - 0.22 || gone?.())) {
        shrink = 0.001;
        for (const { x, z, height } of list) {
          fx.particles.emit('shard', { at: at.set(x, height * 0.5, z), radius: height * 0.3, speed: [1, 4], up: [1, 4], gravity: 13, life: [0.35, 0.7], size: [0.36, 0.1], color: [0xbfefff, 0xffffff, 0x7fd0ff], additive: false, spin: [-8, 8], count: 4 });
        }
      }
      if (shrink) shrink += dt;
      if (shrink > 0.22) return false;
      list.forEach(({ x, z, height, width, lean = [0, 0], delay = 0 }, i) => {
        const g = Math.min(1, Math.max(0, age - delay) / 0.16), s = Math.max(0.001, overshoot(g) * (1 - shrink / 0.22) * (g > 0 ? 1 : 0));
        matrix.compose(at.set(x, 0, z), turn.setFromEuler(euler.set(lean[1], turns[i], -lean[0])), size.set(width * (0.6 + 0.4 * s), height * s, width * (0.6 + 0.4 * s)));
        mesh.setMatrixAt(i, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      return true;
    },
    dispose: () => mesh.dispose(),
  });
}

// The bright line behind an arrow.
export function streak({ color = 0x9dffd0, length = 3, width = 0.22 } = {}) {
  const material = MATERIALS.streak.clone();
  material.uniforms.uColor.value.set(color);
  const mesh = new THREE.Mesh(crossed, material);
  mesh.scale.set(width, width, length);
  mesh.renderOrder = 21;
  return mesh;
}

// ---- the spirit bird ------------------------------------------------------------------------

// One flat feather: pointed, a little curved. angle 0 points along +z, a quarter turn along +x.
export function feather({ at: [x, y, z], angle, length, width, drop = 0.15, colors: [root, tip] }) {
  const a = new THREE.Color(root), b = new THREE.Color(tip), c = new THREE.Color();
  const sin = Math.sin(angle), cos = Math.cos(angle);
  const pos = [], color = [], index = [];
  [[0, 0.3], [0.3, 0.9], [0.72, 1], [0.92, 0.6], [1, 0]].forEach(([far, wide], i) => {
    for (const side of [-1, 1]) {
      const along = far * length, across = (side * wide * width) / 2;
      pos.push(x + sin * along + cos * across, y - drop * far * far * length, z + cos * along - sin * across);
      c.lerpColors(a, b, far).multiplyScalar(side < 0 ? 0.82 : 1).toArray(color, color.length);
    }
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2 - 1, i * 2 + 1, i * 2);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

const GOLD = [0xe39a1a, 0xffe58a], MINT = [0x1fa080, 0xb9ffe0], LEAF = [0x3f9c3a, 0xd9ff9a];
const fan = (count, make) => Array.from({ length: count }, (_, i) => feather(make(i / (count - 1), i)));
const BACK = Math.PI;

function birdParts() {
  const sphere = new THREE.SphereGeometry(1, 12, 9), cone = new THREE.ConeGeometry(1, 1, 7);
  const inner = join(
    ...fan(8, (t, i) => ({ at: [0.2 + t * 2, 0, -0.1 + t * 0.3], angle: BACK - t * 0.12, length: 1.9 + t * 0.4, width: 0.5, colors: i % 2 ? MINT : [0x178a72, 0x9df5cf] })),
    ...fan(8, (t) => ({ at: [0.2 + t * 2, 0.07, 0.05 + t * 0.34], angle: BACK - t * 0.12, length: 1.1, width: 0.46, colors: LEAF })),
    ...fan(7, (t) => ({ at: [0.2 + t * 2, 0.13, 0.2 + t * 0.36], angle: BACK - t * 0.1, length: 0.6, width: 0.46, colors: GOLD })),
    feather({ at: [0, 0.15, 0.15], angle: Math.PI / 2 - 0.18, length: 2.5, width: 0.4, drop: 0, colors: GOLD }));
  const outer = join(
    ...fan(9, (t, i) => ({ at: [t * 0.9, 0, t * 0.16], angle: BACK - 0.1 - t * 1.5, length: 2.3 + Math.sin(t * 2.6) * 0.9, width: 0.48, colors: i % 2 ? MINT : [0x178a72, 0x9df5cf] })),
    ...fan(8, (t) => ({ at: [t * 0.9, 0.07, 0.08 + t * 0.2], angle: BACK - 0.1 - t * 1.45, length: 1.2, width: 0.42, colors: LEAF })),
    ...fan(7, (t) => ({ at: [t * 0.9, 0.13, 0.14 + t * 0.2], angle: BACK - 0.1 - t * 1.4, length: 0.65, width: 0.4, colors: GOLD })));
  const body = join(
    part(sphere, 0xc97f12, { size: [0.52, 0.5, 1.15], top: 0xffd75e }),
    part(sphere, 0xd98f1c, { at: [0, 0.3, 1.1], size: [0.32, 0.38, 0.5], top: 0xffe27a }),
    part(sphere, 0xe39a1a, { at: [0, 0.62, 1.5], size: [0.34, 0.32, 0.38], top: 0xfff0a8 }),
    part(cone, 0xd9541c, { at: [0, 0.52, 1.98], turn: [Math.PI / 2 + 0.35, 0, 0], size: [0.15, 0.5, 0.17], top: 0xffa53a }),
    ...[-0.26, 0.26].map((x) => part(sphere, 0x14324a, { at: [x, 0.68, 1.7], size: [0.07, 0.09, 0.09] })),
    ...fan(5, (t) => ({ at: [(t - 0.5) * 0.3, 0.88, 1.45], angle: BACK + (t - 0.5) * 0.7, length: 0.95, width: 0.2, drop: -0.55, colors: [0xd9541c, 0xffe27a] })),
    ...fan(9, (t, i) => ({ at: [(t - 0.5) * 0.4, 0.05, -0.9], angle: BACK + (t - 0.5) * 1.15, length: 2.7 - Math.abs(t - 0.5) * 1.4, width: 0.46, drop: 0.08, colors: i % 2 ? GOLD : MINT })));
  return { inner, outer, body };
}

let shapes;
export class Garuda {
  constructor(scale = 1) {
    shapes ??= birdParts();
    this.material = MATERIALS.spirit.clone();
    this.mesh = new THREE.Group();
    this.mesh.scale.setScalar(scale);
    this.mesh.add(new THREE.Mesh(shapes.body, this.material));
    this.wings = [1, -1].map((side) => {
      const wing = new THREE.Group(), hand = new THREE.Group();
      wing.position.set(side * 0.3, 0.2, 0.35);
      wing.scale.x = side;
      hand.position.set(2.2, 0, 0.3);
      hand.add(new THREE.Mesh(shapes.outer, this.material));
      wing.add(new THREE.Mesh(shapes.inner, this.material), hand);
      this.mesh.add(wing);
      return { wing, hand, side };
    });
    this.time = 0;
  }

  // beat: 1 flaps, 0 holds the wings spread for a glide
  flap(dt, beat = 1) {
    this.time += dt * (3 + beat * 6);
    for (const { wing, hand, side } of this.wings) {
      wing.rotation.z = side * (0.12 + Math.sin(this.time) * 0.55 * beat);
      hand.rotation.z = Math.sin(this.time - 0.9) * 0.5 * beat - 0.08;
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.material.dispose();
  }
}
