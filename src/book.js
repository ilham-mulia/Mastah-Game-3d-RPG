import { ITEMS } from './items.js';
import { lookList, changeLook } from './chooser.js';
import { ARROWS, moveFocus } from './focus.js';
import { STATS, MAX_LEVEL, FORGE_POWER, xpNeeded } from './hero.js';
import { PLACES } from './map.js';
import { PETS, MAX_PET, petPower, eggOf } from './pets/kinds.js';
import { MAX_FORGE, LUCK_PER_FAIL, nextStep, canForge, forge } from './forge.js';
import { MAX_WINGS, WING_LEVELS, WING_NOTES } from './vfx/wings.js';

// The hero's book: bag, level and points, pets, looks, and the forge. The game stands still while it is
// open and the hero turns to the player, so every change shows at once.
const TABS = {
  bag: { name: 'Tas', key: 'I', draw: 'drawBag' },
  hero: { name: 'Karakter', key: 'C', draw: 'drawHero' },
  pet: { name: 'Pet', key: 'P', draw: 'drawPet' },
  look: { name: 'Penampilan', draw: 'drawLook' },
  forge: { name: 'Tempa', draw: 'drawForge' },
  wings: { name: 'Sayap', draw: 'drawWings' },
};
const OPENS = { KeyI: 'bag', KeyC: 'hero', KeyP: 'pet' };
const POCKETS = 15;
const number = (n) => n.toLocaleString('id-ID');

export class Book {
  constructor({ onClose }) {
    this.onClose = onClose;
    this.el = document.getElementById('book');
    this.el.innerHTML = `
      <nav aria-label="Halaman">${Object.entries(TABS).map(([id, { name, key }]) => `<button data-tab="${id}">${name}${key ? ` <kbd>${key}</kbd>` : ''}</button>`).join('')}</nav>
      <div class="leaf"></div>
      <footer><span><kbd>Panah</kbd> pilih</span><span><kbd>F</kbd> pakai</span><span><kbd>Q</kbd> <kbd>E</kbd> ganti halaman</span><button data-do="close"><kbd>Esc</kbd> tutup</button></footer>`;
    this.leaf = this.el.querySelector('.leaf');
    this.isOpen = false;

    this.el.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (button) this.press(button);
    });
    for (const event of ['focusin', 'mouseover']) {
      this.leaf.addEventListener(event, (e) => {
        const { item } = e.target.closest('[data-item]')?.dataset ?? {};
        if (item) this.describe(item);
      });
    }
    addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      const step = ARROWS[e.code], tabs = Object.keys(TABS), here = tabs.indexOf(this.page);
      if (e.code === 'Escape' || OPENS[e.code] === this.page) this.close();
      else if (OPENS[e.code]) this.turn(OPENS[e.code]);
      else if (e.code === 'KeyQ') this.turn(tabs.at(here - 1));
      else if (e.code === 'KeyE') this.turn(tabs[(here + 1) % tabs.length]);
      else if (step) moveFocus(this.el, step);
      else if (e.code === 'KeyF') document.activeElement.click();
      else return;
      e.preventDefault();
      e.stopImmediatePropagation();
    });
  }

  // atForge: the blacksmith is right here, so the weapon can be forged.
  open(page, game, { atForge = false } = {}) {
    Object.assign(this, { game, atForge, isOpen: true, busy: false, message: '' });
    this.el.hidden = false;
    this.start = { ...game.player.hero.spent }; // points put in before now stay where they are
    this.turn(page);
  }

  close() {
    this.isOpen = false;
    this.el.hidden = true;
    this.onClose();
  }

  turn(page) {
    this.page = page;
    this.message = '';
    for (const tab of this.el.querySelectorAll('[data-tab]')) tab.setAttribute('aria-current', tab.dataset.tab === page);
    this.draw();
    this.leaf.scrollTop = 0;
    this.leaf.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  }

  // Draws the page again and keeps the same button selected.
  draw() {
    const at = document.activeElement?.dataset?.id;
    this.leaf.innerHTML = this[TABS[this.page].draw]();
    if (at) this.leaf.querySelector(`[data-id="${CSS.escape(at)}"]:not(:disabled)`)?.focus({ preventScroll: true });
    const { item } = document.activeElement?.dataset ?? {};
    if (this.page === 'bag') this.describe(item ?? this.leaf.querySelector('[data-item]')?.dataset.item);
  }

  press(button) {
    const { tab, item, plus, minus, wear, hatch, do: action } = button.dataset;
    const { player } = this.game, { hero } = player;
    if (this.busy) return;
    if (action === 'close') return this.close();
    if (tab) return this.turn(tab);
    if (hatch) return this.hatch(hatch);
    if (item) {
      if (ITEMS[item].egg) return this.hatch(ITEMS[item].egg);
      if (!ITEMS[item].heal) return;
      player.consume(item, this.game);
    } else if (plus || minus) {
      const id = plus ?? minus, count = plus ? 1 : -1;
      hero.spent[id] += count;
      hero.points -= count;
      if (plus && (id === 'hp' || id === 'mp')) player[id] += STATS[id].step;
      player.refresh();
    } else if (wear) {
      hero.pet = hero.pet === wear ? '' : wear;
      this.message = '';
      this.game.pet.wear(this.game);
      player.refresh();
    } else if (action === 'forge') return this.forge();
    else if (action === 'wings') return this.raiseWings();
    else if (changeLook(hero, button.dataset)) player.dress();
    this.draw();
  }

  // Where on screen (0–1) the hero has room: the middle of what the book leaves free.
  get freeCenter() {
    const { left } = this.el.getBoundingClientRect();
    return left < 200 ? 0.5 : left / 2 / innerWidth;
  }

  // ---- bag ----------------------------------------------------------------------------

  drawBag() {
    const { player: { hero }, quests, icons } = this.game;
    const pocket = (id, count) => `<button class="pocket" data-id="${id}" data-item="${id}" aria-label="${ITEMS[id].name}, ${count}"><img src="${icons[id]}" alt=""><b>${count}</b></button>`;
    const mine = Object.keys(ITEMS).filter((id) => hero.has(id) > 0);
    const errands = quests.running.map(({ state, count, goal }) => (goal.kind === 'deliver' ? ['surat', state === 'active'] : [goal.item, state === 'ready' ? goal.count : count])).filter(([item, count]) => item && count);
    return `
      <div class="pockets">${mine.map((id) => pocket(id, hero.has(id))).join('')}${'<i class="pocket"></i>'.repeat(Math.max(0, POCKETS - mine.length))}</div>
      ${errands.length ? `<h3>Barang misi</h3><div class="pockets">${errands.map(([item, count]) => pocket(item, +count)).join('')}</div>` : ''}
      <p class="about">${mine.length ? '' : 'Tasmu masih kosong. Kalahkan tengkorak, petik apel di bawah pohon, atau cangkul batu berbintik jingga.'}</p>`;
  }

  describe(id) {
    const about = this.leaf.querySelector('.about');
    if (!id || !about) return;
    const { name, note = 'Antar ke yang memintanya.', heal, egg } = ITEMS[id];
    about.innerHTML = `<b>${name}</b> ${note}${heal || egg ? ` <span><kbd>F</kbd> ${egg ? 'tetaskan' : 'pakai'}</span>` : ''}`;
  }

  // ---- level and points -------------------------------------------------------------------

  drawHero() {
    const { hero } = this.game.player;
    const top = hero.level === MAX_LEVEL, need = xpNeeded(hero.level), { moves, combo: [{ damage }] } = hero.kind;
    const row = ([id, { name, note, step, unit = '' }]) => `
      <li><div><b>${name}</b><small>${note}</small></div><output>${number(hero.stat(id))}${unit}</output>
        <button data-id="-${id}" data-minus="${id}" ${hero.spent[id] > this.start[id] ? '' : 'disabled'} aria-label="Kurangi ${name}">−</button>
        <button data-id="+${id}" data-plus="${id}" ${hero.points ? '' : 'disabled'} aria-label="Tambah ${name}">+${number(step)}</button></li>`;
    return `
      <div class="level"><b>Level ${hero.level}</b><span>${top ? 'Level tertinggi' : `${hero.xp} dari ${need} XP`}</span><progress max="1" value="${top ? 1 : hero.xp / need}"></progress></div>
      <p class="points ${hero.points ? 'some' : ''}">${hero.points ? `<b>${hero.points} poin</b> siap dibagi. Pilih yang ingin kamu kuatkan.` : top ? 'Semua poin sudah terpakai.' : 'Naik satu level memberi 10 poin.'}</p>
      <ul class="stats">${Object.entries(STATS).map(row).join('')}</ul>
      <p class="about">${moves.slash.name} melukai ${Math.round(damage[0] * hero.power)} sampai ${Math.round(damage[1] * hero.power)}. ${hero.forged ? `Senjata +${hero.forged} menyumbang ${FORGE_POWER[hero.forged]} serangan.` : ''}</p>`;
  }

  // ---- pets -----------------------------------------------------------------------------

  drawPet() {
    const { player: { hero }, icons } = this.game;
    const row = ([id, { name, home: [place], bonus, skill }]) => {
      const level = hero.pets[id] ?? 0, eggs = hero.has(eggOf(id)), worn = hero.pet === id;
      const extra = Object.entries(bonus).map(([stat, value]) => `${STATS[stat].name} +${Math.round(value * petPower(level || 1))}${STATS[stat].unit ?? ''}`);
      const off = this.busy ? 'disabled' : '';
      return `
      <li class="${level ? '' : 'unknown'} ${worn ? 'worn' : ''}"><img src="${icons[`pet_${id}`]}" alt="">
        <div><b>${name}</b>${level ? ` <em>Level ${level}</em>` : ''}
          <small>${level ? `<b>${skill.name}</b> ${skill.note}.` : `Tinggal di ${PLACES[place].name}. Kalahkan untuk mendapat telurnya.`}</small>
          ${level ? `<small>${extra}</small>` : ''}</div>
        <div class="do">${level ? `<button data-id="wear-${id}" data-wear="${id}" ${off}>${worn ? 'Lepas' : 'Pasang'}</button>` : ''}
          ${eggs && level < MAX_PET ? `<button class="egg" data-id="egg-${id}" data-hatch="${id}" ${off}><img src="${icons[eggOf(id)]}" alt=""><span>${level ? 'Perkuat' : 'Tetaskan'}</span><b>${eggs}</b></button>` : ''}</div></li>`;
    };
    return `
      <p class="about pets-note" role="status">${this.message || (Object.keys(hero.pets).length ? 'Pet yang dipasang ikut menyerang siapa pun yang kamu serang.' : 'Hewan liar tinggal di sepanjang jalan di luar gerbang selatan. Kalahkan, ambil telurnya, lalu tetaskan di sini.')}</p>
      <ul class="pets">${Object.entries(PETS).map(row).join('')}</ul>`;
  }

  // The egg wobbles and cracks beside the hero; see pets/companion.js.
  hatch(id) {
    const { player: { hero }, pet, hud } = this.game, { name, skill } = PETS[id], known = hero.pets[id];
    if (this.page !== 'pet') this.turn('pet');
    if (known >= MAX_PET) {
      this.message = `${name} sudah level tertinggi.`;
      return this.draw();
    }
    this.busy = true;
    this.message = 'Telurnya mulai retak…';
    this.draw();
    pet.hatch(id, this.game, () => {
      hero.save();
      this.busy = false;
      this.message = known ? `<b class="good">${name} naik ke level ${hero.pets[id]}!</b> Serangannya makin kuat.` : `<b class="good">${name} menetas!</b> Jurusnya ${skill.name}.`;
      if (!this.isOpen) return hud.toast(known ? `${name} naik ke level ${hero.pets[id]}!` : `${name} menetas!`, 'gold');
      if (this.page !== 'pet') return;
      this.draw();
      this.leaf.querySelector(`[data-wear="${id}"]`).focus({ preventScroll: true });
    });
  }

  // ---- looks ----------------------------------------------------------------------------

  drawLook() {
    return lookList(this.game.player.hero);
  }

  // ---- forge ----------------------------------------------------------------------------

  drawForge() {
    const { player: { hero }, icons } = this.game;
    const step = nextStep(hero), name = hero.kind.weapons.options[hero.look.sword];
    const studs = Array.from({ length: MAX_FORGE }, (_, i) => `<i class="${i < hero.forged ? 'lit' : ''}">${i + 1}</i>`).join('');
    const cost = (have, need, text, icon) => `<li class="${have < need ? 'short' : ''}">${icon}<b>${have} / ${need}</b><small>${text}</small></li>`;
    const head = `<h3 class="blade">${name} <b>+${hero.forged}</b></h3><div class="studs" style="--aura:${hero.look.aura}" role="img" aria-label="Tempaan ${hero.forged} dari ${MAX_FORGE}">${studs}</div>`;
    if (!step) return `${head}<p class="about">${this.message || 'Senjatamu sudah +12, yang tertinggi.'}</p>`;
    const ready = canForge(hero);
    return `${head}
      <div class="chance"><b>${step.chance}%</b><span>peluang jadi +${hero.forged + 1}, serangan +${FORGE_POWER[hero.forged + 1] - FORGE_POWER[hero.forged]}${hero.fails ? `<small>sudah ditambah ${hero.fails * LUCK_PER_FAIL}% karena gagal ${hero.fails} kali</small>` : ''}</span></div>
      <ul class="costs">${cost(hero.gold, step.gold, 'Gold', '<i class="coin"></i>')}${Object.entries(step.need).map(([id, count]) => cost(hero.has(id), count, ITEMS[id].name, `<img src="${icons[id]}" alt="">`)).join('')}</ul>
      <button class="strike" data-id="forge" data-do="forge" ${this.atForge && ready && !this.busy ? '' : 'disabled'}>${this.busy ? 'Menempa…' : `Tempa ke +${hero.forged + 1}`}</button>
      <p class="about">${this.message || (!this.atForge ? 'Datangi Pandai Besi di timur desa untuk menempa.' : ready ? 'Kalau gagal, bahan dan gold habis, tapi senjata tidak turun.' : 'Bahan atau gold belum cukup.')}</p>`;
  }

  // ---- wings ----------------------------------------------------------------------------

  drawWings() {
    const { player: { hero }, icons } = this.game, level = hero.wings;
    if (!level) return `<h3 class="blade">Sayap Fajar</h3><p class="about">Kamu belum punya sayap. Konon Roh Garuda di Arunika Lama, di balik pintu bersegel istana, menyimpan Sayap Fajar untuk pahlawan yang membebaskan cahayanya.</p>`;
    const now = WING_LEVELS[level], next = WING_LEVELS[level + 1], cost = now.cost;
    const studs = Array.from({ length: MAX_WINGS }, (_, i) => `<i class="${i < level ? 'lit' : ''}">${i + 1}</i>`).join('');
    const row = (have, need, text, icon) => `<li class="${have < need ? 'short' : ''}">${icon}<b>${have} / ${need}</b><small>${text}</small></li>`;
    const head = `<h3 class="blade">Sayap Fajar <b>Lv ${level}</b></h3><div class="studs" style="--aura:${hero.kind.colors.main ? `#${hero.kind.colors.main.toString(16).padStart(6, '0')}` : '#ffd36b'}; grid-template-columns: repeat(${MAX_WINGS}, 1fr)" role="img" aria-label="Sayap level ${level} dari ${MAX_WINGS}">${studs}</div>
      <p class="about"><b>${WING_NOTES[level]}.</b> Sihir wujud Garuda ${Math.round(now.power * 100)}%, terbang ${now.speed} m/detik.</p>`;
    if (!next) return `${head}<p class="about">${this.message || 'Sayapmu sudah di level tertinggi: sayap api fajar.'}</p>`;
    const ready = hero.gold >= cost.gold && Object.entries(cost).every(([id, n]) => id === 'gold' || hero.has(id) >= n);
    return `${head}
      <div class="chance"><b>Lv ${level + 1}</b><span>${WING_NOTES[level + 1]}<small>sihir ${Math.round(next.power * 100)}%, terbang ${next.speed} m/detik, selalu berhasil</small></span></div>
      <ul class="costs">${row(hero.gold, cost.gold, 'Gold', '<i class="coin"></i>')}${Object.entries(cost).filter(([id]) => id !== 'gold').map(([id, n]) => row(hero.has(id), n, ITEMS[id].name, `<img src="${icons[id]}" alt="">`)).join('')}</ul>
      <button class="strike" data-id="wings" data-do="wings" ${this.atForge && ready && !this.busy ? '' : 'disabled'}>${this.busy ? 'Menempa…' : `Tempa sayap ke Lv ${level + 1}`}</button>
      <p class="about">${this.message || (!this.atForge ? 'Datangi Empu Baja di Arunika atau Roh Garuda di Arunika Lama untuk menempa sayap.' : ready ? 'Bulu fajar didapat dari peti di pulau melayang, barang yang meledak, dan para bayangan.' : 'Gold atau bulu fajar belum cukup.')}</p>`;
  }

  // The wings open around the hero, feathers fly, and they grow to the next level.
  raiseWings() {
    const { player, fx } = this.game, { hero } = player, cost = WING_LEVELS[hero.wings]?.cost;
    if (!cost || hero.wings >= MAX_WINGS) return;
    if (hero.gold < cost.gold || Object.entries(cost).some(([id, n]) => id !== 'gold' && hero.has(id) < n)) return;
    this.busy = true;
    this.message = '';
    this.draw();
    hero.gold -= cost.gold;
    for (const [id, n] of Object.entries(cost)) if (id !== 'gold') hero.add(id, -n);
    player.cheer('raise');
    player.wings.open(true);
    const color = hero.kind.colors.main;
    for (const t of [0.4, 0.8, 1.2]) fx.after(t, () => fx.particles.emit('feather', { at: player.chest, radius: 1.4, speed: [1, 3], gravity: 1, life: [0.8, 1.4], size: [0.6, 0.4], color: [color, 0xffe58a, 0xffffff], additive: false, spin: [-3, 3], count: 10 }));
    fx.after(1.5, () => {
      hero.wings += 1;
      player.fitWings();
      player.wings.open(true);
      fx.pillar(player.position, { radius: 1.6, height: 30, life: 1.4, color });
      fx.flash(player.chest, color, 60, 3);
      fx.levelUp(player.position);
      this.message = `<b class="good">Berhasil!</b> Sayap Fajar sekarang level ${hero.wings}.`;
      hero.save();
      this.busy = false;
      fx.after(2.5, () => !player.form && player.wings.open(false));
      if (!this.isOpen) return this.game.hud.toast(`Sayap Fajar naik ke level ${hero.wings}`, 'gold');
      if (this.page !== 'wings') return;
      this.draw();
      (this.leaf.querySelector('.strike:not(:disabled)') ?? this.el.querySelector('[aria-current="true"]')).focus({ preventScroll: true });
    });
  }

  // The hero lifts the weapon, three hammer blows, and then it works or it doesn't.
  forge() {
    const { player, fx } = this.game, { hero } = player;
    if (!canForge(hero)) return;
    this.busy = true;
    this.message = '';
    this.draw();
    player.cheer('raise');
    const blade = () => player.weapon.localToWorld(player.trail.tipLocal.clone().lerp(player.trail.baseLocal, 0.5));
    for (const t of [0.55, 0.85, 1.15]) {
      fx.after(t, () => {
        fx.impactSparks(blade(), 0.8, [0xffb04a, 0xffe9a8]);
        fx.flash(blade(), 0xffa53a, 22, 10);
        fx.shake(0.1);
      });
    }
    fx.after(1.5, () => {
      const worked = forge(hero);
      player.refresh();
      if (worked) {
        hero.kind.arrive(fx, player.chest);
        fx.levelUp(player.position);
        player.cheer();
        this.message = `<b class="good">Berhasil!</b> Senjatamu sekarang +${hero.forged}.`;
      } else {
        fx.particles.emit('smoke_01', { at: blade(), radius: 0.3, up: [0.6, 1.4], life: [0.9, 1.5], size: [0.8, 2.2], color: 0x4a4a52, alpha: 0.6, additive: false, count: 10, spin: [-1, 1] });
        this.message = `<b class="bad">Gagal.</b> Senjatamu tetap +${hero.forged}. Peluang berikutnya naik ${LUCK_PER_FAIL}%.`;
      }
      hero.save();
      this.busy = false;
      if (!this.isOpen) return this.game.hud.toast(worked ? `Berhasil! Senjatamu sekarang +${hero.forged}` : 'Tempaan gagal', worked ? 'gold' : 'danger');
      if (this.page !== 'forge') return;
      this.draw();
      (this.leaf.querySelector('.strike:not(:disabled)') ?? this.el.querySelector('[aria-current="true"]')).focus({ preventScroll: true });
    });
  }
}
