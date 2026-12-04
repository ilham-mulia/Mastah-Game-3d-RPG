import * as THREE from 'three';

// Leaf colours of the cherry and autumn trees. Values above 1 recolour only the leaves, see
// letTreesFade() in world.js.
const leaves = (...rgb) => new THREE.Color(...rgb);
export const SAKURA = [leaves(3.5, 1.7, 2.15), leaves(3.7, 2.1, 2.5), leaves(3.3, 1.35, 1.9)];
export const AUTUMN = [leaves(3, 1.35, 0.25), leaves(3.1, 1.8, 0.3), leaves(2.6, 0.75, 0.25)];
