import { PLACES, PORTALS, ROOMS } from '../map.js';
import { PRINCESS } from '../cast.js';

// Everyone who lives in the world: where they stand, what they wear and how they spend the day.
// What they say is in story.js.
const { x: px, z: pz } = PLACES.city;
const inside = (room, x, z) => ({ x: ROOMS[room].x + x, z: ROOMS[room].z + z });
const wizard = (cloth) => ({ head: 'Mage', hair: '#e8e8ee', hat: 'Mage_Hat', body: 'Mage', cloth, cape: 'Mage_Cape' });
const child = (hair, cloth, head = 'Knight') => ({ head, hair, body: 'Rogue', cloth });

export const PEOPLE = [
  // ---- Desa Awal ----
  { model: 'Mage', name: 'Kakek Tobi', role: 'tetua desa', idle: 'Idle_B', x: 4.5, z: 3.5, facing: 2.6 },
  { model: 'Rogue', name: 'Komandan Kaila', role: 'penjaga gerbang', x: 5.5, z: 29, facing: Math.PI,
    hold: { right: 'weapons/sword_1handed.gltf', left: 'weapons/shield_square_color.gltf' } },
  { model: 'Barbarian', name: 'Pandai Besi', role: 'senjata dan zirah', idle: 'Idle_B', x: 17.5, z: 6.5, facing: -1.6 },
  { model: 'Ranger', name: 'Pedagang', role: 'toko barang', x: 15.5, z: -9.5, facing: -2.3, hold: { right: 'weapons/mug_full.gltf' } },
  { model: 'Rogue_Hooded', name: 'Pengembara', role: 'misterius', idle: 'Idle_B', x: -15.5, z: 1.5, facing: 1.3 },
  // ---- the road ----
  { model: 'Knight', name: 'Penjaga Arunika', role: 'penjaga gerbang kota', x: 5.5, z: 588, facing: Math.PI, guard: true },
  { model: 'Knight', name: 'Prajurit Gerbang', role: 'menahan serbuan', x: -5.5, z: 588, facing: Math.PI, guard: true },
  { model: 'Knight', name: 'Prajurit Gerbang', role: 'menahan serbuan', x: -2.4, z: 585.5, facing: Math.PI, guard: true },
  { model: 'Knight', name: 'Prajurit Gerbang', role: 'menahan serbuan', x: 2.4, z: 585.5, facing: Math.PI, guard: true },
  // ---- Kota Arunika ----
  { name: 'Mbok Ijah', role: 'penjual buah', x: -9.3, z: 635.9, facing: 0.5, look: { head: 'Rogue', hair: '#e8e8ee', body: 'Ranger', cloth: '#d63b3b' }, dress: [0xd9534a, 0xfff3dc] },
  { name: 'Empu Baja', role: 'guru tempa', idle: 'Idle_B', x: 9.4, z: 625.4, facing: -1.57, look: { head: 'Barbarian', hair: '#e8e8ee', body: 'Barbarian', cloth: '#3a3f4d' }, hold: { right: 'weapons/axe_1handed.gltf' } },
  { name: 'Kakek Muna', gentle: true, role: 'pemancing', idle: 'Fishing_Idle', x: -29.6, z: 646, facing: -1.57, seated: true, look: { head: 'Barbarian', hair: '#e8e8ee', body: 'Ranger', cloth: '#2f7fe0' }, hold: { right: 'weapons/wand.gltf' } },
  { name: 'Tiko', gentle: true, role: 'ingin jadi pahlawan', size: 0.72, x: px - 8, z: pz + 3, look: child('#3b2416', '#e8b21f'), walk: [[px - 8, pz + 3], [px - 7, pz - 5], [px, pz - 8.4], [px + 7.5, pz - 4], [px, pz - 8.4], [px - 7, pz - 5]] },
  { name: 'Naya', role: 'jago petak umpet', size: 0.7, x: px + 8, z: pz + 2, look: child('#c2512c', '#22a6a1', 'Rogue'), dress: [0x2fb5a8, 0xfff3dc], walk: [[px + 8, pz + 2], [px + 4, pz + 8], [px - 4, pz + 8], [px + 4, pz + 8]] },
  { name: 'Seniman Jaya', gentle: true, role: 'pembuat air mancur', idle: 'Idle_B', x: px + 6.6, z: pz + 5, facing: -2.4, look: { head: 'Ranger', hair: '#1c1c22', body: 'Rogue', cloth: '#7a55c7' } },
  { name: 'Penjaga Taman', gentle: true, role: 'pencinta bunga', x: 15.5, z: 681.6, look: { head: 'Rogue', hair: '#3b2416', body: 'Ranger', cloth: '#3fa34d' }, walk: [[15.5, 682.4], [15.5, 680.6], [19.4, 677], [21.6, 677], [19.4, 677], [15.5, 680.6]] },
  { name: 'Kapten Damar', role: 'kapten istana', x: 5.6, z: 691, facing: Math.PI, look: { head: 'Knight', hat: 'Knight_Helmet', body: 'Knight', cloth: '#2f7fe0', cape: 'Ranger_Cape' },
    hold: { right: 'weapons/sword_2handed_color.gltf' } },
  // ---- behind its doors ----
  { name: 'Bibi Rara', role: 'pemilik kedai', ...inside('kedai', 1, -7), look: { head: 'Rogue', hair: '#c2512c', body: 'Rogue', cloth: '#e8722a' }, dress: [0xe0863a, 0xfff3dc], hold: { right: 'weapons/mug_full.gltf' } },
  { name: 'Paman Gatot', role: 'pencerita', idle: 'Sit_Chair_Idle', seated: true, ...inside('kedai', -6.5, 0.75), facing: Math.PI, look: { head: 'Barbarian', hair: '#3b2416', body: 'Barbarian' }, hold: { right: 'weapons/mug_full.gltf' } },
  { name: 'Nyai Sekar', role: 'pemilik penginapan', ...inside('penginapan', -1.6, -2.4), look: { head: 'Mage', hair: '#1c1c22', body: 'Mage', cloth: '#2f7fe0' }, dress: [0x4f7fd0, 0xffe9b8], hold: {} },
  { name: 'Pustakawan Wira', gentle: true, role: 'penjaga buku', idle: 'Idle_B', ...inside('pustaka', -2.4, -7), facing: 0.3, look: { head: 'Ranger', hair: '#e8e8ee', body: 'Mage', cloth: '#3fa34d' }, hold: { left: 'weapons/spellbook_open.gltf' } },
  { name: 'Murid Laksmi', gentle: true, role: 'kutu buku', idle: 'Idle_A', ...inside('pustaka', 2.2, -1.5), facing: -0.8, size: 0.88, look: { head: 'Rogue', hair: '#1c1c22', body: 'Mage', cloth: '#22a6a1' }, hold: { left: 'weapons/spellbook_closed.gltf' } },
  { name: 'Raja Baskara', gentle: true, role: 'raja Arunika', idle: 'Idle_B', ...inside('istana', -1.9, -16.3), y: 0.55, look: { head: 'Barbarian', hair: '#e8e8ee', body: 'Knight', cloth: '#2f7fe0', cape: 'Knight_Cape' }, royal: true, hold: {} },
  { name: 'Putri Kirana', role: 'putri Arunika', ...inside('istana', 2.1, -16.3), y: 0.55, ...PRINCESS },
  // ---- Arunika Lama ----
  { name: 'Roh Garuda', gentle: true, role: 'penjaga Arunika Lama', idle: 'Idle_B', x: PLACES.altar.x + 2.6, z: PLACES.altar.z + 4.6, facing: 0.3, look: { head: 'Mage', hair: '#fff3c0', hat: 'Mage_Hat', body: 'Mage', cloth: '#e0a52e', cape: 'Mage_Cape' }, hold: { right: 'weapons/staff.gltf' } },
  // ---- the portals ----
  ...Object.values(PORTALS).map(({ keeper, at: [x, z], turn }, i) => ({ name: keeper, role: 'penjaga portal', idle: 'Idle_B', x, z, facing: turn, portal: true, look: wizard(['#2f7fe0', '#3fa34d', '#e8b21f', '#8a4fd8'][i]), hold: { right: 'weapons/staff.gltf' } })),
];
