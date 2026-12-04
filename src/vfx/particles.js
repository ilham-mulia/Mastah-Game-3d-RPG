import * as THREE from 'three';
import { sprite } from './textures.js';

// Camera-facing textured quads drawn as one instanced mesh per sprite, so a burst of
// a hundred sparks is still a single draw call.

const MAX_PER_LAYER = 600;

const VERTEX = /* glsl */ `
attribute vec3 aOffset;
attribute vec2 aSizeRot;
attribute vec4 aColor;
varying vec2 vUv;
varying vec4 vColor;
void main() {
  vUv = uv;
  vColor = aColor;
  vec4 mv = modelViewMatrix * vec4(aOffset, 1.0);
  float c = cos(aSizeRot.y), s = sin(aSizeRot.y);
  vec2 p = position.xy * aSizeRot.x;
  mv.xy += vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv;
varying vec4 vColor;
void main() {
  vec4 t = texture2D(map, vUv);
  gl_FragColor = vec4(vColor.rgb * t.rgb, vColor.a * t.a);
  #include <colorspace_fragment>
}`;

const range = (v) => (Array.isArray(v) ? v[0] + Math.random() * (v[1] - v[0]) : v);
const pick = (v) => (Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v);
const color = new THREE.Color();
const tmp = new THREE.Vector3();

class Layer {
  constructor(texture, additive) {
    const quad = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index;
    geo.setAttribute('position', quad.getAttribute('position'));
    geo.setAttribute('uv', quad.getAttribute('uv'));
    const attr = (size) => new THREE.InstancedBufferAttribute(new Float32Array(MAX_PER_LAYER * size), size)
      .setUsage(THREE.DynamicDrawUsage);
    this.offset = attr(3);
    this.sizeRot = attr(2);
    this.color = attr(4);
    geo.setAttribute('aOffset', this.offset);
    geo.setAttribute('aSizeRot', this.sizeRot);
    geo.setAttribute('aColor', this.color);
    geo.instanceCount = 0;

    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { map: { value: texture } },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = additive ? 20 : 10;
    this.list = [];
  }

  update(dt) {
    const list = this.list;
    const off = this.offset.array, sr = this.sizeRot.array, col = this.color.array;
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      p.age += dt;
      if (p.age >= p.life) {
        list[i] = list[list.length - 1];
        list.pop();
        i--;
        continue;
      }
      const t = p.age / p.life;
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vz *= k;
      p.vy = p.vy * k - p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.rot += p.spin * dt;

      const fadeIn = Math.min(1, t / p.fadeIn);
      const fadeOut = t < p.fadeOut ? 1 : 1 - (t - p.fadeOut) / (1 - p.fadeOut);
      off[n * 3] = p.x;
      off[n * 3 + 1] = p.y;
      off[n * 3 + 2] = p.z;
      sr[n * 2] = p.size0 + (p.size1 - p.size0) * (1 - (1 - t) * (1 - t));
      sr[n * 2 + 1] = p.rot;
      col[n * 4] = p.r;
      col[n * 4 + 1] = p.g;
      col[n * 4 + 2] = p.b;
      col[n * 4 + 3] = p.alpha * fadeIn * fadeOut;
      n++;
    }
    this.mesh.geometry.instanceCount = n;
    this.offset.needsUpdate = this.sizeRot.needsUpdate = this.color.needsUpdate = n > 0 || this.wasDrawing;
    this.wasDrawing = n > 0;
  }
}

export class Particles {
  constructor(scene) {
    this.scene = scene;
    this.layers = new Map();
  }

  layer(name, additive) {
    const key = name + (additive ? '+' : '');
    let layer = this.layers.get(key);
    if (!layer) {
      layer = new Layer(sprite(name), additive);
      this.layers.set(key, layer);
      this.scene.add(layer.mesh);
    }
    return layer;
  }

  // Spawns `count` particles of one sprite. Number options accept [min, max].
  //   at: centre · radius: spawn sphere (flat: true keeps it on a horizontal disc)
  //   speed, dir + cone (radians around dir; default: any direction), outward: move away
  //   from `at`, flatVel: horizontal only, vel: added velocity
  //   life, size: [start, end] (× scale), spin, gravity, drag, alpha, color (hex or list)
  emit(name, o) {
    const layer = this.layer(name, o.additive !== false);
    const count = o.count ?? 1;
    for (let i = 0; i < count && layer.list.length < MAX_PER_LAYER; i++) {
      const r = range(o.radius ?? 0);
      tmp.randomDirection();
      if (o.flat) tmp.y = 0;
      tmp.normalize().multiplyScalar(r * (o.flat ? Math.sqrt(Math.random()) : Math.cbrt(Math.random())));
      const x = o.at.x + tmp.x, y = o.at.y + tmp.y, z = o.at.z + tmp.z;

      const speed = range(o.speed ?? 0);
      if (o.outward && tmp.lengthSq() > 1e-6) tmp.normalize();
      else if (o.dir) coneDirection(o.dir, o.cone ?? 0, tmp);
      else tmp.randomDirection();
      if (o.flatVel) {
        tmp.y = 0;
        tmp.normalize();
      }
      tmp.multiplyScalar(speed);
      if (o.vel) tmp.add(o.vel);

      const scale = range(o.scale ?? 1);
      const size = o.size ?? [1, 1];
      color.set(pick(o.color ?? 0xffffff));
      layer.list.push({
        x, y, z,
        vx: tmp.x, vy: tmp.y + range(o.up ?? 0), vz: tmp.z,
        age: 0,
        life: range(o.life ?? 0.5),
        size0: range(size[0]) * scale,
        size1: range(size[1]) * scale,
        rot: o.rot ?? Math.random() * Math.PI * 2,
        spin: range(o.spin ?? 0),
        gravity: o.gravity ?? 0,
        drag: o.drag ?? 0,
        alpha: o.alpha ?? 1,
        fadeIn: o.fadeIn ?? 0.08,
        fadeOut: o.fadeOut ?? 0.5,
        r: color.r, g: color.g, b: color.b,
      });
    }
  }

  update(dt) {
    for (const layer of this.layers.values()) layer.update(dt);
  }
}

// Random unit vector within `cone` radians of `dir`, written to `out`.
const basisA = new THREE.Vector3();
const basisB = new THREE.Vector3();
function coneDirection(dir, cone, out) {
  const cosMax = Math.cos(cone);
  const z = cosMax + Math.random() * (1 - cosMax);
  const phi = Math.random() * Math.PI * 2;
  const s = Math.sqrt(1 - z * z);
  basisA.set(Math.abs(dir.y) < 0.9 ? 0 : 1, Math.abs(dir.y) < 0.9 ? 1 : 0, 0).cross(dir).normalize();
  basisB.copy(dir).cross(basisA);
  out.copy(dir).multiplyScalar(z)
    .addScaledVector(basisA, Math.cos(phi) * s)
    .addScaledVector(basisB, Math.sin(phi) * s);
  return out;
}
