import { curriculumData, type CurriculumItem } from "@/data/curriculum";
import type { Difficulty, Word } from "@/games/types";

export const ROUND_SIZE = 10;
export const POINTS_PER_CORRECT = 10;
export const AUTO_NEXT_DELAY_MS = 1000;

export interface HintInfo {
  pattern: string;
  letterCount: number;
  wordCount: number;
  firstLetter: string;
}

export interface VisualBadgeTheme {
  bg: string;
  border: string;
  accent: string;
}

export interface QuestionPresentation {
  word: Word;
  promptTr: string;
  contextSentence: string | null;
  categoryLabel: string;
  emoji: string;
  theme: VisualBadgeTheme;
  imageUrl: string | null;
}

const CURRICULUM_BY_WORD = new Map<string, CurriculumItem>();
for (const item of curriculumData) {
  CURRICULUM_BY_WORD.set(item.word.trim().toLowerCase(), item);
}

const BADGE_THEMES: Record<string, VisualBadgeTheme> = {
  sky: { bg: "#EAF6FF", border: "#BAE0FA", accent: "#2B80C0" },
  mint: { bg: "#EAF8EF", border: "#B7E4C7", accent: "#2D8A57" },
  peach: { bg: "#FFF1E6", border: "#F8CEB0", accent: "#D06224" },
  lemon: { bg: "#FFF9E2", border: "#F3DD93", accent: "#A87400" },
  lavender: { bg: "#F2EEFF", border: "#D4C9FA", accent: "#6649B8" },
  rose: { bg: "#FFEDF2", border: "#F8C6D4", accent: "#C24066" },
};

const WORD_EMOJI_MAP: Record<string, string> = {
  library: "📚",
  "science lab": "🔬",
  canteen: "🥪",
  cafeteria: "🍽️",
  playground: "🛝",
  gym: "🏀",
  classroom: "🏫",
  school: "🏫",
  teacher: "🧑‍🏫",
  student: "🎒",
  headmaster: "🎓",
  notebook: "📓",
  book: "📖",
  pencil: "✏️",
  pen: "🖊️",
  eraser: "🧽",
  ruler: "📏",
  scissors: "✂️",
  board: "🧑‍🏫",
  desk: "🪑",
  chair: "🪑",
  clock: "🕒",
  bag: "🎒",
  backpack: "🎒",
  dictionary: "📕",
  computer: "💻",
  tablet: "📱",
  map: "🗺️",
  globe: "🌍",
  maths: "📐",
  math: "📐",
  science: "🧪",
  art: "🎨",
  music: "🎵",
  english: "🇬🇧",
  history: "🏛️",
  geography: "🧭",
  sports: "⚽",
  football: "⚽",
  basketball: "🏀",
  swimming: "🏊",
  chess: "♟️",
  drama: "🎭",
  reading: "📖",
  painting: "🎨",
  cooking: "🍳",
  singing: "🎤",
  cycling: "🚲",
  bicycle: "🚲",
  bus: "🚌",
  car: "🚗",
  train: "🚆",
  plane: "✈️",
  airplane: "✈️",
  hospital: "🏥",
  pharmacy: "💊",
  bakery: "🥐",
  supermarket: "🛒",
  market: "🛍️",
  cinema: "🎬",
  museum: "🏛️",
  park: "🌳",
  garden: "🌻",
  zoo: "🦁",
  bank: "🏦",
  bridge: "🌉",
  street: "🛣️",
  city: "🏙️",
  house: "🏠",
  home: "🏡",
  kitchen: "🍳",
  bedroom: "🛏️",
  bathroom: "🛁",
  window: "🪟",
  door: "🚪",
  family: "👨‍👩‍👧‍👦",
  mother: "👩",
  father: "👨",
  sister: "👧",
  brother: "👦",
  grandmother: "👵",
  grandfather: "👴",
  baby: "👶",
  friend: "🤝",
  happy: "😊",
  sad: "😢",
  angry: "😠",
  tired: "😴",
  excited: "🤩",
  scared: "😨",
  hungry: "😋",
  thirsty: "💧",
  sunny: "☀️",
  rainy: "🌧️",
  cloudy: "☁️",
  snowy: "❄️",
  windy: "💨",
  apple: "🍎",
  banana: "🍌",
  orange: "🍊",
  strawberry: "🍓",
  water: "💧",
  milk: "🥛",
  bread: "🍞",
  cheese: "🧀",
  breakfast: "🥞",
  lunch: "🍱",
  dinner: "🍲",
  dog: "🐶",
  cat: "🐱",
  bird: "🐦",
  fish: "🐟",
  rabbit: "🐰",
  horse: "🐴",
  lion: "🦁",
  holiday: "🏖️",
  birthday: "🎂",
  morning: "🌅",
  afternoon: "🌤️",
  evening: "🌆",
  night: "🌙",
  doctor: "🩺",
  nurse: "👩‍⚕️",
  pilot: "🧑‍✈️",
  chef: "🧑‍🍳",
  quiet: "🤫",
  clean: "✨",
  tidy: "🧹",
  polite: "🙏",
  kind: "💛",
  funny: "😄",
  clever: "💡",
  tall: "📏",
  short: "↔️",
  fast: "⚡",
  slow: "🐢",
  big: "🐘",
  small: "🐭",
  hot: "🔥",
  cold: "🧊",
};

const CATEGORY_EMOJI_RULES: Array<{
  keywords: string[];
  emoji: string;
  themeKey: keyof typeof BADGE_THEMES;
}> = [
  { keywords: ["okul", "school", "ders", "kulüp", "club"], emoji: "🏫", themeKey: "sky" },
  { keywords: ["sınıf", "class", "eşya", "object"], emoji: "✏️", themeKey: "lemon" },
  { keywords: ["kişisel", "personal", "duygu", "feeling", "hobi", "hobby"], emoji: "🌟", themeKey: "lavender" },
  { keywords: ["aile", "family", "ev", "home", "house"], emoji: "🏡", themeKey: "peach" },
  { keywords: ["mahalle", "şehir", "city", "neighbour", "yer", "place"], emoji: "🗺️", themeKey: "mint" },
  { keywords: ["yemek", "food", "içecek", "drink", "meyve", "fruit"], emoji: "🍎", themeKey: "peach" },
  { keywords: ["hayvan", "animal", "doğa", "nature"], emoji: "🐾", themeKey: "mint" },
  { keywords: ["sağlık", "health", "vücut", "body"], emoji: "🩺", themeKey: "rose" },
  { keywords: ["hava", "weather", "mevsim", "season"], emoji: "🌤️", themeKey: "sky" },
  { keywords: ["spor", "sport", "oyun", "game"], emoji: "⚽", themeKey: "mint" },
  { keywords: ["ülke", "country", "millet", "nation", "bayrak"], emoji: "🌍", themeKey: "sky" },
  { keywords: ["meslek", "job", "work"], emoji: "💼", themeKey: "lavender" },
];

const FALLBACK_EMOJIS = ["✨", "📝", "🎯", "🌈", "🎈", "💡", "🧩", "📘"];
const THEME_KEYS = Object.keys(BADGE_THEMES) as Array<keyof typeof BADGE_THEMES>;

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

export function normalizeAnswer(value: string): string {
  return value
    .replace(/İ/g, "i")
    .replace(/ı/g, "i")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

export function checkShortAnswer(input: string, word: Word): boolean {
  const normalizedInput = normalizeAnswer(input);
  if (!normalizedInput) return false;

  const candidates = [word.en, ...(word.alts ?? [])]
    .map((candidate) => normalizeAnswer(candidate))
    .filter(Boolean);

  return candidates.includes(normalizedInput);
}

/**
 * Builds a friendly hint pattern revealing only the first letter and letter count.
 * Example: "strawberry" -> "S _ _ _ _ _ _ _ _ _"
 * Multi-word example: "science lab" -> "S _ _ _ _ _ _   _ _ _"
 */
export function buildHintPattern(rawAnswer: string): HintInfo {
  const clean = rawAnswer.trim().replace(/\s+/g, " ");
  const words = clean.split(" ").filter(Boolean);
  let revealedFirst = false;
  let letterCount = 0;
  let firstLetter = "";

  const maskedWords = words.map((token) => {
    const chars = Array.from(token);
    return chars
      .map((ch) => {
        const isLetterOrDigit = /[a-zA-Z0-9çğıöşüÇĞİÖŞÜ]/.test(ch);
        if (!isLetterOrDigit) return ch;
        letterCount += 1;
        if (!revealedFirst) {
          revealedFirst = true;
          firstLetter = ch.toUpperCase();
          return firstLetter;
        }
        return "_";
      })
      .join(" ");
  });

  return {
    pattern: maskedWords.join("   "),
    letterCount,
    wordCount: words.length,
    firstLetter,
  };
}

export function isSafeImageUrl(url?: string | null): url is string {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("/") ||
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://")
  );
}

export function getInitialSeed(words: Word[], difficulty: Difficulty): number {
  const sig = words
    .slice(0, 12)
    .map((w) => w.id)
    .join("|");
  return hashString(`kisa-cevap:${difficulty}:${sig}:${words.length}`);
}

export function buildRoundWords(
  words: Word[],
  seed: number,
  maxCount = ROUND_SIZE
): Word[] {
  const seenEn = new Set<string>();
  const unique: Word[] = [];
  for (const w of words) {
    const enKey = normalizeAnswer(w.en);
    const trClean = (w.tr ?? "").trim();
    if (!enKey || !trClean || seenEn.has(enKey)) continue;
    seenEn.add(enKey);
    unique.push(w);
  }
  if (unique.length === 0) return [];
  const shuffled = seededShuffle(unique, createRng(seed));
  return shuffled.slice(0, Math.min(maxCount, shuffled.length));
}

function resolveEmojiAndTheme(word: Word): {
  emoji: string;
  theme: VisualBadgeTheme;
} {
  const key = normalizeAnswer(word.en);
  const categoryLower = (word.category ?? "").toLowerCase();

  let matchedThemeKey: keyof typeof BADGE_THEMES | null = null;
  let categoryEmoji: string | null = null;

  for (const rule of CATEGORY_EMOJI_RULES) {
    if (rule.keywords.some((kw) => categoryLower.includes(kw))) {
      categoryEmoji = rule.emoji;
      matchedThemeKey = rule.themeKey;
      break;
    }
  }

  const themeKey =
    matchedThemeKey ?? THEME_KEYS[hashString(key || word.id) % THEME_KEYS.length];
  const theme = BADGE_THEMES[themeKey];

  if (word.emoji && word.emoji.trim()) {
    return { emoji: word.emoji.trim(), theme };
  }

  if (WORD_EMOJI_MAP[key]) {
    return { emoji: WORD_EMOJI_MAP[key], theme };
  }

  // Partial keyword match inside multi-word phrases (e.g. "red apple")
  for (const [mappedKey, mappedEmoji] of Object.entries(WORD_EMOJI_MAP)) {
    if (mappedKey.length >= 4 && key.includes(mappedKey)) {
      return { emoji: mappedEmoji, theme };
    }
  }

  if (categoryEmoji) {
    return { emoji: categoryEmoji, theme };
  }

  return {
    emoji: FALLBACK_EMOJIS[hashString(key || word.id) % FALLBACK_EMOJIS.length],
    theme,
  };
}

export function getQuestionPresentation(word: Word): QuestionPresentation {
  const curriculum = CURRICULUM_BY_WORD.get(normalizeAnswer(word.en));
  const { emoji, theme } = resolveEmojiAndTheme(word);

  const safeContext =
    curriculum?.contextSentence && curriculum.contextSentence.includes("_")
      ? curriculum.contextSentence
      : null;

  return {
    word,
    promptTr: (word.tr || curriculum?.turkishMeaning || "").trim(),
    contextSentence: safeContext,
    categoryLabel: (word.category || "Kelime Havuzu").trim(),
    emoji,
    theme,
    imageUrl: isSafeImageUrl(word.imageUrl) ? word.imageUrl : null,
  };
}
