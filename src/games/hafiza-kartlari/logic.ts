import type { Difficulty, Word } from "@/games/types";

export type MemoryPairMode = "en-tr" | "en-image";

export interface MemoryDifficultyConfig {
  cardCount: number;
  timeLimitSec: number | null;
  mismatchDelayMs: number;
}

export const MEMORY_DIFFICULTY: Record<Difficulty, MemoryDifficultyConfig> = {
  easy: { cardCount: 12, timeLimitSec: null, mismatchDelayMs: 1200 },
  medium: { cardCount: 16, timeLimitSec: null, mismatchDelayMs: 900 },
  hard: { cardCount: 20, timeLimitSec: 120, mismatchDelayMs: 900 },
};

export interface MemoryCard {
  uid: string;
  wordId: string;
  en: string;
  tr: string;
  category?: string;
  label: string;
  imageKey?: string;
  imageUrl?: string | null;
  side: "en" | "match";
  flipped: boolean;
  matched: boolean;
}

export function buildMemoryDeck(
  words: Word[],
  cardCount: number,
  mode: MemoryPairMode
): MemoryCard[] {
  const pairCount = Math.floor(cardCount / 2);
  const selected = words.slice(0, pairCount);
  const cards: MemoryCard[] = [];

  for (const w of selected) {
    cards.push({
      uid: `${w.id}-en`,
      wordId: w.id,
      en: w.en,
      tr: w.tr,
      category: w.category,
      label: w.en,
      imageUrl: w.imageUrl ?? null,
      side: "en",
      flipped: false,
      matched: false,
    });
    cards.push({
      uid: `${w.id}-match`,
      wordId: w.id,
      en: w.en,
      tr: w.tr,
      category: w.category,
      label: w.tr,
      imageKey: mode === "en-image" ? w.imageKey : undefined,
      imageUrl: w.imageUrl ?? null,
      side: "match",
      flipped: false,
      matched: false,
    });
  }

  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [cards[i], cards[j]] = [cards[j], cards[i]];
  }
  return cards;
}

export function calcMemoryScore(
  matchedPairs: number,
  moves: number,
  elapsedSec: number
): number {
  const extraMoves = Math.max(0, moves - matchedPairs);
  const base = Math.max(matchedPairs * 30, matchedPairs * 100 - extraMoves * 10);
  const timeBonus = Math.max(0, 60 - Math.floor(elapsedSec / 2));
  return base + timeBonus;
}
