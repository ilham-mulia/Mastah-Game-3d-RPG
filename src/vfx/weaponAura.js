import * as THREE from 'three';

// The power of a forged weapon: a soft glow around it, with small bolts running up a blade and
// licks of fire or wind up a staff or bow.
// It is one flat sheet that always turns to the camera, so even +12 costs next to nothing.
const sheet = new THREE.PlaneGeometry(2, 1, 1, 1).translate(0, 0.5, 0);

const VERTEX = /* glsl */ `
uniform vec3 uBase, uTip; uniform float uWidth;
varying vec2 vAt;
void main() {
  vAt = vec2(position.x, uv.y);
  vec3 a = (modelViewMatrix * vec4(uBase, 1.0)).xyz, b = (modelViewMatrix * vec4(uTip, 1.0)).xyz;
  vec3 along = b - a;
  vec3 at = a + along * mix(-0.06, 1.16, uv.y);
  at += normalize(cross(along, at)) * position.x * uWidth * length((modelViewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
  gl_Position = projectionMatrix * vec4(at, 1.0);
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColor; uniform float uTime, uPower, uBolts;
varying vec2 vAt;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float bolt(float seed) {
  float beat = floor(uTime * 11.0 + seed * 3.7);
  float path = (noise(vec2(vAt.y * 7.0 + seed * 9.0, beat)) - 0.5) * 1.5;
  float lit = step(0.4, hash(vec2(beat, seed)));
  return lit * smoothstep(0.11, 0.0, abs(vAt.x - path));
}
void main() {
  float ends = smoothstep(0.0, 0.1, vAt.y) * smoothstep(1.0, 0.72, vAt.y);
  float lick = noise(vec2(vAt.x * 2.5, vAt.y * 6.0 - uTime * 2.6)) - 0.5;
  float glow = smoothstep(1.0, 0.1, abs(vAt.x) + lick * 0.55) * ends * (0.3 + 0.5 * uPower);
  float wisp = smoothstep(0.55, 0.8, noise(vec2(vAt.x * 3.5, vAt.y * 5.0 - uTime * 4.0))) * smoothstep(0.9, 0.2, abs(vAt.x)) * uPower * 0.7;
  float bolts = uBolts < 0.5 ? wisp * ends : (bolt(1.0) * step(0.2, uPower) + bolt(2.0) * step(0.5, uPower) + bolt(3.0) * step(0.8, uPower)) * ends;
  vec3 color = uColor * glow * 1.25 + mix(uColor, vec3(1.0), 0.6) * bolts * 0.9;
  gl_FragColor = vec4(color, clamp(glow * 0.7 + bolts * 0.5, 0.0, 1.0)); // also covers a little, to show up on bright grass
  #include <colorspace_fragment>
}`;

export class WeaponAura {
  constructor() {
    this.level = 0;
    this.material = new THREE.ShaderMaterial({
      uniforms: { uBase: { value: new THREE.Vector3() }, uTip: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color() }, uTime: { value: 0 }, uPower: { value: 0 }, uBolts: { value: 1 }, uWidth: { value: 0 } },
      vertexShader: VERTEX, fragmentShader: FRAGMENT,
      transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true,
    });
    this.mesh = new THREE.Mesh(sheet, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 17;
  }

  // Puts it around a weapon whose blade runs from `base` to `tip`.
  attach(weapon, base, tip) {
    weapon.add(this.mesh);
    this.material.uniforms.uBase.value.copy(base);
    this.material.uniforms.uTip.value.copy(tip);
  }

  // The higher the level the thicker, up to +12.
  set({ forged, look, kind }) {
    const u = this.material.uniforms;
    this.level = forged;
    u.uPower.value = forged / 12;
    u.uBolts.value = kind.id === 'warrior' ? 1 : 0;
    u.uWidth.value = 0.15 + 0.018 * forged;
    u.uColor.value.set(look.aura);
  }

  update(dt, visible = true) {
    this.mesh.visible = visible && this.level > 0;
    this.material.uniforms.uTime.value += dt;
  }
}
