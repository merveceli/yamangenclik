import type { ArcadeGameTargetSlug } from "@/lib/games/arcade-pack-shared";

export type TeacherTemplateSlug =
  | "balon-patlat"
  | "kostebek-yakala"
  | "labirent-avcisi"
  | "ucak-yolculugu"
  | "hafiza-kartlari"
  | "bilgi-kartlari"
  | "flashcards"
  | "listen_find"
  | "word_hunt"
  | "word_search"
  | "quick_fill"
  | "matching"
  | "letter_order"
  | "quiz_marathon"
  | "word_test"
  | "bosluk-doldurma"
  | "true_false"
  | "ordering"
  | "grouping"
  | "crossword";

export type TemplateSaveTarget = "games" | "activities" | "flashcards";
export type TemplateContentMode =
  | "vocab"
  | "grammar_fill"
  | "true_false"
  | "ordering"
  | "grouping"
  | "crossword";

export interface PadletArcadeGameType {
  slug: TeacherTemplateSlug | "auto";
  label: string;
  shortLabel: string;
  description: string;
  accentColor: string;
  surfaceBg: string;
  contentMode: TemplateContentMode | "auto";
  apiGameSlug?: ArcadeGameTargetSlug;
  iconKey:
    | "auto"
    | "quiz"
    | "matching"
    | "word_search"
    | "memory"
    | "flashcard"
    | "fill_blank"
    | "true_false"
    | "ordering"
    | "grouping"
    | "crossword";
}

export const PADLET_ARCADE_GAME_TYPES: PadletArcadeGameType[] = [
  {
    slug: "auto",
    label: "Yapay Zekâ Seçsin",
    shortLabel: "AI Seçsin",
    description: "İçeriği analiz edip en uygun oyun türünü otomatik belirler.",
    accentColor: "#F26E35",
    surfaceBg: "#FFF1E6",
    contentMode: "auto",
    iconKey: "auto",
  },
  {
    slug: "quiz_marathon",
    label: "Çoktan Seçmeli Test",
    shortLabel: "Çoktan Seçmeli",
    description: "Hızlı 4 şıklı sorularla anında değerlendirme ve puanlama.",
    accentColor: "#C2410C",
    surfaceBg: "#FFEDD5",
    contentMode: "vocab",
    apiGameSlug: "quiz_marathon",
    iconKey: "quiz",
  },
  {
    slug: "matching",
    label: "Kelime Eşleştirme",
    shortLabel: "Eşleştirme",
    description: "İngilizce kelimelerle Türkçe anlamlarını birbirine bağla.",
    accentColor: "#B45309",
    surfaceBg: "#FEF3C7",
    contentMode: "vocab",
    apiGameSlug: "matching",
    iconKey: "matching",
  },
  {
    slug: "word_search",
    label: "Kelime Avı",
    shortLabel: "Kelime Avı",
    description: "Harf tablosuna gizlenmiş kelimeleri ipuçlarıyla bul.",
    accentColor: "#3F6212",
    surfaceBg: "#ECFCCB",
    contentMode: "vocab",
    apiGameSlug: "word_search",
    iconKey: "word_search",
  },
  {
    slug: "hafiza-kartlari",
    label: "Hafıza Kartları",
    shortLabel: "Hafıza Kartları",
    description: "Kapalı kartları çevirerek aynı çiftleri en az hamlede bul.",
    accentColor: "#15803D",
    surfaceBg: "#DCFCE7",
    contentMode: "vocab",
    apiGameSlug: "hafiza-kartlari",
    iconKey: "memory",
  },
  {
    slug: "bilgi-kartlari",
    label: "Bilgi Kartları",
    shortLabel: "Bilgi Kartları",
    description: "Çevirmeli kartlarla kelime, okunuş ve anlam tekrarı yap.",
    accentColor: "#4D7C0F",
    surfaceBg: "#F0F7E6",
    contentMode: "vocab",
    apiGameSlug: "bilgi-kartlari",
    iconKey: "flashcard",
  },
  {
    slug: "bosluk-doldurma",
    label: "Boşluk Doldurma",
    shortLabel: "Boşluk Doldurma",
    description: "Cümledeki boşluğa doğru kelime veya dil bilgisini yerleştir.",
    accentColor: "#D9480F",
    surfaceBg: "#FFE8DF",
    contentMode: "grammar_fill",
    apiGameSlug: "bosluk-doldurma",
    iconKey: "fill_blank",
  },
  {
    slug: "true_false",
    label: "Doğru / Yanlış",
    shortLabel: "Doğru / Yanlış",
    description: "Verilen İngilizce ifadelerin doğru mu yanlış mı olduğunu seç.",
    accentColor: "#0F766E",
    surfaceBg: "#E6F4F1",
    contentMode: "true_false",
    apiGameSlug: "true_false",
    iconKey: "true_false",
  },
  {
    slug: "ordering",
    label: "Sıralama Oyunu",
    shortLabel: "Sıralama",
    description: "Karışık kelimeleri veya olay adımlarını doğru sıraya diz.",
    accentColor: "#9A3412",
    surfaceBg: "#FCEBE3",
    contentMode: "ordering",
    apiGameSlug: "ordering",
    iconKey: "ordering",
  },
  {
    slug: "grouping",
    label: "Kelime Gruplandırma",
    shortLabel: "Gruplandırma",
    description: "Kelimeleri ait oldukları kategori başlıkları altına taşı.",
    accentColor: "#65A30D",
    surfaceBg: "#EFF7DF",
    contentMode: "grouping",
    apiGameSlug: "grouping",
    iconKey: "grouping",
  },
  {
    slug: "crossword",
    label: "Bulmaca",
    shortLabel: "Bulmaca",
    description: "Türkçe ipuçlarıyla çengel bulmaca karelerini tamamla.",
    accentColor: "#A16207",
    surfaceBg: "#FEF5DB",
    contentMode: "crossword",
    apiGameSlug: "crossword",
    iconKey: "crossword",
  },
];

export interface TeacherStudioTemplate {
  slug: TeacherTemplateSlug;
  shortName: string;
  label: string;
  categoryLabel: string;
  description: string;
  coverImage: string;
  accentColor: string;
  contentMode: TemplateContentMode;
  saveTarget: TemplateSaveTarget;
  apiGameSlug?: ArcadeGameTargetSlug;
  assignmentType?: string;
  questionType?: "mcq" | "listening" | "fill_blank" | "matching";
  howToPlay: [string, string, string];
  studioHref: (topic: string, classCode: "all" | "5A" | "5B", classId?: string) => string;
}

export const TEACHER_STUDIO_TEMPLATES: TeacherStudioTemplate[] = [
  {
    slug: "balon-patlat",
    shortName: "Balon Patlat",
    label: "Balon Patlat",
    categoryLabel: "Hızlı Oyun",
    description: "Yukarı süzülen balonlardan doğru İngilizce kelimeyi yakalayıp patlatma oyunu.",
    coverImage: "/images/create-a-premium-3d-game-cover-illustration-for-a.webp",
    accentColor: "#FF7139",
    contentMode: "vocab",
    saveTarget: "games",
    apiGameSlug: "balon-patlat",
    howToPlay: [
      "Ekranda hedef anlam veya kategori gösterilir.",
      "Doğru İngilizce kelimeyi taşıyan balona dokunarak patlatılır.",
      "Hatalı balonlardan kaçınılarak seri ve yüksek puan toplanır.",
    ],
    studioHref: (topic, cls) => buildGameHref(topic, cls),
  },
  {
    slug: "kostebek-yakala",
    shortName: "Köstebek Yakala",
    label: "Köstebek Yakala",
    categoryLabel: "Hızlı Oyun",
    description: "Deliklerden çıkan köstebekler arasından doğru kelimeleri hızlıca yakalama oyunu.",
    coverImage: "/images/games/cover-whack-mole.jpg",
    accentColor: "#15803D",
    contentMode: "vocab",
    saveTarget: "games",
    apiGameSlug: "kostebek-yakala",
    howToPlay: [
      "Üstte gösterilen hedef konuya dikkat edilir.",
      "Çıkan tabelalardaki doğru kelimelere hızla dokunulur.",
      "Çeldirici kelimelere basmadan süre bitene kadar puan artırılır.",
    ],
    studioHref: (topic, cls) => buildGameHref(topic, cls),
  },
  {
    slug: "hafiza-kartlari",
    shortName: "Hafıza Kartları",
    label: "Hafıza Kartları",
    categoryLabel: "Eşleştirme",
    description: "Kapalı kartları çevirerek İngilizce kelimeleri Türkçe anlamlarıyla eşleştirme oyunu.",
    coverImage: "/images/create-a-premium-3d-game-cover-illustration-for-a (1).webp",
    accentColor: "#6D28D9",
    contentMode: "vocab",
    saveTarget: "games",
    apiGameSlug: "hafiza-kartlari",
    howToPlay: [
      "Kapalı kartlardan iki tanesi sırayla açılır.",
      "İngilizce kelime ile Türkçe karşılığı eşleştirilir.",
      "Tüm çiftler en az hamlede bulunarak tamamlanır.",
    ],
    studioHref: (topic, cls) => buildGameHref(topic, cls),
  },
  {
    slug: "matching",
    shortName: "Eşleştirme",
    label: "Eşleştirme",
    categoryLabel: "Eşleştirme",
    description: "İngilizce kelimeler ile Türkçe anlamlarını iki sütunda hızla bağlama oyunu.",
    coverImage: "/images/games/cover-matching.jpg",
    accentColor: "#1D4ED8",
    contentMode: "vocab",
    saveTarget: "games",
    apiGameSlug: "matching",
    howToPlay: [
      "Sol sütundan bir İngilizce kelime seçilir ve okunuşu dinlenir.",
      "Sağ sütundaki doğru Türkçe karşılık işaretlenir.",
      "Hızlı ve hatasız eşleştirmeler yüksek puan kazandırır.",
    ],
    studioHref: (topic, cls) => buildGameHref(topic, cls),
  },
  {
    slug: "quiz_marathon",
    shortName: "Quiz Maratonu",
    label: "Quiz Maratonu",
    categoryLabel: "Yarışma",
    description: "Çoktan seçmeli hızlı bilgi yarışması ile sınıf liderlik tablosu oluşturur.",
    coverImage: "/images/discovery-achievements.webp",
    accentColor: "#7C3AED",
    contentMode: "vocab",
    saveTarget: "games",
    apiGameSlug: "quiz_marathon",
    howToPlay: [
      "Kelime soruları art arda çoktan seçmeli olarak gelir.",
      "Doğru Türkçe anlamı seçerek seri korunur.",
      "Oyun sonunda sınıf sıralaması ve doğruluk özeti gösterilir.",
    ],
    studioHref: (topic, cls) => buildGameHref(topic, cls),
  },
  {
    slug: "bosluk-doldurma",
    shortName: "Boşluk Doldurma",
    label: "Grammar Boşluk Doldurma",
    categoryLabel: "Dil Bilgisi",
    description: "Cümledeki boşluğa uygun dil bilgisi yapısını veya kelimeyi seçme oyunu.",
    coverImage: "/images/unit-health-body-thumb.webp",
    accentColor: "#C2410C",
    contentMode: "grammar_fill",
    saveTarget: "games",
    apiGameSlug: "bosluk-doldurma",
    howToPlay: [
      "Verilen İngilizce cümledeki boşluk dikkatlice okunur.",
      "Seçeneklerden doğru dil bilgisi veya kelime seçilir.",
      "Yanlış yanıtlarda kısa Türkçe açıklama gösterilir.",
    ],
    studioHref: (topic, cls) => buildGameHref(topic, cls),
  },
  {
    slug: "labirent-avcisi",
    shortName: "Labirent Avcısı",
    label: "Labirent Avcısı",
    categoryLabel: "Macera",
    description: "Labirentte engellerden kaçarak doğru kelimeyi toplama oyunu.",
    coverImage: "/images/create-a-premium-3d-game-cover-illustration-for-an.webp",
    accentColor: "#0F766E",
    contentMode: "vocab",
    saveTarget: "games",
    apiGameSlug: "labirent-avcisi",
    howToPlay: [
      "Ok tuşları veya dokunmatik yönlerle labirentte ilerlenir.",
      "Bekçilere yakalanmadan doğru kelimenin noktasına ulaşılır.",
      "Her doğru kelime yeni turu ve bonus puanları açar.",
    ],
    studioHref: (topic, cls) => buildGameHref(topic, cls),
  },
  {
    slug: "ucak-yolculugu",
    shortName: "Uçak Yolculuğu",
    label: "Uçak Yolculuğu",
    categoryLabel: "Hızlı Oyun",
    description: "Uçağı yönlendirerek doğru kelimenin yazılı olduğu buluttan geçme oyunu.",
    coverImage: "/images/create-a-premium-3d-game-cover-illustration-for-an (1).webp",
    accentColor: "#0369A1",
    contentMode: "vocab",
    saveTarget: "games",
    apiGameSlug: "ucak-yolculugu",
    howToPlay: [
      "Yukarı/aşağı kontrolleriyle uçak bulutlara hizalanır.",
      "Sorulan kelimenin doğru karşılığını taşıyan buluttan geçilir.",
      "Yanlış bulutlardan kaçınılarak canlar korunur.",
    ],
    studioHref: (topic, cls) => buildGameHref(topic, cls),
  },
  {
    slug: "flashcards",
    shortName: "Bilgi Kartları",
    label: "Flash Kart Destesi",
    categoryLabel: "Tekrar",
    description: "Ön yüzde İngilizce kelime, arka yüzde anlam ve örnek cümle olan dijital kart destesi.",
    coverImage: "/images/games/cover-flashcards.jpg",
    accentColor: "#4D7C0F",
    contentMode: "vocab",
    saveTarget: "flashcards",
    howToPlay: [
      "Ön yüzdeki İngilizce kelime okunur ve sesli dinlenir.",
      "Kart çevrilerek Türkçe anlam ve örnek cümle görülür.",
      "Öğrenilen ve tekrar edilecek kartlar ayrıştırılır.",
    ],
    studioHref: (topic) => {
      const qs = new URLSearchParams({ mode: "new" });
      if (topic) qs.set("topic", topic);
      return `/ogretmen/flash-kartlar?${qs.toString()}`;
    },
  },
  {
    slug: "listen_find",
    shortName: "Dinle ve Bul",
    label: "Dinle ve Bul",
    categoryLabel: "Dinleme",
    description: "Sesli okunan İngilizce kelimeyi veya ifadeyi dinleyip doğru seçeneği bulma ödevi.",
    coverImage: "/images/games/cover-listen-find.jpg",
    accentColor: "#B45309",
    contentMode: "vocab",
    saveTarget: "activities",
    questionType: "listening",
    howToPlay: [
      "İngilizce kelime veya cümle sesli olarak dinlenir.",
      "Gerekirse tekrar dinleme butonu kullanılır.",
      "Dört seçenekten doğru karşılık işaretlenir.",
    ],
    studioHref: (topic, _cls, classId) => buildActivityHref(topic, classId),
  },
  {
    slug: "word_hunt",
    shortName: "Kelime Avı",
    label: "Kelime Avı",
    categoryLabel: "Bulmaca",
    description: "Verilen kelimelerle sınıfa atanabilen kelime alıştırması ve bulmaca çalışması.",
    coverImage: "/images/games/cover-word-hunt.jpg",
    accentColor: "#3F6212",
    contentMode: "vocab",
    saveTarget: "activities",
    assignmentType: "Kelime ezberleme",
    questionType: "mcq",
    howToPlay: [
      "İpucu veya Türkçe karşılık dikkatlice okunur.",
      "Hedef İngilizce kelime liste içinde aranıp bulunur.",
      "Tüm kelimeler tamamlanarak çalışma kaydedilir.",
    ],
    studioHref: (topic, _cls, classId) => buildActivityHref(topic, classId),
  },
  {
    slug: "quick_fill",
    shortName: "Hızlı Tamamlama",
    label: "Hızlı Tamamlama",
    categoryLabel: "Yazma",
    description: "Türkçesi verilen kelimenin İngilizcesini yazarak tamamlama alıştırması.",
    coverImage: "/images/games/cover-quick-fill.jpg",
    accentColor: "#9A3412",
    contentMode: "vocab",
    saveTarget: "activities",
    assignmentType: "Boşluk doldurma",
    questionType: "fill_blank",
    howToPlay: [
      "Ekranda Türkçe anlam veya ipucu cümlesi verilir.",
      "Uygun İngilizce kelime yazım hatasız girilir.",
      "Anlık doğru/yanlış geri bildirimi ile pekiştirilir.",
    ],
    studioHref: (topic, _cls, classId) => buildActivityHref(topic, classId),
  },
  {
    slug: "letter_order",
    shortName: "Harfleri Sırala",
    label: "Harfleri Sırala",
    categoryLabel: "Yazma",
    description: "Karışık harfleri doğru sıraya dizerek kelime yazımını pekiştirme etkinliği.",
    coverImage: "/images/games/11-unscramble-letters.png",
    accentColor: "#4338CA",
    contentMode: "vocab",
    saveTarget: "activities",
    assignmentType: "İngilizce-Türkçe çeviri",
    questionType: "fill_blank",
    howToPlay: [
      "Verilen ipucuna göre karışık harfler incelenir.",
      "Harfler doğru sırayla dizilerek İngilizce kelime kurulur.",
      "Doğru yazım sonrası bir sonraki kelimeye geçilir.",
    ],
    studioHref: (topic, _cls, classId) => buildActivityHref(topic, classId),
  },
  {
    slug: "word_test",
    shortName: "Kelime Testi",
    label: "Kelime Testi / Ödev",
    categoryLabel: "Ödev / Sınav",
    description: "Sınıflara teslim tarihli, çoktan seçmeli klasik kelime testi veya ödev atama.",
    coverImage: "/images/hero-learning-3d.webp",
    accentColor: "#1E40AF",
    contentMode: "vocab",
    saveTarget: "activities",
    assignmentType: "Çoktan seçmeli test",
    questionType: "mcq",
    howToPlay: [
      "Öğrenciler çoktan seçmeli kelime sorularını yanıtlar.",
      "Sonuçlar otomatik puanlanıp sınıf raporlarına işlenir.",
      "Yanlış yapılan kelimeler öğretmen panelinde izlenir.",
    ],
    studioHref: (topic, _cls, classId) => buildActivityHref(topic, classId),
  },
];

function buildGameHref(topic: string, classCode: "all" | "5A" | "5B"): string {
  const qs = new URLSearchParams();
  if (topic) qs.set("topic", topic);
  if (classCode === "5A" || classCode === "5B") qs.set("class", classCode);
  const query = qs.toString();
  return query ? `/ogretmen/oyunlar?${query}` : "/ogretmen/oyunlar";
}

function buildActivityHref(topic: string, classId?: string): string {
  const qs = new URLSearchParams();
  if (topic) qs.set("topic", topic);
  if (classId) qs.set("classId", classId);
  const query = qs.toString();
  return query ? `/ogretmen/etkinlikler?${query}` : "/ogretmen/etkinlikler";
}

export function getTeacherTemplateBySlug(
  slug?: string | null
): TeacherStudioTemplate | null {
  if (!slug) return null;
  return TEACHER_STUDIO_TEMPLATES.find((t) => t.slug === slug) ?? null;
}

export const ALL_TEMPLATE_SLUGS = new Set<TeacherTemplateSlug>(
  TEACHER_STUDIO_TEMPLATES.map((t) => t.slug)
);
