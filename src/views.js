import { METER } from './units.js';

// The camera views the player can choose from.
//   dist: [start, nearest, farthest] · height: what the camera looks at, above the ground
//   side: shifts the hero to the left of the picture · pitch: [start, lowest, highest]
//   steer: the hero always faces where the camera looks; the side arrows turn them both
//   close: the camera is right behind or inside his head
export const VIEWS = {
  free: { name: 'Bebas', note: 'Kamera diputar dengan mouse',
    dist: [5.5, 3, 10], height: 1.15, pitch: [0.35, 0.05, 1.2], fov: 50 },
  behind: { name: 'Di belakang', note: 'Selalu mengikuti punggungmu',
    dist: [5.2, 3, 9], height: 1.25, pitch: [0.32, 0.05, 1.1], fov: 52, steer: true },
  shoulder: { name: 'Dari bahu', note: 'Dekat, pas untuk membidik',
    dist: [2.5, 1.8, 4], height: 1.42, side: 0.62, pitch: [0.12, -0.25, 0.9], fov: 58, steer: true, close: true },
  first: { name: 'Mata pahlawan', note: 'Seperti game FPS',
    dist: [0, 0, 0], height: 1.2, pitch: [0.06, -1.1, 1.2], fov: 72, steer: true, close: true },
  head: { name: 'Atas kepala', note: 'Melayang tepat di atas kepalanya',
    dist: [1.5, 1, 2.6], height: 2.05, pitch: [0.3, 0, 1.1], fov: 62, steer: true, close: true },
  top: { name: 'Dari langit', note: 'Melihat arena dari atas',
    dist: [12, 8, 17], height: 0.6, pitch: [1.12, 0.85, 1.4], fov: 46 },
};
for (const view of Object.values(VIEWS)) {
  view.dist = view.dist.map((m) => m * METER);
  view.height *= METER;
  view.side = (view.side ?? 0) * METER;
}
