import {
  GRAMMAR_BLANK_BANK,
  getGrammarQuestionsByUnit,
  type GrammarBlankQuestion,
} from "@/data/grammarQuestions";
import type { Difficulty, Word } from "@/games/types";

export const BOSS_MAX_HP = 10;
export const PLAYER_MAX_HP = 4;
export const POINTS_PER_HIT = 10;
export const HEART_BONUS = 50;
export const BATTLE_POOL_SIZE = 16;

export type BossPhaseId = "normal" | "damaged" | "enraged" | "critical" | "defeated";

export interface BossPhaseInfo {
  id: BossPhaseId;
  label: string;
  sublabel: string;
}

export function getBossPhase(hp: number): BossPhaseInfo {
  if (hp <= 0) {
    return { id: "defeated", label: "Yenildi", sublabel: "Canavar dağıldı" };
  }
  if (hp === 1) {
    return { id: "critical", label: "Kritik", sublabel: "Son vuruş!" };
  }
  if (hp <= 4) {
    return { id: "enraged", label: "Öfkeli", sublabel: "Karanlık öfke" };
  }
  if (hp <= 7) {
    return { id: "damaged", label: "Hasarlı", sublabel: "Zırh çatladı" };
  }
  return { id: "normal", label: "Hazır", sublabel: "Savaş duruşu" };
}

export interface BattleQuestion {
  id: string;
  kind: "grammar" | "vocab";
  topic: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  correctText: string;
  explanation: string;
  sourceWord?: Word;
  speakText?: string;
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
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getBattleSeed(words: Word[], difficulty: Difficulty, unitSlug?: string | null): number {
  const sig = words
    .slice(0, 10)
    .map((w) => w.id)
    .join("|");
  return hashString(`patron-savasi:${difficulty}:${unitSlug ?? "all"}:${sig}:${words.length}`);
}

function ensureFourOptions(correct: string, rawOptions: string[], fallbacks: string[], rng: () => number): [string, string, string, string] {
  const cleanCorrect = correct.trim();
  const seen = new Set<string>([cleanCorrect.toLowerCase()]);
  const distractors: string[] = [];

  for (const cand of seededShuffle(rawOptions, rng)) {
    const trimmed = cand.trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) continue;
    seen.add(key);
    distractors.push(trimmed);
    if (distractors.length === 3) break;
  }

  if (distractors.length < 3) {
    for (const fb of seededShuffle(fallbacks, rng)) {
      const trimmed = fb.trim();
      const key = trimmed.toLowerCase();
      if (!trimmed || seen.has(key)) continue;
      seen.add(key);
      distractors.push(trimmed);
      if (distractors.length === 3) break;
    }
  }

  while (distractors.length < 3) {
    distractors.push(`${cleanCorrect}${distractors.length + 1}`);
  }

  const combined = seededShuffle([cleanCorrect, ...distractors.slice(0, 3)], rng);
  return [combined[0], combined[1], combined[2], combined[3]];
}

const FALLBACK_GRAMMAR_DISTRACTORS = ["am", "is", "are", "do", "does", "can", "have", "has", "in", "on", "at", "go", "goes"];

function grammarToBattleQuestion(g: GrammarBlankQuestion, rng: () => number): BattleQuestion {
  const cleanSentence = g.sentence.includes("___") ? g.sentence : g.sentence.replace(/_+/, "___");
  const options = ensureFourOptions(g.answer, g.options, FALLBACK_GRAMMAR_DISTRACTORS, rng);
  const correctIndex = Math.max(
    0,
    options.findIndex((o) => o.toLowerCase() === g.answer.trim().toLowerCase())
  ) as 0 | 1 | 2 | 3;

  return {
    id: `gr_${g.id}`,
    kind: "grammar",
    topic: g.grammarTopic || "Grammar",
    prompt: cleanSentence,
    options,
    correctIndex,
    correctText: g.answer.trim(),
    explanation: g.explanation?.trim() || `Boşluğa doğru olarak '${g.answer.trim()}' gelmelidir.`,
    speakText: cleanSentence.replace(/___/g, g.answer.trim()),
  };
}

const FALLBACK_TR_DISTRACTORS = [
  "kütüphane",
  "kahvaltı",
  "öğretmen",
  "hastane",
  "başarılı",
  "yardımsever",
  "lezzetli",
  "mutfak",
  "bisiklet",
  "sinema",
  "harita",
  "çanta",
];

const FALLBACK_EN_DISTRACTORS = [
  "library",
  "breakfast",
  "teacher",
  "hospital",
  "friendly",
  "kitchen",
  "bicycle",
  "cinema",
  "notebook",
  "science",
  "morning",
  "garden",
];

function wordsToBattleQuestions(
  words: Word[],
  distractorPool: Word[],
  difficulty: Difficulty,
  rng: () => number
): BattleQuestion[] {
  const usable = words.filter((w) => w.en?.trim() && w.tr?.trim());
  const allPool = [...usable, ...distractorPool.filter((w) => w.en?.trim() && w.tr?.trim())];
  const allTr = allPool.map((w) => w.tr.trim());
  const allEn = allPool.map((w) => w.en.trim());

  return usable.map((word, idx) => {
    const askEnToTr = difficulty === "easy" ? true : idx % 2 === 0;
    const cleanEn = word.en.trim();
    const cleanTr = word.tr.trim();

    if (askEnToTr) {
      const options = ensureFourOptions(
        cleanTr,
        allTr.filter((t) => t.toLowerCase() !== cleanTr.toLowerCase()),
        FALLBACK_TR_DISTRACTORS,
        rng
      );
      const correctIndex = Math.max(
        0,
        options.findIndex((o) => o.toLowerCase() === cleanTr.toLowerCase())
      ) as 0 | 1 | 2 | 3;

      return {
        id: `vw_etr_${word.id}`,
        kind: "vocab",
        topic: word.category || "Kelime",
        prompt: `"${cleanEn}" kelimesinin Türkçe anlamı nedir?`,
        options,
        correctIndex,
        correctText: cleanTr,
        explanation: `'${cleanEn}' kelimesi Türkçede '${cleanTr}' anlamına gelir.`,
        sourceWord: word,
        speakText: cleanEn,
      };
    }

    const options = ensureFourOptions(
      cleanEn,
      allEn.filter((e) => e.toLowerCase() !== cleanEn.toLowerCase()),
      FALLBACK_EN_DISTRACTORS,
      rng
    );
    const correctIndex = Math.max(
      0,
      options.findIndex((o) => o.toLowerCase() === cleanEn.toLowerCase())
    ) as 0 | 1 | 2 | 3;

    return {
      id: `vw_rte_${word.id}`,
      kind: "vocab",
      topic: word.category || "Kelime",
      prompt: `"${cleanTr}" anlamındaki İngilizce kelime hangisidir?`,
      options,
      correctIndex,
      correctText: cleanEn,
      explanation: `'${cleanTr}' ifadesinin İngilizce karşılığı '${cleanEn}' kelimesidir.`,
      sourceWord: word,
      speakText: cleanEn,
    };
  });
}

export interface BuildBattleOptions {
  words: Word[];
  distractors?: Word[];
  grammarQuestions?: GrammarBlankQuestion[];
  unitSlug?: string | null;
  difficulty: Difficulty;
  seed: number;
  poolSize?: number;
}

/**
 * Builds an authentic 5th-grade boss-battle question deck blending teacher-assigned
 * grammar/vocab items with curriculum grammar bank questions.
 */
export function buildBattleDeck({
  words,
  distractors = [],
  grammarQuestions,
  unitSlug,
  difficulty,
  seed,
  poolSize = BATTLE_POOL_SIZE,
}: BuildBattleOptions): BattleQuestion[] {
  const rng = createRng(seed);

  // 1. Prioritize explicitly provided teacher pack grammar questions
  if (grammarQuestions && grammarQuestions.length > 0) {
    const teacherGrammar = seededShuffle(grammarQuestions, rng).map((g) => grammarToBattleQuestion(g, rng));
    if (teacherGrammar.length >= poolSize) {
      return teacherGrammar.slice(0, poolSize);
    }
    const extraVocab = seededShuffle(wordsToBattleQuestions(words, distractors, difficulty, rng), rng);
    const fallbackBank = seededShuffle(GRAMMAR_BLANK_BANK, rng)
      .filter((g) => !teacherGrammar.some((tg) => tg.id === `gr_${g.id}`))
      .map((g) => grammarToBattleQuestion(g, rng));
    return [...teacherGrammar, ...extraVocab, ...fallbackBank].slice(0, poolSize);
  }

  // 2. Otherwise combine unit-filtered grammar questions + teacher/unit vocabulary
  const bankSource =
    unitSlug && unitSlug !== "default" && unitSlug !== "all" && unitSlug !== "pack"
      ? getGrammarQuestionsByUnit(unitSlug)
      : GRAMMAR_BLANK_BANK;
  const grammarDeck = seededShuffle(
    bankSource.length > 0 ? bankSource : GRAMMAR_BLANK_BANK,
    rng
  ).map((g) => grammarToBattleQuestion(g, rng));

  const vocabDeck = seededShuffle(wordsToBattleQuestions(words, distractors, difficulty, rng), rng);

  // Interleave grammar and vocabulary so battles feel dynamic and varied!
  const grammarTarget = difficulty === "hard" ? Math.ceil(poolSize * 0.65) : Math.ceil(poolSize * 0.55);
  const pickedGrammar = grammarDeck.slice(0, grammarTarget);
  const pickedVocab = vocabDeck.slice(0, Math.max(0, poolSize - pickedGrammar.length));

  const interleaved: BattleQuestion[] = [];
  let gi = 0;
  let vi = 0;
  while (interleaved.length < poolSize && (gi < pickedGrammar.length || vi < pickedVocab.length)) {
    if (gi < pickedGrammar.length) interleaved.push(pickedGrammar[gi++]);
    if (interleaved.length < poolSize && vi < pickedVocab.length) interleaved.push(pickedVocab[vi++]);
  }

  // Top up from full grammar bank if still short
  if (interleaved.length < poolSize) {
    const usedIds = new Set(interleaved.map((q) => q.id));
    for (const g of seededShuffle(GRAMMAR_BLANK_BANK, rng)) {
      const q = grammarToBattleQuestion(g, rng);
      if (usedIds.has(q.id)) continue;
      usedIds.add(q.id);
      interleaved.push(q);
      if (interleaved.length >= poolSize) break;
    }
  }

  return interleaved;
}

/**
 * Re-shuffles answer order for a retry-wrong battle round so students learn concepts,
 * not button positions.
 */
export function buildRetryBattleDeck(wrongQuestions: BattleQuestion[], seed: number): BattleQuestion[] {
  const rng = createRng(seed);
  return seededShuffle(wrongQuestions, rng).map((q) => {
    const shuffledOptions = seededShuffle([...q.options], rng) as [string, string, string, string];
    const nextIdx = Math.max(
      0,
      shuffledOptions.findIndex((o) => o.toLowerCase() === q.correctText.toLowerCase())
    ) as 0 | 1 | 2 | 3;
    return {
      ...q,
      options: shuffledOptions,
      correctIndex: nextIdx,
    };
  });
}
