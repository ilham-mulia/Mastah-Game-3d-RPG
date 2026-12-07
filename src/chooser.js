import { HEROES } from './heroes/index.js';
import { Hero } from './hero.js';
import { looksOf } from './look.js';

// The page where a game starts: who to be, what to be called and what to look like. The hero on
// the stage changes at once and shows off.

const KEYS = { walk: 'W / A / S / D', run: 'Shift', slash: '1 / Klik kiri', stab: '2 / Klik kanan', slam: '3', ultimate: '4', block: '5 / Klik tengah', roll: 'Q', jump: 'Spasi' };
const SHARED = { walk: { name: 'Jalan', note: 'Tombol panah juga bisa' }, run: { name: 'Lari', note: 'Tahan sambil berjalan' }, jump: { name: 'Lompat', note: '' } };

export const keycaps = (text) => text.split(' / ').map((k) => `<kbd>${k}</kbd>`).join(' ');

// The moves of a character; a click makes the hero on the stage perform one.
export function moveList({ moves, skills }, ids = Object.keys(KEYS)) {
  return `<div class="moves">${ids.map((id) => {
    const { name, note } = moves[id] ?? SHARED[id], cost = skills[id]?.cost;
    return `<button data-move="${id}"><span>${keycaps(KEYS[id])}</span><b>${name}${cost ? ` <i>${cost} MP</i>` : ''}</b><small>${note}</small></button>`;
  }).join('')}</div>`;
}

// Buttons for everything about a hero's looks.
export function lookList({ kind, look }) {
  const pick = (part, value, text, color) => `<button data-id="${part}${value}" data-part="${part}" data-value="${value}" aria-pressed="${look[part] === value}"
    ${color === undefined ? `>${text}` : `class="dye" style="--dye:${color || 'conic-gradient(#d63b3b, #e8b21f, #3fa34d, #2f7fe0, #7a55c7, #d63b3b)'}" title="${text}" aria-label="${text}">`}</button>`;
  return `<dl class="looks">${Object.entries(looksOf(kind)).map(([part, { name, options, colors }]) => `
    <dt>${name}</dt><dd>${Object.entries(options ?? colors).map(([value, text]) => pick(part, value, text, colors && value)).join('')}</dd>`).join('')}</dl>
    <div class="answers"><button data-id="random" data-do="random">Acak</button><button data-id="first" data-do="first">Kembali ke awal</button></div>`;
}

// Carries out a click on one of those buttons. Returns whether it was one.
export function changeLook({ kind, look }, { part, value, do: action }) {
  const any = (list) => list[Math.floor(Math.random() * list.length)];
  if (part) look[part] = value;
  else if (action === 'random') for (const [id, { options, colors }] of Object.entries(looksOf(kind))) look[id] = any(Object.keys(options ?? colors));
  else if (action === 'first') Object.assign(look, kind.look);
  else return false;
  return true;
}

export class Chooser {
  // onChoose(id): become this one · onLook(): dress again · onPlay(): start
  constructor(hero, { onChoose, onLook, onPlay }) {
    Object.assign(this, { hero, onChoose, onLook, onPlay });
  }

  draw(body) {
    this.body = body;
    const { hero } = this, { kind } = hero;
    const card = ({ id, job, moves, save }) => {
      const saved = Hero.saved(save);
      return `<button data-id="${id}" data-hero="${id}" aria-pressed="${id === kind.id}"><svg viewBox="0 0 24 24" aria-hidden="true">${moves.ultimate.icon}</svg><b>${job}</b><small>${saved ? `Level ${saved.level}` : 'Baru'}</small></button>`;
    };
    const open = body.querySelector('details')?.open;
    const at = document.activeElement?.dataset?.id;
    body.innerHTML = `
      <div class="heroes" role="group" aria-label="Karakter">${Object.values(HEROES).map(card).join('')}</div>
      <label class="called"><span>Nama</span><input type="text" maxlength="14" autocomplete="off" spellcheck="false" placeholder="${kind.name}"></label>
      <p><b>${kind.element}.</b> ${kind.about}</p>
      ${moveList(kind, ['slash', 'stab', 'slam', 'ultimate', 'block', 'roll'])}
      <details ${open ? 'open' : ''}><summary>Ubah penampilan</summary>${lookList(hero)}</details>
      <div class="start"><button class="strike" data-id="start" data-do="start">${hero.returning ? 'Lanjutkan' : 'Mulai'} sebagai ${kind.job}</button>
        ${hero.returning ? '<button data-id="fresh" data-do="fresh">Ulang dari awal</button>' : ''}</div>`;
    const name = body.querySelector('.called input');
    name.value = hero.name;
    name.oninput = () => (hero.name = name.value.trim() || kind.name);
    for (const button of body.querySelectorAll('[data-hero]')) button.onfocus = () => this.choose(button.dataset.hero);
    const again = at && body.querySelector(`[data-id="${CSS.escape(at)}"]`);
    again?.focus({ preventScroll: true });
  }

  choose(id) {
    if (id === this.hero.kind.id) return;
    this.onChoose(id);
    this.draw(this.body);
  }

  // Returns whether the click was meant for this page.
  click(data) {
    if (data.hero) this.choose(data.hero);
    else if (data.do === 'start') this.onPlay();
    else if (changeLook(this.hero, data)) {
      this.onLook();
      this.draw(this.body);
    } else return false;
    return true;
  }
}
