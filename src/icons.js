import * as THREE from 'three';
import { ITEMS, makeItem } from './items.js';
import { PETS } from './pets/kinds.js';
import { Creature } from './pets/creature.js';

// Little pictures of every item and every pet ("pet_naga"), taken from the 3D things themselves.
const SIZE = 112;

export function drawIcons(renderer) {
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight(0xfff2dc, 3);
  sun.position.set(-2, 4, 5);
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0xb59a78, 2.2));
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { samples: 4 });
  const pixels = new Uint8Array(SIZE * SIZE * 4);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d'), picture = g.createImageData(SIZE, SIZE);
  const clear = renderer.getClearAlpha();
  renderer.setClearAlpha(0);

  const icons = {};
  const box = new THREE.Box3(), middle = new THREE.Vector3(), size = new THREE.Vector3();
  const things = Object.keys(ITEMS).map((id) => [id, () => makeItem(id)]);
  const pets = Object.keys(PETS).map((id) => [`pet_${id}`, () => {
    const creature = new Creature(id);
    creature.update(0.4);
    return creature.root;
  }]);
  for (const [id, make] of [...things, ...pets]) {
    const thing = make();
    thing.rotation.set(id.startsWith('pet_') ? 0.12 : 0.45, 0.5, 0);
    box.setFromObject(thing, true).getCenter(middle);
    box.getSize(size);
    camera.zoom = 1.8 / Math.max(size.x, size.y);
    camera.position.copy(middle);
    camera.updateProjectionMatrix();
    scene.add(thing);
    renderer.setRenderTarget(target); // every time: reading the pixels below switches to another buffer
    renderer.clear();
    renderer.render(scene, camera);
    thing.removeFromParent();
    renderer.readRenderTargetPixels(target, 0, 0, SIZE, SIZE, pixels);
    for (let y = 0; y < SIZE; y++) { // bottom line first, and not yet in screen colours
      for (let x = 0; x < SIZE * 4; x++) {
        const v = pixels[(SIZE - 1 - y) * SIZE * 4 + x];
        picture.data[y * SIZE * 4 + x] = x % 4 === 3 ? v : 255 * (v / 255) ** (1 / 2.2);
      }
    }
    g.putImageData(picture, 0, 0);
    icons[id] = canvas.toDataURL();
  }
  renderer.setRenderTarget(null);
  renderer.setClearAlpha(clear);
  target.dispose();
  return icons;
}
