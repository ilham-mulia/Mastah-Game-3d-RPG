// Catalogue of the KayKit models in public/assets/kaykit, grouped for the gallery
// and the test map. Paths are relative to ASSET_ROOT.

const letters = (from, to) => {
  const out = [];
  for (let c = from.charCodeAt(0); c <= to.charCodeAt(0); c++) out.push(String.fromCharCode(c));
  return out;
};
const variants = (base, from, to) => letters(from, to).map((l) => `${base}_${l}`);
const nature = (name) => `nature/${name}_Color1.gltf`;

export const CHARACTERS = ['Knight', 'Barbarian', 'Mage', 'Ranger', 'Rogue', 'Rogue_Hooded']
  .map((n) => ({ name: n, path: `characters/${n}.glb` }));

export const SKELETONS = ['Skeleton_Warrior', 'Skeleton_Minion', 'Skeleton_Rogue', 'Skeleton_Mage']
  .map((n) => ({ name: n, path: `skeletons/characters/${n}.glb` }));

export const TREES = [
  ...variants('Tree_1', 'A', 'C'), ...variants('Tree_2', 'A', 'E'), ...variants('Tree_3', 'A', 'C'),
  ...variants('Tree_4', 'A', 'C'), ...variants('Tree_Bare_1', 'A', 'C'), ...variants('Tree_Bare_2', 'A', 'C'),
].map((n) => ({ name: n, path: nature(n) }));

export const BUSHES = [
  ...variants('Bush_1', 'A', 'G'), ...variants('Bush_2', 'A', 'F'), ...variants('Bush_3', 'A', 'C'), ...variants('Bush_4', 'A', 'F'),
].map((n) => ({ name: n, path: nature(n) }));

export const ROCKS = [...variants('Rock_1', 'A', 'Q'), ...variants('Rock_2', 'A', 'H'), ...variants('Rock_3', 'A', 'R')]
  .map((n) => ({ name: n, path: nature(n) }));

export const GRASS = [...variants('Grass_1', 'A', 'D'), ...variants('Grass_2', 'A', 'D')]
  .map((n) => ({ name: n, path: nature(n) }));

export const BUILDING_COLORS = ['blue', 'red', 'green', 'yellow'];
const BUILDING_TYPES = ['home_A', 'home_B', 'tavern', 'blacksmith', 'market', 'well', 'windmill', 'watermill',
  'church', 'castle', 'barracks', 'archeryrange', 'lumbermill', 'mine', 'tower_A', 'tower_B', 'tower_base', 'tower_catapult'];
export const building = (type, color = 'red') =>
  `medieval/buildings/${color}/building_${type}_${color}.gltf`;
export const BUILDINGS = BUILDING_TYPES.map((t) => ({ name: t, path: building(t), colored: t }));

export const STRUCTURES = ['building_bridge_A', 'building_bridge_B', 'building_destroyed', 'building_grain',
  'building_scaffolding', 'building_stage_A', 'building_stage_B', 'building_stage_C', 'fence_wood_straight',
  'fence_wood_straight_gate', 'fence_stone_straight', 'fence_stone_straight_gate', 'wall_straight', 'wall_straight_gate',
  'wall_corner_A_inside', 'wall_corner_A_outside', 'wall_corner_A_gate', 'wall_corner_B_inside', 'wall_corner_B_outside']
  .map((n) => ({ name: n, path: `medieval/buildings/neutral/${n}.gltf` }));

export const PROPS = ['barrel', 'bucket_arrows', 'bucket_empty', 'bucket_water', 'crate_A_big', 'crate_A_small',
  'crate_B_big', 'crate_B_small', 'crate_long_A', 'crate_long_B', 'crate_long_C', 'crate_long_empty', 'crate_open',
  'flag_blue', 'flag_green', 'flag_red', 'flag_yellow', 'ladder', 'pallet', 'resource_lumber', 'resource_stone',
  'sack', 'target', 'tent', 'weaponrack', 'wheelbarrow']
  .map((n) => ({ name: n, path: `medieval/decoration/props/${n}.gltf` }));

export const SCENERY = ['mountain_A', 'mountain_A_grass', 'mountain_A_grass_trees', 'mountain_B', 'mountain_B_grass',
  'mountain_B_grass_trees', 'mountain_C', 'mountain_C_grass', 'mountain_C_grass_trees', 'hills_A', 'hills_A_trees',
  'hills_B', 'hills_B_trees', 'hills_C', 'hills_C_trees', 'hill_single_A', 'hill_single_B', 'hill_single_C',
  'cloud_big', 'cloud_small', 'waterlily_A', 'waterlily_B', 'waterplant_A', 'waterplant_B', 'waterplant_C']
  .map((n) => ({ name: n, path: `medieval/decoration/nature/${n}.gltf` }));

export const WEAPONS = ['sword_1handed', 'sword_2handed', 'sword_2handed_color', 'dagger', 'axe_1handed', 'axe_2handed',
  'shield_badge', 'shield_badge_color', 'shield_round', 'shield_round_color', 'shield_round_barbarian', 'shield_spikes',
  'shield_spikes_color', 'shield_square', 'shield_square_color', 'bow', 'bow_withString', 'crossbow_1handed',
  'crossbow_2handed', 'arrow_bow', 'quiver', 'staff', 'wand', 'spellbook_closed', 'spellbook_open', 'mug_full',
  'smokebomb']
  .map((n) => ({ name: n, path: `weapons/${n}.gltf` }));

// What each character holds by default (right / left hand).
export const LOADOUT = {
  Knight: { right: 'weapons/sword_1handed.gltf', left: 'weapons/shield_badge_color.gltf' },
  Barbarian: { right: 'weapons/axe_1handed.gltf', left: 'weapons/shield_round_barbarian.gltf' },
  Mage: { right: 'weapons/staff.gltf' },
  Ranger: { left: 'weapons/bow_withString.gltf' },
  Rogue: { right: 'weapons/dagger.gltf', left: 'weapons/dagger.gltf' },
  Rogue_Hooded: { right: 'weapons/crossbow_1handed.gltf' },
  Skeleton_Warrior: { right: 'skeletons/weapons/Skeleton_Blade.gltf', left: 'skeletons/weapons/Skeleton_Shield_Small_A.gltf' },
  Skeleton_Minion: { right: 'skeletons/weapons/Skeleton_Axe.gltf' },
  Skeleton_Rogue: { right: 'skeletons/weapons/Skeleton_Crossbow.gltf' },
  Skeleton_Mage: { right: 'skeletons/weapons/Skeleton_Staff.gltf' },
};

export const CATEGORIES = [
  { id: 'karakter', label: 'Karakter', items: CHARACTERS, animated: true },
  { id: 'musuh', label: 'Musuh (tengkorak)', items: SKELETONS, animated: true },
  { id: 'pohon', label: 'Pohon', items: TREES },
  { id: 'semak', label: 'Semak', items: BUSHES },
  { id: 'batu', label: 'Batu', items: ROCKS },
  { id: 'rumput', label: 'Rumput', items: GRASS },
  { id: 'bangunan', label: 'Bangunan', items: BUILDINGS },
  { id: 'struktur', label: 'Pagar, tembok, jembatan', items: STRUCTURES },
  { id: 'properti', label: 'Properti desa', items: PROPS },
  { id: 'pemandangan', label: 'Gunung, bukit, awan', items: SCENERY },
  { id: 'senjata', label: 'Senjata dan barang', items: WEAPONS },
];
