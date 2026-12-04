import { archer } from './archer.js';
import { mage } from './mage.js';
import { warrior } from './warrior.js';

// Everyone the player can be, in the order of the start page.
//   save: where their progress is kept in the browser · base: stats that differ from hero.js
//   look, weapons, guards, hold: what they wear and carry, and in which hand
//   moves: names, notes and pictures of their skills · show: the one they demonstrate when chosen
//   states, skills, combo: animations and timings (explained in warrior.js)
//   range: turns to enemies this close by itself · strafe: pace while attacking
//   begin, strike: what a skill looks like and does · emerge, arrive: how they enter the world
export const HEROES = { archer, mage, warrior };
