import { ITEMS as THINGS } from './items.js';
import { MAX_LEVEL, xpNeeded } from './hero.js';
import { PETS } from './pets/kinds.js';

// On-screen HUD: health, mana, level and gold, the minimap, the quest list, the boss, the skill and potion bar, short
// messages, and a red edge flash when the hero is hurt.

const flask = (kind) => `<path d="M9.5 3h5M10.3 3.5v5.2a6.6 6.6 0 1 0 3.4 0V3.5"/><path d="M6.2 15.2h11.6a5.9 5.9 0 0 1-11.6 0z" class="${kind}"/>`;

const ICONS = {
  run: '<path d="M13.5 5.2a1.6 1.6 0 1 0 .1-.1M9 21l2.4-5.2L9.6 13l1.6-5 4 1.6 1.2 2.6 2.8.8M11.4 15.8l3.2 1.8.6 3.6M9 8.4L6 10.6"/><path d="M2.5 12h3M2 15.5h4" class="glow"/>',
  hp: flask('red'),
  mp: flask('blue'),
};

const SLOTS = { slash: '1', stab: '2', slam: '3', ultimate: '4', block: '5', roll: 'Q', run: 'Shift' };
const RUN = { name: 'Lari', icon: ICONS.run };
const ITEMS = [
  { id: 'hp', key: 'Z', name: 'Ramuan HP' },
  { id: 'mp', key: 'X', name: 'Ramuan MP' },
];

const face = (key, name) => `<kbd>${key}</kbd><em>${name}</em>`;
// A little mouse with the button that also does the move.
const MOUSE = { slash: ['kiri', 'M6 1.4V7H1.2V6A4.8 4.8 0 0 1 6 1.4Z'], stab: ['kanan', 'M6 1.4V7h4.8V6A4.8 4.8 0 0 0 6 1.4Z'], block: ['tengah', 'M5.1 3h1.8v3.4H5.1Z'] };
const mouse = (id) => MOUSE[id] ? `<svg class="mouse" viewBox="0 0 12 16" role="img" aria-label="klik ${MOUSE[id][0]}"><rect x="1" y="1" width="10" height="14" rx="5"/><path d="${MOUSE[id][1]}"/></svg>` : '';

export class Hud {
  constructor() {
    const root = document.getElementById('hud');
    root.innerHTML = `
      <div class="status">
        <div class="who"><b></b> <span class="level"></span><span class="gold"><i></i><b>0</b></span></div>
        <div class="bar hp"><i class="lag"></i><i class="now"></i><b></b></div>
        <div class="bar mp"><i class="now"></i><b></b></div>
        <div class="bar xp" title="Pengalaman menuju level berikutnya"><i class="now"></i></div>
      </div>
      <div class="below">
        <div class="pet" hidden><div class="ring"><img alt=""></div><kbd>P</kbd></div>
        <div class="points" hidden><kbd>C</kbd> <span></span></div>
      </div>
      <div class="side">
        <canvas class="minimap" aria-label="Peta mini"></canvas>
        <section class="quest"></section>
      </div>
      <div class="boss" hidden><b></b><div class="bar"><i class="lag"></i><i class="now"></i></div></div>
      <div class="gains"></div>
      <div class="prompt" hidden><kbd>F</kbd><span></span></div>
      <div class="skillbar">
        <div class="skills"></div>
        <hr>
        ${ITEMS.map((s) => `
        <button class="slot item" data-id="${s.id}" tabindex="-1" aria-label="Minum ${s.name}">
          <div class="icon"><svg viewBox="0 0 24 24">${ICONS[s.id]}</svg><u>0</u></div>
          ${face(s.key, s.name)}
        </button>`).join('')}
      </div>
      <div class="cursor-hint"><span><kbd>I</kbd> tas</span><span><kbd>C</kbd> karakter</span><span><kbd>P</kbd> pet</span><span><kbd>Tab</kbd> <i>kursor</i></span></div>
      <div class="land"><b></b><span></span></div>
      <div class="toast" role="status"></div>
      <div class="fps" hidden></div>
      <div class="hurt"></div>`;
    const $ = (selector) => root.querySelector(selector);
    this.nameEl = $('.who b');
    this.skillsEl = $('.skills');
    this.hpNow = $('.hp .now');
    this.hpLag = $('.hp .lag');
    this.hpText = $('.hp b');
    this.mpNow = $('.mp .now');
    this.mpText = $('.mp b');
    this.xpNow = $('.xp .now');
    this.levelEl = $('.level');
    this.pointsEl = $('.points');
    this.petEl = $('.pet');
    this.petRing = $('.pet .ring');
    this.petImg = $('.pet img');
    this.landEl = $('.land');
    this.goldEl = $('.gold b');
    this.questEl = $('.quest');
    this.minimapEl = $('.minimap');
    this.bossEl = $('.boss');
    this.bossName = $('.boss > b');
    this.bossNow = $('.boss .now');
    this.bossLag = $('.boss .lag');
    this.gainsEl = $('.gains');
    this.promptEl = $('.prompt');
    this.hintEl = $('.cursor-hint i');
    this.toastEl = $('.toast');
    this.fpsEl = $('.fps');
    this.hurtEl = $('.hurt');
    this.slots = {};
    this.findSlots(root);

    // Potions can be clicked as well as drunk with their keys.
    this.onDrink = null;
    for (const { id } of ITEMS) {
      const { el } = this.slots[id];
      el.addEventListener('mousedown', (e) => e.preventDefault()); // keep keyboard focus on the game
      el.addEventListener('click', () => this.onDrink?.(id));
    }
    this.lastHp = this.lagHp = 0;
    this.wasDead = false;
    this.frames = 0;
    this.seconds = 0;
  }

  findSlots(root) {
    for (const el of root.querySelectorAll('.slot')) this.slots[el.dataset.id] = { el, cd: el.querySelector('.cd'), num: el.querySelector('.cd span'), count: el.querySelector('u') };
  }

  // Shows the skills of this character.
  learn({ moves, skills }) {
    this.skills = skills;
    this.skillsEl.innerHTML = Object.entries(SLOTS).map(([id, key]) => {
      const { name, icon } = moves[id] ?? RUN, cost = skills[id]?.cost;
      return `<div class="slot" data-id="${id}">
        <div class="icon"><svg viewBox="0 0 24 24">${icon}</svg>${cost ? `<u>${cost}</u>` : ''}<div class="cd"><span></span></div></div>
        <span class="keys"><kbd>${key}</kbd>${mouse(id)}</span><em>${name}</em>
      </div>`;
    }).join('');
    this.findSlots(this.skillsEl);
  }

  toast(text, kind = '') {
    const el = this.toastEl;
    el.textContent = text;
    el.className = `toast show ${kind}`;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => (el.className = `toast ${kind}`), 2400);
  }

  // The name of the land the hero just walked into.
  enter({ name, home }) {
    const [title, note] = this.landEl.children;
    title.textContent = name;
    note.textContent = home;
    this.landEl.classList.remove('show');
    void this.landEl.offsetWidth; // restart the CSS animation
    this.landEl.classList.add('show');
  }

  // The pet at his side; the ring around it fills up until its skill is ready.
  showPet({ id, ready }, icons) {
    this.petEl.hidden = !id;
    if (!id) return;
    if (this.petImg.dataset.id !== id) {
      this.petImg.dataset.id = id;
      this.petImg.src = icons[`pet_${id}`];
    }
    this.petRing.style.setProperty('--p', `${(1 - ready / PETS[id].skill.rest) * 360}deg`);
    this.petRing.classList.toggle('full', ready === 0);
  }

  lowMana(name) {
    const { el } = this.slots[name];
    this.toast(`MP kurang: butuh ${this.skills[name].cost} MP`, 'mana');
    el.classList.remove('denied');
    void el.offsetWidth; // restart the CSS animation
    el.classList.add('denied');
  }

  // "+12 Gold", "+1 Ramuan MP": lines that stack up and fade. Coins arriving together add up.
  gained(kind, amount) {
    let line = this.gainsEl.querySelector(`[data-kind="${kind}"]:not(.old)`);
    if (!line) {
      line = document.createElement('div');
      line.dataset.kind = kind;
      line.dataset.total = 0;
      if (THINGS[kind]) line.style.color = `color-mix(in srgb, #${THINGS[kind].color.toString(16).padStart(6, '0')} 60%, white)`;
      this.gainsEl.append(line);
    }
    line.dataset.total = +line.dataset.total + amount;
    line.textContent = `+${line.dataset.total} ${THINGS[kind]?.name ?? 'Gold'}`;
    clearTimeout(line.timer);
    line.timer = setTimeout(() => {
      line.classList.add('old');
      setTimeout(() => line.remove(), 500);
    }, 1800);
  }

  // The tracked quest in full, the other running ones as one line each.
  showQuests(quests) {
    const { tracked } = quests;
    const line = (tag, text, count) => {
      const el = document.createElement(tag);
      el.textContent = text;
      if (count) el.insertAdjacentHTML('beforeend', ` <b>${count}</b>`);
      return el;
    };
    const others = document.createElement('ul');
    others.append(...quests.running.filter((q) => q !== tracked).map((q) => line('li', q.title, q.state === 'ready' ? 'selesai' : quests.progress(q))));
    const keys = document.createElement('footer');
    keys.innerHTML = `<span><kbd>T</kbd> <i></i></span>${quests.choices.length > 1 ? '<span><kbd>G</kbd> ganti misi</span>' : ''}`;
    this.questEl.replaceChildren(line('h2', tracked?.title ?? 'Semua misi selesai'), ...(tracked ? [line('p', tracked.steps[tracked.state], quests.progress(tracked))] : []), others, keys);
    this.labelFold();
  }

  toggleQuest() {
    this.questEl.classList.toggle('folded');
    this.labelFold();
  }

  labelFold() {
    this.questEl.querySelector('footer i').textContent = this.questEl.classList.contains('folded') ? 'tampilkan' : 'sembunyikan';
  }

  // The health of a boss across the top of the screen; null hides it.
  showBoss(boss) {
    this.boss = boss;
    this.bossEl.hidden = !boss;
    if (!boss) return;
    this.bossName.textContent = boss.name;
    this.lagBoss = 1;
  }

  showPrompt(text) {
    this.promptEl.hidden = !text;
    if (text) this.promptEl.lastElementChild.textContent = text;
  }

  update(dt, player) {
    if (this.boss) {
      const share = this.boss.hp / this.boss.type.hp;
      this.lagBoss = Math.max(share, this.lagBoss - dt * 0.12);
      this.bossNow.style.width = `${share * 100}%`;
      this.bossLag.style.width = `${this.lagBoss * 100}%`;
    }
    const hp = player.hp;
    if (hp < this.lastHp) {
      this.hurtEl.classList.remove('on');
      void this.hurtEl.offsetWidth; // restart the CSS animation
      this.hurtEl.classList.add('on');
    }
    this.lastHp = hp;
    const { hero, maxHp, maxMp } = player;
    // the pale "lag" bar catches up a moment later, showing how much was just lost
    this.lagHp = hp > this.lagHp ? hp : Math.max(hp, this.lagHp - dt * maxHp * 0.4);
    this.hpNow.style.width = `${(hp / maxHp) * 100}%`;
    this.hpLag.style.width = `${(this.lagHp / maxHp) * 100}%`;
    this.hpText.textContent = `${Math.ceil(hp)} / ${maxHp}`;
    this.mpNow.style.width = `${(player.mp / maxMp) * 100}%`;
    this.mpText.textContent = `${Math.floor(player.mp)} / ${maxMp}`;
    this.nameEl.textContent = hero.name;
    this.goldEl.textContent = hero.gold;
    this.levelEl.textContent = `Level ${hero.level}`;
    this.xpNow.style.width = hero.level === MAX_LEVEL ? '100%' : `${(hero.xp / xpNeeded(hero.level)) * 100}%`;
    this.pointsEl.hidden = !hero.points;
    this.pointsEl.lastElementChild.textContent = `bagi ${hero.points} poin`;

    for (const id of ['stab', 'slam', 'ultimate']) {
      const left = player.cooldowns[id];
      const slot = this.slots[id];
      slot.el.classList.toggle('cooling', left > 0);
      slot.el.classList.toggle('dry', player.mp < this.skills[id].cost);
      slot.cd.style.setProperty('--p', `${(left / this.skills[id].cooldown) * 360}deg`);
      slot.num.textContent = left > 0 ? left.toFixed(left < 1 ? 1 : 0) : '';
    }
    // three lights on the slash slot show how far the combo is
    const slashing = player.action === 'slash' || player.comboTime > 0;
    this.slots.slash.el.style.setProperty('--combo', slashing ? player.combo + 1 : 0);
    for (const id of ['slash', 'stab', 'slam', 'ultimate', 'roll']) this.slots[id].el.classList.toggle('active', player.action === id);
    this.slots.run.el.classList.toggle('active', player.pose === 'run');
    this.slots.block.el.classList.toggle('active', player.blocking);
    for (const { id } of ITEMS) {
      this.slots[id].count.textContent = hero.has(id);
      this.slots[id].el.classList.toggle('empty', !hero.has(id));
    }

    const dead = player.action === 'dead';
    if (dead && !this.wasDead) this.toast(`${hero.name} tumbang… bangkit lagi sebentar`, 'danger');
    this.wasDead = dead;
  }

  countFrame(seconds) {
    this.frames++;
    this.seconds += seconds;
    if (this.seconds < 0.5) return;
    this.fpsEl.textContent = `${Math.round(this.frames / this.seconds)} FPS`;
    this.frames = 0;
    this.seconds = 0;
  }
}
