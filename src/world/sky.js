import * as THREE from 'three';

// Blue overhead, hazy at the horizon, with a warm glow around the sun.
const SUN = new THREE.Vector3(-28, 30, 22).normalize();

export class Sky {
  constructor(scene, haze) {
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(450, 24, 12), new THREE.ShaderMaterial({
      uniforms: { uHaze: { value: new THREE.Color(haze) }, uTop: { value: new THREE.Color(0x3f8fd6) }, uSun: { value: SUN } },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = position;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uHaze, uTop, uSun;
        varying vec3 vDir;
        void main() {
          vec3 dir = normalize(vDir);
          vec3 color = mix(uHaze, uTop, smoothstep(0.02, 0.62, dir.y));
          float near = max(0.0, dot(dir, uSun));
          color += vec3(1.0, 0.82, 0.5) * (pow(near, 24.0) * 0.28 + smoothstep(0.9985, 0.9992, near));
          gl_FragColor = vec4(color, 1.0);
          #include <colorspace_fragment>
        }`,
      side: THREE.BackSide,
      depthWrite: false,
    }));
    this.mesh.renderOrder = -1;
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  follow(camera) {
    this.mesh.position.copy(camera.position);
  }
}
