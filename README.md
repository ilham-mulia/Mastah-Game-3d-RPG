# Mastah - Game 3d RPG

**Taklukkan Tantangan di dunia ini.**

![Halaman awal Mastah](docs/gambar/halaman-awal.jpg)

Mastah adalah game aksi RPG 3D yang langsung dimainkan di browser. Pilih karaktermu, lindungi desa kecil di Lembah Lumira dari tengkorak yang bangkit, lalu berjalan ke luar gerbang dan cari hewan liar untuk dijadikan pet.

> [!IMPORTANT]
> **Game ini masih dalam tahap pengembangan.** Cerita yang ada sekarang baru permulaan, dan akan ada banyak cerita lain di sini. Isi game, angka, dan tampilannya masih bisa berubah.

## Contoh gameplay

### Tiga karakter, tiga elemen

Setiap karakter punya jurus, level, dan barangnya sendiri.

#### Warrior: petir

![Warrior bertarung di kamp tengkorak](docs/gambar/warrior.gif)

Bertarung dari dekat dengan pedang petir. HP-nya paling banyak, jadi paling mudah untuk pemula.

| Tombol | Jurus | Yang terjadi |
|---|---|---|
| A | Tebasan 3x | Kombo sampai tiga tebasan |
| D | Tusukan Petir | Petir lurus yang menembus semua musuh di depan |
| E | Hantaman Petir | Lompat dan menghantam semua musuh di sekitar |
| R | Badai Petir | Langit gelap, petir memburu musuh, lalu satu hantaman raksasa |

#### Archer: angin

![Archer memanggil Garuda Angin](docs/gambar/archer.gif)

Menyerang dari jauh dan otomatis membidik musuh terdekat.

| Tombol | Jurus | Yang terjadi |
|---|---|---|
| A | Panah Beruntun | Satu panah, dua panah, lalu lima sekaligus |
| D | Panah Topan | Pusaran angin yang menembus dan menyeret musuh |
| E | Hujan Panah | Puluhan panah turun dari langit dan memperlambat musuh |
| R | Garuda Angin | Garuda raksasa menyapu musuh, lalu menukik jadi badai |

#### Penyihir: api dan es

![Penyihir menjatuhkan meteor](docs/gambar/penyihir.gif)

Bekukan musuh dulu, lalu bakar. Lukanya jauh lebih parah.

| Tombol | Jurus | Yang terjadi |
|---|---|---|
| A | Bola Api | Bola ketiga besar dan meledak |
| D | Paku Es | Barisan es yang membekukan musuh 2 detik |
| E | Cincin Api | Lingkaran api yang membakar semua musuh di sekitar |
| R | Hujan Meteor | Batu berapi berjatuhan dari langit, yang terakhir sebesar rumah |

### Pet yang ikut bertarung

![Naga Api menyerang bersama Archer](docs/gambar/pet.gif)

Hewan liar tinggal di sepanjang jalan di luar gerbang selatan. Kalahkan, ambil telurnya, lalu tetaskan. Pet yang dipasang otomatis menyerang musuh yang kamu serang dan memakai jurusnya sendiri.

![Telur naga menetas](docs/gambar/telur.gif)

| Pet | Tempat tinggal | Jurus |
|---|---|---|
| Kupu-kupu Pelangi | Padang Bunga | Serbuk Pelangi: melukai musuh dan memulihkan HP-mu |
| Kelinci Salju | Padang Bunga | Duri Es: membekukan musuh |
| Burung Angin | Rimba Angin | Angin Puyuh: menyayat musuh berkali-kali |
| Rubah Petir | Rimba Angin | Petir Berantai: melompat dari satu musuh ke musuh lain |
| Kura-kura Zamrud | Danau Cermin | Gempa Tempurung: menghantam tanah dan memperlambat musuh |
| Naga Api | Lembah Naga | Napas Api: semburan api panjang |

Telur dari hewan yang sama menaikkan level pet, sampai level 5.

## Cerita sejauh ini

Desa Awal di Lembah Lumira dulu tenang. Lalu tengkorak mulai bangkit di timur laut dan mencuri koin Kakek Tobi. Kakek tahu lebih banyak daripada yang ia ceritakan: raja mereka tidur di makam tua di utara, dan selama ia tidur, pasukannya terus bangkit.

![Raja Tengkorak bangkit dari makamnya](docs/gambar/raja.jpg)

Di selatan, jalan panjang menuju Kota Arunika. Gerbangnya masih ditutup. Apa yang ada di baliknya akan diceritakan nanti.

## Dunia

![Padang Bunga di luar desa](docs/gambar/padang-bunga.jpg)

![Lembah Naga](docs/gambar/lembah-naga.jpg)

| Wilayah | Isinya |
|---|---|
| Lembah Lumira | Desa Awal, Hutan Jamur, Tambang Tua, Reruntuhan, Ladang, kamp tengkorak, dan Makam Raja |
| Jalan ke Kota Arunika | Padang Bunga, Rimba Angin, Danau Cermin, dan Lembah Naga |
| Kota Arunika | Belum dibuka |

## Yang sudah bisa dimainkan

- 7 misi dari warga desa
- 5 jenis musuh tengkorak dan bos Raja Tengkorak
- 6 hewan liar yang bisa jadi pet
- Level sampai 10, dengan poin yang kamu bagi sendiri
- Tempa senjata sampai +12 di Pandai Besi
- Mengumpulkan barang dan mencangkul bijih
- Mengubah penampilan karakter
- 6 sudut pandang kamera, termasuk dari mata pahlawan

![Halaman pet](docs/gambar/halaman-pet.jpg)

## Yang sedang disiapkan

- Cerita dan misi baru
- Kota Arunika

## Kontrol

| Tombol | Gunanya |
|---|---|
| Panah | Jalan |
| W | Lari |
| Spasi | Lompat |
| A, D, E | Serangan dan jurus |
| R | Jurus pamungkas, butuh 100 MP |
| S | Bertahan |
| Q | Berguling menghindar |
| F | Bicara, ambil barang, atau mencangkul |
| 1 / 2 | Minum ramuan HP / MP |
| I, C, P | Tas, karakter, pet |
| M, J | Peta, daftar misi |
| V | Ganti sudut pandang kamera |
| Esc | Jeda |

Kamera diputar dengan mouse.

## Cara menjalankan

Butuh [Node.js](https://nodejs.org) versi 20.19 atau 22.12 ke atas.

```bash
git clone https://github.com/ilham-mulia/Mastah-Game-3d-RPG.git
cd Mastah-Game-3d-RPG
npm install
npm run dev
```

Lalu buka alamat yang muncul di terminal, biasanya http://localhost:5173. Game ini dibuat untuk komputer dengan keyboard dan mouse. Progres tersimpan di browser.

## Dibuat dengan

- [Three.js](https://threejs.org) dan [Vite](https://vite.dev)
- Karakter, bangunan, dan alam: [KayKit](https://kaylousberg.itch.io) oleh Kay Lousberg (CC0)
- Gambar efek: [Kenney Particle Pack](https://kenney.nl/assets/particle-pack) (CC0)
- Huruf: Lilita One dan Nunito (OFL)

Daftar lengkap asetnya ada di [ASSETS.md](ASSETS.md).
