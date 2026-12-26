export type PronunciationMatchStatus = "exact" | "close" | "wrong";

export interface PronunciationEvaluation {
  status: PronunciationMatchStatus;
  normalizedTarget: string;
  spokenText: string;
  normalizedSpoken: string;
  similarity: number;
  distance: number;
  xpEarned: number;
  feedback: string;
}

export const PRONUNCIATION_XP_REWARD = 10;

export function normalizePronunciationText(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:"'’`()\[\]{}\-_\/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);

  for (let j = 0; j <= n; j += 1) {
    prev[j] = j;
  }

  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j += 1) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost
      );
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }

  return prev[n];
}

export function evaluatePronunciation(
  targetWord: string,
  rawCandidates: string[]
): PronunciationEvaluation {
  const cleanTarget = targetWord.trim();
  const normalizedTarget = normalizePronunciationText(cleanTarget);

  const candidates = rawCandidates
    .map((c) => c.trim())
    .filter(Boolean);

  if (!normalizedTarget || candidates.length === 0) {
    return {
      status: "wrong",
      normalizedTarget,
      spokenText: "",
      normalizedSpoken: "",
      similarity: 0,
      distance: normalizedTarget.length,
      xpEarned: 0,
      feedback: "Ses net algılanamadı. Mikrofona yaklaşıp tekrar dener misin?",
    };
  }

  // Exact match check across all Web Speech API alternatives
  for (const candidate of candidates) {
    const norm = normalizePronunciationText(candidate);
    if (norm === normalizedTarget) {
      return {
        status: "exact",
        normalizedTarget,
        spokenText: candidate,
        normalizedSpoken: norm,
        similarity: 1,
        distance: 0,
        xpEarned: PRONUNCIATION_XP_REWARD,
        feedback: "Harika Telaffuz! Doğru söyledin",
      };
    }
  }

  // Pick closest alternative for helpful coaching feedback
  let bestCandidate = candidates[0];
  let bestNorm = normalizePronunciationText(bestCandidate);
  let bestDistance = levenshteinDistance(bestNorm, normalizedTarget);
  let bestSimilarity =
    1 -
    bestDistance /
      Math.max(normalizedTarget.length, bestNorm.length, 1);

  for (let i = 1; i < candidates.length; i += 1) {
    const candidate = candidates[i];
    const norm = normalizePronunciationText(candidate);
    const dist = levenshteinDistance(norm, normalizedTarget);
    const sim =
      1 - dist / Math.max(normalizedTarget.length, norm.length, 1);
    if (sim > bestSimilarity) {
      bestCandidate = candidate;
      bestNorm = norm;
      bestDistance = dist;
      bestSimilarity = sim;
    }
  }

  const clampedSim = Math.max(0, Math.min(1, bestSimilarity));
  const isClose =
    clampedSim >= 0.45 ||
    (normalizedTarget.length >= 2 && bestDistance <= 2);

  if (isClose) {
    return {
      status: "close",
      normalizedTarget,
      spokenText: bestCandidate,
      normalizedSpoken: bestNorm,
      similarity: Math.round(clampedSim * 100) / 100,
      distance: bestDistance,
      xpEarned: 0,
      feedback: `Biraz daha net dene! Sen '${bestNorm || bestCandidate}' dedin, doğrusu '${normalizedTarget}'`,
    };
  }

  return {
    status: "wrong",
    normalizedTarget,
    spokenText: bestCandidate,
    normalizedSpoken: bestNorm,
    similarity: Math.round(clampedSim * 100) / 100,
    distance: bestDistance,
    xpEarned: 0,
    feedback: `Biraz daha net dene! Sen '${bestNorm || bestCandidate}' dedin, doğrusu '${normalizedTarget}'`,
  };
}
