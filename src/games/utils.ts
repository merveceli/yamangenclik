import type { GameResult, GameReward, Word } from "@/games/types";

/**
 * Shared reward calculator. Games must never compute stars or XP themselves.
 */
export function calcReward(result: GameResult): GameReward {
  const total = result.correct + result.wrong;
  if (total <= 0) {
    return { stars: 0, xp: 0 };
  }

  const accuracy = result.correct / total;
  let stars = 1;
  if (accuracy >= 0.9 && result.correct >= 3) {
    stars = 3;
  } else if (accuracy >= 0.6 && result.correct >= 2) {
    stars = 2;
  } else if (result.correct === 0) {
    stars = 0;
  }

  const xp = Math.max(0, result.correct * 10 + stars * 5);
  return { stars, xp };
}

/**
 * Generates `n` unique options: 1 correct word + (n - 1) distractors.
 * Distractors prefer the same category, are unique, and never match the correct word.
 */
export function makeOptions(word: Word, pool: Word[], n = 4): Word[] {
  if (n <= 1) return [word];

  const normalizedCorrect = word.en.trim().toLowerCase();
  const seenEn = new Set<string>([normalizedCorrect]);

  const sameCategory: Word[] = [];
  const otherCategory: Word[] = [];

  for (const candidate of pool) {
    if (candidate.id === word.id) continue;
    const key = candidate.en.trim().toLowerCase();
    if (seenEn.has(key)) continue;
    seenEn.add(key);

    if (candidate.category === word.category) {
      sameCategory.push(candidate);
    } else {
      otherCategory.push(candidate);
    }
  }

  const shuffle = <T,>(arr: T[]): T[] => {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  };

  const distractors = [
    ...shuffle(sameCategory),
    ...shuffle(otherCategory),
  ].slice(0, n - 1);

  return shuffle([word, ...distractors]);
}
