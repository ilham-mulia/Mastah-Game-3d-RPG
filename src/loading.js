import * as THREE from 'three';

// Drives the loading screen that index.html shows first: the sword fills up as files arrive.
const TIPS = [
  'Senjata musuh berkilat merah? Bertahan dengan 5 atau berguling dengan Q.',
  'Tekan 1 tiga kali untuk kombo.',
  'Archer dan Penyihir otomatis membidik musuh terdekat.',
  'Penyihir: bekukan musuh dulu, lalu bakar. Lukanya jauh lebih parah.',
  'Tanda ! di atas kepala warga berarti ada misi baru.',
  'MP pulih pelan. Ramuan biru mengisinya seketika.',
  'Tekan V saat bermain untuk mengganti sudut pandang kamera.',
  'Panah musuh bisa ditahan dengan 5, asal kamu menghadap ke arahnya.',
  'Naik level? Tekan C dan bagikan poinmu.',
  'Batu berbintik jingga berisi bijih. Dekati, lalu tekan F untuk mencangkul.',
  'Pandai Besi bisa menempa senjatamu sampai +12.',
  '4 adalah jurus pamungkas. Butuh 100 MP dan 100 detik untuk pulih.',
  'Setiap karakter punya level dan barangnya sendiri.',
  'Putri Kirana menunggu di Makam Raja. Selesaikan misi satu per satu untuk menolongnya.',
  'Penjaga portal mengantarmu ke wilayah yang sudah terbuka.',
  'Saat cerita diputar, F untuk lanjut dan Spasi untuk melewati.',
  'Di Arunika Lama, tekan R untuk membuka sayap. Spasi untuk naik, Shift untuk turun.',
  'Tong dan peti di Arunika Lama meledak kalau dipukul. Musuh di dekatnya ikut terbakar.',
  'Hewan liar di luar gerbang selatan meninggalkan telur. Tekan P untuk menetaskannya.',
  'Telur dari hewan yang sama membuat pet-mu naik level.',
];
const FILES = 230;     // about how many files the first map needs
const FILES_SHARE = 0.8; // the rest of the bar is for building the world

export class Loading {
  constructor() {
    this.el = document.getElementById('loading');
    this.charge = this.el.querySelector('.charge');
    this.percent = this.el.querySelector('.percent');
    this.stage = this.el.querySelector('.stage');
    const tip = this.el.querySelector('.tip');
    let i = Math.floor(Math.random() * TIPS.length);
    const nextTip = () => (tip.textContent = TIPS[i++ % TIPS.length]);
    nextTip();
    this.timer = setInterval(nextTip, 4000);
    this.value = 0;
    THREE.DefaultLoadingManager.onProgress = (url, loaded, total) =>
      this.set((loaded / Math.max(total, FILES)) * FILES_SHARE, 'Mengambil isi dunia');
  }

  // Never moves backwards, even when new files turn up while loading.
  set(value, text) {
    this.value = Math.max(this.value, Math.min(1, value));
    this.charge.style.transform = `scaleX(${this.value})`;
    this.percent.textContent = Math.round(this.value * 100);
    if (text) this.stage.textContent = text;
  }

  // Shows a step and lets the browser draw it before the heavy work goes on.
  step(value, text) {
    this.set(value, text);
    return new Promise((resolve) => setTimeout(resolve, 30));
  }

  fail() {
    THREE.DefaultLoadingManager.onProgress = undefined;
    this.stage.textContent = 'Gagal memuat. Periksa koneksi, lalu muat ulang halaman.';
  }

  finish() {
    THREE.DefaultLoadingManager.onProgress = undefined;
    this.set(1, 'Siap');
    clearInterval(this.timer);
    this.el.classList.add('done');
    setTimeout(() => this.el.remove(), 900);
  }
}
