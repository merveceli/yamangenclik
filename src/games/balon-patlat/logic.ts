import type { Difficulty, Word } from "@/games/types";
import { makeCrossUnitOptions } from "@/games/utils";

export interface BalloonEntity {
  id: string;
  word: Word;
  isCorrect: boolean;
  x: number;
  y: number;
  radius: number;
  speed: number;
  swayPhase: number;
  swayAmp: number;
  color: string;
  popped: boolean;
}

export interface DifficultyConfig {
  balloonCount: number;
  speedPxPerSec: number;
  lives: number;
  swayAmp: number;
}

export const DIFFICULTY_CONFIG: Record<Difficulty, DifficultyConfig> = {
  easy: { balloonCount: 4, speedPxPerSec: 40, lives: 5, swayAmp: 0 },
  medium: { balloonCount: 5, speedPxPerSec: 70, lives: 3, swayAmp: 0 },
  hard: { balloonCount: 6, speedPxPerSec: 100, lives: 3, swayAmp: 22 },
};

const BALLOON_COLORS = [
  "#FF6F91",
  "#FFB347",
  "#38C194",
  "#7B6EF6",
  "#4BB4F5",
  "#FF8B5E",
];

export const TOTAL_QUESTIONS = 10;

export function buildQuestionBalloons(
  target: Word,
  pool: Word[],
  difficulty: Difficulty,
  canvasWidth: number,
  canvasHeight: number,
  reducedMotion: boolean,
  distractorPool?: Word[]
): BalloonEntity[] {
  const cfg = DIFFICULTY_CONFIG[difficulty];
  const options = makeCrossUnitOptions(
    target,
    pool,
    distractorPool,
    cfg.balloonCount
  );
  const speed = reducedMotion
    ? Math.max(25, cfg.speedPxPerSec * 0.55)
    : cfg.speedPxPerSec;
  const swayAmp = reducedMotion ? 0 : cfg.swayAmp;

  const padding = 48;
  const usableWidth = Math.max(200, canvasWidth - padding * 2);
  const step = usableWidth / Math.max(1, options.length);

  return options.map((word, idx) => {
    const radius = Math.max(32, Math.min(52, Math.floor(usableWidth / (options.length * 2.25))));
    const baseX = padding + step * idx + step / 2;
    const yOffset = (idx % 2) * 34;

    return {
      id: `${word.id}-${idx}`,
      word,
      isCorrect:
        word.id === target.id ||
        word.en.trim().toLowerCase() === target.en.trim().toLowerCase(),
      x: baseX,
      y: canvasHeight + radius + yOffset,
      radius, // diameter >= 60px (>= 56px)
      speed,
      swayPhase: idx * 1.1,
      swayAmp,
      color: BALLOON_COLORS[idx % BALLOON_COLORS.length],
      popped: false,
    };
  });
}

export function calcBalloonScore(
  balloonY: number,
  canvasHeight: number,
  streak: number
): { points: number; nextStreak: number; multiplier: number } {
  // Higher on screen = closer to top? Actually faster pop (lower y traveled) = higher bonus.
  const progress = Math.max(0, Math.min(1, balloonY / Math.max(1, canvasHeight)));
  const speedBonus = Math.round(progress * 50);
  const nextStreak = streak + 1;
  const multiplier = nextStreak >= 3 ? 2 : 1;
  const points = (100 + speedBonus) * multiplier;
  return { points, nextStreak, multiplier };
}
