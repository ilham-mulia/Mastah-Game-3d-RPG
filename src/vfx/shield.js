import * as THREE from 'three';

// A dome in front of the hero while blocking: hexagons of energy, whirling wind, or cut ice.
// Blocked hits send a ripple across it from the point of impact.

const VERTEX = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec3 vLocal;
void main() {
  vUv = uv;
  vLocal = position;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mv.xyz;
  vNormalView = normalize(normalMatrix * normal);
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uColor;
uniform float uOpacity;
uniform float uTime;
uniform vec3 uHit;
uniform float uHitAge;
uniform float uStyle;
varying vec2 vUv;
varying vec3 vNormalView;
varying vec3 vViewPos;
varying vec3 vLocal;

float hexDist(vec2 p) {
  p.x *= 1.1547;
  p.y += mod(floor(p.x), 2.0) * 0.5;
  p = abs(fract(p) - 0.5);
  return abs(max(p.x * 1.5 + p.y, p.y * 2.0) - 1.0);
}

float wind(vec2 p) {
  float bands = sin(p.x * 25.0 + sin(p.y * 7.0 + uTime * 2.0) * 1.4 + p.y * 16.0 - uTime * 11.0);
  return pow(0.5 + 0.5 * bands, 3.0) * (0.6 + 0.4 * sin(p.x * 11.0 - uTime * 7.0));
}

float ice(vec2 p) {
  p *= vec2(9.0, 5.0);
  vec2 cell = floor(p), f = fract(p);
  float half_ = step(f.x, f.y), facet = fract(sin(dot(cell + half_ * 0.5, vec2(41.3, 289.1))) * 43758.5);
  float edge = min(min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)), abs(f.x - f.y));
  return facet * 0.8 + smoothstep(0.06, 0.0, edge) * 1.1;
}

void main() {
  float fres = 1.0 - abs(dot(normalize(vNormalView), normalize(-vViewPos)));
  fres = pow(fres, 2.0);
  float hex = uStyle < 0.5 ? 1.0 - smoothstep(0.0, 0.09, hexDist(vUv * vec2(26.0, 10.0))) : uStyle < 1.5 ? wind(vUv) * 1.3 : ice(vUv);
  float scan = 0.5 + 0.5 * sin(vLocal.y * 9.0 - uTime * 4.0);
  float d = distance(vLocal, uHit);
  float wave = uHitAge * 3.2;
  float ripple = exp(-pow((d - wave) * 5.0, 2.0)) * max(0.0, 1.0 - uHitAge * 1.6);
  float glow = 0.07 + fres * 0.85 + hex * (0.18 + 0.35 * fres) * (0.7 + 0.3 * scan) + ripple * 1.4;
  vec3 col = mix(uColor, vec3(1.0), clamp(ripple + fres * 0.3, 0.0, 1.0));
  gl_FragColor = vec4(col * glow, glow * uOpacity);
  #include <colorspace_fragment>
}`;

const local = new THREE.Vector3();

export class ShieldDome {
  constructor(parent) {
    const geo = new THREE.SphereGeometry(1.35, 48, 24, 0, Math.PI, Math.PI * 0.1, Math.PI * 0.78);
    this.uniforms = {
      uColor: { value: new THREE.Color() },
      uStyle: { value: 0 },
      uOpacity: { value: 0 },
      uTime: { value: 0 },
      uHit: { value: new THREE.Vector3(0, 0, 9) },
      uHitAge: { value: 9 },
    };
    this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    }));
    this.mesh.position.set(0, 1.25, 0.25);
    this.mesh.scale.set(1, 1.05, 0.75);
    this.mesh.visible = false;
    this.mesh.renderOrder = 22;
    parent.add(this.mesh);
    this.level = 0;
    this.pop = 1;
  }

  // style: 0 hexagons, 1 wind, 2 ice
  wear({ color, style }) {
    this.uniforms.uColor.value.set(color);
    this.uniforms.uStyle.value = style;
  }

  update(dt, active) {
    const u = this.uniforms;
    u.uTime.value += dt;
    u.uHitAge.value += dt;
    if (active && this.level === 0) this.pop = 0;
    this.level = THREE.MathUtils.clamp(this.level + (active ? dt * 8 : -dt * 6), 0, 1);
    this.pop = Math.min(1, this.pop + dt * 5);
    // overshoot a little when the dome appears
    const s = 0.55 + 0.45 * (1 + 0.25 * Math.sin(this.pop * Math.PI) * (1 - this.pop * 0.5)) * Math.min(1, this.pop * 1.6);
    this.mesh.scale.set(s, s * 1.05, s * 0.75);
    u.uOpacity.value = this.level;
    this.mesh.visible = this.level > 0.01;
  }

  hit(worldPoint) {
    local.copy(worldPoint);
    this.mesh.worldToLocal(local);
    this.uniforms.uHit.value.copy(local);
    this.uniforms.uHitAge.value = 0;
  }
}
