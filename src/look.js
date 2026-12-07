import * as THREE from 'three';
import { loadGLTF, instance } from './assets.js';

// What a hero can look like. All characters of the pack share one skeleton, so faces, clothes, hats
// and capes mix freely. Options of a colour are hex values; '' keeps the painted colour.
const CLOTH = { '': 'Warna asli', '#2f7fe0': 'Biru', '#22a6a1': 'Tosca', '#3fa34d': 'Hijau', '#e8b21f': 'Emas', '#e8722a': 'Jingga', '#d63b3b': 'Merah', '#e06aa8': 'Merah muda', '#7a55c7': 'Ungu', '#f2f0ea': 'Putih', '#3a3f4d': 'Hitam' };
const LOOKS = {
  head: { name: 'Wajah', options: { Knight: 'Rambut pendek', Rogue: 'Rambut panjang', Mage: 'Rambut lurus', Ranger: 'Berkumis', Barbarian: 'Berjanggut' } },
  hair: { name: 'Rambut', colors: { '': 'Warna asli', '#3b2416': 'Cokelat tua', '#1c1c22': 'Hitam', '#e9c46a': 'Pirang', '#c2512c': 'Merah', '#e8e8ee': 'Perak', '#3f7fe0': 'Biru', '#e07ab0': 'Merah muda' } },
  skin: { name: 'Kulit', colors: { '': 'Warna asli', '#f0c09a': 'Terang', '#d99a6c': 'Sawo matang', '#b0764a': 'Cokelat', '#7d4e30': 'Gelap' } },
  hat: { name: 'Topi', options: { none: 'Tanpa topi', Knight_Helmet: 'Helm ksatria', Mage_Hat: 'Topi penyihir', Barbarian_BearHat: 'Kepala beruang', RogueHooded_Mask: 'Topeng' } },
  body: { name: 'Baju', options: { Knight: 'Zirah', Ranger: 'Pemburu', Rogue: 'Pengelana', Mage: 'Penyihir', Barbarian: 'Barbar' } },
  cloth: { name: 'Warna kain', colors: CLOTH },
  cape: { name: 'Jubah', options: { none: 'Tanpa jubah', Knight_Cape: 'Merah', Ranger_Cape: 'Biru', Rogue_Cape: 'Hijau', Mage_Cape: 'Ungu' } },
};
const AURA = { name: 'Aura', colors: { '#58b8ff': 'Petir biru', '#ffc23d': 'Emas', '#ff5a36': 'Api', '#4fe08a': 'Zamrud', '#ff8fd0': 'Sakura' } };
export const looksOf = ({ weapons, guards }) => ({ ...LOOKS, sword: weapons, shield: guards, aura: AURA });

// Each character is painted from a picture of 8 × 4 colour fields. These are the fields to repaint.
const FIELDS = {
  Knight: { cloth: [[0, 1]] },
  Barbarian: { cloth: [[3, 2], [6, 1]] },
  Mage: { cloth: [[0, 1], [1, 1], [2, 1]], skin: [[0, 0], [7, 2]] },
  Ranger: { cloth: [[0, 1]] },
  Rogue: { cloth: [[0, 1], [1, 1]] },
};
const HAIR = [[1, 0]], SKIN = [[0, 0]];
const SIZE = 512;

const pictures = new Map();
const tint = new THREE.Color(), white = new THREE.Color(1, 1, 1);

// The character's picture with hair, skin and cloth in the chosen colours.
function painted(name, original, { hair, skin, cloth }) {
  if (!hair && !skin && !cloth) return original;
  const key = [name, hair, skin, cloth].join();
  if (pictures.has(key)) return pictures.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(original.image, 0, 0, SIZE, SIZE);
  const w = SIZE / 8, h = SIZE / 4;
  const repaint = (fields, hex) => {
    for (const [col, row] of hex ? fields : []) {
      // keep the painted shading: every line gets as much lighter or darker as it was
      const shades = [...Array(h).keys()].map((y) => {
        const [r, green, b] = g.getImageData(col * w + w / 2, row * h + y, 1, 1).data;
        return r * 0.3 + green * 0.59 + b * 0.11;
      });
      const middle = shades[h >> 1] || 1;
      shades.forEach((shade, y) => {
        const light = shade / middle;
        tint.set(hex).convertLinearToSRGB();
        if (light > 1) tint.lerp(white, Math.min(0.35, (light - 1) * 0.4));
        else tint.multiplyScalar(0.45 + light * 0.55);
        g.fillStyle = `rgb(${tint.toArray().map((v) => Math.round(v * 255)).join()})`;
        g.fillRect(col * w, row * h + y, w, 1);
      });
    }
  };
  repaint(HAIR, hair);
  repaint(FIELDS[name].skin ?? SKIN, skin);
  repaint(FIELDS[name].cloth, cloth);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false;
  texture.anisotropy = 4;
  pictures.set(key, texture);
  return texture;
}

const owner = (part) => part.split('_')[0].replace('RogueHooded', 'Rogue');

export class Wardrobe {
  static async create(root) {
    const files = await Promise.all(['Knight', 'Barbarian', 'Mage', 'Ranger', 'Rogue', 'Rogue_Hooded'].map((n) => loadGLTF(`characters/${n}.glb`)));
    return new Wardrobe(root, files);
  }

  constructor(root, files) {
    this.root = root;
    this.parts = {}; // name → the skinned mesh in its file
    for (const { scene } of files) scene.traverse((o) => o.isSkinnedMesh && (this.parts[o.name] = o));
    root.traverse((o) => {
      if (o.isSkinnedMesh) this.rig = o.parent;
    });
    this.worn = [];
  }

  // Changes the clothes and what the hero carries (`hold` says where). Returns the new things, and
  // the materials that must vanish when the camera looks through the hero's eyes. `current` tells
  // whether this is still wanted once everything has arrived.
  async wear(look, { hold }, current) {
    const [weapon, guard] = await Promise.all([look.sword, look.shield].map((item) => instance(`${item}.gltf`)));
    if (!current()) return {};
    const hidden = this.clothe(look);
    for (const item of this.held ?? []) item.removeFromParent();
    this.held = [weapon, guard];
    this.held.forEach((item, i) => {
      const { slot, at = [0, 0, 0], turn = [0, 0, 0], size = 1 } = [hold.sword, hold.shield][i];
      this.root.getObjectByName(slot).add(item);
      item.position.set(...at);
      item.rotation.set(...turn);
      item.scale.setScalar(size);
      item.traverse((o) => {
        if (!o.isMesh) return;
        o.material = o.material.clone();
        hidden.push(o.material);
      });
    });
    return { weapon, guard, hidden };
  }

  // Only the clothes. Returns the materials of everything on and around the head.
  clothe(look) {
    const names = [`${look.head}_Head`, ...['Body', 'ArmLeft', 'ArmRight', 'LegLeft', 'LegRight'].map((part) => `${look.body}_${part}`)];
    if (look.hat !== 'none') names.push(look.hat);
    if (look.hat === 'Knight_Helmet') names.push('Knight_HelmetVisor');
    if (look.cape !== 'none') names.push(look.cape);
    const old = [];
    this.rig.traverse((o) => o.isSkinnedMesh && old.push(o));
    for (const mesh of old) mesh.removeFromParent();
    const hidden = [];
    for (const name of names) {
      const part = this.parts[name], { skeleton } = part;
      const mesh = part.clone();
      mesh.material = part.material.clone();
      mesh.material.map = painted(owner(name), part.material.map, name.endsWith('Cape') ? {} : look);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      this.rig.add(mesh);
      mesh.bind(new THREE.Skeleton(skeleton.bones.map((bone) => this.root.getObjectByName(bone.name)), skeleton.boneInverses), part.bindMatrix);
      if (/Head|Hat|Helmet|Mask|Cape/.test(name)) hidden.push(mesh.material);
    }
    return hidden;
  }
}
