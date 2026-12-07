import * as THREE from 'three';
import { VALLEY, WILDS, SEAM, GATE_SEAM } from './ground.js';

// A carpet of grass that always surrounds the hero: blades that fall behind reappear ahead.
// They take their colour from the painted ground, so they blend in, and sway in the wind.
const CLUMPS = 5200;
const AREA = 58;

function clump() {
  const pos = [], tip = [], index = [];
  for (const [x, z, turn, height, lean] of [[0, 0, 0.3, 0.62, 0.16], [0.17, 0.08, 1.7, 0.5, -0.14], [-0.12, 0.15, 2.6, 0.56, 0.12], [0.04, -0.17, 0.9, 0.44, -0.18]]) {
    const i = pos.length / 3;
    const wx = Math.cos(turn) * 0.062, wz = Math.sin(turn) * 0.062;
    pos.push(x - wx, 0, z - wz, x + wx, 0, z + wz, x + Math.sin(turn) * lean, height, z - Math.cos(turn) * lean);
    tip.push(0, 0, 1);
    index.push(i, i + 1, i + 2);
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); // lit like the ground
  geo.setAttribute('aTip', new THREE.Float32BufferAttribute(tip, 1));
  geo.setIndex(index);
  const spots = new Float32Array(CLUMPS * 4);
  for (let i = 0; i < spots.length; i++) spots[i] = Math.random();
  geo.setAttribute('aSpot', new THREE.InstancedBufferAttribute(spots, 4));
  geo.instanceCount = CLUMPS;
  return geo;
}

// Where a spot lies in one of the two paintings.
const within = ({ x, z, w, h }) => `(spot - vec2(${x.toFixed(1)}, ${z.toFixed(1)})) / vec2(${w.toFixed(1)}, ${(-h).toFixed(1)}) + 0.5`;

export class Grass {
  // grounds, masks: of the valley and of the wilds
  constructor(scene, grounds, masks, time) {
    const [mask1, mask2] = masks.map((mask) => new THREE.CanvasTexture(mask));
    this.uniforms = { uCenter: { value: new THREE.Vector2() }, uGround: { value: grounds[0] }, uWilds: { value: grounds[1] }, uMask: { value: mask1 }, uWildMask: { value: mask2 }, uTime: time };
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', /* glsl */ `#include <common>
          attribute float aTip; attribute vec4 aSpot;
          uniform vec2 uCenter; uniform float uTime; uniform sampler2D uGround, uMask, uWilds, uWildMask;
          varying vec3 vTint;`)
        .replace('#include <begin_vertex>', /* glsl */ `
          vec2 spot = aSpot.xy * ${AREA.toFixed(1)};
          spot += floor((uCenter - spot) / ${AREA.toFixed(1)} + 0.5) * ${AREA.toFixed(1)};
          bool wild = spot.y > ${SEAM.toFixed(1)};
          vec2 at = wild ? ${within(WILDS)} : ${within(VALLEY)};
          float grow = smoothstep(0.35, 0.95, wild ? textureLod(uWildMask, at, 0.0).r : textureLod(uMask, at, 0.0).r) * (1.0 - smoothstep(0.34, 0.5, distance(spot, uCenter) / ${AREA.toFixed(1)}));
          grow *= (0.65 + aSpot.w * 0.75) * step(spot.y, ${(GATE_SEAM - 4).toFixed(1)}); // the town is paved
          float c = cos(aSpot.z * 6.283), s = sin(aSpot.z * 6.283);
          vec3 transformed = vec3(c * position.x - s * position.z, position.y, s * position.x + c * position.z) * grow;
          float wind = sin(uTime * 1.7 + spot.x * 0.22 + spot.y * 0.16) + 0.5 * sin(uTime * 3.9 + spot.x * 0.9);
          transformed.xz += vec2(0.11, 0.05) * wind * aTip * grow;
          transformed.xz += spot;
          vTint = (wild ? textureLod(uWilds, at, 0.0) : textureLod(uGround, at, 0.0)).rgb * (0.78 + aTip * (0.5 + aSpot.w * 0.25));`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vTint;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vTint;')
        // both sides of a blade are lit like the ground under it
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0;\nvec3 normal = normalize(vNormal);\nvec3 nonPerturbedNormal = normal;');
    };
    this.mesh = new THREE.Mesh(clump(), material);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    scene.add(this.mesh);
  }

  update(center) {
    this.uniforms.uCenter.value.set(center.x, center.z);
  }
}
