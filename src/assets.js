import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

// All models are KayKit packs (CC0, Kay Lousberg) copied into public/assets/kaykit.
export const ASSET_ROOT = '/assets/kaykit/';

THREE.Cache.enabled = true; // models of one pack ask for the same picture again and again
const loader = new GLTFLoader();
const cache = new Map();

// Every model of these packs is painted with the same small picture, so they share one
// material. Without this each model would put its own copy on the graphics card.
const PACKS = { nature: null, medieval: null };
export const packMaterial = (pack) => PACKS[pack];

// Each file is fetched once; later calls share the same promise.
export function loadGLTF(path) {
  if (!cache.has(path)) cache.set(path, loader.loadAsync(ASSET_ROOT + path).then((gltf) => share(gltf, path.split('/')[0])));
  return cache.get(path);
}

function share(gltf, pack) {
  if (pack in PACKS) {
    gltf.scene.traverse((o) => {
      if (o.isMesh) o.material = PACKS[pack] ??= o.material;
    });
  }
  return gltf;
}

// A fresh copy of a model. SkeletonUtils gives skinned characters their own bones,
// so several copies of one character can animate independently.
export async function instance(path, { shadows = true } = {}) {
  const gltf = await loadGLTF(path);
  const copy = cloneSkinned(gltf.scene);
  copy.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = shadows;
      o.receiveShadow = true;
    }
  });
  return copy;
}

// Gives every mesh in `root` its own material copy, so one instance can fade
// without affecting the others that share the same file.
export function ownMaterials(root) {
  root.traverse((o) => {
    if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map((m) => m.clone()) : o.material.clone();
  });
}
