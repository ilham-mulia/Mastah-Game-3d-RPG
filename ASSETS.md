# Aset 3D

Hampir semua model 3D berasal dari **KayKit** karya Kay Lousberg (https://kaylousberg.itch.io),
lisensi **CC0** — boleh dipakai, diubah, dan dijual tanpa wajib mencantumkan nama.
Kredit tetap kita tulis sebagai bentuk terima kasih. Salinan lisensi ada di
`public/assets/kaykit/licenses/`.

| Paket KayKit                  | Isi yang dipakai                                      | Folder di proyek                          |
|-------------------------------|-------------------------------------------------------|-------------------------------------------|
| Adventurers (Character Pack)  | Knight, Barbarian, Mage, Ranger, Rogue, Rogue_Hooded + senjata | `characters/`, `weapons/`        |
| Character Animations          | ±150 animasi untuk rig "Rig_Medium"                   | `animations/`                             |
| Skeletons (Character Pack)    | 4 musuh tengkorak + senjatanya                        | `skeletons/`                              |
| Forest Nature Pack            | pohon, semak, batu, rumput                            | `nature/`                                 |
| Medieval Hexagon Pack         | bangunan (5 warna atap), pagar, properti desa, gunung, awan | `medieval/`                         |

Semua folder di atas ada di dalam `public/assets/kaykit/`.

## Efek visual

Tekstur efek dari **Kenney Particle Pack** (https://kenney.nl/assets/particle-pack), lisensi
**CC0**. Ada 60 dari 80 gambar yang dipakai (percikan, petir, cincin, kilau, asap, tanah,
sabetan), disimpan di `public/assets/kenney/particles/`. Lisensinya ada di
`public/assets/kenney/licenses/`.

Petir, jejak pedang, kubah perisai, pilar cahaya, lingkaran rune, dan retakan tanah dibuat
lewat kode (shader dan canvas) di `src/vfx/`, tanpa file gambar tambahan.

## Huruf

Judul memakai **Lilita One** dan teks memakai **Nunito**, keduanya gratis (lisensi OFL) dan dimuat
dari Google Fonts lewat `index.html`. Tanpa internet, game memakai huruf bawaan komputer.

Koin dan botol ramuan dibuat lewat kode di `src/loot.js`. Jamur, bunga, gandum, lentera, nisan, pilar,
altar, jembatan, dan mahkota raja dibuat lewat kode di `src/world/props.js`. Hewan liar dan pet
dibuat lewat kode di `src/pets/bodies.js`.

## Cara melihat aset

- `npm run dev`, lalu buka **http://localhost:5173/galeri.html**: semua aset per kategori,
  ukuran dalam meter, jumlah segitiga, pilihan warna atap, dan daftar animasi karakter.
  Tombol "Bandingkan semua" menjajarkan satu kategori di samping Knight sebagai patokan skala.
- **http://localhost:5173/** — game: menu utama, lalu map 1 "Lembah Lumira". Letak semua tempat diatur di `src/map.js`.

## Skala

Karakter KayKit tingginya ±2,5 unit, kita anggap 1,6 m, sehingga 1 m = **1,55 unit**
(`src/units.js`). Paket Medieval dibuat mini untuk papan heksagon, jadi diperbesar saat ditaruh:

| Jenis                 | Faktor skala |
|-----------------------|--------------|
| Bangunan, tenda       | ×6           |
| Properti (tong, peti) | ×5           |
| Sumur                 | ×4           |
| Pagar                 | ×3           |
| Gunung/bukit latar    | ×22–36       |
| Pohon, batu, semak    | ×1 (sudah pas) |

## Naga Kalaraksa (Sketchfab, CC-BY-4.0)

- `public/assets/sketchfab/black-dragon.glb`: "Black Dragon" oleh GadgetHamster,
  https://sketchfab.com/3d-models/black-dragon-3edfd31e2825488484f10f459e209dac.
  Lisensi CC-BY-4.0, jadi nama pembuat **wajib** dicantumkan (sudah ada di README).
  Teks lisensi aslinya ada di `public/assets/sketchfab/black-dragon-LICENSE.txt`.
- Diubah: 4 tekstur 4096 px dikecilkan ke 1024/512 px lalu dijadikan satu file .glb (2,9 MB).
- Animasi bawaan dari Sketchfab hanya 1 frame per gerakan, jadi dipakai sebagai pose.
  Kepakan sayap, ekor, leher, dan rahang digerakkan lewat kode di `src/dragonBody.js`.

## Kode yang memuat aset

- `src/assets.js` — memuat GLB/GLTF sekali lalu menyalinnya (cache).
- `src/characters/kaykit.js` — karakter + senjata di tangan + `Animator` (nama state → klip).
- `src/assetList.js` — daftar semua aset, loadout senjata, dan kategori galeri.

## Menambah aset sendiri

- Format **.glb** (satu file) paling praktis; ekspor dari Blender dengan "+Y Up".
- Karakter yang memakai rig KayKit "Rig_Medium" otomatis bisa memakai semua animasi yang sudah ada.
- Taruh file di `public/assets/<nama-paket>/`, lalu daftarkan di `src/assetList.js`
  supaya muncul di galeri.
