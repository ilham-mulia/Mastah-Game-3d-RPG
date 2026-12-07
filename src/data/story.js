// Everything characters say, and every quest. Edit the words and numbers here; the game logic
// lives in quests.js and dialog.js, the animated scenes in scenes.js.
//
// goal.kind  'kill'     beat `count` enemies; `of` limits it to these types (see enemy.js)
//            'gather'   pick up `count` things of kind `item` (see gather.js)
//            'deliver'  talk to `to`
//            'dig'      dig out `count` things of kind `of` (see mining.js)
//            'pets'     own `count` different animals (see pets/kinds.js)
// {nama}     becomes the player's name
// after      id of the quest that must be finished first; they follow each other like chapters
// report     who the hero reports back to, when it isn't the giver
// goal.anywhere  the arrow finds the nearest enemy of the kind wherever it is, not only at `place`
// scene      the animated scene (scenes.js) that plays when the reward is taken
// reward     xp, gold, items (see items.js), and `honed`: extra attack

export const QUESTS = [
  // ---- chapter 1: Lembah Lumira ----
  {
    id: 'kereta',
    title: 'Kereta yang Diserang',
    giver: 'Kakek Tobi',
    goal: { kind: 'kill', count: 3, place: 'camp', name: 'Tengkorak' },
    reward: { xp: 70, gold: 150, items: { hp: 2, mp: 2 } },
    scene: 'penculikan',
    // Short lines for the quest list at the side of the screen.
    steps: { available: 'Temui Kakek Tobi di dekat sumur', active: 'Kalahkan tengkorak di kamp', ready: 'Lapor ke Kakek Tobi' },
    talk: {
      available: [
        '{nama}, untung kamu datang! Tadi malam kereta dari Kota Arunika diserang di jalan selatan.',
        'Penumpangnya Putri Kirana. Keretanya kosong, dan jejak tulang mengarah ke kamp di timur laut. Kalahkan 3 tengkorak di sana dan cari petunjuk.',
      ],
      accepted: ['Ikuti panah emas di atas kepalamu. Kakek jaga sumur. Seseorang harus melakukannya.'],
      active: ['Kampnya di ujung jalan timur laut. Kalau MP-mu habis, minum ramuan biru, jangan minum air sumur.'],
      ready: ['Pita sutra? Itu milik sang putri! Duduklah, {nama}. Sebenarnya Kakek melihat semuanya tadi malam.'],
    },
  },
  {
    id: 'surat',
    title: 'Pengawal yang Gagal',
    giver: 'Pengembara',
    after: 'kereta',
    goal: { kind: 'deliver', to: 'Komandan Kaila', count: 1 },
    reward: { xp: 60, gold: 90, items: { mp: 2 } },
    steps: { available: 'Temui Pengembara di barat desa', active: 'Antar surat ke Komandan Kaila', ready: 'Kabari Pengembara' },
    talk: {
      available: [
        'Aku bukan pengembara. Aku pengawal Putri Kirana, dan malam itu aku kalah.',
        'Bawa surat ini ke Komandan Kaila di gerbang selatan. Katakan sang putri masih hidup, dan aku tahu di mana ia ditahan.',
      ],
      accepted: ['Gerbang selatan. Jangan dibaca. Tulisanku jelek kalau sedang menangis.'],
      active: ['Suratnya masih di tasmu. Kaila ada di gerbang selatan.'],
      deliver: ['Segel kerajaan Arunika! Jadi sang putri ada di Makam Raja, di utara. Sampaikan padanya: kita akan menjemputnya.'],
      ready: ['Kaila mau membantu? Bagus. Terima kasih, {nama}. Temui dia, ia sudah punya rencana.'],
    },
  },
  {
    id: 'panah',
    title: 'Rebut Menara Tua',
    giver: 'Komandan Kaila',
    after: 'surat',
    goal: { kind: 'kill', of: ['pemanah', 'penyihir'], count: 3, place: 'ruins', name: 'Pemanah dan penyihir' },
    reward: { xp: 130, gold: 200, items: { hp: 2, mp: 3, tulang: 3 } },
    scene: 'menara',
    steps: { available: 'Temui Komandan Kaila di gerbang selatan', active: 'Kalahkan pemanah atau penyihir', ready: 'Lapor ke Komandan Kaila' },
    talk: {
      available: [
        'Dari Menara Tua di timur, kita bisa melihat makam itu. Sayangnya pemanah dan penyihir tengkorak sudah lebih dulu di sana.',
        'Kalahkan 3 dari mereka. Panah mereka bisa kautahan, asal kau menghadap ke arahnya.',
      ],
      accepted: ['Jangan diam di tempat terbuka. Berguling saat mereka melepas tembakan, lalu dekati.'],
      active: ['Menara tua, ujung jalan timur. Dekati mereka secepatnya, mereka lemah dari jarak dekat.'],
      ready: ['Menaranya milik kita lagi! Pasukanku sudah naik dan menyalakan apinya. Lihat ke utara, {nama}.'],
    },
  },
  {
    id: 'palu',
    title: 'Palu yang Tertinggal',
    giver: 'Pandai Besi',
    after: 'panah',
    goal: { kind: 'gather', item: 'palu', count: 1 },
    reward: { xp: 70, gold: 80, items: { bijih: 2 }, honed: 10 },
    steps: { available: 'Temui Pandai Besi di bengkelnya', active: 'Cari palu di ladang dekat kincir angin', ready: 'Kembalikan palu ke Pandai Besi' },
    talk: {
      available: [
        'Segel kutukan di makam? Aku bisa menempa cahaya ke senjatamu supaya segel itu pecah. Tapi palu kesayanganku hilang!',
        'Terakhir kupakai memperbaiki pagar ladang di tenggara, dekat kincir angin. Tolong carikan.',
      ],
      accepted: ['Kepalanya besi, gagangnya kayu, ada cincin emasnya. Pokoknya yang paling tampan di ladang itu.'],
      active: ['Tanpa palu aku cuma pria besar yang berkeringat. Cari di ladang, di tenggara desa.'],
      ready: ['Paluku! Sini senjatamu… ting, ting, ting. Seranganmu bertambah 10. Itu baru pemanasan.'],
    },
  },
  {
    id: 'tambang',
    title: 'Menempa Cahaya',
    giver: 'Pandai Besi',
    after: 'palu',
    goal: { kind: 'dig', of: 'bijih', count: 3, place: 'mine', name: 'Batu bijih' },
    reward: { xp: 100, gold: 120, items: { bijih: 4, kristal: 1 } },
    scene: 'tempa',
    steps: { available: 'Temui Pandai Besi lagi', active: 'Cangkul batu bijih di Tambang Tua', ready: 'Lapor ke Pandai Besi' },
    talk: {
      available: [
        'Untuk menempa cahaya, aku butuh bijih segar. Di barat laut ada Tambang Tua, batunya berbintik jingga.',
        'Cangkul 3 batu saja. Sisanya urusanku dan paluku.',
      ],
      accepted: ['Dekati batunya, lalu tekan F. Cangkulmu melakukan sisanya. Punggungmu juga, sih.'],
      active: ['Tambang Tua ada di barat laut, lewat jalan di sebelah kedai. Cari batu berbintik jingga.'],
      ready: ['Bijihnya sempurna. Mundur sedikit, {nama}. Yang ini akan terang sekali.'],
    },
  },
  {
    id: 'jamur',
    title: 'Penawar Kutukan',
    giver: 'Pedagang',
    after: 'tambang',
    goal: { kind: 'gather', item: 'jamur', count: 5 },
    reward: { xp: 100, gold: 120, items: { hp: 4, apel: 2 } },
    steps: { available: 'Temui Pedagang di dekat pasar', active: 'Petik jamur bintang', ready: 'Antar jamur ke Pedagang' },
    talk: {
      available: [
        'Kamu mau masuk ke makam itu? Jangan dulu! Siapa pun yang lama di sana akan tertidur karena kutukan. Sang putri juga.',
        'Penawarnya dari jamur bintang, di Hutan Jamur seberang jembatan barat. Petikkan 5 yang bercahaya.',
      ],
      accepted: ['Cari yang berkilau kuning. Dekati, lalu tekan F untuk memetiknya. Yang lain jangan dimakan. Percayalah.'],
      active: ['Lima jamur bintang, yang berkilau kuning. Lewat jembatan di barat, lalu belok ke selatan.'],
      ready: ['Segar semua! Ini penawarnya, sudah kucampur madu. Sekarang temui Kakek Tobi. Ia menunggumu.'],
    },
  },
  {
    id: 'raja',
    title: 'Selamatkan Putri Kirana',
    giver: 'Kakek Tobi',
    after: 'jamur',
    goal: { kind: 'kill', of: ['raja'], count: 1, place: 'tomb', name: 'Makam Raja' },
    reward: { xp: 400, gold: 600, items: { hp: 4, mp: 4, inti: 2 } },
    scene: 'perayaan',
    steps: { available: 'Temui Kakek Tobi', active: 'Kalahkan Raja Tengkorak di makamnya', ready: 'Antar Putri Kirana ke Kakek Tobi' },
    talk: {
      available: [
        'Senjatamu bercahaya, penawar sudah di tanganmu. Saatnya tiba, {nama}.',
        'Raja Tengkorak tidur di makam utara, dan Putri Kirana dikurung di belakang altarnya. Cabut pedangnya, kalahkan dia, lalu bawa sang putri pulang.',
      ],
      accepted: ['Bawa ramuan yang banyak. Kalau lantai menyala merah, menyingkir. Seluruh desa menunggumu.'],
      active: ['Makamnya di ujung jalan utara. Cabut pedang di altar untuk membangunkan sang raja.'],
      ready: ['Putri Kirana! Kau… kau benar-benar membawanya pulang! Duduk dulu, Kakek yang pusing. Panggil semua orang!'],
    },
  },
  // ---- chapter 2: the road to Arunika ----
  {
    id: 'sahabat',
    title: 'Enam Sahabat Arunika',
    giver: 'Penjaga Arunika',
    after: 'raja',
    goal: { kind: 'pets', count: 6 },
    reward: { xp: 350, gold: 800, items: { hp: 4, mp: 4, kristal: 2 } },
    scene: 'gerbang',
    steps: { available: 'Lewati gerbang selatan ke Jalan Arunika', active: 'Miliki semua jenis pet', ready: 'Temui Penjaga Arunika di gerbang kota' },
    talk: {
      available: [
        'Sejak Putri Kirana diculik, gerbang kota ini menyegel dirinya dengan enam kristal. Hanya orang yang bersahabat dengan enam hewan liar yang bisa membukanya.',
        'Kupu-kupu, kelinci, burung, rubah, kura-kura, dan naga. Kalahkan mereka, ambil telurnya, lalu tetaskan dengan P.',
      ],
      accepted: ['Semuanya tinggal di sepanjang jalan ini. Naganya galak, jadi simpan dia untuk terakhir.'],
      active: ['Belum lengkap. Lihat kristal di atas gerbang: yang menyala berarti sahabatnya sudah ikut kamu.'],
      ready: ['Keenam sahabat sudah bersamamu! Aku sampai merinding. Mundurlah, {nama}. Gerbangnya akan terbuka!'],
    },
  },
  // ---- chapter 3: Kota Arunika and the shadow dragon ----
  {
    id: 'bayang',
    title: 'Bayangan di Gerbang Kota',
    giver: 'Raja Baskara',
    after: 'sahabat',
    goal: { kind: 'kill', of: ['bayang', 'bayang_prajurit', 'bayang_pemanah', 'bayang_penyihir'], count: 6, place: 'siege', name: 'Bayangan' },
    reward: { xp: 450, gold: 700, items: { hp: 3, mp: 3 } },
    scene: 'kalaraksa',
    steps: { available: 'Temui Raja Baskara di istana', active: 'Bantu penjaga mengusir bayangan di gerbang selatan', ready: 'Lapor ke Raja Baskara' },
    talk: {
      available: [
        '{nama}, kota ini berutang padamu. Tapi ada yang harus kau tahu. Sejak gerbang terbuka, setiap senja bayangan datang menyerbu gerbang selatan. Para penjagaku bertahan mati-matian.',
        'Mereka bukan tengkorak biasa. Mereka bayangan prajurit Arunika Lama, kota kami yang runtuh tiga ratus tahun lalu. Usir enam di antaranya sebelum gerbang jebol.',
      ],
      accepted: ['Keluar lewat gerbang selatan, para penjaga sedang menahan mereka di sana. Hati-hati, bayangan lebih kuat di tempat gelap.'],
      active: ['Bayangan masih menyerbu gerbang. Para penjaga butuh bantuanmu, {nama}.'],
      ready: ['Kau kembali dengan selamat. Tapi wajahmu pucat… kau juga melihatnya? Sesuatu yang besar melintas di langit.'],
    },
  },
  {
    id: 'kitab',
    title: 'Kitab yang Tercecer',
    giver: 'Pustakawan Wira',
    after: 'bayang',
    goal: { kind: 'gather', item: 'halaman', count: 5, name: 'Halaman kitab' },
    reward: { xp: 300, gold: 450, items: { mp: 3 } },
    steps: { available: 'Temui Pustakawan Wira di Pustaka Arunika', active: 'Kumpulkan halaman kitab di kota', ready: 'Bawa halaman ke Pustakawan Wira' },
    talk: {
      available: [
        'Naga itu bernama Kalaraksa. Aku yakin, karena semalam bayangan mengobrak-abrik pustaka ini dan mencuri satu-satunya kitab tentang dia!',
        'Halaman-halamannya tercecer di seluruh kota. Kumpulkan lima halaman. Di sanalah tertulis cara mengalahkannya.',
      ],
      accepted: ['Halamannya bersinar keemasan. Cari di dekat kanal, pasar, dan taman. Ssst, jangan berisik di sini.'],
      active: ['Masih kurang. Halaman kitab tua memang suka kabur.'],
      ready: ['Lengkap! Dengar ini: "Kalaraksa tinggal di puncak Arunika Lama. Hanya yang bersayap garuda bisa menjangkaunya." Bersayap? Kita perlu bicara dengan Kapten Damar.'],
    },
  },
  {
    id: 'tembok',
    title: 'Pemanah di Luar Tembok',
    giver: 'Kapten Damar',
    after: 'kitab',
    goal: { kind: 'kill', of: ['bayang_pemanah', 'bayang_penyihir'], count: 4, place: 'westwall', name: 'Pemanah dan penyihir bayang' },
    reward: { xp: 380, gold: 550, items: { hp: 3, inti: 1 } },
    steps: { available: 'Temui Kapten Damar di dekat istana', active: 'Kalahkan pemanah dan penyihir bayang di luar tembok barat', ready: 'Lapor ke Kapten Damar' },
    talk: {
      available: [
        'Pemanah dan penyihir bayang menembaki tembok barat dari luar kota. Pasukanku tidak bisa keluar tanpa dihujani panah.',
        'Kalahkan empat dari mereka. Setelah itu kita cari tahu dari mana bayangan-bayangan ini datang.',
      ],
      accepted: ['Panah mereka bisa ditahan dengan 5. Keluar lewat gerbang selatan, lalu belok ke barat menyusuri tembok.'],
      active: ['Tembok barat masih dihujani panah. Hati-hati, {nama}.'],
      ready: ['Tembok aman! Dan lihat ini: jejak bayangan tidak datang dari hutan. Semuanya merayap dari bawah tanah, dari arah istana, dari pintu tua yang tersegel. Empu Baja tahu soal pintu itu.'],
    },
  },
  {
    id: 'ksatria',
    title: 'Kunci Arunika Lama',
    giver: 'Empu Baja',
    after: 'tembok',
    goal: { kind: 'kill', of: ['ksatria'], count: 1, place: 'eastwall', name: 'Ksatria Bayang' },
    reward: { xp: 600, gold: 900, items: { hp: 4, mp: 4, inti: 2 } },
    steps: { available: 'Temui Empu Baja di dekat gerbang kota', active: 'Kalahkan Ksatria Bayang di bukit luar tembok timur', ready: 'Bawa kuncinya ke Empu Baja' },
    talk: {
      available: [
        'Pintu tersegel di balai istana itu jalan ke Arunika Lama. Kuncinya kutempa sendiri waktu masih muda, lalu kuberikan pada ksatria penjaga.',
        'Sekarang ksatria itu jadi bayangan, dan kuncinya ada di dadanya. Ia memimpin serbuan dari bukit di luar tembok timur. Kalahkan dia dan bawa kuncinya padaku.',
      ],
      accepted: ['Kapaknya besar, tapi lambat. Berguling dengan Q waktu kapaknya berkilat merah.'],
      active: ['Ksatria Bayang masih di bukit luar tembok timur. Kuncinya bersinar ungu, kau pasti melihatnya.'],
      ready: ['Kunciku! Biar kuasah sebentar… nah. Pintu di balai istana sekarang bisa terbuka. Temui Putri Kirana, ia ingin ikut bicara.'],
    },
  },
  {
    id: 'lama',
    title: 'Turun ke Arunika Lama',
    giver: 'Putri Kirana',
    after: 'ksatria',
    report: 'Roh Garuda',
    goal: { kind: 'deliver', to: 'Roh Garuda', count: 1 },
    reward: { xp: 300, gold: 400, items: { hp: 3, mp: 3 } },
    steps: { available: 'Temui Putri Kirana di istana', active: 'Masuk pintu tersegel di balai istana, temui Roh Garuda', ready: 'Bicara dengan Roh Garuda' },
    talk: {
      available: [
        '{nama}, pintu itu menuju kota leluhurku. Ibu pernah bercerita: di tengah Arunika Lama ada patung garuda yang menjaga cahaya kota.',
        'Kalau masih ada yang bisa menolong kita, pasti dia. Masuklah lewat pintu di sisi timur balai ini. Aku… aku menunggumu di sini.',
      ],
      accepted: ['Pintunya di dinding timur balai. Kembalilah dengan selamat, ya.'],
      active: ['Pintunya di dinding timur balai ini. Patung garuda ada di tengah kota tua.'],
      deliver: ['Cahaya… setelah tiga ratus tahun, ada yang datang. Aku Roh Garuda, penjaga Arunika Lama. Kalaraksa mengurungku di patung ini.'],
      ready: ['Kau dikirim Putri Kirana? Ia mirip sekali dengan ratu terakhir kota ini. Dengar, {nama}. Aku bisa memberimu sayap, tapi cahayaku terkunci.'],
    },
  },
  {
    id: 'garuda',
    title: 'Tiga Lentera Garuda',
    giver: 'Roh Garuda',
    after: 'lama',
    goal: { kind: 'kill', of: ['lentera'], count: 3, place: 'altar', anywhere: true, name: 'Lentera Garuda' },
    reward: { xp: 700, gold: 800, items: { bulu: 6 }, wings: 1 },
    scene: 'sayap',
    steps: { available: 'Bicara dengan Roh Garuda', active: 'Pecahkan segel tiga Lentera Garuda', ready: 'Kembali ke Roh Garuda di altar' },
    talk: {
      available: [
        'Kalaraksa menyegel cahayaku di tiga lentera: di timur, di barat, dan di utara kota. Bayangan menjaga semuanya.',
        'Hancurkan segel ungu di setiap lentera. Cahayaku akan pulang, dan sayap fajar akan jadi milikmu.',
      ],
      accepted: ['Segelnya keras. Tong dan peti di sekitarnya mudah meledak, manfaatkan itu.'],
      active: ['Aku merasakan cahayaku masih terkunci. Lentera ada di timur, barat, dan utara.'],
      ready: ['Ketiga cahayaku pulang! Berdirilah di depan altar, {nama}. Terimalah Sayap Fajar.'],
    },
  },
  {
    id: 'kalaraksa',
    title: 'Naga Kalaraksa',
    giver: 'Roh Garuda',
    after: 'garuda',
    report: 'Raja Baskara',
    goal: { kind: 'kill', of: ['kalaraksa'], count: 1, place: 'nest', anywhere: true, name: 'Naga Kalaraksa' },
    reward: { xp: 1500, gold: 3000, items: { hp: 5, mp: 5, inti: 4, bulu: 10 } },
    scene: 'fajar',
    steps: { available: 'Bicara dengan Roh Garuda', active: 'Terbang ke puncak dan kalahkan Naga Kalaraksa', ready: 'Kabari Raja Baskara di Istana Arunika' },
    talk: {
      available: [
        'Sarang Kalaraksa ada di pulau tertinggi, di atas istana tua. Tidak ada tangga ke sana. Hanya sayap.',
        'Dengan sayap terbuka, jurusmu berubah jadi sihir cahaya. Serang dia dari udara. Kalau ia murka, menjauhlah dari lingkaran ungu.',
      ],
      accepted: ['Tekan R untuk membuka sayap. Spasi untuk naik, Shift untuk turun. Terbanglah, {nama}!'],
      active: ['Kalaraksa menunggu di puncak. Pulau tertinggi, di utara.'],
      ready: ['Kalaraksa jatuh! Cahaya kembali ke Arunika! {nama}, seluruh kota berutang nyawa padamu. Ayo, semua orang ingin melihatmu!'],
    },
  },
];

export const SMALL_TALK = {
  'Kakek Tobi': ['Desa tenang lagi. Kalau mau latihan, tengkorak itu selalu bangkit. Tulang mereka memang keras kepala.'],
  'Komandan Kaila': ['Kalau mata pedang tengkorak berkilat merah, bertahan atau berguling. Setelah itu baru balas.'],
  'Pandai Besi': ['Bawa bijih, kristal, dan gold. Senjatamu bisa kutempa sampai +12. Makin tinggi, makin sering gagal, jadi jangan menangis di bengkelku.'],
  Pedagang: ['Tokoku belum buka. Simpan dulu koinmu, nanti kita berbisnis.'],
  Pengembara: ['Aku melihat cahaya ungu di utara tadi malam. Tanahnya bergerak sendiri…'],
  'Prajurit Gerbang': ['Kami tidak akan mundur selangkah pun! Bayangan itu tidak boleh masuk kota.', 'Terima kasih sudah membantu, {nama}. Pedangku sudah tumpul menebas bayangan.'],
  'Penjaga Arunika': ['Selamat datang kapan saja, {nama}. Gerbang ini tidak akan tertutup untukmu lagi.'],
  'Roh Garuda': ['Sayapmu bisa ditempa lebih indah. Bawa bulu fajar dan gold, lalu bicara denganku atau dengan Empu Baja.', 'Arunika Lama dulu kota paling terang di dunia. Mungkin suatu hari akan terang lagi.'],
  'Putri Kirana (ikut)': ['Aku di belakangmu, {nama}. Pelan sedikit, gaunku berat!'],
  'Putri Kirana (desa)': ['Desa ini hangat sekali. Kakek Tobi sudah menceritakan kisah sumurnya tiga kali.', 'Begitu gerbang Arunika terbuka, aku pulang. Enam sahabatmu adalah kuncinya, {nama}.'],
  // ---- Kota Arunika ----
  'Putri Kirana': ['{nama}! Istana ini terasa lebih hangat sejak kamu datang.', 'Dulu aku takut gelap. Sekarang aku cuma takut tangga istana. Tangganya banyak sekali.'],
  'Raja Baskara': ['Kau mengembalikan cahaya kota ini, {nama}. Pintu istanaku selalu terbuka untukmu.', 'Di luar tembok kota masih banyak cerita. Beristirahatlah dulu. Kami akan memanggilmu saat waktunya tiba.'],
  'Kapten Damar': ['Pasukan istana siap. Sang putri melarang kami memanggilmu "Penyelamat Agung". Katanya kamu pasti malu.'],
  'Bibi Rara': ['Selamat datang di Kedai Fajar! Supnya panas, kursinya empuk, gosipnya gratis.'],
  'Paman Gatot': ['Aku pernah melawan naga… hampir. Naganya keburu pergi. Pokoknya aku menang.'],
  'Pustakawan Wira': ['Ssst. Buku-buku ini tidur. Ada peta wilayah yang belum pernah dikunjungi siapa pun di rak paling atas.'],
  'Murid Laksmi': ['Aku membaca tentang enam sahabat Arunika. Ternyata naganya suka dipeluk!'],
  'Nyai Sekar': ['Kamarnya bersih, kasurnya empuk. Tidurlah sebentar, biar tenagamu pulih.'],
  'Empu Baja': ['Kudengar murid lamaku di Desa Awal menempa senjatamu. Lumayan. Sini, biar gurunya yang lanjutkan.'],
  'Mbok Ijah': ['Apel Arunika! Manisnya sampai ke hati. Tokonya baru buka minggu depan, tapi boleh dicium dulu.'],
  'Kakek Muna': ['Ikan di kanal ini pintar. Sudah tiga puluh tahun kami saling menatap.'],
  Tiko: ['Kak! Kakak yang mengalahkan Raja Tengkorak, kan? Boleh lihat pet-nya? Boleh? Boleh?'],
  Naya: ['Tiko curang waktu petak umpet. Ia sembunyi di balik air mancur, padahal basah semua.'],
  'Seniman Jaya': ['Air mancur itu buatanku. Enam burungnya melambangkan enam sahabat. Yang satu miring, anggap saja seni.'],
  'Penjaga Taman': ['Bunga-bunga ini mekar lagi sejak sang putri pulang.'],
};

// What the keepers of the portals say; see travel.js.
export const PORTAL_TALK = {
  hello: ['Portal ini menghubungkan tempat-tempat yang sudah kamu kenal. Mau ke mana, {nama}?'],
  closed: 'Yang ke Kota Arunika masih terkunci. Selesaikan dulu misi "Enam Sahabat Arunika".',
  lama: 'Ke Arunika Lama baru bisa setelah kamu menemui Roh Garuda di sana.',
  none: ['Portal ini masih tidur. Selamatkan Putri Kirana dulu, barulah jalannya terbuka.'],
};
