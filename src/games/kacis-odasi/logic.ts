import { curriculumData, type CurriculumItem } from "@/data/curriculum";
import type { Difficulty, Word } from "@/games/types";

export const TOTAL_ROOMS = 3;
export const CARDS_PER_ROOM = 6;
export const TOTAL_CARDS = TOTAL_ROOMS * CARDS_PER_ROOM;

export interface EscapeCard {
  id: string;
  roomIndex: number; // 0..2
  slotIndex: number; // 0..5
  word: Word;
  clueIcon: string;
  clueTag: string;
  situationPrompt: string;
  contextSentence: string | null;
  questionText: string;
  hintFirstLetter: string;
  hintNote: string;
  options: string[]; // 4 distinct English options
  digit: number; // 0..9
  unlocked: boolean;
}

export interface EscapeRoom {
  index: number; // 0..2
  label: string;
  themeTitle: string;
  cards: EscapeCard[];
}

const ROOM_THEMES: Array<{ label: string; title: string }> = [
  { label: "Oda 1/3", title: "Kütüphane Kapısı" },
  { label: "Oda 2/3", title: "Saatli Salon" },
  { label: "Oda 3/3", title: "Çıkış Holü" },
];

const CLUE_ICONS = ["🗝️", "📜", "🕯️", "🧭", "🔎", "🕰️", "📚", "💎", "🪶", "🔐"];

const CURRICULUM_BY_WORD = new Map<string, CurriculumItem>();
for (const item of curriculumData) {
  CURRICULUM_BY_WORD.set(item.word.trim().toLowerCase(), item);
}

const FALLBACK_DISTRACTOR_WORDS = [
  "library",
  "classroom",
  "morning",
  "kitchen",
  "window",
  "garden",
  "holiday",
  "teacher",
  "notebook",
  "bridge",
  "cinema",
  "museum",
  "backpack",
  "bicycle",
  "bakery",
  "hospital",
];

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Deterministic mulberry32 PRNG so initial SSR/mount renders are pure and repeatable.
 */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function seededShuffle<T>(arr: T[], rng: () => number): T[] {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function buildPatternHint(en: string): string {
  const parts = en
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return "İpucu yok";
  const masked = parts
    .map((part) => {
      if (part.length <= 1) return part;
      const first = part[0].toUpperCase();
      return `${first}${" _".repeat(Math.min(part.length - 1, 6))}`;
    })
    .join("   ");
  const letterCount = en.replace(/[^a-zA-Z]/g, "").length;
  return `İlk harf: ${parts[0][0].toUpperCase()} (${letterCount} harf) → ${masked}`;
}

function buildOptions(
  targetWord: Word,
  allPool: Word[],
  distractors: Word[],
  curriculumItem: CurriculumItem | undefined,
  rng: () => number
): string[] {
  const targetClean = normalizeText(targetWord.en);
  const chosen = new Map<string, string>();
  chosen.set(targetClean, targetWord.en.trim());

  const candidateList: string[] = [];

  if (curriculumItem?.distractors?.length) {
    candidateList.push(...curriculumItem.distractors);
  }
  for (const w of distractors) {
    if (w.en?.trim()) candidateList.push(w.en.trim());
  }
  for (const w of allPool) {
    if (w.en?.trim()) candidateList.push(w.en.trim());
  }
  candidateList.push(...FALLBACK_DISTRACTOR_WORDS);

  const shuffledCandidates = seededShuffle(candidateList, rng);
  for (const candidate of shuffledCandidates) {
    const key = normalizeText(candidate);
    if (!key || key === targetClean || chosen.has(key)) continue;
    chosen.set(key, candidate.trim());
    if (chosen.size >= 4) break;
  }

  return seededShuffle(Array.from(chosen.values()), rng);
}

function makeRoomCardList(
  words: Word[],
  distractors: Word[],
  difficulty: Difficulty,
  seed: number
): EscapeRoom[] {
  const rng = createRng(seed);
  const cleanWords = words.filter((w) => w.en?.trim() && w.tr?.trim());

  // Fallback safety if word pool is somehow tiny
  const basePool: Word[] =
    cleanWords.length > 0
      ? cleanWords
      : curriculumData.slice(0, 18).map((c) => ({
          id: c.id,
          en: c.word,
          tr: c.turkishMeaning,
          category: c.theme,
        }));

  // Deduplicate by English word so rooms feel varied
  const uniqueMap = new Map<string, Word>();
  for (const w of basePool) {
    const k = normalizeText(w.en);
    if (!uniqueMap.has(k)) uniqueMap.set(k, w);
  }
  const uniqueWords = Array.from(uniqueMap.values());

  // Build 18 card word slots, shuffling without immediate repeats when pool < 18
  const selectedWords: Word[] = [];
  while (selectedWords.length < TOTAL_CARDS) {
    const batch = seededShuffle(uniqueWords, rng);
    for (const item of batch) {
      if (selectedWords.length >= TOTAL_CARDS) break;
      selectedWords.push(item);
    }
  }

  const rooms: EscapeRoom[] = [];

  for (let r = 0; r < TOTAL_ROOMS; r += 1) {
    const theme = ROOM_THEMES[r] ?? {
      label: `Oda ${r + 1}/${TOTAL_ROOMS}`,
      title: "Gizli Oda",
    };
    const cards: EscapeCard[] = [];

    for (let s = 0; s < CARDS_PER_ROOM; s += 1) {
      const globalIdx = r * CARDS_PER_ROOM + s;
      const word = selectedWords[globalIdx];
      const curr = CURRICULUM_BY_WORD.get(normalizeText(word.en));

      const clueIcon =
        word.emoji && word.emoji.trim().length > 0
          ? word.emoji.trim()
          : CLUE_ICONS[(globalIdx + r) % CLUE_ICONS.length];

      const clueTag = word.category?.trim() || "İpucu";

      const hasContext = Boolean(curr?.contextSentence?.trim());
      const contextSentence = hasContext
        ? curr!.contextSentence.trim()
        : null;

      const situationPrompt = hasContext
        ? `Cümledeki boşluğu dolduran ve "${word.tr}" anlamına gelen kelimeyi bul.`
        : difficulty === "hard" && curr?.englishDefinition
          ? curr.englishDefinition
          : `Kilitteki gizli ipucu: "${word.tr}".`;

      const hintFirstLetter = buildPatternHint(word.en);
      const hintNote = curr?.grammarNote?.trim()
        ? curr.grammarNote.trim()
        : curr?.englishDefinition?.trim()
          ? `Açıklama: ${curr.englishDefinition.trim()}`
          : `Kategori: ${clueTag} · Türkçe anlamı: ${word.tr}`;

      const options = buildOptions(word, uniqueWords, distractors, curr, rng);
      const digit = Math.floor(rng() * 10);

      cards.push({
        id: `r${r}_s${s}_${word.id}_${globalIdx}`,
        roomIndex: r,
        slotIndex: s,
        word,
        clueIcon,
        clueTag,
        situationPrompt,
        contextSentence,
        questionText: "Bu kelimenin İngilizcesi hangisi?",
        hintFirstLetter,
        hintNote,
        options,
        digit,
        unlocked: false,
      });
    }

    rooms.push({
      index: r,
      label: theme.label,
      themeTitle: theme.title,
      cards,
    });
  }

  return rooms;
}

export function buildEscapeRooms(
  words: Word[],
  distractors: Word[],
  difficulty: Difficulty,
  seed: number
): EscapeRoom[] {
  return makeRoomCardList(words, distractors, difficulty, seed);
}

export function getInitialSeed(words: Word[], difficulty: Difficulty): number {
  const sig = words
    .slice(0, 12)
    .map((w) => w.id)
    .join("|");
  return hashString(`kacis-odasi:${difficulty}:${sig}:${words.length}`);
}

export function formatElapsedSeconds(totalSec: number): string {
  const clamped = Math.max(0, Math.floor(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function getPointsForDifficulty(difficulty: Difficulty): number {
  if (difficulty === "hard") return 140;
  if (difficulty === "medium") return 120;
  return 100;
}
