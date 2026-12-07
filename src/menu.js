import { PRESETS } from './settings.js';
import { VIEWS } from './views.js';
import { PLACES, HALF, REGIONS, DOORS, ROOMS, PORTALS, LAMA, ISLANDS, regionOf } from './map.js';
import { bakeMaps } from './minimap.js';
import { PETS } from './pets/kinds.js';
import { Chooser, moveList, keycaps } from './chooser.js';
import { ARROWS, moveFocus } from './focus.js';

// Start page and pause menu: a village signpost whose planks open parchment pages.

const KEYS = [
  ['F', 'Bicara, ambil barang, atau mencangkul'],
  ['I', 'Buka tas'],
  ['C', 'Buka karakter: level, poin, dan penampilan'],
  ['P', 'Buka pet: tetaskan telur, pasang, atau lepas'],
  ['Mouse', 'Putar kamera dan membidik, roda untuk zoom'],
  ['Klik kiri', 'Serang ke arah bidikan, tahan untuk kombo terus-menerus'],
  ['Klik kanan', 'Jurus 2 ke arah bidikan'],
  ['Klik tengah', 'Bertahan. Saat main pakai kursor: tahan dan geser untuk memutar kamera'],
  ['Tombol samping', 'Jurus 3 dan jurus pamungkas, kalau mouse-mu punya'],
  ['V', 'Ganti sudut pandang kamera'],
  ['Z / X', 'Minum ramuan HP atau MP'],
  ['R', 'Buka atau lipat sayap, hanya di Arunika Lama'],
  ['Spasi / Shift', 'Saat terbang: naik atau turun'],
  ['Tab', 'Ganti cara bidik: titik di tengah layar atau kursor bebas'],
  ['T', 'Tampilkan atau sembunyikan misi'],
  ['G', 'Ganti misi yang ditunjuk panah'],
  ['J', 'Buka daftar misi'],
  ['M', 'Buka peta'],
  ['Esc', 'Jeda'],
];

const PAGES = {
  hero: { title: 'Pilih karaktermu', html: () => '' },
  controls: {
    title: 'Kontrol dan jurus',
    html: ({ kind }) => `
      <p class="only-title">Klik salah satu gerakan untuk melihatnya.</p>
      ${moveList(kind)}
      <dl class="keys">${KEYS.map(([key, text]) => `<dt>${keycaps(key)}</dt><dd>${text}</dd>`).join('')}</dl>`,
  },
  settings: {
    title: 'Pengaturan',
    html: () => `
      <h3>Grafis</h3>
      ${choice('preset', 'Kualitas', { low: 'Rendah', medium: 'Sedang', high: 'Tinggi' })}
      ${slider('resolution', 'Ketajaman gambar', 50, 100, 10)}
      ${choice('shadows', 'Bayangan', { off: 'Mati', low: 'Rendah', high: 'Tinggi' })}
      ${toggle('smooth', 'Jaga gerak tetap lancar')}
      ${toggle('grass', 'Rumput bergoyang')}
      ${toggle('fullscreen', 'Layar penuh')}
      ${toggle('showFps', 'Tampilkan FPS')}
      <h3>Kamera</h3>
      <div class="views" role="group" aria-label="Sudut pandang" data-key="camera">${Object.entries(VIEWS).map(([id, view]) => `
        <button data-value="${id}"><b>${view.name}</b><small>${view.note}</small></button>`).join('')}</div>
      ${slider('sensitivity', 'Kecepatan mouse', 30, 200, 10)}
      ${slider('turnSpeed', 'Kecepatan belok tombol', 40, 200, 10)}
      ${toggle('invertY', 'Balik arah atas-bawah')}
      <h3>Mouse</h3>
      ${toggle('mouseAim', 'Serang ke arah bidikan mouse', 'Serangan dan jurus menuju titik bidik, atau musuh yang ditunjuk')}
      ${toggle('cursorPlay', 'Main pakai kursor bebas', 'Kursor terlihat, klik untuk menyerang ke arahnya. Tab untuk ganti cepat')}
      <h3>Efek</h3>
      ${toggle('shake', 'Getaran layar')}
      ${toggle('numbers', 'Angka serangan')}
      ${toggle('softFlashes', 'Kurangi kilatan cahaya')}`,
  },
  quests: { title: 'Daftar misi', html: () => '<ul class="quests"></ul>' },
  map: { title: 'Peta', html: () => '<div class="map"></div>' },
  about: {
    title: 'Tentang game',
    html: () => `
      <p>Jadilah Archer, Penyihir, atau Warrior. Selamatkan Putri Kirana dari Raja Tengkorak, lalu cari enam sahabat untuk membuka gerbang Kota Arunika.</p>
      <h3>Aset yang dipakai</h3>
      <ul>
        <li>Karakter, bangunan, dan alam: KayKit oleh Kay Lousberg (CC0)</li>
        <li>Gambar efek: Kenney Particle Pack (CC0)</li>
        <li>Huruf: Lilita One dan Nunito (OFL)</li>
        <li>Mesin 3D: Three.js</li>
      </ul>
      <p><a href="/galeri.html">Buka galeri aset</a></p>`,
  },
  leave: {
    title: 'Keluar ke halaman awal?',
    html: () => `
      <p>Level, barang, senjata, dan misimu tersimpan. Nanti kamu mulai lagi dari desa.</p>
      <div class="answers"><button data-do="leave">Keluar</button><button data-do="close">Batal</button></div>`,
  },
  fresh: {
    title: 'Ulang dari awal?',
    html: ({ kind }) => `
      <p>Level, barang, senjata, dan misi ${kind.job} akan dihapus. Ini tidak bisa dibatalkan. Karakter lain tetap aman.</p>
      <div class="answers"><button data-do="back">Batal</button><button data-do="erase">Hapus dan ulang</button></div>`,
  },
};

const row = (label, control) => `<div class="row"><span>${label}</span>${control}</div>`;
const choice = (key, label, options) => row(label, `<div class="choice" role="group" aria-label="${label}" data-key="${key}">${
  Object.entries(options).map(([value, text]) => `<button data-value="${value}">${text}</button>`).join('')}</div>`);
const slider = (key, label, min, max, step) => row(label,
  `<label class="slider"><input type="range" data-key="${key}" min="${min}" max="${max}" step="${step}" aria-label="${label}"><output></output></label>`);
const toggle = (key, label, note = '') => `<label class="row"><span>${label}<small>${note}</small></span><input type="checkbox" data-key="${key}"></label>`;

const PLANKS = {
  title: [['hero', 'Mulai petualangan'], ['controls', 'Kontrol dan jurus'], ['settings', 'Pengaturan'], ['map', 'Peta'], ['about', 'Tentang game']],
  pause: [['play', 'Lanjutkan'], ['bag', 'Tas dan karakter'], ['quests', 'Daftar misi'], ['map', 'Peta'], ['controls', 'Kontrol dan jurus'], ['settings', 'Pengaturan'], ['leave', 'Keluar']],
};

export class Menu {
  // onChoose(id): the hero becomes this one · onLook(): dress again · onMove(id): show this move
  constructor(settings, hero, { onPlay, onMove, onBag, onChoose, onLook }) {
    this.settings = settings;
    this.hero = hero;
    this.onPlay = onPlay;
    this.onMove = onMove;
    this.onChoose = onChoose;
    this.chooser = new Chooser(hero, { onChoose, onLook, onPlay });
    this.el = document.getElementById('menu');
    this.nav = this.el.querySelector('nav');
    this.sheet = this.el.querySelector('.sheet');
    this.page = null;

    this.nav.addEventListener('click', (e) => {
      const id = e.target.closest('button')?.dataset.page;
      if (id === 'play') this.onPlay();
      else if (id === 'bag') onBag();
      else if (id) this.open(id === this.page ? null : id);
    });
    this.sheet.addEventListener('click', (e) => this.clickSheet(e));
    this.sheet.addEventListener('input', (e) => {
      const { key } = e.target.dataset;
      if (key === 'fullscreen') this.toggleFullscreen();
      else if (key) settings.set({ [key]: e.target.type === 'checkbox' ? e.target.checked : +e.target.value });
    });
    addEventListener('keydown', (e) => {
      if (this.el.hidden) return;
      const at = document.activeElement, typing = at.matches('input[type="text"]'), arrow = ARROWS[e.code];
      if (e.code === 'Escape' && this.page) this.open(null);
      else if (arrow && !(at.matches('input:not([type="checkbox"])') && arrow[0])) moveFocus(this.el, arrow);
      else if (e.code === 'Enter' && (typing || at.dataset.hero)) this.onPlay();
      else if (e.code === 'KeyF' && !typing) at.dataset.hero ? this.onPlay() : at.click();
      else return;
      e.preventDefault();
    });
    document.addEventListener('fullscreenchange', () => this.syncSettings());
    settings.watch(() => this.syncSettings());
  }

  // mode: 'title' or 'pause'
  show(mode, page = null) {
    this.el.hidden = false;
    this.el.dataset.mode = mode;
    this.nav.replaceChildren(...PLANKS[mode].map(([id, text]) => {
      const button = document.createElement('button');
      button.dataset.page = id;
      const wood = document.createElement('span');
      wood.textContent = text;
      button.append(wood);
      return button;
    }));
    this.open(page);
    this.nav.firstElementChild.focus({ preventScroll: true });
  }

  hide() {
    this.el.hidden = true;
  }

  open(id) {
    this.page = id;
    this.el.dataset.page = id ?? '';
    this.sheet.hidden = !id;
    for (const b of this.nav.children) b.classList.toggle('open', b.dataset.page === id);
    if (!id) return;
    this.sheet.querySelector('h2').textContent = PAGES[id].title;
    const body = this.sheet.querySelector('.page');
    body.innerHTML = PAGES[id].html(this.hero);
    body.scrollTop = 0;
    if (id === 'hero') {
      this.chooser.draw(body);
      body.querySelector('[data-hero][aria-pressed="true"]').focus({ preventScroll: true });
    }
    if (id === 'map') this.showMap(regionOf(this.game.player.position));
    if (id === 'quests') this.listQuests(body.firstElementChild);
    this.syncSettings();
  }

  clickSheet(e) {
    const button = e.target.closest('button');
    if (!button) return;
    const { move, value, map, do: action } = button.dataset;
    if (action === 'close') this.open(null);
    else if (action === 'leave') location.reload();
    else if (action === 'fresh') this.open('fresh');
    else if (action === 'back') this.open('hero');
    else if (action === 'erase') {
      this.hero.erase();
      this.onChoose(this.hero.kind.id);
      this.open('hero');
    } else if (map) {
      this.showMap(map);
      this.sheet.querySelector(`[data-map="${map}"]`).focus();
    } else if (move) this.onMove(move);
    else if (this.page === 'hero') this.chooser.click(button.dataset);
    else if (value) {
      const { key } = button.parentElement.dataset;
      this.settings.set(key === 'preset' ? PRESETS[value] : { [key]: value });
    }
  }

  toggleFullscreen() {
    const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
    change.catch(() => this.syncSettings()); // refused by the browser: put the switch back
  }

  syncSettings() {
    const values = { ...this.settings.values, preset: this.settings.preset, fullscreen: !!document.fullscreenElement };
    for (const el of this.sheet.querySelectorAll('[data-key]')) {
      const value = values[el.dataset.key];
      if (el.type === 'checkbox') el.checked = value;
      else if (el.type === 'range') {
        el.value = value;
        el.nextElementSibling.textContent = `${value}%`;
      } else {
        for (const b of el.children) b.setAttribute('aria-pressed', b.dataset.value === value);
      }
    }
  }

  // Where on screen (0–1) the hero has room: the middle of what the menu leaves free.
  get freeCenter() {
    if (this.el.hidden) return 0.5;
    const edge = (this.page ? this.sheet : this.nav).getBoundingClientRect().right;
    const free = innerWidth - edge;
    return free < 120 ? 0.5 : (edge + free / 2) / innerWidth;
  }

  // Every quest and how far it is. Clicking a running one makes the arrow point to it.
  listQuests(list) {
    const { quests } = this.game;
    const notes = { locked: 'Terbuka nanti', available: '', active: '', ready: 'Ambil hadiahnya', done: 'Selesai' };
    list.replaceChildren(...quests.list.map((quest) => {
      const { title, state, steps, giver } = quest;
      const item = document.createElement('li');
      const button = document.createElement('button');
      const name = document.createElement('b'), text = document.createElement('small');
      name.textContent = state === 'locked' ? 'Misi rahasia' : title;
      text.textContent = [notes[state], steps[state] ?? (state === 'done' ? `dari ${giver}` : '')].filter(Boolean).join('. ');
      if (quests.progress(quest)) name.insertAdjacentHTML('beforeend', ` <i>${quests.progress(quest)}</i>`);
      button.append(name, text);
      button.disabled = state === 'locked' || state === 'done';
      button.setAttribute('aria-pressed', quest === quests.tracked);
      button.onclick = () => {
        quests.track(quest);
        this.listQuests(list);
      };
      item.className = state;
      item.append(button);
      return item;
    }));
  }

  showMap(region) {
    this.sheet.querySelector('.map').innerHTML = this.drawMap(region === 'room' ? 'city' : region === 'dungeon' ? 'lama' : region);
  }

  // The same painted ground the world uses, with names on it: the valley, the road through the
  // wilds, or the town. North is up.
  drawMap(region) {
    const { world, player, quests, icons } = this.game;
    this.mapImages ??= bakeMaps(world).map((map) => ({ ...map, url: map.image.toDataURL('image/jpeg', 0.85) }));
    const { url, x: mx, z: mz, w, h } = this.mapImages[Object.keys(REGIONS).indexOf(region)] ?? { url: '', x: LAMA.x, z: LAMA.z, w: LAMA.half * 2, h: LAMA.half * 2 };
    const size = HALF + 2, wild = region === 'wild', inside = (at) => (regionOf(at) === 'dungeon' ? 'lama' : regionOf(at)) === region;
    const frame = { valley: [-size, -size, size * 2, size * 2], wild: [-126, 96, 252, 508], city: [-57, 598, 124, 124], lama: [LAMA.x - LAMA.half, LAMA.z - LAMA.half, LAMA.half * 2, LAMA.half * 2] }[region];
    const here = inside(player.position), tracked = quests.target(quests.tracked, player, []);
    const goal = tracked && inside(tracked.at) ? tracked : null;
    const rooms = DOORS.map(({ x, z, out, room }) => [room, { x: x - Math.sin(out) * 6, z: z - Math.cos(out) * 5, name: ROOMS[room].name }]), portals = Object.entries(PORTALS).map(([id, { x, z }]) => [id, { x, z: z - 3, name: 'Portal' }]);
    const places = [...Object.entries(PLACES).slice(1).filter(([id]) => id !== 'city'), ...rooms, ...portals].filter(([, p]) => inside(p)).map(([id, { x, z, name }]) => {
      const half = name.length * ({ valley: 1.7, wild: 4.2, city: 1.2, lama: 2.2 }[region]), middle = Math.max(frame[0] + half, Math.min(frame[0] + frame[2] - half, x));
      const pets = Object.keys(PETS).filter((pet) => PETS[pet].home[0] === id); // who lives there
      return `<text x="${middle}" y="${z}">${name}</text>${pets.map((pet, i) => `<image href="${icons[`pet_${pet}`]}" x="${middle - 18 + (i - (pets.length - 1) / 2) * 38}" y="${z + 4}" width="36" height="36"/>`).join('')}`;
    }).join('');
    const people = world.npcs.filter((n) => inside(n.root.position)).map((n) => {
      const { x, z } = n.root.position;
      const symbol = n.marker?.visible ? n.marker.element.textContent : '';
      return `<circle cx="${x}" cy="${z}" r="1.5"/>${symbol ? `<text class="mark" x="${x}" y="${z - 2}">${symbol}</text>` : ''}`;
    }).join('');
    const { x, z } = player.position;
    return `<div class="choice" role="group" aria-label="Wilayah">
      ${Object.entries(REGIONS).map(([id, name]) => `<button data-map="${id}" aria-pressed="${id === region}">${name}</button>`).join('')}</div>
    <svg viewBox="${frame.join(' ')}" class="${region}" role="img" aria-label="Peta, utara di atas">
      ${url ? `<image href="${url}" x="${mx - w / 2}" y="${mz - h / 2}" width="${w}" height="${h}"/>` : `<rect x="${mx - w / 2}" y="${mz - h / 2}" width="${w}" height="${h}" fill="#2b2838"/>${ISLANDS.map(([x, z, r]) => `<circle cx="${x}" cy="${z}" r="${r}" fill="#5b4f86" stroke="#b36bff" stroke-width="0.8"/>`).join('')}`}
      <g class="places">${places}</g><g class="people">${people}</g>
      ${goal ? `<path class="goal" transform="translate(${goal.at.x} ${goal.at.z})" d="M0 0c-2.6-4-4.4-6-4.4-8.6a4.4 4.4 0 0 1 8.8 0C4.4-6 2.6-4 0 0z"/>` : ''}
      ${here ? `<path class="me" transform="translate(${x} ${z}) rotate(${180 - (player.facing * 180) / Math.PI}) scale(${wild ? 3 : 1})" d="M0-4.4l3.2 7.2L0 1.2-3.2 2.8z"/>` : ''}
    </svg>
    <p>${goal ? `Pin emas: tujuan misi <b>${quests.tracked.title}</b>.` : ''} ${here ? 'Panah biru: posisimu.' : ''}</p>`;
  }
}
