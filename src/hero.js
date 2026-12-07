import { HEROES } from './heroes/index.js';
import { looksOf } from './look.js';
import { PETS, petPower } from './pets/kinds.js';

// Everything about a hero that stays between visits: name, level, points, bag, weapon, looks,
// story. It is kept in the browser, separately for every character.
const LAST = 'mastah.karakter'; // who was played last

export const MAX_LEVEL = 10;
export const POINTS_PER_LEVEL = 10;
export const xpNeeded = (level) => 40 + 40 * level + 8 * level * level; // to get from `level` to the next

// `step` is what one point adds. An attack of 50 deals the damage written in heroes/, 100 twice that.
export const STATS = {
  attack: { name: 'Serangan', base: 50, step: 1, note: 'Semua serangan lebih sakit' },
  hp: { name: 'HP', base: 100, step: 8, note: 'Nyawa lebih banyak' },
  defence: { name: 'Bertahan', base: 10, step: 1, note: 'Luka dari musuh lebih kecil' },
  speed: { name: 'Kecepatan', base: 50, step: 1, note: 'Lari dan serangan lebih cepat' },
  mp: { name: 'MP', base: 100, step: 4, note: 'Tenaga jurus, pulih lebih cepat' },
  luck: { name: 'Kritis', base: 5, step: 0.5, unit: '%', note: 'Peluang serangan jadi 1,6 kali lipat' },
};
export const CRITICAL = 1.6;

// Extra attack of a weapon at +0, +1 … +12.
export const FORGE_POWER = [0, 3, 6, 9, 12, 16, 20, 25, 30, 36, 43, 51, 60];

const FRESH = ({ name, look }) => ({
  name,
  level: 1, xp: 0, points: 0, gold: 0,
  spent: Object.fromEntries(Object.keys(STATS).map((id) => [id, 0])),
  bag: {},       // item id → how many
  forged: 0,     // the weapon's + level
  fails: 0,      // failed tries since the last success
  honed: 0,      // extra attack from the blacksmith's thank-you
  look: { ...look },
  story: {},     // quest id → { state, count }
  seen: {},      // animated scenes that play only once
  pets: {},      // hatched animals: id → level
  pet: '',       // the one that comes along
  wings: 0,      // level of the garuda's wings, 0 = none yet (vfx/wings.js)
});

function read(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null; // Storage blocked or damaged: start a new game.
  }
}

export class Hero {
  // What is kept about a character, or null if the player never was this one.
  static saved(key) {
    return read(key);
  }

  constructor() {
    const last = read(LAST);
    this.load(last in HEROES ? last : 'warrior');
  }

  // Becomes another character, with everything that one has reached.
  load(id) {
    const kind = (this.kind = HEROES[id]), fresh = FRESH(kind), saved = read(kind.save);
    Object.assign(this, fresh);
    this.returning = !!saved;
    for (const [key, value] of Object.entries(fresh)) {
      if (typeof saved?.[key] !== typeof value) continue;
      this[key] = typeof value === 'object' ? { ...value, ...saved[key] } : saved[key];
    }
    for (const [part, { options, colors }] of Object.entries(looksOf(kind))) {
      if (!(this.look[part] in (options ?? colors))) this.look[part] = kind.look[part];
    }
    if (!(this.pet in PETS) || !this.pets[this.pet]) this.pet = '';
  }

  save() {
    try {
      localStorage.setItem(this.kind.save, JSON.stringify(Object.fromEntries(Object.keys(FRESH(this.kind)).map((key) => [key, this[key]]))));
      localStorage.setItem(LAST, JSON.stringify(this.kind.id));
    } catch {
      // Not saved, but the game goes on.
    }
  }

  // Forgets this character's progress.
  erase() {
    localStorage.removeItem(this.kind.save);
    this.load(this.kind.id);
  }

  stat(id) {
    const { step } = STATS[id], base = this.kind.base[id] ?? STATS[id].base;
    return base + this.spent[id] * step + (id === 'attack' ? this.honed + FORGE_POWER[this.forged] : 0) + this.petBonus(id);
  }

  // What the pet at his side adds.
  petBonus(id) {
    return Math.round((PETS[this.pet]?.bonus[id] ?? 0) * petPower(this.pets[this.pet] ?? 1));
  }

  // Multiplies all damage dealt, damage taken, and running and attacking speed.
  get power() {
    return this.stat('attack') / 50;
  }

  get toughness() {
    return 60 / (50 + this.stat('defence'));
  }

  get pace() {
    return 1 + (this.stat('speed') - 50) * 0.005;
  }

  has(item) {
    return this.bag[item] ?? 0;
  }

  add(item, count = 1) {
    this.bag[item] = this.has(item) + count;
  }

  // Returns how many levels that was worth.
  gainXp(amount) {
    const before = this.level;
    if (before < MAX_LEVEL) this.xp += amount;
    while (this.level < MAX_LEVEL && this.xp >= xpNeeded(this.level)) {
      this.xp -= xpNeeded(this.level);
      this.level++;
      this.points += POINTS_PER_LEVEL;
    }
    if (this.level === MAX_LEVEL) this.xp = 0;
    return this.level - before;
  }
}
