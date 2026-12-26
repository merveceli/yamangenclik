import { UNIT_LESSONS } from "@/data/unitLessons";
import type { Difficulty, Word } from "@/games/types";

export interface MoleDifficultyConfig {
  cols: number;
  rows: number;
  stayMs: number;
  maxActive: number;
}

export const MOLE_DIFFICULTY: Record<Difficulty, MoleDifficultyConfig> = {
  easy: { cols: 3, rows: 3, stayMs: 2200, maxActive: 1 },
  medium: { cols: 3, rows: 3, stayMs: 1600, maxActive: 2 },
  hard: { cols: 3, rows: 3, stayMs: 1200, maxActive: 3 },
};

export const GAME_DURATION_SEC = 60;
export const CATEGORY_SWITCH_SEC = 20;
export const MAX_LIVES = 3;

const TECHNICAL_CATEGORY_KEYS = new Set([
  "",
  "genel",
  "ortak havuz",
  "ortak-havuz",
  "havuz",
  "okul kelime havuzu",
  "exam set",
  "sınav seti",
  "sinav seti",
  "varsayılan",
  "varsayilan",
  "default",
  "karma",
  "karışık",
  "karisik",
  "tüm üniteler",
  "tum uniteler",
  "5. sınıf müfredat kelimeleri",
  "5. sinif mufredat kelimeleri",
  "all",
  "mixed",
  "pool",
  "common pool",
  "shared pool",
]);

const TOPIC_TO_CATEGORY_TR: Record<string, string> = {
  "classroom objects": "Okul Eşyaları",
  "school objects": "Okul Eşyaları",
  "daily routines": "Günlük Rutinler",
  "subjects": "Dersler",
  "school subjects": "Dersler",
  "school clubs": "Okul Kulüpleri",
  "school rules": "Okul ve Sınıf Kuralları",
  "classroom rules": "Okul ve Sınıf Kuralları",
  "my personal things": "Kişisel Eşyalar",
  "personal things": "Kişisel Eşyalar",
  "hobbies": "Hobiler",
  "free time activities": "Hobiler",
  "film types": "Film ve Sinema",
  "movies": "Film ve Sinema",
  "body parts": "Vücut Bölümleri",
  "physical appearance": "Dış Görünüş",
  "family members": "Aile Üyeleri",
  "family": "Aile Üyeleri",
  "occupations": "Meslekler",
  "jobs": "Meslekler",
  "clothes": "Kıyafetler",
  "verbs about clothes": "Giyinme Fiilleri",
  "weather conditions": "Hava Durumu",
  "weather": "Hava Durumu",
  "sports": "Sporlar",
  "health": "Sağlık",
  "house": "Ev ve Odalar",
  "rooms": "Ev ve Odalar",
  "shops": "Dükkanlar",
  "buildings": "Binalar ve Yerler",
  "places": "Binalar ve Yerler",
  "kitchen": "Mutfak Eşyaları",
  "celebrations": "Kutlamalar",
  "animals": "Hayvanlar",
  "food": "Yiyecekler",
};

const WORD_CATEGORY_OVERRIDES: Record<string, string> = {
  // Countries vs Nationalities (clear separation for "Ülkeleri bul!")
  "türkiye": "Ülkeler",
  "turkey": "Ülkeler",
  "england": "Ülkeler",
  "germany": "Ülkeler",
  "france": "Ülkeler",
  "spain": "Ülkeler",
  "japan": "Ülkeler",
  "italy": "Ülkeler",
  "usa": "Ülkeler",
  "united states": "Ülkeler",
  "uk": "Ülkeler",
  "russia": "Ülkeler",
  "china": "Ülkeler",
  "brazil": "Ülkeler",
  "greece": "Ülkeler",
  "canada": "Ülkeler",
  "australia": "Ülkeler",

  "turkish": "Milletler",
  "english": "Milletler",
  "german": "Milletler",
  "french": "Milletler",
  "spanish": "Milletler",
  "japanese": "Milletler",
  "italian": "Milletler",
  "american": "Milletler",
  "british": "Milletler",
  "russian": "Milletler",
  "chinese": "Milletler",
  "brazilian": "Milletler",
  "greek": "Milletler",
  "canadian": "Milletler",
  "australian": "Milletler",

  // Concrete Exam Set & Adjectives splits
  "smartboard": "Okul Eşyaları",
  "globe": "Okul Eşyaları",
  "calculator": "Okul Eşyaları",
  "device": "Okul Eşyaları",
  "take a nap": "Günlük Rutinler",
  "arrive at school": "Günlük Rutinler",
  "do homework": "Günlük Rutinler",
  "skateboard": "Sporlar",
  "jump": "Sporlar",
  "jogging": "Sporlar",
  "life jacket": "Kıyafetler",
  "frightening": "Film ve Sinema",
  "boring": "Film ve Sinema",
  "exciting": "Film ve Sinema",
  "character": "Film ve Sinema",
  "ticket": "Film ve Sinema",
  "cinema": "Film ve Sinema",
  "location": "Binalar ve Yerler",

  // Personality vs Place adjectives
  "hardworking": "Kişilik Sıfatları",
  "lazy": "Kişilik Sıfatları",
  "clever": "Kişilik Sıfatları",
  "polite": "Kişilik Sıfatları",
  "rude": "Kişilik Sıfatları",
  "friendly": "Kişilik Sıfatları",
  "helpful": "Kişilik Sıfatları",
  "fun": "Kişilik Sıfatları",
  "brave": "Kişilik Sıfatları",
  "honest": "Kişilik Sıfatları",
  "bright": "Kişilik Sıfatları",
  "amusing": "Kişilik Sıfatları",
  "crowded": "Yer Sıfatları",
  "quiet": "Yer Sıfatları",
  "modern": "Yer Sıfatları",
  "historic": "Yer Sıfatları",
  "spacious": "Yer Sıfatları",
  "cozy": "Yer Sıfatları",
  "cosy": "Yer Sıfatları",
  "clean": "Yer Sıfatları",
  "noisy": "Yer Sıfatları",
};

const KNOWN_SEMANTIC_CATEGORIES_TR = new Set<string>([
  ...Object.values(TOPIC_TO_CATEGORY_TR),
  ...Object.values(WORD_CATEGORY_OVERRIDES),
]);

const CATEGORY_PROMPT_TR: Record<string, string> = {
  "Okul Eşyaları": "Okul eşyalarını bul!",
  "Günlük Rutinler": "Günlük rutin işleri bul!",
  "Ülkeler": "Ülkeleri bul!",
  "Milletler": "Milletleri bul!",
  "Dersler": "Ders adlarını bul!",
  "Okul Kulüpleri": "Okul kulüplerini bul!",
  "Okul ve Sınıf Kuralları": "Okul ve sınıf kurallarını bul!",
  "Kişisel Eşyalar": "Kişisel eşyaları bul!",
  "Hobiler": "Hobileri bul!",
  "Film ve Sinema": "Film ve sinema kelimelerini bul!",
  "Vücut Bölümleri": "Vücut bölümlerini bul!",
  "Dış Görünüş": "Dış görünüş kelimelerini bul!",
  "Aile Üyeleri": "Aile üyelerini bul!",
  "Meslekler": "Meslekleri bul!",
  "Kıyafetler": "Kıyafetleri bul!",
  "Giyinme Fiilleri": "Giyinme fiillerini bul!",
  "Hava Durumu": "Hava durumu kelimelerini bul!",
  "Sporlar": "Sporları bul!",
  "Sağlık": "Sağlık kelimelerini bul!",
  "Ev ve Odalar": "Ev ve oda kelimelerini bul!",
  "Dükkanlar": "Dükkanları bul!",
  "Binalar ve Yerler": "Binaları ve yerleri bul!",
  "Mutfak Eşyaları": "Mutfak eşyalarını bul!",
  "Kutlamalar": "Kutlama kelimelerini bul!",
  "Kişilik Sıfatları": "Kişilik sıfatlarını bul!",
  "Yer Sıfatları": "Yer sıfatlarını bul!",
  "Hayvanlar": "Hayvanları bul!",
  "Yiyecekler": "Yiyecekleri bul!",
};

export const CATEGORY_ROTATION_PRIORITY: string[] = [
  "Okul Eşyaları",
  "Günlük Rutinler",
  "Ülkeler",
  "Vücut Bölümleri",
  "Meslekler",
  "Kıyafetler",
  "Hava Durumu",
  "Aile Üyeleri",
  "Sporlar",
  "Sağlık",
  "Mutfak Eşyaları",
  "Dükkanlar",
  "Ev ve Odalar",
  "Binalar ve Yerler",
  "Kutlamalar",
  "Film ve Sinema",
  "Dersler",
  "Okul Kulüpleri",
  "Hobiler",
  "Kişisel Eşyalar",
  "Milletler",
  "Okul ve Sınıf Kuralları",
  "Dış Görünüş",
  "Giyinme Fiilleri",
  "Kişilik Sıfatları",
  "Yer Sıfatları",
];

const CATEGORY_TR: Record<string, string> = {
  animals: "Hayvanları bul!",
  food: "Yiyecekleri bul!",
  school: "Okul eşyalarını bul!",
  weather: "Hava durumu kelimelerini bul!",
  hobbies: "Hobileri bul!",
  places: "Binaları ve yerleri bul!",
};

export function normalizeCategoryKey(value?: string | null): string {
  return (value ?? "")
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/\s+/g, " ");
}

/**
 * Returns true for internal/technical pool labels that must never be shown
 * to students as a target category heading.
 */
export function isTechnicalCategory(value?: string | null): boolean {
  const key = normalizeCategoryKey(value);
  if (!key) return true;
  if (TECHNICAL_CATEGORY_KEYS.has(key)) return true;
  if (
    key.includes("ortak havuz") ||
    key.includes("kelime havuzu") ||
    key.includes("exam set") ||
    key.includes("sınav seti")
  ) {
    return true;
  }
  return false;
}

/**
 * Returns true when a label represents a broad curriculum unit (e.g.
 * "1. Ünite: Okul Yaşamı", "School Life") rather than a semantic word category.
 */
export function isUnitCategoryLabel(value?: string | null): boolean {
  const raw = (value ?? "").trim();
  if (!raw) return false;
  const key = normalizeCategoryKey(raw);
  const keyEn = raw.toLowerCase();
  if (/\bünite\b|\bunite\b|\bunit\s*\d/.test(key)) return true;

  for (const unit of UNIT_LESSONS) {
    const trKey = normalizeCategoryKey(unit.titleTr);
    const enKey = unit.titleEn.trim().toLowerCase();
    const slugKey = unit.slug.trim().toLowerCase();
    if (key === trKey || keyEn === enKey || keyEn === slugKey) {
      return true;
    }
  }
  return false;
}

/**
 * Maps a raw unit slug/title (e.g. "school-life", "Okul Yaşamı", "School Life")
 * to its friendly numbered Turkish display title (e.g. "1. Ünite: Okul Yaşamı").
 */
export function resolveUnitDisplayTitle(category?: string | null): string | null {
  const raw = (category ?? "").trim();
  if (!raw || isTechnicalCategory(raw)) return null;

  const key = normalizeCategoryKey(raw);
  const keyEn = raw.trim().toLowerCase();

  for (const unit of UNIT_LESSONS) {
    const trKey = normalizeCategoryKey(unit.titleTr);
    const enKey = unit.titleEn.trim().toLowerCase();
    const slugKey = unit.slug.trim().toLowerCase();
    const fullLabelKey = normalizeCategoryKey(`${unit.number}. ünite: ${unit.titleTr}`);

    if (
      key === trKey ||
      key === fullLabelKey ||
      keyEn === enKey ||
      keyEn === slugKey ||
      key.includes(trKey) ||
      keyEn.includes(enKey)
    ) {
      return `${unit.number}. Ünite: ${unit.titleTr}`;
    }
  }

  return null;
}

/**
 * Maps each curriculum word (lowercased English text) to a clean Turkish
 * semantic category name (never a broad unit name or "Exam Set").
 */
const VOCAB_TO_CATEGORY_MAP = (() => {
  const map = new Map<string, string>();
  for (const [wordEn, catTr] of Object.entries(WORD_CATEGORY_OVERRIDES)) {
    map.set(wordEn.trim().toLowerCase(), catTr);
  }
  for (const unit of UNIT_LESSONS) {
    for (const item of unit.vocabulary) {
      const k = item.en.trim().toLowerCase();
      if (!k || map.has(k)) continue;
      const topicKey = item.topic.trim().toLowerCase();
      const mapped = TOPIC_TO_CATEGORY_TR[topicKey];
      if (mapped) {
        map.set(k, mapped);
      }
    }
  }
  return map;
})();

/**
 * Resolves a word to its clear Turkish semantic category (e.g. "Okul Eşyaları",
 * "Günlük Rutinler", "Ülkeler"). Ignores technical pool names and broad unit labels.
 */
export function resolveSemanticCategoryForWord(word: Word): string {
  const enKey = word.en.trim().toLowerCase();
  const override = WORD_CATEGORY_OVERRIDES[enKey];
  if (override) return override;

  const mappedFromCurriculum = VOCAB_TO_CATEGORY_MAP.get(enKey);
  if (mappedFromCurriculum) return mappedFromCurriculum;

  const rawCat = (word.category ?? "").trim();
  if (!rawCat || isTechnicalCategory(rawCat) || isUnitCategoryLabel(rawCat)) {
    return "";
  }

  const topicMapped = TOPIC_TO_CATEGORY_TR[rawCat.toLowerCase()];
  if (topicMapped) return topicMapped;

  if (KNOWN_SEMANTIC_CATEGORIES_TR.has(rawCat)) return rawCat;

  return rawCat;
}

/**
 * Compatibility alias that returns the word's semantic category.
 */
export function inferUnitCategoryForWord(word: Word): string {
  return resolveSemanticCategoryForWord(word);
}

/**
 * Builds the full semantic-category word list directly from UNIT_LESSONS,
 * used as fallback/supplement whenever incoming DB words lack enough categories.
 */
export function getCurriculumSemanticWords(): Word[] {
  const seen = new Set<string>();
  const list: Word[] = [];
  for (const unit of UNIT_LESSONS) {
    for (const item of unit.vocabulary) {
      const w: Word = {
        id: item.id,
        en: item.en,
        tr: item.tr,
        category: item.topic,
      };
      const cat = resolveSemanticCategoryForWord(w);
      if (!cat) continue;
      const enKey = item.en.trim().toLowerCase();
      if (seen.has(enKey)) continue;
      seen.add(enKey);
      list.push({ ...w, category: cat });
    }
  }
  return list;
}

function shuffleArr<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Prepares the enriched word pool and ordered semantic category rotation
 * for Köstebek Yakala. Guarantees at least 3 rich semantic categories
 * (e.g. Okul Eşyaları → Günlük Rutinler → Ülkeler) whenever possible.
 */
export function buildSemanticCategoryDeck(
  incomingWords: Word[],
  incomingDistractors: Word[],
  runSeed = 0
): {
  pool: Word[];
  categories: string[];
} {
  const enrich = (list: Word[]): Word[] =>
    list
      .map((w) => {
        const cat = resolveSemanticCategoryForWord(w);
        return cat ? { ...w, category: cat } : { ...w, category: "" };
      })
      .filter((w) => Boolean(w.category));

  const enrichedIncoming = enrich(incomingWords);
  const enrichedExt = enrich(incomingDistractors);

  const countByCat = (list: Word[]) => {
    const counts = new Map<string, number>();
    for (const w of list) {
      if (!w.category) continue;
      counts.set(w.category, (counts.get(w.category) ?? 0) + 1);
    }
    return counts;
  };

  // Dedupe merged pool by lowercased English word (incoming words take precedence for images/IDs)
  const seenEn = new Set<string>();
  const pool: Word[] = [];
  const pushUnique = (w: Word) => {
    const key = w.en.trim().toLowerCase();
    if (!key || seenEn.has(key)) return;
    seenEn.add(key);
    pool.push(w);
  };

  for (const w of enrichedIncoming) pushUnique(w);
  for (const w of enrichedExt) pushUnique(w);

  const mergedCounts = countByCat(pool);
  const qualifyingFromIncoming = Array.from(countByCat(enrichedIncoming).entries())
    .filter(([, count]) => count >= 3)
    .map(([cat]) => cat);

  // If the incoming selection doesn't have enough distinct semantic categories,
  // supplement from the full curriculum semantic deck so rounds always rotate cleanly.
  if (qualifyingFromIncoming.length < 3) {
    for (const w of getCurriculumSemanticWords()) {
      pushUnique(w);
    }
  }

  const finalCounts = countByCat(pool);
  const availableCats = Array.from(finalCounts.entries())
    .filter(([, count]) => count >= 3)
    .map(([cat]) => cat);

  const availableSet = new Set(availableCats);
  const preferred = CATEGORY_ROTATION_PRIORITY.filter((cat) => availableSet.has(cat));
  const extras = shuffleArr(availableCats.filter((cat) => !CATEGORY_ROTATION_PRIORITY.includes(cat)));

  let ordered: string[];
  if (runSeed === 0 && preferred.length >= 3) {
    // First play highlights classic, super-clear rounds: Okul Eşyaları → Günlük Rutinler → Ülkeler
    const head = preferred.slice(0, 3);
    const tail = shuffleArr([...preferred.slice(3), ...extras]);
    ordered = [...head, ...tail];
  } else {
    // Replays rotate smoothly while still opening with familiar concrete categories
    const allPreferred = shuffleArr(preferred);
    ordered = [...allPreferred, ...extras];
  }

  // Fallback if a tiny custom set somehow had fewer than 3 categories with >= 3 items
  if (ordered.length === 0) {
    ordered = Array.from(mergedCounts.keys());
  }

  return { pool, categories: ordered };
}

/**
 * Produces a student-friendly Turkish goal prompt for the target semantic category.
 */
export function getCategoryPrompt(category?: string | null): string {
  const raw = (category ?? "").trim();
  if (!raw || isTechnicalCategory(raw)) {
    return "Doğru kategorideki kelimelere dokun!";
  }

  const direct = CATEGORY_PROMPT_TR[raw];
  if (direct) return direct;

  const topicMapped = TOPIC_TO_CATEGORY_TR[raw.toLowerCase()];
  if (topicMapped && CATEGORY_PROMPT_TR[topicMapped]) {
    return CATEGORY_PROMPT_TR[topicMapped];
  }

  const mapped = CATEGORY_TR[raw.toLowerCase()];
  if (mapped) return mapped;

  if (normalizeCategoryKey(raw).includes("bul") || normalizeCategoryKey(raw).includes("yakala")) {
    return raw.endsWith("!") ? raw : `${raw}!`;
  }

  return `${raw} kelimelerini bul!`;
}

/**
 * Produces a short, readable semantic category label for wrong-answer hints,
 * or null if the category is unknown/technical.
 */
export function getFriendlyShortCategory(category?: string | null): string | null {
  const raw = (category ?? "").trim();
  if (!raw || isTechnicalCategory(raw) || isUnitCategoryLabel(raw)) return null;

  const topicMapped = TOPIC_TO_CATEGORY_TR[raw.toLowerCase()];
  if (topicMapped) return topicMapped;

  return raw;
}

export interface ActiveMole {
  holeIndex: number;
  word: Word;
  isTarget: boolean;
  spawnedAt: number;
  expiresAt: number;
  caught: boolean;
  tapResult?: "correct" | "wrong";
}

export function pickNextHole(
  totalHoles: number,
  occupiedHoles: Set<number>,
  lastHoleIndex: number | null
): number | null {
  const candidates: number[] = [];
  for (let i = 0; i < totalHoles; i++) {
    if (occupiedHoles.has(i)) continue;
    if (i === lastHoleIndex && totalHoles > 1) continue;
    candidates.push(i);
  }
  if (candidates.length === 0) return null;
  return candidates[Math.floor(Math.random() * candidates.length)];
}

/**
 * Picks the next mole word with a tightly balanced ~50% target / ~50% distractor split.
 * Prevents long runs of only targets or only distractors and avoids repeating active words.
 */
export function pickNextMoleCandidate(
  targetPool: Word[],
  distractorPool: Word[],
  lastWordId: string | null,
  targetRatio = 0.5,
  options?: {
    targetSpawned?: number;
    distractorSpawned?: number;
    activeWordIds?: Set<string>;
  }
): { word: Word; isTarget: boolean } | null {
  const hasTargets = targetPool.length > 0;
  const hasDistractors = distractorPool.length > 0;
  if (!hasTargets && !hasDistractors) return null;

  let wantTarget: boolean;
  if (hasTargets && hasDistractors) {
    const tCount = options?.targetSpawned ?? 0;
    const dCount = options?.distractorSpawned ?? 0;
    const diff = tCount - dCount;
    if (diff >= 2) {
      wantTarget = false;
    } else if (diff <= -2) {
      wantTarget = true;
    } else {
      const nudgedRatio = Math.max(0.2, Math.min(0.8, targetRatio - diff * 0.15));
      wantTarget = Math.random() < nudgedRatio;
    }
  } else {
    wantTarget = hasTargets;
  }

  const chosenPool = wantTarget ? targetPool : distractorPool;
  const activeIds = options?.activeWordIds;
  const notVisible = chosenPool.filter(
    (w) => w.id !== lastWordId && !(activeIds && activeIds.has(w.id))
  );
  const notLast =
    notVisible.length > 0
      ? notVisible
      : chosenPool.filter((w) => w.id !== lastWordId);
  const finalPool = notLast.length > 0 ? notLast : chosenPool;
  const word = finalPool[Math.floor(Math.random() * finalPool.length)];
  return word ? { word, isTarget: wantTarget } : null;
}

export function pickNextWord(
  words: Word[],
  targetCategory: string,
  lastWordId: string | null
): Word | null {
  if (words.length === 0) return null;
  const normalizedTarget = normalizeCategoryKey(targetCategory);
  const targetPool = words.filter(
    (w) => normalizeCategoryKey(w.category) === normalizedTarget
  );
  const distractorPool = words.filter(
    (w) => normalizeCategoryKey(w.category) !== normalizedTarget
  );
  const candidate = pickNextMoleCandidate(targetPool, distractorPool, lastWordId, 0.5);
  if (candidate) return candidate.word;
  const fallback = words.filter((w) => w.id !== lastWordId);
  if (fallback.length === 0) return words[0];
  return fallback[Math.floor(Math.random() * fallback.length)];
}
