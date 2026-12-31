export type GameCategory = "hizli" | "dusun" | "yaz" | "dinle";
export type DifficultyLevel = "kolay" | "orta" | "zor";

export interface CategoryMeta {
  id: GameCategory;
  label: string;
  color: string;
  textOnColor: string;
}

export const CATEGORIES: Record<GameCategory, CategoryMeta> = {
  hizli: {
    id: "hizli",
    label: "Hızlı",
    color: "#FF7139",
    textOnColor: "#202020",
  },
  dusun: {
    id: "dusun",
    label: "Düşün",
    color: "#C5EF54",
    textOnColor: "#202020",
  },
  yaz: {
    id: "yaz",
    label: "Yaz",
    color: "#202020",
    textOnColor: "#F6F3EA",
  },
  dinle: {
    id: "dinle",
    label: "Dinle",
    color: "#F6F3EA",
    textOnColor: "#202020",
  },
};

export interface GameItem {
  slug: string;
  title: string;
  desc: string;
  category: GameCategory;
  image?: string;
  svgKey?: "listen_find" | "quick_fill" | "matching" | "quiz_marathon" | "word_test" | "short_answer" | "pull_block" | "kart_race" | "boss_battle";
  difficulty: 1 | 2 | 3;
  avgMinutes: string;
  rewardRange: string;
  maxStars: number;
  isNew?: boolean;
  isPopular?: boolean;
  featured?: boolean;
  unlockLevel?: number;
  groupId?: "kartlar";
  classRecord?: { score: number; studentName: string };
  howToPlay: [string, string, string];
  defaultStats: {
    highScore: number;
    playCount: number;
    lastPlayedLabel: string | null;
    lastPlayedTs: number;
  };
}

export const GAMES_CATALOG: GameItem[] = [
  {
    slug: "balon-patlat",
    title: "Balon Patlat",
    desc: "Yukarı süzülen balonlardan doğru İngilizce kelimeyi yakala ve patlat.",
    category: "hizli",
    image: "/images/create-a-premium-3d-game-cover-illustration-for-a.webp",
    difficulty: 1,
    avgMinutes: "~2 dk",
    rewardRange: "15 - 40 yıldız",
    maxStars: 40,
    isPopular: true,
    featured: true,
    howToPlay: [
      "Ekranda beliren Türkçe anlamı veya ipucunu oku.",
      "Doğru İngilizce kelimeyi taşıyan balona dokunarak patlat.",
      "Seri yakalayarak kombo çarpanını artır ve rekor kır.",
    ],
    defaultStats: {
      highScore: 1240,
      playCount: 14,
      lastPlayedLabel: "2 saat önce",
      lastPlayedTs: Date.now() - 2 * 3600 * 1000,
    },
  },
  {
    slug: "kostebek-yakala",
    title: "Köstebek Yakala",
    desc: "Hedef kategoriye ait kelimeleri taşıyan sevimli köstebeklere dokun.",
    category: "hizli",
    image: "/images/games/cover-whack-mole.jpg",
    difficulty: 2,
    avgMinutes: "~3 dk",
    rewardRange: "15 - 35 yıldız",
    maxStars: 35,
    howToPlay: [
      "Üstte gösterilen hedef kelime kategorisine dikkat et.",
      "Deliklerden çıkan köstebeklerin tabelalarındaki kelimeleri oku.",
      "Sadece doğru kategoriye ait olanlara hızlıca dokun.",
    ],
    defaultStats: {
      highScore: 890,
      playCount: 8,
      lastPlayedLabel: "Dün",
      lastPlayedTs: Date.now() - 26 * 3600 * 1000,
    },
  },
  {
    slug: "labirent-avcisi",
    title: "Labirent Avcısı",
    desc: "Gece bahçesi labirentinde bekçilerden kaçıp doğru kelimeyi topla.",
    category: "dusun",
    image: "/images/create-a-premium-3d-game-cover-illustration-for-an.webp",
    difficulty: 3,
    avgMinutes: "~4 dk",
    rewardRange: "20 - 45 yıldız",
    maxStars: 45,
    isNew: true,
    featured: true,
    classRecord: { score: 1620, studentName: "Zeynep" },
    howToPlay: [
      "Ok tuşları veya dokunmatik yönlerle labirentte ilerle.",
      "Devriye gezen hayalet bekçilere yakalanmadan yolunu planla.",
      "Hedef kelimenin mücevherini toplayarak bölümü tamamla.",
    ],
    defaultStats: {
      highScore: 1450,
      playCount: 6,
      lastPlayedLabel: "3 gün önce",
      lastPlayedTs: Date.now() - 72 * 3600 * 1000,
    },
  },
  {
    slug: "ucak-yolculugu",
    title: "Uçak Yolculuğu",
    desc: "Uçağını yönlendir ve doğru İngilizce kelimenin bulunduğu buluttan geç.",
    category: "hizli",
    image: "/images/create-a-premium-3d-game-cover-illustration-for-an (1).webp",
    difficulty: 2,
    avgMinutes: "~3 dk",
    rewardRange: "15 - 35 yıldız",
    maxStars: 35,
    howToPlay: [
      "Uçağını yukarı veya aşağı yönlendirerek bulutlara hizalan.",
      "Sorulan kelimenin doğru karşılığını taşıyan buluttan geç.",
      "Yanlış bulutlardan kaçınarak yakıtını ve canlarını koru.",
    ],
    defaultStats: {
      highScore: 0,
      playCount: 0,
      lastPlayedLabel: null,
      lastPlayedTs: 0,
    },
  },
  {
    slug: "hafiza-kartlari",
    title: "Hafıza Kartları",
    desc: "Kapalı kartları çevirerek İngilizce kelimeleri anlamlarıyla eşleştir.",
    category: "dusun",
    image: "/images/create-a-premium-3d-game-cover-illustration-for-a (1).webp",
    difficulty: 1,
    avgMinutes: "~3 dk",
    rewardRange: "10 - 30 yıldız",
    maxStars: 30,
    groupId: "kartlar",
    howToPlay: [
      "Kapalı mor kartlardan ikisini sırayla çevir.",
      "İngilizce kelime ile Türkçe anlamını aynı anda bulmaya çalış.",
      "Tüm çiftleri en az hamlede eşleştirerek ekstra yıldız kazan.",
    ],
    defaultStats: {
      highScore: 760,
      playCount: 11,
      lastPlayedLabel: "5 saat önce",
      lastPlayedTs: Date.now() - 5 * 3600 * 1000,
    },
  },
  {
    slug: "kacis-odasi",
    title: "Kaçış Odası",
    desc: "3 odadaki kilitli ipucu kartlarını çöz, 6 haneli şifreyi tamamlayıp çıkış kapısını aç.",
    category: "dusun",
    image: "/images/games/cover-kacis-odasi.jpg",
    difficulty: 2,
    avgMinutes: "~4 dk",
    rewardRange: "20 - 50 yıldız",
    maxStars: 50,
    isNew: true,
    featured: true,
    howToPlay: [
      "Odadaki 6 kilitli ipucu kartına dokunup bağlam sorusunu aç.",
      "İstersen ipucu kullanarak doğru İngilizce kelimeyi seç ve rakamı kazan.",
      "6 haneli şifreyi tamamla, 3 odanın kapısını aç ve ödülünü kap.",
    ],
    defaultStats: {
      highScore: 0,
      playCount: 0,
      lastPlayedLabel: null,
      lastPlayedTs: 0,
    },
  },
  {
    slug: "kisa-cevap",
    title: "Kısa Cevap",
    desc: "Görsele ve Türkçe anlama bakarak İngilizce kelimeyi yaz, ipucuyla kendini sına.",
    category: "yaz",
    image: "/images/games/cover-kisa-cevap.jpg",
    svgKey: "short_answer",
    difficulty: 2,
    avgMinutes: "~3 dk",
    rewardRange: "15 - 40 yıldız",
    maxStars: 40,
    isNew: true,
    featured: true,
    howToPlay: [
      "Karttaki görseli ve Türkçe anlamı okuyup İngilizce karşılığını hatırla.",
      "Metin kutusuna cevabını yaz ve Enter'a bas veya Kontrol Et butonuna dokun.",
      "Takılırsan Yardım / İpucu ile ilk harfi ve harf sayısını aç; 10 soruyu tamamla.",
    ],
    defaultStats: {
      highScore: 0,
      playCount: 0,
      lastPlayedLabel: null,
      lastPlayedTs: 0,
    },
  },
  {
    slug: "blok-cek",
    title: "Blok Çek",
    desc: "Jenga kulesindeki 3 yazılıştan doğru olan bloğu çek, dengeyi koru ve tepeye ekle.",
    category: "yaz",
    image: "/images/games/cover-blok-cek.jpg",
    svgKey: "pull_block",
    difficulty: 3,
    avgMinutes: "~3 dk",
    rewardRange: "20 - 45 yıldız",
    maxStars: 45,
    isNew: true,
    featured: true,
    howToPlay: [
      "Üstteki krem kartta verilen Türkçe anlam veya ipucunu dikkatlice oku.",
      "Kulede parlayan 3 ahşap bloktan doğru İngilizce yazılışı olanı çek.",
      "Doğru blok tepeye eklenir (+10 puan); 3 yanlış çekişte kule devrilir!",
    ],
    defaultStats: {
      highScore: 0,
      playCount: 0,
      lastPlayedLabel: null,
      lastPlayedTs: 0,
    },
  },
  {
    slug: "kart-yarisi",
    title: "Kart Yarışı",
    desc: "3 şeritli pistte doğru cevaba sür, Turbo bas ve rakipleri sollayıp 3 turu tamamla.",
    category: "hizli",
    image: "/images/games/cover-kart-yarisi.jpg",
    svgKey: "kart_race",
    difficulty: 2,
    avgMinutes: "~3 dk",
    rewardRange: "20 - 50 yıldız",
    maxStars: 50,
    isNew: true,
    featured: true,
    howToPlay: [
      "Üstteki soruyu oku; A, B veya C şeridindeki doğru cevaba sür.",
      "Ok tuşları, A/D veya dokunmatik yön butonlarıyla (ya da tabelaya dokunarak) şerit değiştir.",
      "Doğru cevaplar Turbo enerjisini doldurur! Dolunca Space veya Turbo ile rakipleri solla.",
    ],
    defaultStats: {
      highScore: 0,
      playCount: 0,
      lastPlayedLabel: null,
      lastPlayedTs: 0,
    },
  },
  {
    slug: "patron-savasi",
    title: "Patron Savaşı",
    desc: "Grammar Goblin canavarına karşı şövalyenle savaş, doğru cevaplarla kılıç savur ve zaferi kazan.",
    category: "dusun",
    image: "/images/games/cover-patron-savasi.jpg",
    svgKey: "boss_battle",
    difficulty: 3,
    avgMinutes: "~4 dk",
    rewardRange: "25 - 60 yıldız",
    maxStars: 60,
    isNew: true,
    featured: true,
    howToPlay: [
      "Grammar Goblin canavarının 10 canı, senin ise 4 kalbin var.",
      "İngilizce sorularını doğru yanıtlayıp kılıç saldırısıyla canavara hasar ver.",
      "10 canı sıfırlayıp zafer kazan; kalan her kalp için +50 bonus puan al!",
    ],
    defaultStats: {
      highScore: 0,
      playCount: 0,
      lastPlayedLabel: null,
      lastPlayedTs: 0,
    },
  },
  {
    slug: "flashcards",
    title: "Bilgi Kartları",
    desc: "Kartları çevir, cümle kalıplarını ve telaffuzları hızlıca tekrar et.",
    category: "dusun",
    image: "/images/games/cover-flashcards.jpg",
    difficulty: 1,
    avgMinutes: "~2 dk",
    rewardRange: "10 - 25 yıldız",
    maxStars: 25,
    groupId: "kartlar",
    howToPlay: [
      "Ön yüzdeki İngilizce kelimeyi veya kalıbı incele.",
      "Kartı çevirerek anlamını ve örnek kullanımını gör.",
      "Bildiğin ve tekrar etmek istediğin kartları işaretleyerek ilerle.",
    ],
    defaultStats: {
      highScore: 540,
      playCount: 5,
      lastPlayedLabel: "4 gün önce",
      lastPlayedTs: Date.now() - 96 * 3600 * 1000,
    },
  },
  {
    slug: "listen_find",
    title: "Dinle ve Bul",
    desc: "Okul ve günlük yaşam cümlesini dinle, duyduğun kelimeyi seç.",
    category: "dinle",
    image: "/images/games/cover-listen-find.jpg",
    svgKey: "listen_find",
    difficulty: 2,
    avgMinutes: "~3 dk",
    rewardRange: "15 - 40 yıldız",
    maxStars: 40,
    isPopular: true,
    howToPlay: [
      "Sesli okunan İngilizce cümleyi dikkatlice dinle.",
      "Gerekirse tekrar dinle butonunu kullanarak telaffuzu yakala.",
      "Dört seçenek arasından duyduğun doğru kelimeyi işaretle.",
    ],
    defaultStats: {
      highScore: 980,
      playCount: 9,
      lastPlayedLabel: "Dün",
      lastPlayedTs: Date.now() - 30 * 3600 * 1000,
    },
  },
  {
    slug: "word_hunt",
    title: "Kelime Avı",
    desc: "İngilizce ipucunu oku ve kelimeyi harf tablosunda bul.",
    category: "yaz",
    image: "/images/games/cover-word-hunt.jpg",
    difficulty: 2,
    avgMinutes: "~4 dk",
    rewardRange: "20 - 40 yıldız",
    maxStars: 40,
    howToPlay: [
      "Sağdaki veya üstteki İngilizce ipucunu dikkatlice oku.",
      "Harf tablosunda gizlenmiş kelimeyi yatay veya dikey olarak tara.",
      "Doğru harfleri sırayla seçerek kelimeyi işaretle.",
    ],
    defaultStats: {
      highScore: 0,
      playCount: 0,
      lastPlayedLabel: null,
      lastPlayedTs: 0,
    },
  },
  {
    slug: "quick_fill",
    title: "Hızlı Tamamlama",
    desc: "Cümledeki boşluğu anlamına uygun İngilizce kelimeyle tamamla.",
    category: "yaz",
    image: "/images/games/cover-quick-fill.jpg",
    svgKey: "quick_fill",
    difficulty: 2,
    avgMinutes: "~3 dk",
    rewardRange: "15 - 35 yıldız",
    maxStars: 35,
    howToPlay: [
      "Cümle şeridindeki boşluğu ve bağlamı oku.",
      "Aşağıdaki seçeneklerden cümleye en uygun kelimeyi seç.",
      "Süre dolmadan art arda doğru cevaplarla seri oluştur.",
    ],
    defaultStats: {
      highScore: 620,
      playCount: 4,
      lastPlayedLabel: "1 hafta önce",
      lastPlayedTs: Date.now() - 168 * 3600 * 1000,
    },
  },
  {
    slug: "matching",
    title: "Eşleştirme",
    desc: "İngilizce açıklamaları doğru İngilizce kelimelerle eşleştir.",
    category: "dusun",
    image: "/images/games/cover-matching.jpg",
    svgKey: "matching",
    difficulty: 2,
    avgMinutes: "~3 dk",
    rewardRange: "15 - 35 yıldız",
    maxStars: 35,
    howToPlay: [
      "Sol sütundaki İngilizce açıklamayı veya ipucunu oku.",
      "Sağ sütundan ona karşılık gelen kelimeyi seç.",
      "Tüm çiftleri hatasız birleştirerek tam puan al.",
    ],
    defaultStats: {
      highScore: 0,
      playCount: 0,
      lastPlayedLabel: null,
      lastPlayedTs: 0,
    },
  },
  {
    slug: "letter_order",
    title: "Harfleri Sırala",
    desc: "Karışık harfleri dinleyerek doğru sırayla kelimeyi oluştur.",
    category: "yaz",
    image: "/images/games/11-unscramble-letters.png",
    difficulty: 3,
    avgMinutes: "~4 dk",
    rewardRange: "20 - 45 yıldız",
    maxStars: 45,
    isNew: true,
    howToPlay: [
      "Karışık verilen harf taşlarını ve sesli ipucunu incele.",
      "Harflere doğru sırayla dokunarak kelimeyi kur.",
      "İpucu kullanmadan tamamladığın her kelime ekstra yıldız kazandırır.",
    ],
    defaultStats: {
      highScore: 0,
      playCount: 0,
      lastPlayedLabel: null,
      lastPlayedTs: 0,
    },
  },
  {
    slug: "quiz_marathon",
    title: "Quiz Maratonu",
    desc: "Müfredat temalarından cümleleri doğru kelimeyle tamamla.",
    category: "hizli",
    image: "/images/discovery-achievements.webp",
    svgKey: "quiz_marathon",
    difficulty: 3,
    avgMinutes: "~5 dk",
    rewardRange: "25 - 50 yıldız",
    maxStars: 50,
    unlockLevel: 8,
    howToPlay: [
      "Farklı ünitelerden gelen soruları art arda yanıtla.",
      "Her kontrol noktasında seri bonusunu koru.",
      "Bitiş çizgisine ulaşarak maraton kupasını kazan.",
    ],
    defaultStats: {
      highScore: 0,
      playCount: 0,
      lastPlayedLabel: null,
      lastPlayedTs: 0,
    },
  },
  {
    slug: "word_test",
    title: "Kelime Testleri",
    desc: "Öğretmeninin atadığı ödev ve sınavlara katıl.",
    category: "dinle",
    image: "/images/hero-learning-3d.webp",
    svgKey: "word_test",
    difficulty: 2,
    avgMinutes: "~5 dk",
    rewardRange: "20 - 40 yıldız",
    maxStars: 40,
    howToPlay: [
      "Öğretmeninin sınıfına atadığı güncel testi seç.",
      "Süreli veya süresiz modda soruları dikkatlice yanıtla.",
      "Test sonunda sonuçlarını ve kazandığın yıldızları gör.",
    ],
    defaultStats: {
      highScore: 0,
      playCount: 0,
      lastPlayedLabel: null,
      lastPlayedTs: 0,
    },
  },
];
