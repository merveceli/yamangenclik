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

function normalizeWordKey(value?: string | null): string {
  return (value ?? "").trim().toLowerCase();
}

function shuffleItems<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function isSameMeaning(a: Word, b: Word): boolean {
  const aEn = normalizeWordKey(a.en);
  const bEn = normalizeWordKey(b.en);
  const aTr = normalizeWordKey(a.tr);
  const bTr = normalizeWordKey(b.tr);
  return a.id === b.id || (Boolean(aEn) && aEn === bEn) || (Boolean(aTr) && aTr === bTr);
}

/**
 * Splits words into:
 * 1) `targets`: words belonging to the selected unit/category.
 * 2) `distractors`: words from OTHER units (or distinct-meaning fallback if only 1 unit exists).
 */
export function splitTargetAndDistractors(
  targetWords: Word[],
  externalDistractors: Word[] | undefined,
  targetCategory?: string | null
): {
  targets: Word[];
  distractors: Word[];
  usedFallbackMeaning: boolean;
} {
  const normalizedTargetCat = normalizeWordKey(targetCategory);

  let targets = targetWords;
  let internalOtherCat: Word[] = [];

  if (normalizedTargetCat) {
    const matched = targetWords.filter(
      (w) => normalizeWordKey(w.category) === normalizedTargetCat
    );
    const nonMatched = targetWords.filter(
      (w) => normalizeWordKey(w.category) !== normalizedTargetCat
    );
    if (matched.length > 0) {
      targets = matched;
      internalOtherCat = nonMatched;
    }
  }

  const targetIds = new Set(targets.map((w) => w.id));
  const targetEns = new Set(targets.map((w) => normalizeWordKey(w.en)).filter(Boolean));
  const targetTrs = new Set(targets.map((w) => normalizeWordKey(w.tr)).filter(Boolean));

  const seenDistractorEn = new Set<string>();
  const otherUnitDistractors: Word[] = [];

  const pushUniqueDistractor = (w: Word, bucket: Word[]) => {
    const enKey = normalizeWordKey(w.en);
    const trKey = normalizeWordKey(w.tr);
    if (targetIds.has(w.id)) return;
    if (enKey && targetEns.has(enKey)) return;
    if (trKey && targetTrs.has(trKey)) return;
    if (enKey && seenDistractorEn.has(enKey)) return;
    if (enKey) seenDistractorEn.add(enKey);
    bucket.push(w);
  };

  for (const w of externalDistractors ?? []) {
    const wCat = normalizeWordKey(w.category);
    if (normalizedTargetCat && wCat && wCat === normalizedTargetCat) continue;
    pushUniqueDistractor(w, otherUnitDistractors);
  }
  for (const w of internalOtherCat) {
    pushUniqueDistractor(w, otherUnitDistractors);
  }

  if (otherUnitDistractors.length > 0) {
    return {
      targets,
      distractors: otherUnitDistractors,
      usedFallbackMeaning: false,
    };
  }

  // Fallback: single-unit DB where no other unit words exist.
  // Select words with distinct meanings from the active target word pool.
  const fallbackPool: Word[] = [];
  for (const w of externalDistractors ?? []) {
    pushUniqueDistractor(w, fallbackPool);
  }

  if (fallbackPool.length > 0) {
    return {
      targets,
      distractors: fallbackPool,
      usedFallbackMeaning: true,
    };
  }

  // Last-resort single-unit split: separate distinct-meaning subset as distractors
  // so category-style games never show 100% correct targets.
  if (targets.length >= 2) {
    const uniqueByMeaning: Word[] = [];
    const seenTr = new Set<string>();
    for (const w of targets) {
      const trKey = normalizeWordKey(w.tr);
      if (trKey && seenTr.has(trKey)) continue;
      if (trKey) seenTr.add(trKey);
      uniqueByMeaning.push(w);
    }
    if (uniqueByMeaning.length >= 2) {
      const half = Math.ceil(uniqueByMeaning.length / 2);
      return {
        targets: uniqueByMeaning.slice(0, half),
        distractors: uniqueByMeaning.slice(half),
        usedFallbackMeaning: true,
      };
    }
  }

  return {
    targets,
    distractors: [],
    usedFallbackMeaning: true,
  };
}

/**
 * Generates `n` unique options: 1 correct word + (n - 1) distractors.
 * Prefers distractors from OTHER units (`distractorPool` / different category),
 * falling back to distinct-meaning words when only one unit exists.
 */
export function makeCrossUnitOptions(
  word: Word,
  targetPool: Word[],
  distractorPool: Word[] | undefined,
  n = 4
): Word[] {
  if (n <= 1) return [word];

  const wordCat = normalizeWordKey(word.category);
  const seenEn = new Set<string>([normalizeWordKey(word.en)]);
  const seenTr = new Set<string>([normalizeWordKey(word.tr)]);

  const priority1OtherUnitExt: Word[] = [];
  const priority2OtherExt: Word[] = [];
  const priority3OtherUnitTarget: Word[] = [];
  const priority4DistinctMeaningTarget: Word[] = [];

  const canUse = (candidate: Word): boolean => {
    if (isSameMeaning(candidate, word)) return false;
    const enKey = normalizeWordKey(candidate.en);
    const trKey = normalizeWordKey(candidate.tr);
    if (!enKey || seenEn.has(enKey)) return false;
    if (trKey && seenTr.has(trKey)) return false;
    seenEn.add(enKey);
    if (trKey) seenTr.add(trKey);
    return true;
  };

  for (const candidate of distractorPool ?? []) {
    if (!canUse(candidate)) continue;
    const candCat = normalizeWordKey(candidate.category);
    if (candCat && wordCat && candCat !== wordCat) {
      priority1OtherUnitExt.push(candidate);
    } else {
      priority2OtherExt.push(candidate);
    }
  }

  for (const candidate of targetPool) {
    if (!canUse(candidate)) continue;
    const candCat = normalizeWordKey(candidate.category);
    if (candCat && wordCat && candCat !== wordCat) {
      priority3OtherUnitTarget.push(candidate);
    } else {
      priority4DistinctMeaningTarget.push(candidate);
    }
  }

  const distractors = [
    ...shuffleItems(priority1OtherUnitExt),
    ...shuffleItems(priority2OtherExt),
    ...shuffleItems(priority3OtherUnitTarget),
    ...shuffleItems(priority4DistinctMeaningTarget),
  ].slice(0, n - 1);

  return shuffleItems([word, ...distractors]);
}

