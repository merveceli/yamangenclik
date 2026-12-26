import type { Difficulty, Word } from "@/games/types";

export interface MoleDifficultyConfig {
  cols: number;
  rows: number;
  stayMs: number;
  maxActive: number;
}

export const MOLE_DIFFICULTY: Record<Difficulty, MoleDifficultyConfig> = {
  easy: { cols: 3, rows: 3, stayMs: 2000, maxActive: 1 },
  medium: { cols: 3, rows: 3, stayMs: 1400, maxActive: 2 },
  hard: { cols: 4, rows: 3, stayMs: 1000, maxActive: 3 },
};

export const GAME_DURATION_SEC = 60;
export const CATEGORY_SWITCH_SEC = 20;

const CATEGORY_TR: Record<string, string> = {
  animals: "Hayvanları yakala",
  food: "Yiyecekleri yakala",
  school: "Okul eşyalarını yakala",
  weather: "Hava durumunu yakala",
  hobbies: "Hobileri yakala",
  places: "Yerleri yakala",
};

export function getCategoryPrompt(category: string): string {
  const key = category.trim();
  const mapped = CATEGORY_TR[key.toLowerCase()];
  if (mapped) return mapped;
  if (!key || key === "Genel") return "Doğru kelimeleri yakala";
  return `${key} kelimelerini yakala`;
}

export interface ActiveMole {
  holeIndex: number;
  word: Word;
  isTarget: boolean;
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
 * Picks the next mole word with an approximate 50% target / 50% distractor split.
 * Returns both the word and its authoritative `isTarget` classification.
 */
export function pickNextMoleCandidate(
  targetPool: Word[],
  distractorPool: Word[],
  lastWordId: string | null,
  targetRatio = 0.5
): { word: Word; isTarget: boolean } | null {
  const hasTargets = targetPool.length > 0;
  const hasDistractors = distractorPool.length > 0;
  if (!hasTargets && !hasDistractors) return null;

  let wantTarget: boolean;
  if (hasTargets && hasDistractors) {
    wantTarget = Math.random() < targetRatio;
  } else {
    wantTarget = hasTargets;
  }

  const chosenPool = wantTarget ? targetPool : distractorPool;
  const filtered = chosenPool.filter((w) => w.id !== lastWordId);
  const finalPool = filtered.length > 0 ? filtered : chosenPool;
  const word = finalPool[Math.floor(Math.random() * finalPool.length)];
  return word ? { word, isTarget: wantTarget } : null;
}

export function pickNextWord(
  words: Word[],
  targetCategory: string,
  lastWordId: string | null
): Word | null {
  if (words.length === 0) return null;
  const normalizedTarget = targetCategory.trim().toLowerCase();
  const targetPool = words.filter(
    (w) => (w.category ?? "").trim().toLowerCase() === normalizedTarget
  );
  const distractorPool = words.filter(
    (w) => (w.category ?? "").trim().toLowerCase() !== normalizedTarget
  );
  const candidate = pickNextMoleCandidate(targetPool, distractorPool, lastWordId, 0.5);
  if (candidate) return candidate.word;
  const fallback = words.filter((w) => w.id !== lastWordId);
  if (fallback.length === 0) return words[0];
  return fallback[Math.floor(Math.random() * fallback.length)];
}
