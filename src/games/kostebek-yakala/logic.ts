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
  expiresAt: number;
  caught: boolean;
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

export function pickNextWord(
  words: Word[],
  targetCategory: string,
  lastWordId: string | null
): Word | null {
  if (words.length === 0) return null;
  const normalizedTarget = targetCategory.trim().toLowerCase();
  const wantTarget = Math.random() < 0.55;
  const primary = words.filter((w) => {
    const wordCat = (w.category ?? "").trim().toLowerCase();
    return (
      w.id !== lastWordId &&
      (wantTarget ? wordCat === normalizedTarget : wordCat !== normalizedTarget)
    );
  });
  const pool =
    primary.length > 0
      ? primary
      : words.filter((w) => w.id !== lastWordId);
  if (pool.length === 0) return words[0];
  return pool[Math.floor(Math.random() * pool.length)];
}
