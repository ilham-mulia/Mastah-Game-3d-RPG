import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLACES } from '../map.js';
import { board, signpost, BOARD } from './props.js';

// Signposts with the names of places. All names share one picture, so every sign in the world is
// written in a single go.
const ROW = 64;

export function buildSigns(scene, signs, craft) {
  const names = [...new Set(signs.flatMap((s) => s.to))];
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = ROW * names.length;
  const g = canvas.getContext('2d');
  g.font = '400 44px "Lilita One", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = '#fff0c9';
  g.strokeStyle = '#2e1b0f';
  g.lineWidth = 7;
  g.lineJoin = 'round';
  names.forEach((name, i) => {
    g.strokeText(PLACES[name].name, 160, (i + 0.5) * ROW, 306);
    g.fillText(PLACES[name].name, 160, (i + 0.5) * ROW, 306);
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const wood = board(), words = [];
  for (const { x, z, to } of signs) {
    craft(signpost(to.length), { x, z, collide: 0.2 });
    to.forEach((name, i) => {
      const y = 1.75 + (to.length - i) * 0.5;
      const turn = Math.atan2(-(PLACES[name].z - z), PLACES[name].x - x); // the board's point looks there
      craft(wood, { x, y, z, rot: turn });
      const row = names.indexOf(name);
      for (const side of [0, Math.PI]) {
        const face = new THREE.PlaneGeometry(BOARD.length * 0.9, BOARD.height * 0.92).translate(side ? 0.06 : -0.06, 0, 0.14).rotateY(side + turn).translate(x, y, z);
        const { uv } = face.attributes;
        for (let k = 0; k < 4; k++) uv.setY(k, 1 - ((row + 1 - uv.getY(k)) * ROW) / canvas.height);
        words.push(face);
      }
    });
  }
  scene.add(new THREE.Mesh(mergeGeometries(words), new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.3 })));
}
