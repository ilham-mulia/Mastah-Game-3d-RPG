import * as THREE from 'three';

// Butterflies over the flower meadows. The graphics card moves them all by itself.
const PER_MEADOW = 2;
const COLORS = [0xfff2a8, 0xffffff, 0x8fd0ff, 0xffa3c8, 0xffb45a];

// Two wings: x = 0 is the body, the tips flap.
function wings() {
  const geo = new THREE.BufferGeometry();
  const side = (s) => [0, 0, 0.1, s * 0.2, 0, 0.17, s * 0.16, 0, -0.02, 0, 0, 0.1, s * 0.16, 0, -0.02, s * 0.1, 0, -0.15, 0, 0, 0.1, s * 0.1, 0, -0.15, 0, 0, -0.08];
  geo.setAttribute('position', new THREE.Float32BufferAttribute([...side(1), ...side(-1)], 3));
  return geo;
}

export class Butterflies {
  constructor(scene, meadows, time) {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', /* glsl */ `
          vec3 home = instanceMatrix[3].xyz;
          float seed = home.x * 1.7 + home.z * 0.9, t = uTime * 0.5 + seed;
          vec3 at = vec3(sin(t) * 1.7 + sin(t * 2.3) * 0.7, sin(t * 1.7) * 0.4 + abs(sin(uTime * 6.0 + seed)) * 0.08, cos(t * 1.3) * 1.7);
          float turn = atan(cos(t) * 1.7 + cos(t * 2.3) * 1.6, -sin(t * 1.3) * 2.2);
          vec3 transformed = vec3(position.x * 0.9, abs(position.x) * sin(uTime * 15.0 + seed * 5.0) * 1.1, position.z);
          transformed.xz = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * transformed.xz;
          transformed += at;`);
    };
    const mesh = new THREE.InstancedMesh(wings(), material, meadows.length * PER_MEADOW);
    const matrix = new THREE.Matrix4(), color = new THREE.Color();
    for (let i = 0; i < mesh.count; i++) {
      const { x, z } = meadows[i % meadows.length];
      mesh.setMatrixAt(i, matrix.makeTranslation(x + (i % PER_MEADOW), 1.1, z + i * 0.01));
      mesh.setColorAt(i, color.set(COLORS[i % COLORS.length]));
    }
    mesh.frustumCulled = false;
    scene.add(mesh);
  }
}
