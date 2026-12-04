// Everything characters say, and every quest. Edit the words and numbers here; the game logic
// lives in quests.js and dialog.js.
//
// goal.kind  'kill'     beat `count` enemies; `of` limits it to these types (see enemy.js)
//            'gather'   pick up `count` things of kind `item` (see gather.js)
//            'deliver'  talk to `to`
//            'dig'      dig out `count` things of kind `of` (see mining.js)
// {nama}     becomes the player's name
// after      id of a quest that must be finished first
// reward     xp, gold, items (see items.js), and `honed`: extra attack

export const QUESTS = [
  {
    id: 'koin',
    title: 'Koin Kakek yang Hilang',
    giver: 'Kakek Tobi',
    goal: { kind: 'kill', count: 3, place: 'camp', name: 'Tengkorak' },
    reward: { xp: 70, gold: 150, items: { hp: 2, mp: 2 } },
    // Short lines for the quest list at the side of the screen.
    steps: { available: 'Temui Kakek Tobi di dekat sumur', active: 'Kalahkan tengkorak di kamp', ready: 'Lapor ke Kakek Tobi' },
    talk: {
      available: [
        'Ah, si calon pahlawan! Pas sekali. Ada tengkorak berkemah di ujung jalan timur laut.',
        'Mereka berisik, dan lebih parah lagi, mereka mencuri koin Kakek! Kalahkan 3 saja. Sisanya pasti kapok.',
      ],
      accepted: ['Bagus! Ikuti panah emas di atas kepalamu. Kalau ada koin atau ramuan jatuh, ambil saja. Anggap ongkos jalan.'],
      active: ['Belum selesai? Kampnya di timur laut. Kalau MP-mu habis, minum ramuan biru, jangan minum air sumur.'],
      ready: ['Tiga tengkorak! Bunyi kreknya terdengar sampai ke sini. Ini hadiahmu. Sudah Kakek hitung dua kali supaya tidak kelebihan.'],
    },
  },
  {
    id: 'jamur',
    title: 'Sup Jamur Bintang',
    giver: 'Pedagang',
    goal: { kind: 'gather', item: 'jamur', count: 5 },
    reward: { xp: 80, gold: 120, items: { hp: 3, apel: 2 } },
    steps: { available: 'Temui Pedagang di dekat pasar', active: 'Petik jamur bintang', ready: 'Antar jamur ke Pedagang' },
    talk: {
      available: [
        'Pelangganku minta sup jamur bintang. Jamurnya cuma tumbuh di Hutan Jamur, di seberang jembatan barat.',
        'Aku mau ambil sendiri, tapi jamur di sana lebih tinggi dari aku. Petikkan 5 yang bercahaya, ya?',
      ],
      accepted: ['Cari yang berkilau kuning. Dekati, lalu tekan F untuk memetiknya. Yang lain jangan dimakan. Percayalah.'],
      active: ['Lima jamur bintang, yang berkilau kuning. Lewat jembatan di barat, lalu belok ke selatan.'],
      ready: ['Wah, segar semua! Ini bayaranmu, plus beberapa ramuan. Sisanya supnya kubuatkan semangkuk.'],
    },
  },
  {
    id: 'palu',
    title: 'Palu yang Tertinggal',
    giver: 'Pandai Besi',
    goal: { kind: 'gather', item: 'palu', count: 1 },
    reward: { xp: 60, gold: 80, items: { bijih: 2 }, honed: 10 },
    steps: { available: 'Temui Pandai Besi di bengkelnya', active: 'Cari palu di ladang dekat kincir angin', ready: 'Kembalikan palu ke Pandai Besi' },
    talk: {
      available: [
        'Palu kesayanganku hilang! Terakhir kupakai memperbaiki pagar ladang di tenggara, dekat kincir angin.',
        'Temukan palu itu, dan senjatamu kuperkuat sampai bisa membelah batu. Gratis.',
      ],
      accepted: ['Kepalanya besi, gagangnya kayu, ada cincin emasnya. Pokoknya yang paling tampan di ladang itu.'],
      active: ['Tanpa palu aku cuma pria besar yang berkeringat. Cari di ladang, di tenggara desa.'],
      ready: ['Paluku! Sini senjatamu… ting, ting, ting. Nah, seranganmu bertambah 10. Bawakan aku bijih, nanti kutempa lebih kuat lagi.'],
    },
  },
  {
    id: 'tambang',
    title: 'Bijih dari Tambang Tua',
    giver: 'Pandai Besi',
    after: 'palu',
    goal: { kind: 'dig', of: 'bijih', count: 3, place: 'mine', name: 'Batu bijih' },
    reward: { xp: 90, gold: 120, items: { bijih: 4, kristal: 1 } },
    steps: { available: 'Temui Pandai Besi lagi', active: 'Cangkul batu bijih di Tambang Tua', ready: 'Lapor ke Pandai Besi' },
    talk: {
      available: [
        'Senjatamu bisa jauh lebih kuat, tapi besiku habis. Di barat laut ada Tambang Tua, batunya berbintik jingga.',
        'Cangkul 3 batu saja. Bijihnya buat kamu, aku cuma mau tahu tambangnya masih berisi.',
      ],
      accepted: ['Dekati batunya, lalu tekan F. Cangkulmu melakukan sisanya. Punggungmu juga, sih.'],
      active: ['Tambang Tua ada di barat laut, lewat jalan di sebelah kedai. Cari batu berbintik jingga.'],
      ready: ['Masih berisi! Ini kuberi tambahan. Sekarang pilih Tempa, dan lihat senjatamu menyala.'],
    },
  },
  {
    id: 'panah',
    title: 'Hujan Panah di Reruntuhan',
    giver: 'Komandan Kaila',
    goal: { kind: 'kill', of: ['pemanah', 'penyihir'], count: 3, place: 'ruins', name: 'Pemanah dan penyihir' },
    reward: { xp: 130, gold: 200, items: { hp: 2, mp: 3, tulang: 3 } },
    steps: { available: 'Temui Komandan Kaila di gerbang selatan', active: 'Kalahkan pemanah atau penyihir', ready: 'Lapor ke Komandan Kaila' },
    talk: {
      available: [
        'Pemanah dan penyihir tengkorak menduduki menara tua di timur. Pedagang tidak berani lewat.',
        'Kalahkan 3 dari mereka. Panah mereka bisa kautahan, asal kau menghadap ke arahnya.',
      ],
      accepted: ['Jangan diam di tempat terbuka. Berguling saat mereka melepas tembakan, lalu dekati.'],
      active: ['Menara tua, ujung jalan timur. Dekati mereka secepatnya, mereka lemah dari jarak dekat.'],
      ready: ['Jalan timur aman lagi. Kerja bagus, {nama}. Ini upahmu dari kas penjaga.'],
    },
  },
  {
    id: 'surat',
    title: 'Surat Tanpa Nama',
    giver: 'Pengembara',
    goal: { kind: 'deliver', to: 'Komandan Kaila', count: 1 },
    reward: { xp: 50, gold: 90, items: { mp: 2 } },
    steps: { available: 'Temui Pengembara di barat desa', active: 'Antar surat ke Komandan Kaila', ready: 'Kabari Pengembara' },
    talk: {
      available: [
        'Kau terlihat bisa dipercaya. Surat ini harus sampai ke tangan Komandan Kaila di gerbang selatan.',
        'Jangan dibaca. Kalau kau terlanjur membaca, pura-pura lupa.',
      ],
      accepted: ['Gerbang selatan. Bilang saja, dari orang yang pernah ia kejar tiga hari tiga malam.'],
      active: ['Suratnya masih di tasmu. Kaila ada di gerbang selatan.'],
      deliver: ['Surat dari siapa? …Oh. Jadi ia masih hidup. Katanya makam raja di utara mulai terbuka. Terima kasih, sampaikan bahwa aku mengerti.'],
      ready: ['Ia mengerti? Bagus. Berarti masih ada harapan untuk lembah ini. Ambillah, aku tidak butuh banyak emas.'],
    },
  },
  {
    id: 'raja',
    title: 'Raja Tengkorak',
    giver: 'Kakek Tobi',
    after: 'koin',
    goal: { kind: 'kill', of: ['raja'], count: 1, place: 'tomb', name: 'Makam Raja' },
    reward: { xp: 400, gold: 600, items: { hp: 4, mp: 4, inti: 2 } },
    steps: { available: 'Temui Kakek Tobi lagi', active: 'Kalahkan Raja Tengkorak di makamnya', ready: 'Lapor ke Kakek Tobi' },
    talk: {
      available: [
        '{nama}, Kakek harus jujur. Tengkorak itu bukan datang sendiri. Raja mereka tidur di makam tua di utara.',
        'Selama pedangnya tertancap di altar, ia tidur. Tapi selama ia tidur, pasukannya terus bangkit. Bangunkan dia, lalu kalahkan.',
      ],
      accepted: ['Bawa ramuan yang banyak. Kalau lantai menyala merah, menyingkir. Kakek tunggu di sini. Di belakang sumur.'],
      active: ['Makamnya di ujung jalan utara. Sentuh pedang di altar untuk membangunkannya.'],
      ready: ['Kau… mengalahkan sang raja? Duduk dulu, Kakek yang pusing. Ini tabungan Kakek. Iya, yang katanya dicuri itu.'],
    },
  },
];

export const SMALL_TALK = {
  'Kakek Tobi': ['Desa tenang lagi. Kalau mau latihan, tengkorak itu selalu bangkit. Tulang mereka memang keras kepala.'],
  'Komandan Kaila': ['Kalau mata pedang tengkorak berkilat merah, bertahan atau berguling. Setelah itu baru balas.'],
  'Pandai Besi': ['Bawa bijih, kristal, dan gold. Senjatamu bisa kutempa sampai +12. Makin tinggi, makin sering gagal, jadi jangan menangis di bengkelku.'],
  Pedagang: ['Tokoku belum buka. Simpan dulu koinmu, nanti kita berbisnis.'],
  'Penjaga Arunika': ['Berhenti. Gerbang Kota Arunika belum dibuka. Di dalam masih berbenah, jadi nikmati dulu jalannya.', 'Hewan liar di sepanjang jalan ini meninggalkan telur kalau dikalahkan. Tetaskan satu, {nama}, lalu ajak dia bertarung.'],
  Pengembara: ['Aku melihat cahaya ungu di utara tadi malam. Tanahnya bergerak sendiri…', 'Kalau kamu butuh teman, ambil jalan di luar gerbang selatan. Hewan liar di sana meninggalkan telur.'],
};
