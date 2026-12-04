import * as THREE from 'three';

// Collects many copies of still models that share one material and draws them all in a single
// call. The graphics card skips the copies that are out of view.
const matrix = new THREE.Matrix4();

export class Batch {
  constructor({ castShadow = true } = {}) {
    this.castShadow = castShadow;
    this.copies = new Map(); // geometry → [{ matrix, color }]
  }

  add(geometry, matrix, color = 0xffffff) {
    if (!this.copies.has(geometry)) this.copies.set(geometry, []);
    this.copies.get(geometry).push({ matrix: matrix.clone(), color: new THREE.Color(color) });
  }

  build(scene, material) {
    let count = 0, vertices = 0, indices = 0;
    for (const [geometry, copies] of this.copies) {
      count += copies.length;
      vertices += geometry.attributes.position.count;
      indices += geometry.index.count;
    }
    if (!count) return;
    const mesh = new THREE.BatchedMesh(count, vertices, indices, material);
    mesh.sortObjects = false;
    for (const [geometry, copies] of this.copies) {
      const id = mesh.addGeometry(geometry);
      for (const copy of copies) {
        const i = mesh.addInstance(id);
        mesh.setMatrixAt(i, copy.matrix);
        mesh.setColorAt(i, copy.color);
      }
    }
    mesh.castShadow = this.castShadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    this.copies.clear();
    return mesh;
  }
}

const up = new THREE.Vector3(0, 1, 0);
const position = new THREE.Vector3(), turn = new THREE.Quaternion(), size = new THREE.Vector3();

// Matrix of a spot { x, y, z, rot, scale }; scale is a number or [x, y, z].
export function placement({ x = 0, y = 0, z = 0, rot = 0, scale = 1 }) {
  position.set(x, y, z);
  turn.setFromAxisAngle(up, rot);
  if (Array.isArray(scale)) size.set(...scale);
  else size.setScalar(scale);
  return matrix.compose(position, turn, size);
}
