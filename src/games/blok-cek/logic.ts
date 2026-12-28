import type { Difficulty, Word } from "@/games/types";

export const ROUND_SIZE = 12;
export const MAX_WOBBLE = 3;
export const POINTS_PER_CORRECT = 10;
export const BASE_TOWER_LAYERS = 8;

export interface BlockOption {
  id: string;
  label: string;
  isCorrect: boolean;
  /** Which horizontal tower layer displays all three selectable blocks */
  rowIndex: number;
  /** Horizontal slot on that layer (0 = left, 1 = center, 2 = right) */
  colIndex: 0 | 1 | 2;
}

export interface PullBlockClue {
  id: string;
  word: Word;
  clueText: string;
  correctSpelling: string;
  /** The single front-facing even layer holding all 3 answer blocks */
  activeRowIndex: number;
  options: [BlockOption, BlockOption, BlockOption];
}

interface CuratedSpellingEntry {
  en: string;
  clue: string;
  category: string;
  wrongs: [string, string];
}

/**
 * Curated 5th-grade exam & tricky-spelling words with authentic student errors.
 * Used both as high-priority distractor mappings for DB words AND as a fallback
 * supplement if a selected unit has fewer than 12 suitable medium/hard words.
 */
const CURATED_EXAM_ENTRIES: CuratedSpellingEntry[] = [
  { en: "receive", clue: "sana verilen bir şeyi almak", category: "Sınav Kelimeleri", wrongs: ["receeve", "resieve"] },
  { en: "separate", clue: "iki şeyi birbirinden ayırmak", category: "Sınav Kelimeleri", wrongs: ["seperate", "seprate"] },
  { en: "beautiful", clue: "göze çok hoş görünen, güzel", category: "Sınav Kelimeleri", wrongs: ["beatiful", "beutiful"] },
  { en: "meaningful", clue: "derin anlamı olan, anlamlı", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["meanigful", "meaningfull"] },
  { en: "smartboard", clue: "sınıftaki dokunmatik akıllı tahta", category: "1. Ünite: Okul Yaşamı", wrongs: ["smartbord", "smarboard"] },
  { en: "improve", clue: "daha iyi hale getirmek, geliştirmek", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["impruve", "improv"] },
  { en: "neighborhood", clue: "evin çevresindeki mahalle", category: "5. Ünite: Mahallede Yaşam", wrongs: ["neigborhood", "neighborhod"] },
  { en: "neighbourhood", clue: "evin çevresindeki mahalle", category: "5. Ünite: Mahallede Yaşam", wrongs: ["neigbourhood", "neighbourhod"] },
  { en: "headache", clue: "baş ağrısı", category: "4. Ünite: Aile Yaşamı", wrongs: ["hedache", "headake"] },
  { en: "breakfast", clue: "sabah yenilen günün ilk öğünü", category: "3. Ünite: Kişisel Yaşam", wrongs: ["brekfast", "breakfest"] },
  { en: "environment", clue: "yaşadığımız doğa ve çevre", category: "Sınav Kelimeleri", wrongs: ["enviroment", "envirenment"] },
  { en: "successful", clue: "hedefine ulaşan, başarılı", category: "Sınav Kelimeleri", wrongs: ["succesful", "successfull"] },
  { en: "favorite", clue: "diğerlerinden en çok sevilen", category: "3. Ünite: Kişisel Yaşam", wrongs: ["favorate", "favarite"] },
  { en: "favourite", clue: "diğerlerinden en çok sevilen", category: "3. Ünite: Kişisel Yaşam", wrongs: ["favorit", "favourate"] },
  { en: "immediately", clue: "hiç beklemeden, hemen", category: "Sınav Kelimeleri", wrongs: ["imediately", "immediatly"] },
  { en: "calculator", clue: "sayıları hızlıca hesaplayan makine", category: "1. Ünite: Okul Yaşamı", wrongs: ["calculater", "calcilator"] },
  { en: "important", clue: "dikkat edilmesi gereken, önemli", category: "1. Ünite: Okul Yaşamı", wrongs: ["importent", "improtant"] },
  { en: "difficult", clue: "yapması kolay olmayan, zor", category: "1. Ünite: Okul Yaşamı", wrongs: ["dificult", "diffucult"] },
  { en: "complete", clue: "eksik olanı tamamlamak", category: "1. Ünite: Okul Yaşamı", wrongs: ["compleet", "complate"] },
  { en: "especially", clue: "diğerleri arasında özellikle", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["especialy", "espesially"] },
  { en: "delicious", clue: "tadı çok güzel, lezzetli", category: "5. Ünite: Mahallede Yaşam", wrongs: ["delisious", "delicios"] },
  { en: "recipe", clue: "yemek yapmak için kullanılan tarif", category: "5. Ünite: Mahallede Yaşam", wrongs: ["resipe", "recepie"] },
  { en: "location", clue: "bir yerin haritadaki konumu", category: "5. Ünite: Mahallede Yaşam", wrongs: ["locasion", "locatien"] },
  { en: "frightening", clue: "korku veren, korkutucu", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["frightning", "frigtening"] },
  { en: "exciting", clue: "heyecan verici", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["exiting", "excting"] },
  { en: "character", clue: "film veya hikâyedeki kişi", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["caracter", "charachter"] },
  { en: "appointment", clue: "doktor veya dişçi randevusu", category: "4. Ünite: Aile Yaşamı", wrongs: ["apointment", "appointmant"] },
  { en: "medicine", clue: "iyileşmek için alınan ilaç", category: "4. Ünite: Aile Yaşamı", wrongs: ["medisine", "medicin"] },
  { en: "temperature", clue: "yüksek ateş, sıcaklık derecesi", category: "4. Ünite: Aile Yaşamı", wrongs: ["tempreture", "temprature"] },
  { en: "toothache", clue: "diş ağrısı", category: "4. Ünite: Aile Yaşamı", wrongs: ["tothache", "toothake"] },
  { en: "celebrate", clue: "doğum günü veya bayram kutlamak", category: "5. Ünite: Mahallede Yaşam", wrongs: ["celabrate", "seleberate"] },
  { en: "decorate", clue: "balon ve süslerle güzelleştirmek", category: "5. Ünite: Mahallede Yaşam", wrongs: ["decorete", "dekorate"] },
  { en: "beverage", clue: "su, meyve suyu gibi içecek", category: "5. Ünite: Mahallede Yaşam", wrongs: ["beverige", "bevarage"] },
  { en: "hardworking", clue: "çok emek veren, çalışkan", category: "1. Ünite: Okul Yaşamı", wrongs: ["hardworkng", "hadrworking"] },
  { en: "skateboard", clue: "tekerlekli kayma tahtası, kaykay", category: "3. Ünite: Kişisel Yaşam", wrongs: ["skatboard", "skatebord"] },
  { en: "superpower", clue: "uçmak gibi olağanüstü süper güç", category: "3. Ünite: Kişisel Yaşam", wrongs: ["superpover", "supperpower"] },
  { en: "helpful", clue: "başkalarına destek olan, yardımsever", category: "1. Ünite: Okul Yaşamı", wrongs: ["helpfull", "helful"] },
  { en: "honest", clue: "her zaman doğruyu söyleyen, dürüst", category: "1. Ünite: Okul Yaşamı", wrongs: ["onest", "honset"] },
  { en: "healthy", clue: "vücuda faydalı, sağlıklı", category: "4. Ünite: Aile Yaşamı", wrongs: ["helthy", "healty"] },
  { en: "blanket", clue: "ısınmak için örtülen battaniye", category: "4. Ünite: Aile Yaşamı", wrongs: ["blancket", "blankit"] },
  { en: "tissue", clue: "kağıt mendil", category: "4. Ünite: Aile Yaşamı", wrongs: ["tisue", "tishue"] },
  { en: "amusing", clue: "eğlenceli, güldüren, komik", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["amuzing", "amussing"] },
  { en: "balloon", clue: "içi hava doldurulan renkli balon", category: "5. Ünite: Mahallede Yaşam", wrongs: ["baloon", "ballon"] },
  { en: "device", clue: "tablet gibi elektronik cihaz", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["devise", "devis"] },
  { en: "express", clue: "duygu ve düşünceleri ifade etmek", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["ekspress", "expres"] },
  { en: "access", clue: "bir kaynağa erişim, ulaşmak", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["acces", "acess"] },
  { en: "library", clue: "sessizce kitap okunan okul bölümü", category: "1. Ünite: Okul Yaşamı", wrongs: ["libary", "librery"] },
  { en: "classroom", clue: "ders işlenen sınıf", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["clasroom", "classrom"] },
  { en: "backpack", clue: "okula giderken takılan sırt çantası", category: "1. Ünite: Okul Yaşamı", wrongs: ["backpak", "bakpack"] },
  { en: "dictionary", clue: "kelimelerin anlamlarına bakılan sözlük", category: "1. Ünite: Okul Yaşamı", wrongs: ["dictionery", "dictonary"] },
  { en: "cinema", clue: "büyük ekranda film izlenen yer", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["sinema", "cenima"] },
  { en: "cartoon", clue: "çizgi film", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["carton", "cartuun"] },
  { en: "comedy", clue: "izleyeni güldüren film türü", category: "2. Ünite: Sınıf Yaşamı", wrongs: ["comady", "commedy"] },
  { en: "geography", clue: "ülkeleri ve haritaları anlatan ders", category: "1. Ünite: Okul Yaşamı", wrongs: ["geografy", "geogrophy"] },
  { en: "tomorrow", clue: "bugünden sonraki gün, yarın", category: "Sınav Kelimeleri", wrongs: ["tommorow", "tomorow"] },
  { en: "different", clue: "birbirine benzemeyen, farklı", category: "Sınav Kelimeleri", wrongs: ["diferent", "differant"] },
  { en: "remember", clue: "aklında tutmak, hatırlamak", category: "Sınav Kelimeleri", wrongs: ["remembar", "remeber"] },
  { en: "question", clue: "cevabı aranan soru", category: "1. Ünite: Okul Yaşamı", wrongs: ["quesion", "queston"] },
  { en: "language", clue: "İngilizce, Türkçe gibi konuşulan dil", category: "1. Ünite: Okul Yaşamı", wrongs: ["langauge", "languge"] },
  { en: "hospital", clue: "hastaların tedavi edildiği hastane", category: "5. Ünite: Mahallede Yaşam", wrongs: ["hospitel", "hosptal"] },
];

const CURATED_BY_KEY = new Map<string, CuratedSpellingEntry>();
for (const entry of CURATED_EXAM_ENTRIES) {
  CURATED_BY_KEY.set(entry.en.toLowerCase(), entry);
}

/** Very simple words to exclude when medium/hard exam words are available */
const TRIVIAL_WORDS = new Set([
  "cat", "dog", "pen", "bag", "bus", "car", "red", "boy", "man", "sun",
  "run", "map", "hat", "cup", "box", "egg", "day", "big", "hot", "fun",
  "sad", "old", "new", "one", "two", "ten", "yes", "zoo", "bed", "leg",
  "arm", "eye", "ear", "sky", "toy", "sit", "eat", "fly", "cow", "pig",
]);

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function preserveCase(template: string, candidate: string): string {
  // Keep lowercase display for clean spelling comparison (matching "receive / receeve / resieve")
  void template;
  return candidate.toLowerCase();
}

/**
 * Generates realistic student misspellings for any English word not in the curated dictionary.
 */
function generateAlgorithmicMisspellings(rawWord: string): [string, string] {
  const word = rawWord.trim().toLowerCase();
  const candidates: string[] = [];
  const push = (val: string) => {
    const clean = val.trim().toLowerCase();
    if (clean && clean !== word && !candidates.includes(clean) && clean.length >= 3) {
      candidates.push(clean);
    }
  };

  // Common English spelling confusions
  const rules: Array<[RegExp, string]> = [
    [/ie/, "ei"],
    [/ei/, "ie"],
    [/ee/, "ea"],
    [/ea/, "ee"],
    [/oo/, "u"],
    [/ou/, "ow"],
    [/ph/, "f"],
    [/tion/, "shun"],
    [/sion/, "tion"],
    [/cious/, "sious"],
    [/tious/, "cious"],
    [/ance/, "ence"],
    [/ence/, "ance"],
    [/able/, "ible"],
    [/ible/, "able"],
    [/ful$/, "full"],
    [/ly$/, "ley"],
    [/ce/, "se"],
    [/c(?=[aou])/, "k"],
    [/ck/, "k"],
    [/wh/, "w"],
    [/kn/, "n"],
    [/wr/, "r"],
    [/gh/, ""],
    [/([b-df-hj-np-tv-z])\1/, "$1"], // drop double consonant (e.g. "successful" -> "succesful")
  ];

  for (const [pattern, replacement] of rules) {
    if (pattern.test(word)) {
      push(word.replace(pattern, replacement));
    }
  }

  // Vowel swap in the middle of the word
  const vowelSwaps: Record<string, string> = { a: "e", e: "a", i: "e", o: "a", u: "o" };
  const midStart = Math.max(1, Math.floor(word.length * 0.25));
  for (let i = midStart; i < word.length - 1; i += 1) {
    const ch = word[i];
    if (vowelSwaps[ch]) {
      push(word.slice(0, i) + vowelSwaps[ch] + word.slice(i + 1));
    }
  }

  // Adjacent letter transposition inside the word (avoid first letter)
  if (word.length >= 5) {
    const idx = Math.min(word.length - 2, Math.max(1, Math.floor(word.length / 2)));
    if (word[idx] !== word[idx + 1]) {
      push(word.slice(0, idx) + word[idx + 1] + word[idx] + word.slice(idx + 2));
    }
  }

  // Drop one inner vowel or repeat a consonant
  for (let i = 2; i < word.length - 1; i += 1) {
    if ("aeiou".includes(word[i])) {
      push(word.slice(0, i) + word.slice(i + 1));
      break;
    }
  }
  for (let i = 1; i < word.length - 1; i += 1) {
    if ("lmnprst".includes(word[i]) && word[i] !== word[i - 1] && word[i] !== word[i + 1]) {
      push(word.slice(0, i) + word[i] + word.slice(i));
      break;
    }
  }

  // Guaranteed fallbacks so we always return 2 distinct misspellings
  if (candidates.length < 1) push(`${word}e`);
  if (candidates.length < 2) {
    push(word.length > 3 ? word.slice(0, -1) + "a" : `${word}s`);
  }

  return [candidates[0], candidates[1]];
}

export function buildMisspellings(word: string): [string, string] {
  const key = normalizeKey(word);
  const curated = CURATED_BY_KEY.get(key);
  if (curated) {
    return [preserveCase(word, curated.wrongs[0]), preserveCase(word, curated.wrongs[1])];
  }
  return generateAlgorithmicMisspellings(word);
}

/**
 * Even (front-facing) tower layers that keep all 3 selectable blocks
 * oriented directly toward the viewer with layers both above and below.
 */
const ACTIVE_LAYER_SEQUENCE: number[] = [4, 2, 4, 2, 4, 6];

export function getInitialSeed(words: Word[], difficulty: Difficulty): number {
  const sig = words
    .slice(0, 12)
    .map((w) => w.id)
    .join("|");
  return hashString(`blok-cek:${difficulty}:${sig}:${words.length}`);
}

function isGoodSpellingWord(word: Word): boolean {
  const en = normalizeKey(word.en);
  if (!en || !word.tr?.trim()) return false;
  if (TRIVIAL_WORDS.has(en)) return false;
  // Prefer single words or short two-word exam terms that fit cleanly on a Jenga block
  if (en.length < 5 || en.length > 16) return false;
  if (en.split(" ").length > 2) return false;
  // Avoid parenthetical notes or symbols in the spelling block
  if (/[()/,?!]/.test(en)) return false;
  return true;
}

export function buildBlokCekClues(
  inputWords: Word[],
  seed: number,
  roundSize = ROUND_SIZE,
  isRetryMode = false
): PullBlockClue[] {
  const rng = createRng(seed);
  const seenEn = new Set<string>();
  const primaryPool: Word[] = [];
  const mediumFallback: Word[] = [];

  for (const w of inputWords) {
    const enKey = normalizeKey(w.en);
    if (!enKey || seenEn.has(enKey)) continue;
    if (isRetryMode) {
      if (w.tr?.trim()) {
        seenEn.add(enKey);
        primaryPool.push(w);
      }
      continue;
    }
    if (isGoodSpellingWord(w)) {
      seenEn.add(enKey);
      // Prioritize longer / curated exam words
      if (enKey.length >= 6 || CURATED_BY_KEY.has(enKey)) {
        primaryPool.push(w);
      } else {
        mediumFallback.push(w);
      }
    }
  }

  let selected: Word[] = [];
  if (isRetryMode) {
    selected = seededShuffle(primaryPool, rng).slice(0, roundSize);
  } else {
    // Combine prioritized exam words first, then medium words
    selected = [
      ...seededShuffle(primaryPool, rng),
      ...seededShuffle(mediumFallback, rng),
    ].slice(0, roundSize);

    // Supplement from curated 5th-grade exam spelling pool if the unit didn't have 12 rich words
    if (selected.length < roundSize) {
      const usedKeys = new Set(selected.map((w) => normalizeKey(w.en)));
      const curatedExtras: Word[] = seededShuffle(CURATED_EXAM_ENTRIES, rng)
        .filter((item) => !usedKeys.has(normalizeKey(item.en)))
        .slice(0, roundSize - selected.length)
        .map((item, idx) => ({
          id: `exam_bc_${idx}_${item.en}`,
          en: item.en,
          tr: item.clue,
          category: item.category,
        }));
      selected = [...selected, ...curatedExtras];
    }
  }

  return selected.map((word, idx) => {
    const cleanCorrect = word.en.trim().toLowerCase().replace(/\s+/g, " ");
    const curated = CURATED_BY_KEY.get(cleanCorrect);
    const [wrong1, wrong2] = buildMisspellings(cleanCorrect);
    const activeRowIndex = ACTIVE_LAYER_SEQUENCE[idx % ACTIVE_LAYER_SEQUENCE.length];

    const rawOptions = seededShuffle(
      [
        { label: cleanCorrect, isCorrect: true },
        { label: wrong1, isCorrect: false },
        { label: wrong2, isCorrect: false },
      ],
      rng
    );

    const options: [BlockOption, BlockOption, BlockOption] = [
      { id: `${word.id}_opt_0`, label: rawOptions[0].label, isCorrect: rawOptions[0].isCorrect, rowIndex: activeRowIndex, colIndex: 0 },
      { id: `${word.id}_opt_1`, label: rawOptions[1].label, isCorrect: rawOptions[1].isCorrect, rowIndex: activeRowIndex, colIndex: 1 },
      { id: `${word.id}_opt_2`, label: rawOptions[2].label, isCorrect: rawOptions[2].isCorrect, rowIndex: activeRowIndex, colIndex: 2 },
    ];

    const clueText = curated?.clue ?? word.tr.trim();

    return {
      id: `clue_${idx}_${word.id}`,
      word: {
        ...word,
        en: cleanCorrect,
        tr: clueText,
      },
      clueText,
      correctSpelling: cleanCorrect,
      activeRowIndex,
      options,
    };
  });
}
