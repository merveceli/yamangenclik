import type { Difficulty, Word } from "@/games/types";
import { makeCrossUnitOptions } from "@/games/utils";

export interface PlaneDifficultyConfig {
  speedPxPerSec: number;
  lanes: number;
  lives: number;
}

export const PLANE_DIFFICULTY: Record<Difficulty, PlaneDifficultyConfig> = {
  easy: { speedPxPerSec: 120, lanes: 3, lives: 5 },
  medium: { speedPxPerSec: 180, lanes: 4, lives: 3 },
  hard: { speedPxPerSec: 240, lanes: 5, lives: 3 },
};

export const TOTAL_PLANE_QUESTIONS = 10;

export interface CloudOption {
  word: Word;
  isCorrect: boolean;
  lane: number;
  x: number;
  y: number;
  width: number;
  height: number;
  hit: boolean;
}

export function buildLaneClouds(
  target: Word,
  pool: Word[],
  lanes: number,
  canvasWidth: number,
  canvasHeight: number,
  distractorPool?: Word[]
): CloudOption[] {
  const options = makeCrossUnitOptions(target, pool, distractorPool, lanes);
  const laneHeight = canvasHeight / lanes;

  return options.map((word, lane) => ({
    word,
    isCorrect:
      word.id === target.id ||
      word.en.trim().toLowerCase() === target.en.trim().toLowerCase(),
    lane,
    x: canvasWidth + 90,
    y: lane * laneHeight + laneHeight / 2,
    width: 132,
    height: Math.min(54, laneHeight * 0.72),
    hit: false,
  }));
}

export function calcPlaneScore(
  planeY: number,
  cloudY: number,
  cloudHeight: number,
  streak: number
): { points: number; nextStreak: number } {
  const dist = Math.abs(planeY - cloudY);
  const closeness = Math.max(0, 1 - dist / Math.max(1, cloudHeight / 2));
  const centerBonus = Math.round(closeness * 50);
  const nextStreak = streak + 1;
  const mult = nextStreak >= 3 ? 2 : 1;
  return {
    points: (100 + centerBonus) * mult,
    nextStreak,
  };
}
