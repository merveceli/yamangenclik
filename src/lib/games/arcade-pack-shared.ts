import type { Difficulty, Word } from "@/games/types";
import type { GrammarBlankQuestion } from "@/data/grammarQuestions";

export const ARCADE_PACK_PREFIX = "[ARCADE_PACK]";

export type ArcadeGameTargetSlug =
  | "all"
  | "balon-patlat"
  | "kostebek-yakala"
  | "labirent-avcisi"
  | "ucak-yolculugu"
  | "hafiza-kartlari"
  | "kacis-odasi"
  | "kisa-cevap"
  | "blok-cek"
  | "kart-yarisi"
  | "patron-savasi"
  | "matching"
  | "quiz_marathon"
  | "bosluk-doldurma";

export type StudioTemplateSlug =
  | "kostebek-yakala"
  | "balon-patlat"
  | "hafiza-kartlari"
  | "matching"
  | "quiz_marathon"
  | "bosluk-doldurma";

export type StudioTemplateEditorKind = "target_distractor" | "pair_list" | "grammar_fill";

export type ArcadePackMode = "vocab" | "grammar_fill";

export interface ArcadeGameOptions {
  timeLimitSec: number | null; // null = Süresiz, 60 | 90 | 120
  lives: number | null; // 3 | 5 | null (Sınırsız)
  shuffleQuestions: boolean;
  showCorrectOnWrong: boolean;
  showLeaderboard: boolean;
}

export const DEFAULT_GAME_OPTIONS: ArcadeGameOptions = {
  timeLimitSec: 90,
  lives: 3,
  shuffleQuestions: true,
  showCorrectOnWrong: true,
  showLeaderboard: true,
};

export interface StudioTemplateMeta {
  slug: StudioTemplateSlug;
  label: string;
  shortLabel: string;
  dataTypeBadge: string;
  description: string;
  editorKind: StudioTemplateEditorKind;
  accentColor: string;
  emoji: string;
  minItems: number;
}

export const STUDIO_TEMPLATES: StudioTemplateMeta[] = [
  {
    slug: "kostebek-yakala",
    label: "Köstebek Yakala",
    shortLabel: "Köstebek",
    dataTypeBadge: "Doğru / Yanlış Kelimeler",
    description: "Hedef kelimeleri yakala, çeldiricilerden kaçın. %50 doğru / %50 yanlış gelir.",
    editorKind: "target_distractor",
    accentColor: "#0F7A3E",
    emoji: "🔨",
    minItems: 2,
  },
  {
    slug: "balon-patlat",
    label: "Balon Patlat",
    shortLabel: "Balon Patlat",
    dataTypeBadge: "Doğru / Yanlış Kelimeler",
    description: "Doğru çevirili veya hedef ünitedeki balonları patlat, puanları topla.",
    editorKind: "target_distractor",
    accentColor: "#FF7139",
    emoji: "🎈",
    minItems: 2,
  },
  {
    slug: "hafiza-kartlari",
    label: "Hafıza Kartları",
    shortLabel: "Hafıza",
    dataTypeBadge: "İngilizce - Türkçe İkili",
    description: "Kapalı kartları aç, İngilizce kelime ile Türkçe anlamını eşleştir.",
    editorKind: "pair_list",
    accentColor: "#2E7D32",
    emoji: "🃏",
    minItems: 2,
  },
  {
    slug: "matching",
    label: "Eşleştirme",
    shortLabel: "Eşleştirme",
    dataTypeBadge: "İngilizce - Türkçe İkili",
    description: "İngilizce kelimeleri ve Türkçe anlamlarını hızla birbirine bağla.",
    editorKind: "pair_list",
    accentColor: "#1D4ED8",
    emoji: "🔗",
    minItems: 2,
  },
  {
    slug: "quiz_marathon",
    label: "Quiz Maratonu",
    shortLabel: "Quiz",
    dataTypeBadge: "İngilizce - Türkçe İkili",
    description: "Çoktan seçmeli hızlı bilgi yarışması ile sınıf liderliğini kap.",
    editorKind: "pair_list",
    accentColor: "#7C3AED",
    emoji: "⚡",
    minItems: 2,
  },
  {
    slug: "bosluk-doldurma",
    label: "Grammar Boşluk Doldurma",
    shortLabel: "Grammar",
    dataTypeBadge: "Boşluklu Cümle",
    description: "Cümledeki ___ boşluğuna uygun dil bilgisini seç veya yaz.",
    editorKind: "grammar_fill",
    accentColor: "#D9480F",
    emoji: "✍️",
    minItems: 2,
  },
];

export const ARCADE_GAME_OPTIONS: Array<{
  slug: ArcadeGameTargetSlug;
  label: string;
}> = [
  { slug: "all", label: "Tüm Mobil Oyunlar" },
  { slug: "balon-patlat", label: "Balon Patlat" },
  { slug: "kostebek-yakala", label: "Köstebek Yakala" },
  { slug: "labirent-avcisi", label: "Labirent Avcısı" },
  { slug: "ucak-yolculugu", label: "Uçak Yolculuğu" },
  { slug: "hafiza-kartlari", label: "Hafıza Kartları" },
  { slug: "kacis-odasi", label: "Kaçış Odası" },
  { slug: "kisa-cevap", label: "Kısa Cevap" },
  { slug: "blok-cek", label: "Blok Çek" },
  { slug: "kart-yarisi", label: "Kart Yarışı" },
  { slug: "patron-savasi", label: "Patron Savaşı" },
  { slug: "matching", label: "Eşleştirme" },
  { slug: "quiz_marathon", label: "Quiz Maratonu" },
  { slug: "bosluk-doldurma", label: "Grammar Boşluk Doldurma" },
];

export interface ArcadePackPayload {
  mode?: ArcadePackMode;
  gameSlug: ArcadeGameTargetSlug;
  unitSlug: string | null;
  unitId: string | null;
  difficulty: Difficulty;
  useAsDefault: boolean;
  notes?: string;
  words: Word[];
  distractors?: Word[];
  options?: ArcadeGameOptions;
  grammarQuestions?: GrammarBlankQuestion[];
}

export interface ArcadeGamePack {
  id: string;
  title: string;
  isPublished: boolean;
  targetClassIds: string[];
  questionCount: number;
  createdAt: string;
  dueDate?: string | null;
  timeLimitSec?: number | null;
  payload: ArcadePackPayload;
}

export function getStudioTemplateMeta(
  slug: ArcadeGameTargetSlug
): StudioTemplateMeta | null {
  return STUDIO_TEMPLATES.find((t) => t.slug === slug) ?? null;
}

export function normalizeGameOptions(
  raw?: Partial<ArcadeGameOptions> | null,
  fallbackTimeLimitSec?: number | null
): ArcadeGameOptions {
  const rawTime =
    raw && "timeLimitSec" in raw
      ? raw.timeLimitSec
      : fallbackTimeLimitSec !== undefined
        ? fallbackTimeLimitSec
        : DEFAULT_GAME_OPTIONS.timeLimitSec;
  const timeLimitSec =
    rawTime === null || rawTime === 0
      ? null
      : typeof rawTime === "number" && Number.isFinite(rawTime) && rawTime > 0
        ? Math.min(600, Math.round(rawTime))
        : null;

  const rawLives = raw && "lives" in raw ? raw.lives : DEFAULT_GAME_OPTIONS.lives;
  const lives =
    rawLives === null || rawLives === 0
      ? null
      : typeof rawLives === "number" && Number.isFinite(rawLives) && rawLives > 0
        ? Math.min(10, Math.round(rawLives))
        : 3;

  return {
    timeLimitSec,
    lives,
    shuffleQuestions:
      typeof raw?.shuffleQuestions === "boolean"
        ? raw.shuffleQuestions
        : DEFAULT_GAME_OPTIONS.shuffleQuestions,
    showCorrectOnWrong:
      typeof raw?.showCorrectOnWrong === "boolean"
        ? raw.showCorrectOnWrong
        : DEFAULT_GAME_OPTIONS.showCorrectOnWrong,
    showLeaderboard:
      typeof raw?.showLeaderboard === "boolean"
        ? raw.showLeaderboard
        : DEFAULT_GAME_OPTIONS.showLeaderboard,
  };
}

export function isArcadePackDescription(desc?: string | null): boolean {
  return Boolean(desc && desc.startsWith(ARCADE_PACK_PREFIX));
}

export function serializeArcadePack(payload: ArcadePackPayload): string {
  return `${ARCADE_PACK_PREFIX}${JSON.stringify(payload)}`;
}

function sanitizeWordList(raw: unknown, prefix: string): Word[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((w) => w && typeof w.en === "string" && typeof w.tr === "string")
    .map((w, idx) => {
      const emoji =
        typeof w.emoji === "string" && w.emoji.trim() ? w.emoji.trim().slice(0, 8) : undefined;
      return {
        id: typeof w.id === "string" && w.id ? w.id : `${prefix}${idx}`,
        en: w.en.trim(),
        tr: w.tr.trim(),
        category:
          typeof w.category === "string" && w.category.trim()
            ? w.category.trim()
            : "Genel",
        ...(emoji ? { emoji } : {}),
      };
    })
    .filter((w) => w.en.length > 0 && w.tr.length > 0);
}

export function parseArcadePackRow(row: {
  id: string;
  title: string;
  description: string | null;
  type: string;
  target_class_ids: string[] | null;
  question_count: number | null;
  is_published: boolean;
  created_at: string;
  due_date?: string | null;
  time_limit_sec?: number | null;
}): ArcadeGamePack | null {
  if (row.type !== "game" || !isArcadePackDescription(row.description)) {
    return null;
  }
  try {
    const rawJson = (row.description ?? "").slice(ARCADE_PACK_PREFIX.length);
    const parsed = JSON.parse(rawJson) as Partial<ArcadePackPayload>;

    const words = sanitizeWordList(parsed.words, `${row.id}_w`);
    const distractors = sanitizeWordList(parsed.distractors, `${row.id}_d`);

    const grammarQuestions: GrammarBlankQuestion[] = Array.isArray(
      parsed.grammarQuestions
    )
      ? parsed.grammarQuestions
          .filter(
            (q) =>
              q &&
              typeof q.sentence === "string" &&
              typeof q.answer === "string" &&
              Array.isArray(q.options) &&
              q.options.length >= 2
          )
          .map((q, idx) => ({
            id:
              typeof q.id === "string" && q.id ? q.id : `${row.id}_gq${idx}`,
            unitSlug: typeof q.unitSlug === "string" ? q.unitSlug : "general",
            grammarTopic:
              typeof q.grammarTopic === "string" && q.grammarTopic.trim()
                ? q.grammarTopic.trim()
                : "Grammar",
            sentence: q.sentence.trim(),
            options: q.options
              .map((o) => String(o).trim())
              .filter(Boolean)
              .slice(0, 4),
            answer: q.answer.trim(),
            explanation: typeof q.explanation === "string" ? q.explanation : "",
          }))
          .filter((q) => q.sentence.length > 0 && q.answer.length > 0)
      : [];

    const isGrammar =
      parsed.mode === "grammar_fill" ||
      parsed.gameSlug === "bosluk-doldurma" ||
      (grammarQuestions.length > 0 && words.length === 0);

    if (!isGrammar && words.length === 0) return null;
    if (isGrammar && grammarQuestions.length === 0) return null;

    const validDifficulty: Difficulty =
      parsed.difficulty === "medium" || parsed.difficulty === "hard"
        ? parsed.difficulty
        : "easy";

    const options = parsed.options
      ? normalizeGameOptions(parsed.options, row.time_limit_sec)
      : row.time_limit_sec !== undefined
        ? normalizeGameOptions({ timeLimitSec: row.time_limit_sec }, row.time_limit_sec)
        : undefined;

    return {
      id: row.id,
      title: row.title,
      isPublished: Boolean(row.is_published),
      targetClassIds: Array.isArray(row.target_class_ids)
        ? row.target_class_ids
        : [],
      questionCount: Number(
        row.question_count ??
          (isGrammar ? grammarQuestions.length : words.length)
      ),
      createdAt: row.created_at,
      dueDate: row.due_date ?? null,
      timeLimitSec: row.time_limit_sec ?? options?.timeLimitSec ?? null,
      payload: {
        mode: isGrammar ? "grammar_fill" : "vocab",
        gameSlug: isGrammar ? "bosluk-doldurma" : (parsed.gameSlug ?? "all"),
        unitSlug: parsed.unitSlug ?? null,
        unitId: parsed.unitId ?? null,
        difficulty: validDifficulty,
        useAsDefault: Boolean(parsed.useAsDefault),
        notes: typeof parsed.notes === "string" ? parsed.notes : "",
        words,
        ...(distractors.length > 0 ? { distractors } : {}),
        ...(options ? { options } : {}),
        grammarQuestions: grammarQuestions.length > 0 ? grammarQuestions : undefined,
      },
    };
  } catch {
    return null;
  }
}

export function getSwitchableTemplatesForPack(
  pack: ArcadeGamePack
): StudioTemplateMeta[] {
  const isGrammar =
    pack.payload.mode === "grammar_fill" ||
    pack.payload.gameSlug === "bosluk-doldurma";
  if (isGrammar) {
    return [];
  }
  return STUDIO_TEMPLATES.filter((t) => t.editorKind !== "grammar_fill");
}

export interface GameShareMessageDetails {
  modeLabel?: string;
  unitLabel?: string | null;
  itemCountLabel?: string;
  difficultyLabel?: string;
  dueDateLabel?: string | null;
}

export function buildGameShareMessage(
  title: string,
  shareUrl: string,
  isGrammar?: boolean,
  details?: GameShareMessageDetails
): string {
  const kind = isGrammar ? "Grammar Boşluk Doldurma" : "İngilizce Kelime";
  const header = details?.modeLabel
    ? `Merhaba! Yeni bir ${details.modeLabel} oyunu / ödevi hazırladım: "${title}"`
    : `Merhaba! Yeni bir ${kind} oyunu / ödevi hazırladım: "${title}"`;
  const metaParts = [
    details?.unitLabel,
    details?.itemCountLabel,
    details?.difficultyLabel ? `${details.difficultyLabel} seviye` : null,
    details?.dueDateLabel ? `Son teslim: ${details.dueDateLabel}` : null,
  ].filter(Boolean);
  const metaLine = metaParts.length > 0 ? `\n${metaParts.join(" · ")}` : "";
  return `${header}${metaLine}\nHemen telefonda veya bilgisayarda oynamak için tıkla:\n${shareUrl}`;
}

export function buildWhatsAppShareUrl(
  title: string,
  shareUrl: string,
  isGrammar?: boolean,
  details?: GameShareMessageDetails
): string {
  return `https://wa.me/?text=${encodeURIComponent(
    buildGameShareMessage(title, shareUrl, isGrammar, details)
  )}`;
}
