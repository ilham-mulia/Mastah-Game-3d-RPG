// Every animal that can become a pet.
//   size: how big it is in the wild (a pet is smaller) · fly: how high it floats
//   home: where it lives, with how many · bonus: what wearing it adds to the hero's stats
//   skill: what it does by itself every `rest` seconds of a fight
//   wild: how it fights before it is tamed, see enemy.js (`fierce`: it attacks first)
export const PETS = {
  kupu: {
    name: 'Kupu-kupu Pelangi', egg: 'Telur kupu-kupu', color: 0xff8fcb, spots: 0xffe98a, size: 1.05, fly: 0.35, home: ['meadow', 6],
    bonus: { mp: 20 }, skill: { name: 'Serbuk Pelangi', note: 'Melukai musuh di sekitar target dan memulihkan HP-mu', rest: 8 },
    wild: { hp: 90, damage: [7, 10], speed: 3.2, gold: [8, 14], xp: 18 },
  },
  kelinci: {
    name: 'Kelinci Salju', egg: 'Telur kelinci', color: 0x8fd8ff, spots: 0xffffff, size: 1.15, home: ['meadow', 5],
    bonus: { speed: 8 }, skill: { name: 'Duri Es', note: 'Membekukan musuh di sekitar target', rest: 9 },
    wild: { hp: 110, damage: [8, 11], speed: 3.9, gold: [10, 16], xp: 20 },
  },
  burung: {
    name: 'Burung Angin', egg: 'Telur burung', color: 0x5fe0d0, spots: 0xffc23a, size: 1.2, fly: 0.7, home: ['grove', 5],
    bonus: { luck: 4 }, skill: { name: 'Angin Puyuh', note: 'Pusaran angin yang menyayat musuh berkali-kali', rest: 8 },
    wild: { hp: 130, damage: [9, 13], speed: 4, gold: [12, 20], xp: 26 },
  },
  rubah: {
    name: 'Rubah Petir', egg: 'Telur rubah', color: 0xffc23a, spots: 0xe0641c, size: 1.25, home: ['grove', 4],
    bonus: { attack: 6 }, skill: { name: 'Petir Berantai', note: 'Petir melompat dari satu musuh ke musuh lain', rest: 8 },
    wild: { hp: 160, damage: [11, 15], speed: 4, gold: [16, 26], xp: 34, shoot: 'spark', keep: [4.5, 11], wind: 'aim', loose: 'attack', at: 0.5, pause: 1.6 },
  },
  kura: {
    name: 'Kura-kura Zamrud', egg: 'Telur kura-kura', color: 0x7fe07a, spots: 0xffdc8a, size: 1.4, home: ['lake', 6],
    bonus: { defence: 12 }, skill: { name: 'Gempa Tempurung', note: 'Melompat lalu menghantam tanah, musuh jadi lambat', rest: 9 },
    wild: { hp: 260, damage: [12, 16], speed: 1.9, gold: [18, 30], xp: 42 },
  },
  naga: {
    name: 'Naga Api', egg: 'Telur naga', color: 0xff6a2c, spots: 0xffd25a, size: 1.75, fly: 0.35, home: ['lair', 4],
    bonus: { attack: 12 }, skill: { name: 'Napas Api', note: 'Menyemburkan api panjang ke arah target', rest: 8 },
    wild: { hp: 460, damage: [17, 22], speed: 3.1, gold: [50, 80], xp: 95, fierce: true, core: 0.35, shoot: 'ember', keep: [3.4, 13], wind: 'aim', loose: 'attack', at: 0.5, pause: 1.7 },
  },
};

export const MAX_PET = 5; // every further egg of the same animal makes it one level stronger
export const petPower = (level) => 1 + (level - 1) * 0.25;
export const eggOf = (id) => `telur_${id}`;
