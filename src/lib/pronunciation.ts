export type PronunciationMatchStatus = "exact" | "close" | "wrong";

export interface PronunciationEvaluation {
  status: PronunciationMatchStatus;
  isCorrect: boolean;
  matchType: "exact" | "fuzzy" | "soft_consonant" | "none";
  normalizedTarget: string;
  spokenText: string;
  normalizedSpoken: string;
  similarity: number;
  distance: number;
  xpEarned: number;
  feedback: string;
}

export const PRONUNCIATION_XP_REWARD = 10;
export const PRONUNCIATION_ACCEPT_SIMILARITY = 0.75;

const SOFT_CONSONANT_GROUPS: ReadonlyArray<ReadonlySet<string>> = [
  new Set(["d", "t"]),
  new Set(["b", "p"]),
  new Set(["g", "k"]),
  new Set(["s", "z", "c"]),
  new Set(["f", "v"]),
  new Set(["m", "n"]),
];

export function normalizePronunciationText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function areConfusableFinalConsonants(a: string, b: string): boolean {
  if (!a || !b || a === b) return false;
  return SOFT_CONSONANT_GROUPS.some((group) => group.has(a) && group.has(b));
}

function isShortWordSoftConsonantMatch(
  normalizedSpoken: string,
  normalizedTarget: string,
  distance: number
): boolean {
  if (distance !== 1) return false;
  if (normalizedTarget.length < 2 || normalizedTarget.length > 4) return false;
  if (normalizedSpoken.length !== normalizedTarget.length) return false;

  const prefixLen = normalizedTarget.length - 1;
  if (
    normalizedSpoken.slice(0, prefixLen) !==
    normalizedTarget.slice(0, prefixLen)
  ) {
    return false;
  }

  return areConfusableFinalConsonants(
    normalizedSpoken.charAt(prefixLen),
    normalizedTarget.charAt(prefixLen)
  );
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

export function calculatePronunciationSimilarity(
  spoken: string,
  target: string
): { distance: number; similarity: number } {
  const normSpoken = normalizePronunciationText(spoken);
  const normTarget = normalizePronunciationText(target);

  const directDist = levenshteinDistance(normSpoken, normTarget);
  const directSim =
    1 - directDist / Math.max(normTarget.length, normSpoken.length, 1);

  // Also compare with spaces stripped for compound words ("ice cream" vs "icecream")
  const compactSpoken = normSpoken.replace(/\s+/g, "");
  const compactTarget = normTarget.replace(/\s+/g, "");
  const compactDist = levenshteinDistance(compactSpoken, compactTarget);
  const compactSim =
    1 - compactDist / Math.max(compactTarget.length, compactSpoken.length, 1);

  if (compactSim > directSim) {
    return { distance: compactDist, similarity: Math.max(0, Math.min(1, compactSim)) };
  }
  return { distance: directDist, similarity: Math.max(0, Math.min(1, directSim)) };
}

export function evaluatePronunciation(
  targetWord: string,
  rawCandidates: string[]
): PronunciationEvaluation {
  const normalizedTarget = normalizePronunciationText(targetWord);

  const candidates = rawCandidates
    .map((c) => c.trim())
    .filter(Boolean)
    .slice(0, 5);

  if (!normalizedTarget || candidates.length === 0) {
    return {
      status: "wrong",
      isCorrect: false,
      matchType: "none",
      normalizedTarget,
      spokenText: "",
      normalizedSpoken: "",
      similarity: 0,
      distance: normalizedTarget.length,
      xpEarned: 0,
      feedback: "Ses net algılanamadı. Mikrofona yaklaşıp tekrar dener misin?",
    };
  }

  const compactTarget = normalizedTarget.replace(/\s+/g, "");

  // 1. Exact match check across all alternatives (0..4)
  for (const candidate of candidates) {
    const norm = normalizePronunciationText(candidate);
    if (!norm) continue;
    if (norm === normalizedTarget || norm.replace(/\s+/g, "") === compactTarget) {
      return {
        status: "exact",
        isCorrect: true,
        matchType: "exact",
        normalizedTarget,
        spokenText: candidate,
        normalizedSpoken: norm,
        similarity: 1,
        distance: 0,
        xpEarned: PRONUNCIATION_XP_REWARD,
        feedback: "Harika! Doğru söyledin",
      };
    }
  }

  // 2. Best similarity score across all alternatives
  let bestCandidate = candidates[0];
  let bestNorm = normalizePronunciationText(bestCandidate);
  let bestScore = calculatePronunciationSimilarity(bestNorm, normalizedTarget);
  let softMatch = isShortWordSoftConsonantMatch(
    bestNorm,
    normalizedTarget,
    bestScore.distance
  );

  for (let i = 1; i < candidates.length; i += 1) {
    const candidate = candidates[i];
    const norm = normalizePronunciationText(candidate);
    if (!norm) continue;
    const score = calculatePronunciationSimilarity(norm, normalizedTarget);
    const isSoft = isShortWordSoftConsonantMatch(
      norm,
      normalizedTarget,
      score.distance
    );

    if (
      (isSoft && !softMatch) ||
      (isSoft === softMatch && score.similarity > bestScore.similarity)
    ) {
      bestCandidate = candidate;
      bestNorm = norm;
      bestScore = score;
      softMatch = isSoft;
    }
  }

  const roundedSim = Math.round(bestScore.similarity * 100) / 100;

  // 3. Accept when similarity >= 0.75 OR short-word soft final consonant swap (e.g. cat/cad)
  if (bestScore.similarity >= PRONUNCIATION_ACCEPT_SIMILARITY || softMatch) {
    return {
      status: "exact",
      isCorrect: true,
      matchType: softMatch ? "soft_consonant" : "fuzzy",
      normalizedTarget,
      spokenText: bestCandidate,
      normalizedSpoken: bestNorm,
      similarity: roundedSim,
      distance: bestScore.distance,
      xpEarned: PRONUNCIATION_XP_REWARD,
      feedback: "Harika! Doğru söyledin",
    };
  }

  const isClose =
    bestScore.similarity >= 0.45 ||
    (normalizedTarget.length >= 2 && bestScore.distance <= 2);

  return {
    status: isClose ? "close" : "wrong",
    isCorrect: false,
    matchType: "none",
    normalizedTarget,
    spokenText: bestCandidate,
    normalizedSpoken: bestNorm,
    similarity: roundedSim,
    distance: bestScore.distance,
    xpEarned: 0,
    feedback: `Biraz daha net dene! Sen '${bestNorm || bestCandidate}' dedin, doğrusu '${normalizedTarget}'`,
  };
}
