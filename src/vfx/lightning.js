import * as THREE from 'three';

// Lightning: a jagged path (midpoint displacement) drawn as a camera-facing ribbon with
// a white-hot core and a coloured glow. The shape re-rolls a few times while it lives,
// which is what makes it flicker like real lightning.

const MAX_POINTS = 260;

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
varying vec2 vUv;
void main() {
  float x = abs(vUv.y * 2.0 - 1.0);
  float core = smoothstep(0.3, 0.0, x);
  float glow = pow(1.0 - x, 2.2);
  vec3 col = uColor * glow * 1.6 + vec3(1.0) * core;
  gl_FragColor = vec4(col, (glow * 0.85 + core) * uOpacity);
  #include <colorspace_fragment>
}`;

const tmp = new THREE.Vector3();
const side = new THREE.Vector3();
const toCam = new THREE.Vector3();
const tangent = new THREE.Vector3();

function jagged(from, to, roughness, depth) {
  let pts = [from.clone(), to.clone()];
  let offset = roughness;
  const dir = to.clone().sub(from).normalize();
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const mid = pts[i].clone().lerp(pts[i + 1], 0.5);
      tmp.randomDirection();
      tmp.addScaledVector(dir, -tmp.dot(dir)); // displace sideways only
      mid.addScaledVector(tmp.normalize(), (Math.random() - 0.5) * 2 * offset);
      next.push(mid, pts[i + 1]);
    }
    pts = next;
    offset *= 0.5;
  }
  return pts;
}

export function boltPaths(from, to, { jag = 0.2, branches = 2, depth = 5 } = {}) {
  const length = from.distanceTo(to);
  const main = jagged(from, to, jag * length, depth);
  const paths = [{ pts: main, width: 1 }];
  const dir = to.clone().sub(from).normalize();
  for (let b = 0; b < branches; b++) {
    const start = main[1 + Math.floor(Math.random() * main.length * 0.7)];
    const len = length * (0.2 + Math.random() * 0.3);
    const bdir = tmp.randomDirection().multiplyScalar(0.9).add(dir).normalize();
    const end = start.clone().addScaledVector(bdir, len);
    paths.push({ pts: jagged(start, end, jag * len, depth - 1), width: 0.5 });
  }
  return paths;
}

export class Bolt {
  // from/to: Vector3 (copied) · width: world units · life: seconds
  constructor(from, to, { width = 0.3, color = 0x8fd8ff, life = 0.25, jag = 0.2, branches = 2, depth = 5, flicker = 0.06 } = {}) {
    this.from = from.clone();
    this.to = to.clone();
    this.opts = { jag, branches, depth };
    this.width = width;
    this.life = life;
    this.flicker = flicker;
    this.age = 0;
    this.nextShape = 0;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_POINTS * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(MAX_POINTS * 2 * 2), 2).setUsage(THREE.DynamicDrawUsage));
    geo.setIndex(new THREE.BufferAttribute(new Uint16Array(MAX_POINTS * 6), 1).setUsage(THREE.DynamicDrawUsage));
    this.material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 1 } },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 30;
  }

  update(dt, camera) {
    this.age += dt;
    if (this.age >= this.life) return false;
    if (this.age >= this.nextShape) {
      this.paths = boltPaths(this.from, this.to, this.opts);
      this.nextShape = this.age + this.flicker;
    }
    const t = this.age / this.life;
    this.material.uniforms.uOpacity.value = (1 - t * t) * (0.65 + Math.random() * 0.35);
    this.buildRibbon(camera.position);
    return true;
  }

  buildRibbon(camPos) {
    const geo = this.mesh.geometry;
    const pos = geo.attributes.position.array;
    const uv = geo.attributes.uv.array;
    const index = geo.index.array;
    let v = 0, idx = 0;
    for (const path of this.paths) {
      const pts = path.pts;
      if (v + pts.length > MAX_POINTS) break;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        tangent.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(i - 1, 0)]).normalize();
        toCam.copy(camPos).sub(p).normalize();
        side.crossVectors(tangent, toCam).normalize();
        const taper = 1 - 0.6 * (i / (pts.length - 1));
        const w = this.width * 0.5 * path.width * taper;
        pos.set([p.x + side.x * w, p.y + side.y * w, p.z + side.z * w, p.x - side.x * w, p.y - side.y * w, p.z - side.z * w], v * 6);
        const u = i / (pts.length - 1);
        uv.set([u, 0, u, 1], v * 4);
        if (i > 0) {
          const a = (v - 1) * 2, b = v * 2;
          index.set([a, a + 1, b, a + 1, b + 1, b], idx);
          idx += 6;
        }
        v++;
      }
    }
    geo.setDrawRange(0, idx);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.uv.needsUpdate = true;
    geo.index.needsUpdate = true;
  }

  dispose() {
    this.mesh.geometry.dispose();
    this.material.dispose();
  }
}
