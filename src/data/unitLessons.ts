import type { Word } from "@/games/types";

export interface UnitVocabItem {
  id: string;
  en: string;
  tr: string;
  topic: string;
  phonetic?: string;
  example?: string;
  exampleTr?: string;
}

export interface GrammarTableData {
  headers: string[];
  rows: string[][];
}

export interface GrammarExample {
  en: string;
  tr: string;
}

export interface GrammarTopic {
  id: string;
  title: string;
  titleTr: string;
  summary: string;
  formula?: string;
  table?: GrammarTableData;
  examples: GrammarExample[];
  tip?: string;
}

export interface UnitQuizQuestion {
  id: string;
  question: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

export interface UnitLesson {
  number: 1 | 2 | 3 | 4 | 5;
  slug:
    | "school-life"
    | "classroom-life"
    | "personal-life"
    | "family-life"
    | "neighbourhood-life";
  titleEn: string;
  titleTr: string;
  description: string;
  accentColor: string;
  softBg: string;
  vocabTopics: string[];
  grammarTopicLabels: string[];
  grammar: GrammarTopic[];
  vocabulary: UnitVocabItem[];
  quiz: UnitQuizQuestion[];
}

export const UNIT_LESSONS: UnitLesson[] = [
  // ──────────────────────────────────────────────────────────────────────────
  // UNIT 1: SCHOOL LIFE
  // ──────────────────────────────────────────────────────────────────────────
  {
    number: 1,
    slug: "school-life",
    titleEn: "School Life",
    titleTr: "Okul Yaşamı",
    description:
      "Ülkeler ve milletler, sıfatlar, okul kuralları, dersler, kulüpler ve temel fiil kalıpları.",
    accentColor: "#F26E35",
    softBg: "#FFF1EA",
    vocabTopics: [
      "Countries & Nationalities",
      "Adjectives",
      "School Rules",
      "Subjects",
      "School Clubs",
    ],
    grammarTopicLabels: [
      "The Verb 'to be'",
      "like / love / don't like / hate + V-ing",
      "Question Words",
    ],
    grammar: [
      {
        id: "u1-to-be",
        title: "The Verb 'to be' (am / is / are)",
        titleTr: "Olmak Fiili (am / is / are)",
        summary:
          "Kendimizi tanıtırken, nereli olduğumuzu, yaşımızı, mesleğimizi veya özelliklerimizi anlatırken 'am, is, are' kullanırız. Soru sorarken başa gelir, olumsuzda 'not' eklenir.",
        formula: "Özne + am / is / are + İsim / Sıfat",
        table: {
          headers: ["Özne", "Olumlu", "Olumsuz", "Soru"],
          rows: [
            ["I", "I am (I'm)", "I am not", "Am I ...?"],
            ["You / We / They", "are ('re)", "aren't", "Are you / they ...?"],
            ["He / She / It", "is ('s)", "isn't", "Is he / she / it ...?"],
          ],
        },
        examples: [
          {
            en: "I am from Türkiye. I am Turkish.",
            tr: "Ben Türkiyeliyim. Ben Türküm.",
          },
          {
            en: "She is a hardworking student.",
            tr: "O çalışkan bir öğrencidir.",
          },
          {
            en: "Are they in the science club?",
            tr: "Onlar fen kulübünde mi?",
          },
          {
            en: "We are not late for school.",
            tr: "Okula geç kalmadık.",
          },
        ],
        tip: "Ülke (Türkiye, Spain, Japan) ile milleti (Turkish, Spanish, Japanese) karıştırma: 'from' + ülke, 'to be' + millet!",
      },
      {
        id: "u1-likes",
        title: "like / love / don't like / hate + V-ing",
        titleTr: "Sevdiğimiz ve Sevmediğimiz Şeyler",
        summary:
          "Bir etkinliği yapmayı sevip sevmediğimizi anlatırken bu fiillerden sonra gelen fiile '-ing' eki ekleriz. He / She / It öznelerinde fiil '-s' takısı alır.",
        formula: "Özne + like(s) / love(s) / don't(doesn't) like / hate(s) + Fiil-ing",
        table: {
          headers: ["Anlam", "I / You / We / They", "He / She / It"],
          rows: [
            ["Çok sevmek", "love + V-ing", "loves + V-ing"],
            ["Sevmek", "like + V-ing", "likes + V-ing"],
            ["Sevmemek", "don't like + V-ing", "doesn't like + V-ing"],
            ["Nefret etmek", "hate + V-ing", "hates + V-ing"],
          ],
        },
        examples: [
          {
            en: "I love playing chess in the school club.",
            tr: "Okul kulübünde satranç oynamayı çok severim.",
          },
          {
            en: "My brother hates doing homework at night.",
            tr: "Erkek kardeşim gece ödev yapmaktan nefret eder.",
          },
          {
            en: "She doesn't like singing in front of the class.",
            tr: "O sınıfın önünde şarkı söylemeyi sevmez.",
          },
          {
            en: "Do you like studying English?",
            tr: "İngilizce çalışmayı sever misin?",
          },
        ],
        tip: "He / She / It ile 'doesn't like' kullandıktan sonra 'likes' deme! '-s' takısı 'doesn't' içine taşınır.",
      },
      {
        id: "u1-wh-questions",
        title: "Question Words (WH- Questions)",
        titleTr: "Soru Kelimeleri",
        summary:
          "Bilgi almak istediğimizde cümlenin başına soru kelimesi getiririz. 'Yes / No' ile değil, doğrudan istenen bilgiyle cevap verilir.",
        formula: "Soru Kelimesi + am/is/are (veya do/does) + Özne ...?",
        table: {
          headers: ["Kelime", "Türkçe", "Neyi Sorar?"],
          rows: [
            ["Who", "Kim", "Kişi"],
            ["What", "Ne", "Nesne, ders, kulüp, bilgi"],
            ["Where", "Nerede / Nereye", "Yer, ülke"],
            ["When", "Ne zaman", "Gün, zaman"],
            ["Why", "Neden", "Sebep (Cevap: Because...)"],
            ["How", "Nasıl", "Durum, ulaşım"],
            ["How old", "Kaç yaşında", "Yaş"],
            ["Which", "Hangi", "Seçenek"],
          ],
        },
        examples: [
          {
            en: "Where are you from? — I am from Italy.",
            tr: "Nerelisin? — İtalyalıyım.",
          },
          {
            en: "What is your favourite subject? — It is Maths.",
            tr: "En sevdiğin ders nedir? — Matematik.",
          },
          {
            en: "Who is your English teacher?",
            tr: "İngilizce öğretmenin kim?",
          },
          {
            en: "When is the music club? — On Friday.",
            tr: "Müzik kulübü ne zaman? — Cuma günü.",
          },
        ],
        tip: "'Why?' sorularına genelde 'Because...' (Çünkü...) ile başlanır.",
      },
    ],
    vocabulary: [
      // Countries & Nationalities
      { id: "u1_v01", en: "Türkiye", tr: "Türkiye", topic: "Countries & Nationalities", example: "I am from Türkiye.", exampleTr: "Ben Türkiyeliyim." },
      { id: "u1_v02", en: "Turkish", tr: "Türk", topic: "Countries & Nationalities", example: "She is Turkish.", exampleTr: "O Türk." },
      { id: "u1_v03", en: "England", tr: "İngiltere", topic: "Countries & Nationalities", example: "Tom is from England.", exampleTr: "Tom İngiltereli." },
      { id: "u1_v04", en: "English", tr: "İngiliz / İngilizce", topic: "Countries & Nationalities", example: "They speak English.", exampleTr: "Onlar İngilizce konuşur." },
      { id: "u1_v05", en: "Germany", tr: "Almanya", topic: "Countries & Nationalities", example: "Berlin is in Germany.", exampleTr: "Berlin Almanya'dadır." },
      { id: "u1_v06", en: "German", tr: "Alman / Almanca", topic: "Countries & Nationalities", example: "He is German.", exampleTr: "O Alman." },
      { id: "u1_v07", en: "France", tr: "Fransa", topic: "Countries & Nationalities", example: "Paris is in France.", exampleTr: "Paris Fransa'dadır." },
      { id: "u1_v08", en: "French", tr: "Fransız / Fransızca", topic: "Countries & Nationalities", example: "She is French.", exampleTr: "O Fransız." },
      { id: "u1_v09", en: "Spain", tr: "İspanya", topic: "Countries & Nationalities", example: "He is from Spain.", exampleTr: "O İspanyalı." },
      { id: "u1_v10", en: "Spanish", tr: "İspanyol / İspanyolca", topic: "Countries & Nationalities", example: "We learn Spanish songs.", exampleTr: "İspanyolca şarkılar öğreniyoruz." },
      { id: "u1_v11", en: "Japan", tr: "Japonya", topic: "Countries & Nationalities", example: "Tokyo is in Japan.", exampleTr: "Tokyo Japonya'dadır." },
      { id: "u1_v12", en: "Japanese", tr: "Japon / Japonca", topic: "Countries & Nationalities", example: "Yuki is Japanese.", exampleTr: "Yuki Japon." },
      { id: "u1_v13", en: "Italy", tr: "İtalya", topic: "Countries & Nationalities", example: "Pizza is from Italy.", exampleTr: "Pizza İtalya'dan gelir." },
      { id: "u1_v14", en: "Italian", tr: "İtalyan / İtalyanca", topic: "Countries & Nationalities", example: "Marco is Italian.", exampleTr: "Marco İtalyan." },
      // Adjectives
      { id: "u1_v15", en: "hardworking", tr: "çalışkan", topic: "Adjectives", example: "Ece is a hardworking student.", exampleTr: "Ece çalışkan bir öğrencidir." },
      { id: "u1_v16", en: "lazy", tr: "tembel", topic: "Adjectives", example: "Don't be lazy before the exam.", exampleTr: "Sınavdan önce tembel olma." },
      { id: "u1_v17", en: "clever", tr: "zeki / akıllı", topic: "Adjectives", example: "He is very clever at maths.", exampleTr: "O matematikte çok zeki." },
      { id: "u1_v18", en: "polite", tr: "kibar / nazik", topic: "Adjectives", example: "Be polite to your teachers.", exampleTr: "Öğretmenlerine kibar ol." },
      { id: "u1_v19", en: "rude", tr: "kaba", topic: "Adjectives", example: "Being rude is not nice.", exampleTr: "Kaba olmak hoş değildir." },
      { id: "u1_v20", en: "friendly", tr: "arkadaş canlısı", topic: "Adjectives", example: "Our class is very friendly.", exampleTr: "Sınıfımız çok arkadaş canlısı." },
      { id: "u1_v21", en: "helpful", tr: "yardımsever", topic: "Adjectives", example: "She is always helpful.", exampleTr: "O her zaman yardımseverdir." },
      { id: "u1_v22", en: "fun", tr: "eğlenceli", topic: "Adjectives", example: "Art class is really fun.", exampleTr: "Resim dersi gerçekten eğlenceli." },
      // School Rules
      { id: "u1_v23", en: "follow the rules", tr: "kurallara uymak", topic: "School Rules", example: "Always follow the rules at school.", exampleTr: "Okulda her zaman kurallara uy." },
      { id: "u1_v24", en: "be on time", tr: "zamanında olmak", topic: "School Rules", example: "Students must be on time.", exampleTr: "Öğrenciler zamanında olmalıdır." },
      { id: "u1_v25", en: "raise your hand", tr: "elini kaldırmak", topic: "School Rules", example: "Raise your hand to speak.", exampleTr: "Konuşmak için elini kaldır." },
      { id: "u1_v26", en: "listen to the teacher", tr: "öğretmeni dinlemek", topic: "School Rules", example: "Listen to the teacher carefully.", exampleTr: "Öğretmeni dikkatle dinle." },
      { id: "u1_v27", en: "keep clean", tr: "temiz tutmak", topic: "School Rules", example: "Keep your classroom clean.", exampleTr: "Sınıfını temiz tut." },
      { id: "u1_v28", en: "don't run", tr: "koşma", topic: "School Rules", example: "Don't run in the corridor.", exampleTr: "Koridorda koşma." },
      // Subjects
      { id: "u1_v29", en: "Maths", tr: "Matematik", topic: "Subjects", example: "We have Maths on Monday.", exampleTr: "Pazartesi Matematik dersimiz var." },
      { id: "u1_v30", en: "Science", tr: "Fen Bilimleri", topic: "Subjects", example: "I love Science experiments.", exampleTr: "Fen deneylerini çok severim." },
      { id: "u1_v31", en: "History", tr: "Tarih", topic: "Subjects", example: "History teaches us the past.", exampleTr: "Tarih bize geçmişi öğretir." },
      { id: "u1_v32", en: "Geography", tr: "Coğrafya", topic: "Subjects", example: "We look at maps in Geography.", exampleTr: "Coğrafyada haritalara bakarız." },
      { id: "u1_v33", en: "Art", tr: "Resim / Görsel Sanatlar", topic: "Subjects", example: "We paint pictures in Art.", exampleTr: "Resimde tablo boyarız." },
      { id: "u1_v34", en: "Music", tr: "Müzik", topic: "Subjects", example: "Music is on Wednesday.", exampleTr: "Müzik dersi Çarşamba günü." },
      { id: "u1_v35", en: "P.E.", tr: "Beden Eğitimi", topic: "Subjects", example: "We play basketball in P.E.", exampleTr: "Beden eğitiminde basketbol oynarız." },
      { id: "u1_v36", en: "Social Studies", tr: "Sosyal Bilgiler", topic: "Subjects", example: "Social Studies is interesting.", exampleTr: "Sosyal bilgiler ilginçtir." },
      // School Clubs
      { id: "u1_v37", en: "chess club", tr: "satranç kulübü", topic: "School Clubs", example: "I am in the chess club.", exampleTr: "Ben satranç kulübündeyim." },
      { id: "u1_v38", en: "drama club", tr: "tiyatro kulübü", topic: "School Clubs", example: "She loves the drama club.", exampleTr: "O tiyatro kulübünü çok sever." },
      { id: "u1_v39", en: "music club", tr: "müzik kulübü", topic: "School Clubs", example: "He plays guitar in the music club.", exampleTr: "O müzik kulübünde gitar çalar." },
      { id: "u1_v40", en: "sports club", tr: "spor kulübü", topic: "School Clubs", example: "Let's join the sports club.", exampleTr: "Haydi spor kulübüne katılalım." },
      { id: "u1_v41", en: "science club", tr: "fen / bilim kulübü", topic: "School Clubs", example: "They build robots in the science club.", exampleTr: "Bilim kulübünde robot yaparlar." },
      { id: "u1_v42", en: "art club", tr: "resim kulübü", topic: "School Clubs", example: "I draw animals in the art club.", exampleTr: "Resim kulübünde hayvan çizerim." },
      // Exam Set
      { id: "u1_v43", en: "Smartboard", tr: "akıllı tahta", topic: "Exam Set", phonetic: "/ˈsmɑːrt.bɔːrd/", example: "Our teacher writes examples on the smartboard.", exampleTr: "Öğretmenimiz örnekleri akıllı tahtaya yazar." },
      { id: "u1_v44", en: "Globe", tr: "küre, dünya küresi", topic: "Exam Set", phonetic: "/ɡloʊb/", example: "We look at the globe in Geography class.", exampleTr: "Coğrafya dersinde dünya küresine bakarız." },
      { id: "u1_v45", en: "Calculator", tr: "hesap makinesi", topic: "Exam Set", phonetic: "/ˈkæl.kjʊ.leɪ.tər/", example: "Use a calculator to check the maths answer.", exampleTr: "Matematik cevabını kontrol etmek için hesap makinesi kullan." },
      { id: "u1_v46", en: "Important", tr: "önemli", topic: "Exam Set", phonetic: "/ɪmˈpɔːr.tənt/", example: "Breakfast is very important for students.", exampleTr: "Kahvaltı öğrenciler için çok önemlidir." },
      { id: "u1_v47", en: "Difficult", tr: "zor", topic: "Exam Set", phonetic: "/ˈdɪf.ɪ.kəlt/", example: "This maths question is a bit difficult.", exampleTr: "Bu matematik sorusu biraz zor." },
      { id: "u1_v48", en: "Simple", tr: "basit", topic: "Exam Set", phonetic: "/ˈsɪm.pəl/", example: "The teacher explained it in a simple way.", exampleTr: "Öğretmen bunu basit bir şekilde açıkladı." },
      { id: "u1_v49", en: "Complete", tr: "tamamlamak", topic: "Exam Set", phonetic: "/kəmˈpliːt/", example: "Please complete the sentences with the words.", exampleTr: "Lütfen cümleleri kelimelerle tamamlayın." },
      { id: "u1_v50", en: "Plural", tr: "çoğul", topic: "Exam Set", phonetic: "/ˈplʊr.əl/", example: "Books is the plural form of book.", exampleTr: "Books, book kelimesinin çoğul halidir." },
      { id: "u1_v51", en: "Bright", tr: "parlak, zeki", topic: "Exam Set", phonetic: "/braɪt/", example: "She is a bright student and learns fast.", exampleTr: "O zeki bir öğrencidir ve hızlı öğrenir." },
      { id: "u1_v52", en: "Brave", tr: "cesur", topic: "Exam Set", phonetic: "/breɪv/", example: "The brave firefighter saved the kitten.", exampleTr: "Cesur itfaiyeci yavru kediyi kurtardı." },
      { id: "u1_v53", en: "Honest", tr: "dürüst", topic: "Exam Set", phonetic: "/ˈɑː.nɪst/", example: "An honest student always tells the truth.", exampleTr: "Dürüst bir öğrenci her zaman doğruyu söyler." },
    ],
    quiz: [
      {
        id: "u1_q1",
        question: "My friends ___ from Spain. They ___ Spanish.",
        options: ["am / is", "is / are", "are / are", "are / is"],
        answerIndex: 2,
        explanation: "'My friends' ve 'They' çoğul olduğu için her iki boşluğa da 'are' gelir.",
      },
      {
        id: "u1_q2",
        question: "Ahmet loves ___ basketball in the sports club.",
        options: ["play", "plays", "playing", "played"],
        answerIndex: 2,
        explanation: "'like / love / hate' fiillerinden sonra gelen fiil '-ing' eki alır: playing.",
      },
      {
        id: "u1_q3",
        question: "___ is your favourite school subject? — Maths.",
        options: ["Who", "Where", "What", "When"],
        answerIndex: 2,
        explanation: "Bir dersi (Maths) sorduğumuzda 'What' soru kelimesini kullanırız.",
      },
      {
        id: "u1_q4",
        question: "She ___ like waking up early on Monday.",
        options: ["don't", "doesn't", "isn't", "aren't"],
        answerIndex: 1,
        explanation: "'She' öznesinde olumsuz geniş zaman için 'doesn't like' kullanılır.",
      },
      {
        id: "u1_q5",
        question: "You should ___ your hand before you speak.",
        options: ["run", "raise", "shout", "hide"],
        answerIndex: 1,
        explanation: "Sınıfta konuşmadan önce el kaldırmak: 'raise your hand'.",
      },
      {
        id: "u1_q6",
        question: "___ are you from? — I am from Japan.",
        options: ["Who", "When", "Why", "Where"],
        answerIndex: 3,
        explanation: "Ülke veya yer sorarken 'Where are you from?' kalıbını kullanırız.",
      },
    ],
  },

  // ──────────────────────────────────────────────────────────────────────────
  // UNIT 2: CLASSROOM LIFE
  // ──────────────────────────────────────────────────────────────────────────
  {
    number: 2,
    slug: "classroom-life",
    titleEn: "Classroom Life",
    titleTr: "Sınıf Yaşamı",
    description:
      "Kişisel eşyalar, hobiler, sınıf nesneleri, kurallar, film türleri ve zaman edatları.",
    accentColor: "#2563EB",
    softBg: "#EFF6FF",
    vocabTopics: [
      "My Personal Things",
      "Hobbies",
      "Classroom Objects",
      "Classroom Rules",
      "Film Types",
    ],
    grammarTopicLabels: [
      "This / That / These / Those",
      "can / can't",
      "a / an / the (Articles)",
      "must / mustn't",
      "Prepositions of Time",
    ],
    grammar: [
      {
        id: "u2-demonstratives",
        title: "This / That / These / Those",
        titleTr: "İşaret Sıfatları (Bu / Şu / Bunlar / Şunlar)",
        summary:
          "Bir nesnenin yakın mı uzak mı ve tekil mi çoğul mu olduğuna göre dört farklı işaret kelimesi kullanırız.",
        table: {
          headers: ["Mesafe", "Tekil (is)", "Çoğul (are)"],
          rows: [
            ["Yakın (burada)", "This (bu)", "These (bunlar)"],
            ["Uzak (orada)", "That (şu)", "Those (şunlar)"],
          ],
        },
        examples: [
          { en: "This is my pencil case.", tr: "Bu benim kalem kutum." },
          { en: "That is the teacher's desk.", tr: "Şu öğretmenin masası." },
          { en: "These are my headphones.", tr: "Bunlar benim kulaklığım." },
          { en: "Those books are on the shelf.", tr: "Şu kitaplar rafın üzerinde." },
        ],
      },
      {
        id: "u2-can",
        title: "can / can't (Ability & Permission)",
        titleTr: "Yetenek ve İzin Bildirme (can / can't)",
        summary:
          "Yapabildiğimiz yetenekleri ve sınıf içinde izin isterken 'can' kullanırız. Fiil her zaman yalın (ek almamış) haldedir.",
        formula: "Özne + can / can't + Fiil (yalın)",
        examples: [
          { en: "I can play the piano.", tr: "Piyano çalabilirim." },
          { en: "He can't swim very fast.", tr: "O çok hızlı yüzemez." },
          { en: "Can I borrow your eraser?", tr: "Silgini ödünç alabilir miyim?" },
          { en: "Can we watch a comedy film?", tr: "Bir komedi filmi izleyebilir miyiz?" },
        ],
        tip: "He/She/It öznesinden sonra da 'can' değişmez: 'She cans' yanlıştır, doğrusu 'She can'!",
      },
      {
        id: "u2-articles",
        title: "Articles: a / an / the",
        titleTr: "Tanımlıklar (a / an / the)",
        summary:
          "Sayılabilen tekil nesnelerden ilk kez bahsederken 'a' veya 'an', bilinen / belirli bir nesneden bahsederken 'the' kullanırız.",
        table: {
          headers: ["Artikel", "Kural", "Örnek"],
          rows: [
            ["a", "Sessiz sesle başlayan tekil isim", "a book, a ruler, a pen"],
            ["an", "Sesli sesle (a,e,i,o,u) başlayan tekil isim", "an eraser, an apple, an umbrella"],
            ["the", "Belirli / tek olan / bilinen isim", "the board, the teacher, the sun"],
          ],
        },
        examples: [
          { en: "I have a dictionary and an eraser.", tr: "Bir sözlüğüm ve bir silgim var." },
          { en: "Open the window, please.", tr: "Lütfen pencereyi aç." },
          { en: "Look at the whiteboard.", tr: "Beyaz tahtaya bak." },
        ],
      },
      {
        id: "u2-must",
        title: "must / mustn't (Rules)",
        titleTr: "Zorunluluk ve Yasaklar (must / mustn't)",
        summary:
          "Okul ve sınıf kurallarını söylerken zorunluluk için 'must', yasak için 'mustn't' kullanırız. Fiil yalın kalır.",
        formula: "Özne + must / mustn't + Fiil (yalın)",
        examples: [
          { en: "We must keep our classroom tidy.", tr: "Sınıfımızı düzenli tutmalıyız." },
          { en: "You mustn't eat during the lesson.", tr: "Ders sırasında yemek yememelisin." },
          { en: "Students mustn't use phones in class.", tr: "Öğrenciler derste telefon kullanmamalıdır." },
          { en: "I must bring my notebook every day.", tr: "Her gün defterimi getirmeliyim." },
        ],
      },
      {
        id: "u2-time-prep",
        title: "Prepositions of Time (in / on / at)",
        titleTr: "Zaman Edatları (in / on / at)",
        summary:
          "Zamanı söylerken büyüklüğüne göre in, on veya at seçeriz.",
        table: {
          headers: ["Edat", "Nerede Kullanılır?", "Örnek"],
          rows: [
            ["at", "Saatler, night, noon, the weekend", "at 9:00, at night, at noon"],
            ["on", "Günler ve tarihler", "on Monday, on Friday morning, on 23 April"],
            ["in", "Aylar, yıllar, mevsimler, gün bölümleri", "in May, in 2026, in summer, in the morning"],
          ],
        },
        examples: [
          { en: "The lesson starts at half past eight.", tr: "Ders sekiz buçukta başlar." },
          { en: "We have Art on Tuesday.", tr: "Salı günü Resim dersimiz var." },
          { en: "I watch cartoons in the evening.", tr: "Akşamları çizgi film izlerim." },
        ],
        tip: "Kısayol: 'AT' saat, 'ON' gün, 'IN' ay/yıl/mevsim!",
      },
    ],
    vocabulary: [
      // My Personal Things
      { id: "u2_v01", en: "wallet", tr: "cüzdan", topic: "My Personal Things", example: "My wallet is in my bag.", exampleTr: "Cüzdanım çantamda." },
      { id: "u2_v02", en: "watch", tr: "kol saati", topic: "My Personal Things", example: "This is my new watch.", exampleTr: "Bu benim yeni kol saatim." },
      { id: "u2_v03", en: "keys", tr: "anahtarlar", topic: "My Personal Things", example: "These are my house keys.", exampleTr: "Bunlar ev anahtarlarım." },
      { id: "u2_v04", en: "umbrella", tr: "şemsiye", topic: "My Personal Things", example: "Take an umbrella today.", exampleTr: "Bugün bir şemsiye al." },
      { id: "u2_v05", en: "headphones", tr: "kulaklık", topic: "My Personal Things", example: "I love my blue headphones.", exampleTr: "Mavi kulaklığımı çok seviyorum." },
      { id: "u2_v06", en: "water bottle", tr: "su şişesi / matara", topic: "My Personal Things", example: "Fill your water bottle.", exampleTr: "Su şişeni doldur." },
      { id: "u2_v07", en: "glasses", tr: "gözlük", topic: "My Personal Things", example: "Where are my glasses?", exampleTr: "Gözlüğüm nerede?" },
      { id: "u2_v08", en: "backpack", tr: "sırt çantası", topic: "My Personal Things", example: "My backpack is heavy.", exampleTr: "Sırt çantam ağır." },
      // Hobbies
      { id: "u2_v09", en: "origami", tr: "kağıt katlama sanatı", topic: "Hobbies", example: "I can do origami.", exampleTr: "Origami yapabilirim." },
      { id: "u2_v10", en: "collecting stamps", tr: "pul koleksiyonu yapmak", topic: "Hobbies", example: "His hobby is collecting stamps.", exampleTr: "Onun hobisi pul biriktirmek." },
      { id: "u2_v11", en: "playing chess", tr: "satranç oynamak", topic: "Hobbies", example: "Playing chess is clever.", exampleTr: "Satranç oynamak zekice." },
      { id: "u2_v12", en: "drawing", tr: "çizim yapmak", topic: "Hobbies", example: "She is good at drawing.", exampleTr: "O çizim yapmada iyidir." },
      { id: "u2_v13", en: "cycling", tr: "bisiklet sürmek", topic: "Hobbies", example: "We go cycling on Sunday.", exampleTr: "Pazar günü bisiklet süreriz." },
      { id: "u2_v14", en: "taking photos", tr: "fotoğraf çekmek", topic: "Hobbies", example: "I like taking photos of nature.", exampleTr: "Doğa fotoğrafı çekmeyi severim." },
      { id: "u2_v15", en: "reading comics", tr: "çizgi roman okumak", topic: "Hobbies", example: "He loves reading comics.", exampleTr: "O çizgi roman okumayı çok sever." },
      // Classroom Objects
      { id: "u2_v16", en: "whiteboard", tr: "beyaz tahta", topic: "Classroom Objects", example: "Look at the whiteboard.", exampleTr: "Beyaz tahtaya bak." },
      { id: "u2_v17", en: "pencil sharpener", tr: "kalemtıraş", topic: "Classroom Objects", example: "Can I use your pencil sharpener?", exampleTr: "Kalemtıraşını kullanabilir miyim?" },
      { id: "u2_v18", en: "ruler", tr: "cetvel", topic: "Classroom Objects", example: "Draw a line with a ruler.", exampleTr: "Cetvelle bir çizgi çiz." },
      { id: "u2_v19", en: "eraser", tr: "silgi", topic: "Classroom Objects", example: "I need an eraser.", exampleTr: "Bir silgiye ihtiyacım var." },
      { id: "u2_v20", en: "dictionary", tr: "sözlük", topic: "Classroom Objects", example: "Check the word in a dictionary.", exampleTr: "Kelimeye sözlükten bak." },
      { id: "u2_v21", en: "scissors", tr: "makas", topic: "Classroom Objects", example: "Be careful with the scissors.", exampleTr: "Makasla dikkatli ol." },
      { id: "u2_v22", en: "glue", tr: "yapıştırıcı", topic: "Classroom Objects", example: "Pass me the glue, please.", exampleTr: "Lütfen yapıştırıcıyı uzat." },
      { id: "u2_v23", en: "notebook", tr: "defter", topic: "Classroom Objects", example: "Write it in your notebook.", exampleTr: "Defterine yaz." },
      // Classroom Rules
      { id: "u2_v24", en: "be quiet", tr: "sessiz olmak", topic: "Classroom Rules", example: "You must be quiet during the test.", exampleTr: "Sınavda sessiz olmalısın." },
      { id: "u2_v25", en: "turn off your phone", tr: "telefonunu kapatmak", topic: "Classroom Rules", example: "Turn off your phone in class.", exampleTr: "Derste telefonunu kapat." },
      { id: "u2_v26", en: "do your homework", tr: "ödevini yapmak", topic: "Classroom Rules", example: "We must do our homework.", exampleTr: "Ödevimizi yapmalıyız." },
      { id: "u2_v27", en: "don't cheat", tr: "kopya çekme", topic: "Classroom Rules", example: "Students mustn't cheat.", exampleTr: "Öğrenciler kopya çekmemelidir." },
      { id: "u2_v28", en: "don't shout", tr: "bağırma", topic: "Classroom Rules", example: "You mustn't shout in the room.", exampleTr: "Odada bağırmamalısın." },
      { id: "u2_v29", en: "share your things", tr: "eşyalarını paylaşmak", topic: "Classroom Rules", example: "It is nice to share your things.", exampleTr: "Eşyalarını paylaşmak güzeldir." },
      // Film Types
      { id: "u2_v30", en: "cartoon", tr: "çizgi film", topic: "Film Types", example: "Kids love watching cartoons.", exampleTr: "Çocuklar çizgi film izlemeyi sever." },
      { id: "u2_v31", en: "comedy", tr: "komedi filmi", topic: "Film Types", example: "This comedy is very funny.", exampleTr: "Bu komedi çok komik." },
      { id: "u2_v32", en: "action", tr: "aksiyon filmi", topic: "Film Types", example: "He likes action movies.", exampleTr: "O aksiyon filmlerini sever." },
      { id: "u2_v33", en: "animation", tr: "animasyon", topic: "Film Types", example: "The animation looks amazing.", exampleTr: "Animasyon harika görünüyor." },
      { id: "u2_v34", en: "sci-fi", tr: "bilim kurgu", topic: "Film Types", example: "Space films are usually sci-fi.", exampleTr: "Uzay filmleri genelde bilim kurgudur." },
      { id: "u2_v35", en: "horror", tr: "korku filmi", topic: "Film Types", example: "I don't like horror movies.", exampleTr: "Korku filmlerini sevmem." },
      { id: "u2_v36", en: "drama", tr: "dram filmi", topic: "Film Types", example: "My mum watches drama films.", exampleTr: "Annem dram filmleri izler." },
      { id: "u2_v37", en: "adventure", tr: "macera filmi", topic: "Film Types", example: "We watched an adventure movie.", exampleTr: "Bir macera filmi izledik." },
      // Exam Set
      { id: "u2_v38", en: "Meaningful", tr: "anlamlı", topic: "Exam Set", phonetic: "/ˈmiː.nɪŋ.fəl/", example: "She wrote a meaningful poem for her teacher.", exampleTr: "Öğretmeni için anlamlı bir şiir yazdı." },
      { id: "u2_v39", en: "Express", tr: "ifade etmek", topic: "Exam Set", phonetic: "/ɪkˈspres/", example: "Music helps us express our feelings.", exampleTr: "Müzik duygularımızı ifade etmemize yardımcı olur." },
      { id: "u2_v40", en: "Especially", tr: "özellikle", topic: "Exam Set", phonetic: "/ɪˈspeʃ.əl.i/", example: "I love fruits, especially strawberries.", exampleTr: "Meyveleri, özellikle çileği çok severim." },
      { id: "u2_v41", en: "Edit", tr: "düzenlemek", topic: "Exam Set", phonetic: "/ˈed.ɪt/", example: "Can you edit your story before printing?", exampleTr: "Yazdırmadan önce hikâyeni düzenleyebilir misin?" },
      { id: "u2_v42", en: "Device", tr: "cihaz", topic: "Exam Set", phonetic: "/dɪˈvaɪs/", example: "A tablet is a useful learning device.", exampleTr: "Tablet faydalı bir öğrenme cihazıdır." },
      { id: "u2_v43", en: "Trick", tr: "hile, numara", topic: "Exam Set", phonetic: "/trɪk/", example: "He showed us a cool magic trick.", exampleTr: "Bize havalı bir sihir numarası gösterdi." },
      { id: "u2_v44", en: "Amusing", tr: "eğlenceli, komik", topic: "Exam Set", phonetic: "/əˈmjuː.zɪŋ/", example: "The puppet show was very amusing.", exampleTr: "Kukla gösterisi çok eğlenceliydi." },
      { id: "u2_v45", en: "Improve", tr: "geliştirmek", topic: "Exam Set", phonetic: "/ɪmˈpruːv/", example: "Reading every day helps improve your English.", exampleTr: "Her gün okumak İngilizceni geliştirmeye yardımcı olur." },
      { id: "u2_v46", en: "Access", tr: "erişim, ulaşmak", topic: "Exam Set", phonetic: "/ˈæk.ses/", example: "Students can access the library online.", exampleTr: "Öğrenciler kütüphaneye çevrimiçi erişebilir." },
      { id: "u2_v47", en: "Poor", tr: "fakir, zayıf", topic: "Exam Set", phonetic: "/pʊr/", example: "He got a poor mark because he did not study.", exampleTr: "Çalışmadığı için zayıf bir not aldı." },
      { id: "u2_v48", en: "Frightening", tr: "korkutucu", topic: "Exam Set", phonetic: "/ˈfraɪ.tən.ɪŋ/", example: "I do not watch frightening films at night.", exampleTr: "Gece korkutucu filmler izlemem." },
      { id: "u2_v49", en: "Boring", tr: "sıkıcı", topic: "Exam Set", phonetic: "/ˈbɔːr.ɪŋ/", example: "The long movie was a bit boring.", exampleTr: "Uzun film biraz sıkıcıydı." },
      { id: "u2_v50", en: "Exciting", tr: "heyecan verici", topic: "Exam Set", phonetic: "/ɪkˈsaɪ.tɪŋ/", example: "The school trip will be very exciting.", exampleTr: "Okul gezisi çok heyecan verici olacak." },
      { id: "u2_v51", en: "Character", tr: "karakter", topic: "Exam Set", phonetic: "/ˈkær.ək.tər/", example: "Who is your favourite cartoon character?", exampleTr: "En sevdiğin çizgi film karakteri kim?" },
      { id: "u2_v52", en: "Ticket", tr: "bilet", topic: "Exam Set", phonetic: "/ˈtɪk.ɪt/", example: "Buy a ticket before entering the cinema.", exampleTr: "Sinemaya girmeden önce bir bilet al." },
      { id: "u2_v53", en: "Cinema", tr: "sinema", topic: "Exam Set", phonetic: "/ˈsɪn.ə.mə/", example: "Let us go to the cinema this Saturday.", exampleTr: "Bu cumartesi sinemaya gidelim." },
    ],
    quiz: [
      {
        id: "u2_q1",
        question: "___ are my scissors over there on the table.",
        options: ["This", "That", "These", "Those"],
        answerIndex: 3,
        explanation: "'scissors' çoğuldur ve 'over there' uzak ifade eder → Those.",
      },
      {
        id: "u2_q2",
        question: "I have ___ umbrella and ___ notebook in my bag.",
        options: ["a / an", "an / a", "the / an", "a / a"],
        answerIndex: 1,
        explanation: "'umbrella' sesli sesle başlar (an), 'notebook' sessiz sesle başlar (a).",
      },
      {
        id: "u2_q3",
        question: "You ___ shout in the library. People are reading.",
        options: ["must", "mustn't", "can", "are"],
        answerIndex: 1,
        explanation: "Kütüphanede bağırmak yasaktır: 'mustn't shout'.",
      },
      {
        id: "u2_q4",
        question: "Our English lesson starts ___ 9:00 ___ Monday.",
        options: ["in / on", "on / at", "at / on", "at / in"],
        answerIndex: 2,
        explanation: "Saatlerle 'at', günlerle 'on' kullanılır: at 9:00 on Monday.",
      },
      {
        id: "u2_q5",
        question: "___ I borrow your ruler, please?",
        options: ["Must", "Can", "Do", "Am"],
        answerIndex: 1,
        explanation: "Nazikçe izin isterken 'Can I ...?' kalıbını kullanırız.",
      },
      {
        id: "u2_q6",
        question: "A film about space, robots, and the future is a ___ movie.",
        options: ["comedy", "horror", "sci-fi", "drama"],
        answerIndex: 2,
        explanation: "Uzay, robotlar ve gelecek konulu filmler 'sci-fi' (bilim kurgu) türüdür.",
      },
    ],
  },

  // ──────────────────────────────────────────────────────────────────────────
  // UNIT 3: PERSONAL LIFE
  // ──────────────────────────────────────────────────────────────────────────
  {
    number: 3,
    slug: "personal-life",
    titleEn: "Personal Life",
    titleTr: "Kişisel Yaşam",
    description:
      "Vücut bölümleri, dış görünüş, aile bireyleri, günlük rutinler, meslekler ve boş zaman etkinlikleri.",
    accentColor: "#177A53",
    softBg: "#ECFDF5",
    vocabTopics: [
      "Body Parts",
      "Physical Appearance",
      "Family Members",
      "Daily Routines",
      "Occupations",
      "Free Time Activities",
    ],
    grammarTopicLabels: [
      "have got / has got",
      "Possessive Case ('s)",
      "Present Simple Tense",
    ],
    grammar: [
      {
        id: "u3-have-got",
        title: "have got / has got",
        titleTr: "Sahiplik Bildirme (have got / has got)",
        summary:
          "Saç rengi, göz rengi, vücut özellikleri veya sahip olduğumuz şeyleri anlatırken 'have got / has got' kullanırız.",
        table: {
          headers: ["Özne", "Olumlu", "Olumsuz", "Soru"],
          rows: [
            ["I / You / We / They", "have got ('ve got)", "haven't got", "Have you got ...?"],
            ["He / She / It", "has got ('s got)", "hasn't got", "Has he/she got ...?"],
          ],
        },
        examples: [
          { en: "She has got curly brown hair.", tr: "Onun kıvırcık kahverengi saçları var." },
          { en: "I have got two cousins.", tr: "Benim iki kuzenim var." },
          { en: "He hasn't got a beard.", tr: "Onun sakalı yok." },
          { en: "Have you got green eyes?", tr: "Yeşil gözlerin var mı?" },
        ],
      },
      {
        id: "u3-possessive-s",
        title: "Possessive Case ('s)",
        titleTr: "İyelik Eki ('s)",
        summary:
          "Bir şeyin kime ait olduğunu göstermek için ismin sonuna kesme işareti ve 's' ekleriz. Çoğul '-s' ile biten kelimelere sadece kesme işareti (') eklenir.",
        examples: [
          { en: "My mother's eyes are hazel.", tr: "Annemin gözleri ela." },
          { en: "Ali's father is a dentist.", tr: "Ali'nin babası bir diş hekimidir." },
          { en: "The students' bags are near the door.", tr: "Öğrencilerin çantaları kapının yanında." },
        ],
        tip: "'s hem 'is' hem 'has' hem de 'sahiplik' olabilir! Sonrasına bak: 'Ali's book' (sahiplik), 'Ali's tall' (is).",
      },
      {
        id: "u3-present-simple",
        title: "Present Simple Tense",
        titleTr: "Geniş Zaman (Günlük Rutinler)",
        summary:
          "Her gün yaptığımız alışkanlıkları ve rutinleri anlatırken Geniş Zaman kullanırız. He / She / It öznelerinde olumlu cümlede fiile '-s / -es / -ies' gelir.",
        formula: "I/You/We/They + V1  |  He/She/It + V1-s",
        table: {
          headers: ["Tip", "I / You / We / They", "He / She / It"],
          rows: [
            ["Olumlu", "wake up at 7:00", "wakes up at 7:00"],
            ["Olumsuz", "don't wake up", "doesn't wake up"],
            ["Soru", "Do you wake up ...?", "Does she wake up ...?"],
          ],
        },
        examples: [
          { en: "I brush my teeth twice a day.", tr: "Dişlerimi günde iki kez fırçalarım." },
          { en: "My dad goes to work by bus.", tr: "Babam işe otobüsle gider." },
          { en: "She doesn't watch TV after dinner.", tr: "O akşam yemeğinden sonra TV izlemez." },
          { en: "Does your sister play tennis?", tr: "Kız kardeşin tenis oynar mı?" },
        ],
        tip: "Sıklık zarfları (always, usually, often, sometimes, never) fiilden önce gelir: 'I always read.'",
      },
    ],
    vocabulary: [
      // Body Parts
      { id: "u3_v01", en: "head", tr: "baş / kafa", topic: "Body Parts" },
      { id: "u3_v02", en: "hair", tr: "saç", topic: "Body Parts" },
      { id: "u3_v03", en: "eye", tr: "göz", topic: "Body Parts" },
      { id: "u3_v04", en: "ear", tr: "kulak", topic: "Body Parts" },
      { id: "u3_v05", en: "nose", tr: "burun", topic: "Body Parts" },
      { id: "u3_v06", en: "mouth", tr: "ağız", topic: "Body Parts" },
      { id: "u3_v07", en: "shoulder", tr: "omuz", topic: "Body Parts" },
      { id: "u3_v08", en: "arm", tr: "kol", topic: "Body Parts" },
      { id: "u3_v09", en: "hand", tr: "el", topic: "Body Parts" },
      { id: "u3_v10", en: "knee", tr: "diz", topic: "Body Parts" },
      // Physical Appearance
      { id: "u3_v11", en: "tall", tr: "uzun boylu", topic: "Physical Appearance" },
      { id: "u3_v12", en: "short", tr: "kısa boylu", topic: "Physical Appearance" },
      { id: "u3_v13", en: "slim", tr: "ince / zayıf", topic: "Physical Appearance" },
      { id: "u3_v14", en: "curly hair", tr: "kıvırcık saç", topic: "Physical Appearance" },
      { id: "u3_v15", en: "straight hair", tr: "düz saç", topic: "Physical Appearance" },
      { id: "u3_v16", en: "wavy hair", tr: "dalgalı saç", topic: "Physical Appearance" },
      { id: "u3_v17", en: "blonde", tr: "sarışın", topic: "Physical Appearance" },
      { id: "u3_v18", en: "beard", tr: "sakal", topic: "Physical Appearance" },
      { id: "u3_v19", en: "moustache", tr: "bıyık", topic: "Physical Appearance" },
      // Family Members
      { id: "u3_v20", en: "grandfather", tr: "dede", topic: "Family Members" },
      { id: "u3_v21", en: "grandmother", tr: "büyükanne / nine", topic: "Family Members" },
      { id: "u3_v22", en: "uncle", tr: "amca / dayı", topic: "Family Members" },
      { id: "u3_v23", en: "aunt", tr: "teyze / hala", topic: "Family Members" },
      { id: "u3_v24", en: "cousin", tr: "kuzen", topic: "Family Members" },
      { id: "u3_v25", en: "nephew", tr: "erkek yeğen", topic: "Family Members" },
      { id: "u3_v26", en: "niece", tr: "kız yeğen", topic: "Family Members" },
      // Daily Routines
      { id: "u3_v27", en: "wake up", tr: "uyanmak", topic: "Daily Routines" },
      { id: "u3_v28", en: "brush teeth", tr: "diş fırçalamak", topic: "Daily Routines" },
      { id: "u3_v29", en: "wash face", tr: "yüz yıkamak", topic: "Daily Routines" },
      { id: "u3_v30", en: "get dressed", tr: "giyinmek", topic: "Daily Routines" },
      { id: "u3_v31", en: "have breakfast", tr: "kahvaltı yapmak", topic: "Daily Routines" },
      { id: "u3_v32", en: "go to school", tr: "okula gitmek", topic: "Daily Routines" },
      { id: "u3_v33", en: "do homework", tr: "ödev yapmak", topic: "Daily Routines" },
      { id: "u3_v34", en: "go to bed", tr: "yatmak / uyumaya gitmek", topic: "Daily Routines" },
      // Occupations
      { id: "u3_v35", en: "doctor", tr: "doktor", topic: "Occupations" },
      { id: "u3_v36", en: "dentist", tr: "diş hekimi", topic: "Occupations" },
      { id: "u3_v37", en: "architect", tr: "mimar", topic: "Occupations" },
      { id: "u3_v38", en: "engineer", tr: "mühendis", topic: "Occupations" },
      { id: "u3_v39", en: "pilot", tr: "pilot", topic: "Occupations" },
      { id: "u3_v40", en: "chef", tr: "aşçı / şef", topic: "Occupations" },
      { id: "u3_v41", en: "vet", tr: "veteriner", topic: "Occupations" },
      // Free Time Activities
      { id: "u3_v42", en: "listen to music", tr: "müzik dinlemek", topic: "Free Time Activities" },
      { id: "u3_v43", en: "ride a bike", tr: "bisiklet sürmek", topic: "Free Time Activities" },
      { id: "u3_v44", en: "read a book", tr: "kitap okumak", topic: "Free Time Activities" },
      { id: "u3_v45", en: "meet friends", tr: "arkadaşlarla buluşmak", topic: "Free Time Activities" },
      // Exam Set
      { id: "u3_v46", en: "Skateboard", tr: "kaykay", topic: "Exam Set", phonetic: "/ˈskeɪt.bɔːrd/", example: "My brother rides his skateboard in the park.", exampleTr: "Erkek kardeşim parkta kaykayına biner." },
      { id: "u3_v47", en: "Jump", tr: "zıplamak", topic: "Exam Set", phonetic: "/dʒʌmp/", example: "The frog can jump very high.", exampleTr: "Kurbağa çok yükseğe zıplayabilir." },
      { id: "u3_v48", en: "Jogging", tr: "hafif tempolu koşu", topic: "Exam Set", phonetic: "/ˈdʒɑː.ɡɪŋ/", example: "We go jogging every Sunday morning.", exampleTr: "Her pazar sabahı hafif tempolu koşuya gideriz." },
      { id: "u3_v49", en: "Make smile", tr: "gülümsetmek", topic: "Exam Set", phonetic: "/meɪk smaɪl/", example: "Kind words always make people smile.", exampleTr: "Nazik sözler insanları her zaman gülümsetir." },
      { id: "u3_v50", en: "Make sb laugh", tr: "birini güldürmek", topic: "Exam Set", phonetic: "/meɪk ˈsʌm.bə.di læf/", example: "My best friend can always make me laugh.", exampleTr: "En iyi arkadaşım beni her zaman güldürebilir." },
      { id: "u3_v51", en: "Superpower", tr: "süper güç", topic: "Exam Set", phonetic: "/ˈsuː.pər.paʊ.ər/", example: "Flying is my favourite superpower.", exampleTr: "Uçmak en sevdiğim süper güçtür." },
      { id: "u3_v52", en: "Keep secret", tr: "sır tutmak", topic: "Exam Set", phonetic: "/kiːp ˈsiː.krət/", example: "A true friend knows how to keep a secret.", exampleTr: "Gerçek bir arkadaş sır tutmayı bilir." },
      { id: "u3_v53", en: "Be afraid of", tr: "...den korkmak", topic: "Exam Set", phonetic: "/biː əˈfreɪd əv/", example: "Do not be afraid of making mistakes.", exampleTr: "Hata yapmaktan korkma." },
      { id: "u3_v54", en: "Spin", tr: "döndürmek, dönmek", topic: "Exam Set", phonetic: "/spɪn/", example: "Spin the wheel to choose a new word.", exampleTr: "Yeni bir kelime seçmek için çarkı döndür." },
      { id: "u3_v55", en: "Take a nap", tr: "şekerleme yapmak", topic: "Exam Set", phonetic: "/teɪk ə næp/", example: "I sometimes take a nap after school.", exampleTr: "Okuldan sonra bazen şekerleme yaparım." },
      { id: "u3_v56", en: "Arrive at school", tr: "okula varmak", topic: "Exam Set", phonetic: "/əˈraɪv æt skuːl/", example: "I arrive at school at half past eight.", exampleTr: "Saat sekiz buçukta okula varırım." },
    ],
    quiz: [
      {
        id: "u3_q1",
        question: "My cousin ___ curly hair and blue eyes.",
        options: ["have got", "has got", "am", "are"],
        answerIndex: 1,
        explanation: "'My cousin' tekil olduğu için 'has got' kullanılır.",
      },
      {
        id: "u3_q2",
        question: "That is ___ bicycle.",
        options: ["Zeynep", "Zeyneps", "Zeynep's", "Zeynep is"],
        answerIndex: 2,
        explanation: "Bir şeyin Zeynep'e ait olduğunu göstermek için kesme + s: Zeynep's.",
      },
      {
        id: "u3_q3",
        question: "He ___ his teeth every morning.",
        options: ["brush", "brushes", "brushing", "is brush"],
        answerIndex: 1,
        explanation: "Geniş zamanda 'he' öznesinde '-sh' ile biten fiil '-es' alır: brushes.",
      },
      {
        id: "u3_q4",
        question: "___ your father work at a hospital?",
        options: ["Do", "Does", "Is", "Has"],
        answerIndex: 1,
        explanation: "Tekil öznede (your father) geniş zaman sorusu 'Does' ile başlar.",
      },
      {
        id: "u3_q5",
        question: "My mother's brother is my ___.",
        options: ["aunt", "cousin", "uncle", "grandfather"],
        answerIndex: 2,
        explanation: "Annenin erkek kardeşi dayıdır: 'uncle'.",
      },
      {
        id: "u3_q6",
        question: "A person who designs buildings is an ___.",
        options: ["dentist", "architect", "chef", "pilot"],
        answerIndex: 1,
        explanation: "Bina tasarlayan kişi mimardır: 'architect'.",
      },
    ],
  },

  // ──────────────────────────────────────────────────────────────────────────
  // UNIT 4: FAMILY LIFE
  // ──────────────────────────────────────────────────────────────────────────
  {
    number: 4,
    slug: "family-life",
    titleEn: "Family Life",
    titleTr: "Aile Yaşamı",
    description:
      "Kıyafetler, giyinme fiilleri, hava durumu, sporlar, şimdiki zaman ve öneri kalıpları.",
    accentColor: "#7C3AED",
    softBg: "#F5F3FF",
    vocabTopics: ["Clothes", "Verbs about Clothes", "Weather Conditions", "Sports"],
    grammarTopicLabels: [
      "Possessive Pronouns",
      "Present Continuous Tense",
      "Suggestions & Accepting / Refusing",
    ],
    grammar: [
      {
        id: "u4-possessive-pronouns",
        title: "Possessive Pronouns",
        titleTr: "İyelik Zamirleri (benimki, seninki, onunki...)",
        summary:
          "Bir isim tekrar etmeden sahipliği anlatmak için iyelik zamirlerini kullanırız. İyelik sıfatından (my) sonra isim gelir; iyelik zamirinden (mine) sonra isim gelmez.",
        table: {
          headers: ["Özne", "İyelik Sıfatı (+ isim)", "İyelik Zamiri (yalnız)"],
          rows: [
            ["I", "my jacket", "mine (benimki)"],
            ["You", "your hat", "yours (seninki)"],
            ["He", "his coat", "his (onunki)"],
            ["She", "her scarf", "hers (onunki)"],
            ["We", "our gloves", "ours (bizimki)"],
            ["They", "their shoes", "theirs (onlarınki)"],
          ],
        },
        examples: [
          { en: "This is my scarf. That one is yours.", tr: "Bu benim atkım. Şu seninki." },
          { en: "The red trainers are mine.", tr: "Kırmızı spor ayakkabılar benimki." },
          { en: "Is this umbrella hers? — Yes, it's hers.", tr: "Bu şemsiye onunki mi? — Evet, onunki." },
        ],
      },
      {
        id: "u4-present-continuous",
        title: "Present Continuous Tense",
        titleTr: "Şimdiki Zaman (am / is / are + V-ing)",
        summary:
          "Tam şu anda (now, right now, at the moment) yaptığımız eylemleri anlatırken Şimdiki Zaman kullanırız.",
        formula: "Özne + am / is / are + Fiil-ing",
        examples: [
          { en: "I am wearing a warm coat now.", tr: "Şu an sıcak bir mont giyiyorum." },
          { en: "Look! It is snowing outside.", tr: "Bak! Dışarıda kar yağıyor." },
          { en: "They are playing football right now.", tr: "Onlar tam şu an futbol oynuyorlar." },
          { en: "She isn't swimming at the moment.", tr: "O şu anda yüzmüyor." },
        ],
        tip: "Günlük rutinler için 'Present Simple' (every day), şu an olanlar için 'Present Continuous' (now)!",
      },
      {
        id: "u4-suggestions",
        title: "Suggestions & Accepting / Refusing",
        titleTr: "Öneri Yapma, Kabul Etme ve Reddetme",
        summary:
          "Birlikte bir şey yapmayı teklif ederken öneri kalıplarını, cevap verirken kabul veya nazik ret ifadelerini kullanırız.",
        table: {
          headers: ["Öneri Kalıbı", "Kabul (Accepting)", "Nazik Ret (Refusing)"],
          rows: [
            ["Let's + V1 (Haydi...)", "Sure! / Great idea!", "Sorry, I can't."],
            ["Shall we + V1? (... yapalım mı?)", "Yes, I'd love to.", "I'm afraid I'm busy."],
            ["Why don't we + V1? (Neden ... yapmıyoruz?)", "That sounds fun!", "Maybe later."],
            ["How about + V-ing? (... yapmaya ne dersin?)", "Okay, let's go!", "No, thanks."],
          ],
        },
        examples: [
          { en: "Let's play volleyball! — Great idea!", tr: "Haydi voleybol oynayalım! — Harika fikir!" },
          { en: "How about going skating? — Sorry, it's too cold.", tr: "Patene gitmeye ne dersin? — Üzgünüm, çok soğuk." },
          { en: "Shall we take our umbrellas? — Yes, sure!", tr: "Şemsiyelerimizi alalım mı? — Evet, elbette!" },
        ],
      },
    ],
    vocabulary: [
      // Clothes
      { id: "u4_v01", en: "jacket", tr: "ceket / mont", topic: "Clothes" },
      { id: "u4_v02", en: "coat", tr: "kaban / palto", topic: "Clothes" },
      { id: "u4_v03", en: "sweater", tr: "kazak", topic: "Clothes" },
      { id: "u4_v04", en: "scarf", tr: "atkı", topic: "Clothes" },
      { id: "u4_v05", en: "gloves", tr: "eldiven", topic: "Clothes" },
      { id: "u4_v06", en: "boots", tr: "bot / çizme", topic: "Clothes" },
      { id: "u4_v07", en: "trainers", tr: "spor ayakkabı", topic: "Clothes" },
      { id: "u4_v08", en: "sunglasses", tr: "güneş gözlüğü", topic: "Clothes" },
      { id: "u4_v09", en: "jeans", tr: "kot pantolon", topic: "Clothes" },
      { id: "u4_v10", en: "dress", tr: "elbise", topic: "Clothes" },
      { id: "u4_v11", en: "raincoat", tr: "yağmurluk", topic: "Clothes" },
      // Verbs about Clothes
      { id: "u4_v12", en: "wear", tr: "giymek / takmak (üzerinde olmak)", topic: "Verbs about Clothes" },
      { id: "u4_v13", en: "put on", tr: "giymek (hareket)", topic: "Verbs about Clothes" },
      { id: "u4_v14", en: "take off", tr: "çıkarmak", topic: "Verbs about Clothes" },
      { id: "u4_v15", en: "try on", tr: "üzerinde denemek", topic: "Verbs about Clothes" },
      { id: "u4_v16", en: "zip up", tr: "fermuarını çekmek", topic: "Verbs about Clothes" },
      { id: "u4_v17", en: "fold", tr: "katlamak", topic: "Verbs about Clothes" },
      { id: "u4_v18", en: "iron", tr: "ütülemek", topic: "Verbs about Clothes" },
      // Weather Conditions
      { id: "u4_v19", en: "sunny", tr: "güneşli", topic: "Weather Conditions" },
      { id: "u4_v20", en: "rainy", tr: "yağmurlu", topic: "Weather Conditions" },
      { id: "u4_v21", en: "cloudy", tr: "bulutlu", topic: "Weather Conditions" },
      { id: "u4_v22", en: "snowy", tr: "karlı", topic: "Weather Conditions" },
      { id: "u4_v23", en: "windy", tr: "rüzgarlı", topic: "Weather Conditions" },
      { id: "u4_v24", en: "foggy", tr: "sisli", topic: "Weather Conditions" },
      { id: "u4_v25", en: "stormy", tr: "fırtınalı", topic: "Weather Conditions" },
      { id: "u4_v26", en: "freezing", tr: "dondurucu soğuk", topic: "Weather Conditions" },
      { id: "u4_v27", en: "warm", tr: "ılık", topic: "Weather Conditions" },
      // Sports
      { id: "u4_v28", en: "football", tr: "futbol", topic: "Sports" },
      { id: "u4_v29", en: "basketball", tr: "basketbol", topic: "Sports" },
      { id: "u4_v30", en: "volleyball", tr: "voleybol", topic: "Sports" },
      { id: "u4_v31", en: "swimming", tr: "yüzme", topic: "Sports" },
      { id: "u4_v32", en: "skiing", tr: "kayak yapma", topic: "Sports" },
      { id: "u4_v33", en: "ice skating", tr: "buz pateni", topic: "Sports" },
      { id: "u4_v34", en: "badminton", tr: "badminton", topic: "Sports" },
      { id: "u4_v35", en: "gymnastics", tr: "jimnastik", topic: "Sports" },
      { id: "u4_v36", en: "hiking", tr: "doğa yürüyüşü", topic: "Sports" },
      // Exam Set (Health & Family Care)
      { id: "u4_v37", en: "Life jacket", tr: "can yeleği", topic: "Exam Set", phonetic: "/laɪf ˈdʒæk.ɪt/", example: "Wear a life jacket on the boat.", exampleTr: "Teknede can yeleği giy." },
      { id: "u4_v38", en: "Appointment", tr: "randevu", topic: "Health", phonetic: "/əˈpɔɪnt.mənt/", example: "I have a dentist appointment tomorrow.", exampleTr: "Yarın diş hekimi randevum var." },
      { id: "u4_v39", en: "Medicine", tr: "ilaç", topic: "Health", phonetic: "/ˈmed.ɪ.sən/", example: "Take your medicine after breakfast.", exampleTr: "İlacını kahvaltıdan sonra al." },
      { id: "u4_v40", en: "Temperature", tr: "ateş, sıcaklık", topic: "Health", phonetic: "/ˈtem.prə.tʃər/", example: "He has a high temperature and needs rest.", exampleTr: "Yüksek ateşi var ve dinlenmeye ihtiyacı var." },
      { id: "u4_v41", en: "Have a rest", tr: "dinlenmek", topic: "Health", phonetic: "/hæv ə rest/", example: "You look tired; please have a rest.", exampleTr: "Yorgun görünüyorsun; lütfen dinlen." },
      { id: "u4_v42", en: "Stay in bed", tr: "yatakta kalmak", topic: "Health", phonetic: "/steɪ ɪn bed/", example: "She should stay in bed for two days.", exampleTr: "İki gün yatakta kalmalı." },
      { id: "u4_v43", en: "Headache", tr: "baş ağrısı", topic: "Health", phonetic: "/ˈhed.eɪk/", example: "I have a headache, so I turned off the TV.", exampleTr: "Baş ağrım var, bu yüzden TV'yi kapattım." },
      { id: "u4_v44", en: "Toothache", tr: "diş ağrısı", topic: "Health", phonetic: "/ˈtuːθ.eɪk/", example: "He has a toothache after eating sweets.", exampleTr: "Tatlı yedikten sonra diş ağrısı var." },
      { id: "u4_v45", en: "Sore throat", tr: "boğaz ağrısı", topic: "Health", phonetic: "/sɔːr θroʊt/", example: "Drink warm tea for a sore throat.", exampleTr: "Boğaz ağrısı için ılık çay iç." },
      { id: "u4_v46", en: "Blanket", tr: "battaniye", topic: "Health", phonetic: "/ˈblæŋ.kɪt/", example: "Put a warm blanket over the baby.", exampleTr: "Bebeğin üstüne sıcak bir battaniye ört." },
      { id: "u4_v47", en: "Tissue", tr: "kağıt mendil", topic: "Health", phonetic: "/ˈtɪʃ.uː/", example: "Can you pass me a tissue, please?", exampleTr: "Bana bir kağıt mendil uzatabilir misin?" },
      { id: "u4_v48", en: "Healthy", tr: "sağlıklı", topic: "Health", phonetic: "/ˈhel.θi/", example: "Eat vegetables to stay healthy.", exampleTr: "Sağlıklı kalmak için sebze ye." },
    ],
    quiz: [
      {
        id: "u4_q1",
        question: "These gloves are not my gloves. They are ___.",
        options: ["her", "hers", "she", "him"],
        answerIndex: 1,
        explanation: "İsim olmadan tek başına iyelik zamiri kullanılır: 'hers' (onunki).",
      },
      {
        id: "u4_q2",
        question: "Look outside! It ___ right now. Put on your boots.",
        options: ["snows", "snow", "is snowing", "snowing"],
        answerIndex: 2,
        explanation: "'Look!' ve 'right now' şu anı gösterir → Present Continuous: is snowing.",
      },
      {
        id: "u4_q3",
        question: "How about ___ a snowman in the garden?",
        options: ["make", "making", "makes", "to make"],
        answerIndex: 1,
        explanation: "'How about' kalıbından sonra fiil '-ing' eki alır: making.",
      },
      {
        id: "u4_q4",
        question: "It is very hot inside. Please ___ your heavy coat.",
        options: ["put on", "take off", "zip up", "try on"],
        answerIndex: 1,
        explanation: "Kıyafeti çıkarmak anlamındaki fiil 'take off'tur.",
      },
      {
        id: "u4_q5",
        question: "Shall we play badminton? — ___ I'm afraid I'm busy.",
        options: ["Great idea!", "Sure!", "Sorry, I can't.", "Let's go!"],
        answerIndex: 2,
        explanation: "Sonrasında mazeret (I'm busy) geldiği için nazik ret seçilir: 'Sorry, I can't.'",
      },
      {
        id: "u4_q6",
        question: "You should wear a raincoat when the weather is ___.",
        options: ["sunny", "rainy", "warm", "freezing"],
        answerIndex: 1,
        explanation: "Yağmurluk (raincoat) yağmurlu (rainy) havada giyilir.",
      },
    ],
  },

  // ──────────────────────────────────────────────────────────────────────────
  // UNIT 5: LIFE IN THE NEIGHBOURHOOD
  // ──────────────────────────────────────────────────────────────────────────
  {
    number: 5,
    slug: "neighbourhood-life",
    titleEn: "Life in the Neighbourhood",
    titleTr: "Mahallede Yaşam",
    description:
      "Ev bölümleri, dükkanlar, binalar, mutfak, sıfatlar, yer edatları ve yol tarifi.",
    accentColor: "#0F766E",
    softBg: "#F0FDFA",
    vocabTopics: ["House", "Shops", "Buildings", "Kitchen", "Adjectives"],
    grammarTopicLabels: [
      "Prepositions of Place",
      "There is / There are",
      "Giving Directions",
      "Infinitive of Purpose",
      "Order of Adjectives",
      "Object Pronouns",
    ],
    grammar: [
      {
        id: "u5-place-prep",
        title: "Prepositions of Place",
        titleTr: "Yer Edatları",
        summary:
          "Bir yerin veya eşyanın nerede olduğunu tarif ederken yer edatlarını kullanırız.",
        table: {
          headers: ["İngilizce", "Türkçe", "İngilizce", "Türkçe"],
          rows: [
            ["in", "içinde", "in front of", "önünde"],
            ["on", "üstünde", "behind", "arkasında"],
            ["under", "altında", "next to", "bitişiğinde"],
            ["between", "arasında (iki yer)", "opposite", "karşısında"],
          ],
        },
        examples: [
          { en: "The bakery is opposite the pharmacy.", tr: "Fırın eczanenin karşısındadır." },
          { en: "The cat is under the kitchen table.", tr: "Kedi mutfak masasının altında." },
          { en: "The bank is between the café and the post office.", tr: "Banka kafe ile postanenin arasındadır." },
        ],
      },
      {
        id: "u5-there-is",
        title: "There is / There are",
        titleTr: "Var / Yok Kalıbı (There is / There are)",
        summary:
          "Bir yerde bir şeyin var olduğunu söylerken tekillerde 'There is', çoğullarda 'There are' kullanırız.",
        examples: [
          { en: "There is a big library in our neighbourhood.", tr: "Mahallemizde büyük bir kütüphane var." },
          { en: "There are two supermarkets on this street.", tr: "Bu caddede iki süpermarket var." },
          { en: "Is there a hospital near here?", tr: "Buralarda bir hastane var mı?" },
          { en: "There aren't any chairs in the hall.", tr: "Salonda hiç sandalye yok." },
        ],
      },
      {
        id: "u5-directions",
        title: "Giving Directions",
        titleTr: "Yol Tarifi Verme",
        summary:
          "Mahalledeki bir yeri tarif etmek için emir kiplerini kısa ve net şekilde kullanırız.",
        examples: [
          { en: "Go straight ahead.", tr: "Dümdüz ileri git." },
          { en: "Turn left at the traffic lights.", tr: "Trafik ışıklarından sola dön." },
          { en: "Turn right into Park Street.", tr: "Park Caddesi'ne sağa dön." },
          { en: "It is on your left, opposite the park.", tr: "Solunda, parkın karşısında." },
        ],
      },
      {
        id: "u5-infinitive-purpose",
        title: "Infinitive of Purpose (to + V1)",
        titleTr: "Amaç Bildiren 'to' Kalıbı",
        summary:
          "Bir yere neden gittiğimizi veya bir şeyi neden yaptığımızı anlatmak için 'to + fiil (yalın)' kullanırız ('...mak için').",
        formula: "Eylem + to + Fiil (yalın)",
        examples: [
          { en: "I go to the bakery to buy fresh bread.", tr: "Taze ekmek almak için fırına giderim." },
          { en: "She went to the pharmacy to get medicine.", tr: "İlaç almak için eczaneye gitti." },
          { en: "We go to the library to read books.", tr: "Kitap okumak için kütüphaneye gideriz." },
        ],
      },
      {
        id: "u5-adj-order",
        title: "Order of Adjectives",
        titleTr: "Sıfatların Sıralaması",
        summary:
          "Bir ismin önünde birden fazla sıfat varsa genel sıra: Görüş → Boyut → Yaş → Renk → İsim şeklindedir.",
        formula: "Opinion → Size → Age → Colour + Noun",
        examples: [
          { en: "a lovely big new white house", tr: "sevimli, büyük, yeni, beyaz bir ev" },
          { en: "a nice small blue mug", tr: "güzel, küçük, mavi bir kupa" },
          { en: "a clean modern kitchen", tr: "temiz, modern bir mutfak" },
        ],
      },
      {
        id: "u5-object-pronouns",
        title: "Object Pronouns",
        titleTr: "Nesne Zamirleri (beni, seni, onu, bizi, onları)",
        summary:
          "Fiillerden ve edatlardan (to, for, with, near) sonra özne zamiri yerine nesne zamiri kullanırız.",
        table: {
          headers: ["Özne", "Nesne", "Türkçe"],
          rows: [
            ["I", "me", "beni / bana"],
            ["You", "you", "seni / sana"],
            ["He / She / It", "him / her / it", "onu / ona"],
            ["We", "us", "bizi / bize"],
            ["They", "them", "onları / onlara"],
          ],
        },
        examples: [
          { en: "Can you help me find the museum?", tr: "Müzeyi bulmama yardım eder misin?" },
          { en: "I saw her at the greengrocer.", tr: "Onu manavda gördüm." },
          { en: "Look at them! They are in the park.", tr: "Onlara bak! Parktalar." },
        ],
      },
    ],
    vocabulary: [
      // House
      { id: "u5_v01", en: "living room", tr: "oturma odası", topic: "House" },
      { id: "u5_v02", en: "bedroom", tr: "yatak odası", topic: "House" },
      { id: "u5_v03", en: "bathroom", tr: "banyo", topic: "House" },
      { id: "u5_v04", en: "balcony", tr: "balkon", topic: "House" },
      { id: "u5_v05", en: "garden", tr: "bahçe", topic: "House" },
      { id: "u5_v06", en: "garage", tr: "garaj", topic: "House" },
      { id: "u5_v07", en: "wardrobe", tr: "gardırop", topic: "House" },
      { id: "u5_v08", en: "armchair", tr: "tekli koltuk", topic: "House" },
      // Shops
      { id: "u5_v09", en: "bakery", tr: "fırın", topic: "Shops" },
      { id: "u5_v10", en: "greengrocer", tr: "manav", topic: "Shops" },
      { id: "u5_v11", en: "butcher", tr: "kasap", topic: "Shops" },
      { id: "u5_v12", en: "pharmacy", tr: "eczane", topic: "Shops" },
      { id: "u5_v13", en: "bookshop", tr: "kitapçı", topic: "Shops" },
      { id: "u5_v14", en: "supermarket", tr: "süpermarket", topic: "Shops" },
      { id: "u5_v15", en: "stationery", tr: "kırtasiye", topic: "Shops" },
      { id: "u5_v16", en: "florist", tr: "çiçekçi", topic: "Shops" },
      // Buildings
      { id: "u5_v17", en: "hospital", tr: "hastane", topic: "Buildings" },
      { id: "u5_v18", en: "post office", tr: "postane", topic: "Buildings" },
      { id: "u5_v19", en: "bank", tr: "banka", topic: "Buildings" },
      { id: "u5_v20", en: "museum", tr: "müze", topic: "Buildings" },
      { id: "u5_v21", en: "mosque", tr: "cami", topic: "Buildings" },
      { id: "u5_v22", en: "police station", tr: "polis karakolu", topic: "Buildings" },
      { id: "u5_v23", en: "bus stop", tr: "otobüs durağı", topic: "Buildings" },
      { id: "u5_v24", en: "town hall", tr: "belediye binası", topic: "Buildings" },
      // Kitchen
      { id: "u5_v25", en: "fridge", tr: "buzdolabı", topic: "Kitchen" },
      { id: "u5_v26", en: "oven", tr: "fırın (mutfak)", topic: "Kitchen" },
      { id: "u5_v27", en: "dishwasher", tr: "bulaşık makinesi", topic: "Kitchen" },
      { id: "u5_v28", en: "kettle", tr: "su ısıtıcısı", topic: "Kitchen" },
      { id: "u5_v29", en: "spoon", tr: "kaşık", topic: "Kitchen" },
      { id: "u5_v30", en: "fork", tr: "çatal", topic: "Kitchen" },
      { id: "u5_v31", en: "plate", tr: "tabak", topic: "Kitchen" },
      { id: "u5_v32", en: "cup", tr: "fincan / kupa", topic: "Kitchen" },
      { id: "u5_v33", en: "sink", tr: "lavabo / eviye", topic: "Kitchen" },
      // Adjectives
      { id: "u5_v34", en: "crowded", tr: "kalabalık", topic: "Adjectives" },
      { id: "u5_v35", en: "quiet", tr: "sessiz / sakin", topic: "Adjectives" },
      { id: "u5_v36", en: "modern", tr: "modern", topic: "Adjectives" },
      { id: "u5_v37", en: "historic", tr: "tarihi", topic: "Adjectives" },
      { id: "u5_v38", en: "spacious", tr: "ferah / geniş", topic: "Adjectives" },
      { id: "u5_v39", en: "cozy", tr: "sıcak / rahat", topic: "Adjectives" },
      { id: "u5_v40", en: "clean", tr: "temiz", topic: "Adjectives" },
      { id: "u5_v41", en: "noisy", tr: "gürültülü", topic: "Adjectives" },
      // Exam Set (Food & Celebrations)
      { id: "u5_v42", en: "Delicious", tr: "lezzetli", topic: "Exam Set", phonetic: "/dɪˈlɪʃ.əs/", example: "This homemade soup is delicious!", exampleTr: "Bu ev yapımı çorba çok lezzetli!" },
      { id: "u5_v43", en: "Recipe", tr: "tarif", topic: "Exam Set", phonetic: "/ˈres.ə.pi/", example: "My grandma shared her cake recipe with us.", exampleTr: "Büyükannem kek tarifini bizimle paylaştı." },
      { id: "u5_v44", en: "Cook", tr: "aşçı, pişirmek", topic: "Exam Set", phonetic: "/kʊk/", example: "My uncle is a cook and makes tasty pasta.", exampleTr: "Amcam bir aşçıdır ve lezzetli makarna yapar." },
      { id: "u5_v45", en: "Cosy", tr: "rahat, sıcak, konforlu", topic: "Exam Set", phonetic: "/ˈkoʊ.zi/", example: "Our living room feels very cosy in winter.", exampleTr: "Oturma odamız kışın çok sıcak ve rahat hissettirir." },
      { id: "u5_v46", en: "Location", tr: "konum, lokasyon", topic: "Exam Set", phonetic: "/loʊˈkeɪ.ʃən/", example: "Tell me the location of the new library.", exampleTr: "Bana yeni kütüphanenin konumunu söyle." },
      { id: "u5_v47", en: "Celebrate", tr: "kutlamak", topic: "Celebrations", phonetic: "/ˈsel.ə.breɪt/", example: "We celebrate my sister's birthday on Friday.", exampleTr: "Cuma günü kız kardeşimin doğum gününü kutlarız." },
      { id: "u5_v48", en: "Invitation card", tr: "davetiye", topic: "Celebrations", phonetic: "/ˌɪn.vɪˈteɪ.ʃən kɑːrd/", example: "I made an invitation card for the party.", exampleTr: "Parti için bir davetiye hazırladım." },
      { id: "u5_v49", en: "Decorate", tr: "süslemek", topic: "Celebrations", phonetic: "/ˈdek.ə.reɪt/", example: "Let us decorate the room with ribbons.", exampleTr: "Odayı kurdelelerle süsleyelim." },
      { id: "u5_v50", en: "Balloon", tr: "balon", topic: "Celebrations", phonetic: "/bəˈluːn/", example: "We blew up twenty colourful balloons.", exampleTr: "Yirmi tane renkli balon şişirdik." },
      { id: "u5_v51", en: "Beverage", tr: "içecek", topic: "Celebrations", phonetic: "/ˈbev.ər.ɪdʒ/", example: "Orange juice is a healthy beverage.", exampleTr: "Portakal suyu sağlıklı bir içecektir." },
      { id: "u5_v52", en: "Gift", tr: "hediye", topic: "Celebrations", phonetic: "/ɡɪft/", example: "Thank you for the wonderful birthday gift!", exampleTr: "Harika doğum günü hediyesi için teşekkür ederim!" },
      { id: "u5_v53", en: "Guest", tr: "misafir", topic: "Celebrations", phonetic: "/ɡest/", example: "Every guest received a small thank-you note.", exampleTr: "Her misafir küçük bir teşekkür notu aldı." },
    ],
    quiz: [
      {
        id: "u5_q1",
        question: "The bank is ___ the bakery and the bookshop.",
        options: ["between", "under", "on", "behind of"],
        answerIndex: 0,
        explanation: "İki yerin arasında olduğunu söylerken 'between ... and ...' kullanılır.",
      },
      {
        id: "u5_q2",
        question: "___ two supermarkets near our house.",
        options: ["There is", "There are", "Is there", "There isn't"],
        answerIndex: 1,
        explanation: "'two supermarkets' çoğul olduğu için 'There are' kullanılır.",
      },
      {
        id: "u5_q3",
        question: "I go to the greengrocer ___ fresh fruit.",
        options: ["buy", "buying", "to buy", "buys"],
        answerIndex: 2,
        explanation: "Amaç bildirirken 'to + fiil (yalın)' kullanılır: to buy.",
      },
      {
        id: "u5_q4",
        question: "Which phrase has the CORRECT adjective order?",
        options: [
          "a white big nice house",
          "a nice big white house",
          "a big nice house white",
          "a house nice big white",
        ],
        answerIndex: 1,
        explanation: "Sıra: Görüş (nice) → Boyut (big) → Renk (white) + İsim (house).",
      },
      {
        id: "u5_q5",
        question: "Wait for ___! I am coming with you.",
        options: ["I", "my", "me", "mine"],
        answerIndex: 2,
        explanation: "Edattan (for) sonra nesne zamiri kullanılır: 'me'.",
      },
      {
        id: "u5_q6",
        question: "You buy medicine from a ___.",
        options: ["bakery", "butcher", "pharmacy", "florist"],
        answerIndex: 2,
        explanation: "İlaç (medicine) eczaneden (pharmacy) alınır.",
      },
    ],
  },
];

export function getUnitLessonBySlug(slug: string): UnitLesson | undefined {
  return UNIT_LESSONS.find((u) => u.slug === slug);
}

export function getUnitLessonByNumber(num: number): UnitLesson | undefined {
  return UNIT_LESSONS.find((u) => u.number === num);
}

export function getUnitWordsAsArcadeWords(slug?: string | null): Word[] {
  const sourceUnits =
    slug && slug !== "all"
      ? UNIT_LESSONS.filter((u) => u.slug === slug)
      : UNIT_LESSONS;

  return sourceUnits.flatMap((unit) =>
    unit.vocabulary.map((item) => ({
      id: item.id,
      en: item.en,
      tr: item.tr,
      category: item.topic,
    }))
  );
}
