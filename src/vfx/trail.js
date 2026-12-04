import * as THREE from 'three';

// A glowing ribbon that follows a sword blade: every frame the blade's base and tip are
// sampled in world space, and the last few samples are joined (Catmull-Rom smoothed)
// into a strip that fades with age.

const MAX_SAMPLES = 40;
const SUBDIV = 4;
const MAX_VERTS = MAX_SAMPLES * SUBDIV * 2;

const VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
varying vec2 vUv;
void main() {
  float fresh = 1.0 - vUv.x;
  float edge = smoothstep(0.0, 0.45, vUv.y);
  float hot = pow(vUv.y, 5.0) * fresh;
  vec3 col = mix(uColor * 1.6, vec3(1.0), hot);
  gl_FragColor = vec4(col, pow(fresh, 1.4) * edge);
  #include <colorspace_fragment>
}`;

const catmull = (p0, p1, p2, p3, t, out) => {
  const t2 = t * t, t3 = t2 * t;
  return out.set(0, 0, 0)
    .addScaledVector(p0, -0.5 * t3 + t2 - 0.5 * t)
    .addScaledVector(p1, 1.5 * t3 - 2.5 * t2 + 1)
    .addScaledVector(p2, -1.5 * t3 + 2 * t2 + 0.5 * t)
    .addScaledVector(p3, 0.5 * t3 - 0.5 * t2);
};

const a = new THREE.Vector3();
const b = new THREE.Vector3();

export class WeaponTrail {
  constructor(scene, { color = 0x8fe3ff, duration = 0.2 } = {}) {
    this.duration = duration;
    this.samples = [];

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX_VERTS * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(MAX_VERTS * 2), 2).setUsage(THREE.DynamicDrawUsage));
    const index = [];
    for (let i = 0; i < MAX_VERTS / 2 - 1; i++) {
      const v = i * 2;
      index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
    geo.setIndex(index);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) } },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 25;
    scene.add(this.mesh);
  }

  set color(hex) {
    this.material.uniforms.uColor.value.set(hex);
  }

  // The blade is the weapon's longest axis; the tip is the end farther from the grip
  // (the hand slot origin).
  follow(weapon) {
    const w = (this.weapon = weapon);
    w.updateWorldMatrix(true, true);
    const inverse = w.matrixWorld.clone().invert();
    const box = new THREE.Box3();
    const m = new THREE.Matrix4();
    w.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry.computeBoundingBox();
      box.union(o.geometry.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inverse, o.matrixWorld)));
    });
    const size = box.getSize(new THREE.Vector3());
    const axis = size.x > size.y ? (size.x > size.z ? 'x' : 'z') : (size.y > size.z ? 'y' : 'z');
    const center = box.getCenter(new THREE.Vector3());
    const far = Math.abs(box.max[axis]) > Math.abs(box.min[axis]) ? box.max[axis] : box.min[axis];
    const near = far === box.max[axis] ? box.min[axis] : box.max[axis];
    this.tipLocal = center.clone();
    this.tipLocal[axis] = far;
    this.baseLocal = center.clone();
    this.baseLocal[axis] = near + (far - near) * 0.15;
  }

  update(dt, emitting) {
    const s = this.samples;
    for (const sample of s) sample.age += dt;
    while (s.length && s[0].age > this.duration) s.shift();
    if (emitting) {
      const base = this.weapon.localToWorld(this.baseLocal.clone());
      const tip = this.weapon.localToWorld(this.tipLocal.clone());
      s.push({ base, tip, age: 0 });
      if (s.length > MAX_SAMPLES) s.shift();
    }
    this.build();
  }

  clear() {
    this.samples.length = 0;
    this.build();
  }

  build() {
    const s = this.samples;
    const geo = this.mesh.geometry;
    if (s.length < 2) {
      geo.setDrawRange(0, 0);
      return;
    }
    const pos = geo.attributes.position.array;
    const uv = geo.attributes.uv.array;
    let v = 0;
    const put = (base, tip, age) => {
      pos.set([base.x, base.y, base.z, tip.x, tip.y, tip.z], v * 3);
      const u = Math.min(1, age / this.duration);
      uv.set([u, 0, u, 1], v * 2);
      v += 2;
    };
    // newest first so uv.x runs from fresh (0) to old (1)
    for (let i = s.length - 1; i > 0; i--) {
      const p0 = s[Math.min(i + 1, s.length - 1)], p1 = s[i], p2 = s[i - 1], p3 = s[Math.max(i - 2, 0)];
      for (let k = 0; k < SUBDIV; k++) {
        const t = k / SUBDIV;
        catmull(p0.base, p1.base, p2.base, p3.base, t, a);
        catmull(p0.tip, p1.tip, p2.tip, p3.tip, t, b);
        put(a, b, p1.age + (p2.age - p1.age) * t);
      }
    }
    put(s[0].base, s[0].tip, s[0].age);
    geo.setDrawRange(0, (v / 2 - 1) * 6);
    geo.attributes.position.needsUpdate = true;
    geo.attributes.uv.needsUpdate = true;
  }
}
