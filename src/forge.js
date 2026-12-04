// Making the weapon stronger, up to +12. One row per step: the chance in %, the price, the materials.
// A failed try uses everything up, but the weapon keeps its level and the next try is likelier.
const STEPS = [
  { chance: 100, gold: 30, need: { bijih: 2 } },
  { chance: 95, gold: 50, need: { bijih: 3 } },
  { chance: 90, gold: 80, need: { bijih: 3, tulang: 2 } },
  { chance: 80, gold: 110, need: { bijih: 4, tulang: 3 } },
  { chance: 70, gold: 150, need: { bijih: 4, kristal: 1 } },
  { chance: 60, gold: 200, need: { bijih: 5, kristal: 1, tulang: 4 } },
  { chance: 50, gold: 250, need: { bijih: 5, kristal: 2 } },
  { chance: 40, gold: 310, need: { bijih: 6, kristal: 2, tulang: 5 } },
  { chance: 32, gold: 380, need: { kristal: 3, inti: 1 } },
  { chance: 25, gold: 460, need: { kristal: 3, inti: 2 } },
  { chance: 18, gold: 550, need: { kristal: 4, inti: 2 } },
  { chance: 12, gold: 650, need: { kristal: 5, inti: 3 } },
];
export const MAX_FORGE = STEPS.length;
export const LUCK_PER_FAIL = 5;

// What the next step takes, or undefined at +12.
export function nextStep(hero) {
  const step = STEPS[hero.forged];
  return step && { ...step, chance: Math.min(100, step.chance + hero.fails * LUCK_PER_FAIL) };
}

export function canForge(hero) {
  const step = nextStep(hero);
  return !!step && hero.gold >= step.gold && Object.entries(step.need).every(([item, count]) => hero.has(item) >= count);
}

// Pays and tries. Returns whether it worked.
export function forge(hero) {
  const { chance, gold, need } = nextStep(hero);
  hero.gold -= gold;
  for (const [item, count] of Object.entries(need)) hero.add(item, -count);
  const worked = Math.random() * 100 < chance;
  hero.fails = worked ? 0 : hero.fails + 1;
  if (worked) hero.forged++;
  return worked;
}
