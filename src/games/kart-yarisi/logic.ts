import type { Difficulty, Word } from "@/games/types";

export const QUESTIONS_PER_LAP = 10;
export const TOTAL_LAPS = 3;
export const TOTAL_QUESTIONS = QUESTIONS_PER_LAP * TOTAL_LAPS;
export const POINTS_PER_CORRECT = 10;
export const MAX_LIVES = 3;
export const TURBO_DURATION_MS = 3000;
export const TURBO_ENERGY_MAX = 100;
export const TURBO_ENERGY_PER_CORRECT = 50;
export const TURBO_STREAK_BONUS = 10;
export const TOTAL_RACERS = 5;

export type LaneIndex = 0 | 1 | 2;
export type QuestionDirection = "en-to-tr" | "tr-to-en";

export interface RaceLaneOption {
  lane: LaneIndex;
  letter: "A" | "B" | "C";
  label: string;
  isCorrect: boolean;
}

export interface RaceQuestion {
  id: string;
  word: Word;
  direction: QuestionDirection;
  promptPrefix: string;
  promptHighlight: string;
  promptSuffix: string;
  options: [RaceLaneOption, RaceLaneOption, RaceLaneOption];
}

export interface LapInfo {
  currentLap: number;
  totalLaps: number;
  questionInLap: number;
  questionsInLap: number;
  overallProgress: number; // 0..1
}

export interface RaceRewardSummary {
  title: string;
  badge: string;
  tone: "gold" | "silver" | "bronze" | "finish";
}

const LANE_LETTERS: ["A", "B", "C"] = ["A", "B", "C"];

/**
 * Curated 5th-grade backup pool used only when the active unit has too few words
 * to fill 3 distinct options per race question.
 */
const BACKUP_RACE_WORDS: Word[] = [
  { id: "kr_b_1", en: "Meaningful", tr: "anlamlı", category: "2. Ünite" },
  { id: "kr_b_2", en: "Keep secret", tr: "sır tutmak", category: "Sınav" },
  { id: "kr_b_3", en: "Improve", tr: "geliştirmek", category: "2. Ünite" },
  { id: "kr_b_4", en: "Smartboard", tr: "akıllı tahta", category: "1. Ünite" },
  { id: "kr_b_5", en: "Delicious", tr: "lezzetli", category: "5. Ünite" },
  { id: "kr_b_6", en: "Important", tr: "önemli", category: "1. Ünite" },
  { id: "kr_b_7", en: "Difficult", tr: "zor", category: "1. Ünite" },
  { id: "kr_b_8", en: "Neighborhood", tr: "mahalle", category: "5. Ünite" },
  { id: "kr_b_9", en: "Celebrate", tr: "kutlamak", category: "5. Ünite" },
  { id: "kr_b_10", en: "Headache", tr: "baş ağrısı", category: "4. Ünite" },
  { id: "kr_b_11", en: "Appointment", tr: "randevu", category: "4. Ünite" },
  { id: "kr_b_12", en: "Healthy", tr: "sağlıklı", category: "4. Ünite" },
  { id: "kr_b_13", en: "Hardworking", tr: "çalışkan", category: "1. Ünite" },
  { id: "kr_b_14", en: "Helpful", tr: "yardımsever", category: "1. Ünite" },
  { id: "kr_b_15", en: "Honest", tr: "dürüst", category: "1. Ünite" },
  { id: "kr_b_16", en: "Library", tr: "kütüphane", category: "1. Ünite" },
  { id: "kr_b_17", en: "Breakfast", tr: "kahvaltı", category: "3. Ünite" },
  { id: "kr_b_18", en: "Favorite", tr: "en sevilen", category: "3. Ünite" },
  { id: "kr_b_19", en: "Medicine", tr: "ilaç", category: "4. Ünite" },
  { id: "kr_b_20", en: "Recipe", tr: "yemek tarifi", category: "5. Ünite" },
  { id: "kr_b_21", en: "Location", tr: "konum", category: "5. Ünite" },
  { id: "kr_b_22", en: "Exciting", tr: "heyecan verici", category: "2. Ünite" },
  { id: "kr_b_23", en: "Frightening", tr: "korkutucu", category: "2. Ünite" },
  { id: "kr_b_24", en: "Remember", tr: "hatırlamak", category: "Sınav" },
  { id: "kr_b_25", en: "Different", tr: "farklı", category: "Sınav" },
  { id: "kr_b_26", en: "Successful", tr: "başarılı", category: "Sınav" },
  { id: "kr_b_27", en: "Environment", tr: "çevre", category: "Sınav" },
  { id: "kr_b_28", en: "Separate", tr: "ayırmak", category: "Sınav" },
  { id: "kr_b_29", en: "Receive", tr: "almak", category: "Sınav" },
  { id: "kr_b_30", en: "Decorate", tr: "süslemek", category: "5. Ünite" },
];

function normalizeKey(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

function cleanDisplay(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function getInitialRaceSeed(words: Word[], difficulty: Difficulty): number {
  const sig = words
    .slice(0, 12)
    .map((w) => w.id)
    .join("|");
  return hashString(`kart-yarisi:${difficulty}:${sig}:${words.length}`);
}

export function getGateDurationMs(difficulty: Difficulty): number {
  if (difficulty === "hard") return 6800;
  if (difficulty === "medium") return 8600;
  return 10800;
}

export function getLapFromIndex(
  questionIndex: number,
  totalQuestions = TOTAL_QUESTIONS,
  isRetryMode = false
): number {
  return getLapInfo(questionIndex, totalQuestions, isRetryMode).currentLap;
}

/**
 * Dynamic lap calculation that cleanly supports standard 3x10=30 races,
 * smaller teacher-created packs, and 1-lap wrong-answer retry races.
 */
export function getLapInfo(
  questionIndex: number,
  totalQuestions: number,
  isRetryMode = false
): LapInfo {
  const safeTotal = Math.max(1, totalQuestions);
  const clampedIdx = Math.max(0, Math.min(safeTotal - 1, questionIndex));

  if (isRetryMode || safeTotal <= 5) {
    return {
      currentLap: 1,
      totalLaps: 1,
      questionInLap: clampedIdx + 1,
      questionsInLap: safeTotal,
      overallProgress: (clampedIdx + 1) / safeTotal,
    };
  }

  const totalLaps = TOTAL_LAPS;
  const basePerLap = Math.floor(safeTotal / totalLaps);
  const remainder = safeTotal % totalLaps;

  let cursor = 0;
  for (let lap = 1; lap <= totalLaps; lap += 1) {
    const lapSize = basePerLap + (lap <= remainder ? 1 : 0);
    if (clampedIdx < cursor + lapSize || lap === totalLaps) {
      return {
        currentLap: lap,
        totalLaps,
        questionInLap: clampedIdx - cursor + 1,
        questionsInLap: Math.max(1, lapSize),
        overallProgress: (clampedIdx + 1) / safeTotal,
      };
    }
    cursor += lapSize;
  }

  return {
    currentLap: 1,
    totalLaps,
    questionInLap: 1,
    questionsInLap: safeTotal,
    overallProgress: (clampedIdx + 1) / safeTotal,
  };
}

/**
 * Computes player placement (1..totalRacers) from accuracy momentum, streak & turbo overtakes.
 */
export function computeRaceRank(
  correct: number,
  wrong: number,
  streak: number,
  overtakes: number,
  turboActive: boolean,
  totalRacers = TOTAL_RACERS
): number {
  const answered = correct + wrong;
  if (answered === 0 && !turboActive) return Math.min(totalRacers, 4);

  const rawPoints =
    correct * 1.15 -
    wrong * 1.65 +
    Math.min(streak, 4) * 0.45 +
    Math.min(overtakes, 6) * 0.15 +
    (turboActive ? 1.1 : 0);

  if (rawPoints >= 5.2) return 1;
  if (rawPoints >= 3.2) return 2;
  if (rawPoints >= 1.5) return 3;
  if (rawPoints >= -0.2) return 4;
  return totalRacers;
}

export function getRaceRewardSummary(
  rank: number,
  accuracy: number,
  endReason: "completed" | "lives_out" | null
): RaceRewardSummary {
  if (endReason === "lives_out") {
    return {
      title: "Hızlı Pilot Rozeti",
      badge: "Tekrar Dene",
      tone: "finish",
    };
  }
  if (rank === 1 && accuracy >= 85) {
    return {
      title: "Altın Kupa Şampiyonu",
      badge: "1. Sıra · Altın",
      tone: "gold",
    };
  }
  if (rank <= 2 && accuracy >= 70) {
    return {
      title: "Gümüş Podyum Madalyası",
      badge: `${rank}. Sıra · Gümüş`,
      tone: "silver",
    };
  }
  if (rank <= 3) {
    return {
      title: "Bronz Yarış Madalyası",
      badge: `${rank}. Sıra · Bronz`,
      tone: "bronze",
    };
  }
  return {
    title: "Bitiş Bayrağı Rozeti",
    badge: `${rank}. Sıra`,
    tone: "finish",
  };
}

/**
 * Smooth gentle track curvature for pseudo-3D perspective feel.
 * Returns normalized curve amount in roughly [-1, 1].
 */
export function getTrackCurveAt(roadScroll: number): number {
  return Math.sin(roadScroll * 0.11) * 0.55 + Math.sin(roadScroll * 0.047 + 1.2) * 0.35;
}

export function dedupeWords(words: Word[]): Word[] {
  const seen = new Set<string>();
  const out: Word[] = [];
  for (const w of words) {
    const key = normalizeKey(w.en);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(w);
  }
  return out;
}

function buildUniqueWordPool(primary: Word[], extras: Word[]): Word[] {
  const out: Word[] = [];
  const seenEn = new Set<string>();
  const push = (w: Word) => {
    const en = cleanDisplay(w.en);
    const tr = cleanDisplay(w.tr);
    if (!en || !tr) return;
    const key = normalizeKey(en);
    if (seenEn.has(key)) return;
    seenEn.add(key);
    out.push({ ...w, en, tr });
  };
  for (const w of primary) push(w);
  for (const w of extras) push(w);
  return out;
}

function pickDistractors(
  target: Word,
  direction: QuestionDirection,
  distractorPool: Word[],
  rng: () => number
): [string, string] {
  const targetEnKey = normalizeKey(target.en);
  const targetTrKey = normalizeKey(target.tr);
  const usedLabels = new Set<string>([
    direction === "en-to-tr" ? targetTrKey : targetEnKey,
  ]);
  const chosen: string[] = [];

  const shuffledPool = seededShuffle(distractorPool, rng);
  for (const cand of shuffledPool) {
    if (chosen.length >= 2) break;
    const candEnKey = normalizeKey(cand.en);
    const candTrKey = normalizeKey(cand.tr);
    if (candEnKey === targetEnKey || candTrKey === targetTrKey) continue;
    const label = direction === "en-to-tr" ? cleanDisplay(cand.tr) : cleanDisplay(cand.en);
    const labelKey = normalizeKey(label);
    if (!label || usedLabels.has(labelKey)) continue;
    usedLabels.add(labelKey);
    chosen.push(label);
  }

  for (const fallback of seededShuffle(BACKUP_RACE_WORDS, rng)) {
    if (chosen.length >= 2) break;
    const label = direction === "en-to-tr" ? fallback.tr : fallback.en;
    const labelKey = normalizeKey(label);
    if (!usedLabels.has(labelKey)) {
      usedLabels.add(labelKey);
      chosen.push(label);
    }
  }

  return [chosen[0] ?? "—", chosen[1] ?? "—"];
}

export function buildRaceQuestions(
  inputWords: Word[],
  extraDistractors: Word[],
  seed: number,
  targetCount = TOTAL_QUESTIONS,
  isRetryMode = false
): RaceQuestion[] {
  const rng = createRng(seed);
  const cleanPrimary = buildUniqueWordPool(inputWords, []);
  const fullDistractorPool = buildUniqueWordPool(
    [...cleanPrimary, ...extraDistractors],
    BACKUP_RACE_WORDS
  );

  if (isRetryMode) {
    const retryPool = seededShuffle(cleanPrimary, rng);
    return retryPool.map((word, idx) =>
      createQuestionFromWord(word, idx, fullDistractorPool, rng)
    );
  }

  const baseOrder = seededShuffle(
    cleanPrimary.length >= 3 ? cleanPrimary : BACKUP_RACE_WORDS,
    rng
  );

  const selected: Word[] = [];
  if (baseOrder.length >= targetCount) {
    selected.push(...baseOrder.slice(0, targetCount));
  } else {
    // Use all words from the selected unit first, then cycle smoothly so a 3-lap race always has 30 questions
    selected.push(...baseOrder);
    let round = 1;
    while (selected.length < targetCount) {
      const cycle = seededShuffle(baseOrder, createRng(seed + round * 9973));
      for (const item of cycle) {
        if (selected.length >= targetCount) break;
        selected.push({
          ...item,
          id: `${item.id}_lap${round}_${selected.length}`,
        });
      }
      round += 1;
    }
  }

  return selected.map((word, idx) =>
    createQuestionFromWord(word, idx, fullDistractorPool, rng)
  );
}

function createQuestionFromWord(
  word: Word,
  idx: number,
  distractorPool: Word[],
  rng: () => number
): RaceQuestion {
  const direction: QuestionDirection = idx % 2 === 0 ? "en-to-tr" : "tr-to-en";
  const correctLabel = direction === "en-to-tr" ? cleanDisplay(word.tr) : cleanDisplay(word.en);
  const [wrong1, wrong2] = pickDistractors(word, direction, distractorPool, rng);

  const shuffled = seededShuffle(
    [
      { label: correctLabel, isCorrect: true },
      { label: wrong1, isCorrect: false },
      { label: wrong2, isCorrect: false },
    ],
    rng
  );

  const options: [RaceLaneOption, RaceLaneOption, RaceLaneOption] = [
    { lane: 0, letter: LANE_LETTERS[0], label: shuffled[0].label, isCorrect: shuffled[0].isCorrect },
    { lane: 1, letter: LANE_LETTERS[1], label: shuffled[1].label, isCorrect: shuffled[1].isCorrect },
    { lane: 2, letter: LANE_LETTERS[2], label: shuffled[2].label, isCorrect: shuffled[2].isCorrect },
  ];

  if (direction === "en-to-tr") {
    return {
      id: `rq_${idx}_${word.id}`,
      word,
      direction,
      promptPrefix: "Aşağıdakilerden hangisi",
      promptHighlight: `'${cleanDisplay(word.en)}'`,
      promptSuffix: "anlamına gelir?",
      options,
    };
  }

  return {
    id: `rq_${idx}_${word.id}`,
    word,
    direction,
    promptPrefix: "Hangi kelime",
    promptHighlight: `'${cleanDisplay(word.tr)}'`,
    promptSuffix: "demektir?",
    options,
  };
}
