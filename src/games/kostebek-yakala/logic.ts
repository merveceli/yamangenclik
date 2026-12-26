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

const CATEGORY_TR: Record<string, string> = {
  animals: "Hayvanları yakala!",
  food: "Yiyecekleri yakala!",
  school: "Okul eşyalarını yakala!",
  weather: "Hava durumunu yakala!",
  hobbies: "Hobileri yakala!",
  places: "Yerleri yakala!",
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
  if (key.includes("ortak havuz") || key.includes("kelime havuzu")) return true;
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
 * Tries to infer a real curriculum unit title for a word whose DB category
 * was missing or set to a technical placeholder like "Ortak Havuz".
 */
const VOCAB_TO_UNIT_MAP = (() => {
  const map = new Map<string, string>();
  for (const unit of UNIT_LESSONS) {
    for (const item of unit.vocabulary) {
      const k = item.en.trim().toLowerCase();
      if (k && !map.has(k)) {
        map.set(k, unit.titleTr);
      }
    }
  }
  return map;
})();

export function inferUnitCategoryForWord(word: Word): string {
  if (!isTechnicalCategory(word.category)) {
    return word.category.trim();
  }
  const match = VOCAB_TO_UNIT_MAP.get(word.en.trim().toLowerCase());
  return match ?? "";
}

/**
 * Produces a student-friendly Turkish goal prompt.
 * Never outputs "Ortak havuz kelimelerini yakala".
 */
export function getCategoryPrompt(category?: string | null): string {
  const raw = (category ?? "").trim();
  if (!raw || isTechnicalCategory(raw)) {
    return "Hedef kelimeleri yakala!";
  }

  const unitTitle = resolveUnitDisplayTitle(raw);
  if (unitTitle) {
    return `${unitTitle} kelimelerini yakala!`;
  }

  const mapped = CATEGORY_TR[raw.toLowerCase()];
  if (mapped) return mapped;

  if (normalizeCategoryKey(raw).includes("yakala")) {
    return raw.endsWith("!") ? raw : `${raw}!`;
  }

  return `${raw} kelimelerini yakala!`;
}

/**
 * Produces a short, readable unit label for wrong-answer hints,
 * or null if the category is technical/unknown.
 */
export function getFriendlyShortCategory(category?: string | null): string | null {
  const raw = (category ?? "").trim();
  if (!raw || isTechnicalCategory(raw)) return null;

  const key = normalizeCategoryKey(raw);
  const keyEn = raw.toLowerCase();
  for (const unit of UNIT_LESSONS) {
    if (
      key === normalizeCategoryKey(unit.titleTr) ||
      key.includes(normalizeCategoryKey(unit.titleTr)) ||
      keyEn === unit.titleEn.toLowerCase() ||
      keyEn === unit.slug.toLowerCase()
    ) {
      return unit.titleTr;
    }
  }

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
