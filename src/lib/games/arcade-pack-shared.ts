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
  | "matching"
  | "quiz_marathon"
  | "bosluk-doldurma"
  | "word_search"
  | "bilgi-kartlari"
  | "true_false"
  | "ordering"
  | "grouping"
  | "crossword";

export type StudioTemplateSlug =
  | "kostebek-yakala"
  | "balon-patlat"
  | "hafiza-kartlari"
  | "matching"
  | "quiz_marathon"
  | "bosluk-doldurma";

export type StudioTemplateEditorKind = "target_distractor" | "pair_list" | "grammar_fill";

export type ArcadePackMode =
  | "vocab"
  | "grammar_fill"
  | "true_false"
  | "ordering"
  | "grouping"
  | "crossword";

export interface ArcadeGameOptions {
  timeLimitSec: number | null; // null = Süresiz, 60 | 90 | 120
  lives: number | null; // 3 | 5 | null (Sınırsız)
  shuffleQuestions: boolean;
  showCorrectOnWrong: boolean;
  showLeaderboard: boolean;
  useImages?: boolean;
}

export const DEFAULT_GAME_OPTIONS: ArcadeGameOptions = {
  timeLimitSec: 90,
  lives: 3,
  shuffleQuestions: true,
  showCorrectOnWrong: true,
  showLeaderboard: true,
  useImages: false,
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
  { slug: "matching", label: "Eşleştirme" },
  { slug: "quiz_marathon", label: "Quiz Maratonu" },
  { slug: "bosluk-doldurma", label: "Grammar Boşluk Doldurma" },
  { slug: "word_search", label: "Kelime Avı" },
  { slug: "bilgi-kartlari", label: "Bilgi Kartları" },
  { slug: "true_false", label: "Doğru / Yanlış" },
  { slug: "ordering", label: "Sıralama" },
  { slug: "grouping", label: "Gruplama" },
  { slug: "crossword", label: "Bulmaca" },
];

export interface TrueFalseItem {
  id: string;
  statement: string;
  isTrue: boolean;
  explanation?: string;
  imageUrl?: string;
}

export interface OrderingItem {
  id: string;
  prompt: string;
  items: string[];
  explanation?: string;
  hint?: string;
  imageUrl?: string;
}

export interface GroupingItem {
  id: string;
  groupName: string;
  items: string[];
}

export interface CrosswordItem {
  id: string;
  answer: string;
  clue: string;
  hint?: string;
}

export interface ArcadePackPayload {
  mode?: ArcadePackMode;
  gameSlug: ArcadeGameTargetSlug;
  unitSlug: string | null;
  unitId: string | null;
  topic?: string;
  difficulty: Difficulty;
  useAsDefault: boolean;
  notes?: string;
  words: Word[];
  distractors?: Word[];
  options?: ArcadeGameOptions;
  grammarQuestions?: GrammarBlankQuestion[];
  trueFalseItems?: TrueFalseItem[];
  orderingItems?: OrderingItem[];
  groupingItems?: GroupingItem[];
  crosswordItems?: CrosswordItem[];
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

const MODE_LABELS: Record<ArcadePackMode, string> = {
  vocab: "Kelime",
  grammar_fill: "Grammar Boşluk Doldurma",
  true_false: "Doğru / Yanlış",
  ordering: "Sıralama",
  grouping: "Gruplama",
  crossword: "Bulmaca",
};

export function resolveModeForGameSlug(
  slug?: ArcadeGameTargetSlug | null
): ArcadePackMode {
  switch (slug) {
    case "bosluk-doldurma":
      return "grammar_fill";
    case "true_false":
      return "true_false";
    case "ordering":
      return "ordering";
    case "grouping":
      return "grouping";
    case "crossword":
      return "crossword";
    default:
      return "vocab";
  }
}

export function getArcadeModeLabel(
  modeOrSlug?: ArcadePackMode | ArcadeGameTargetSlug | null
): string {
  if (!modeOrSlug) return MODE_LABELS.vocab;
  if (modeOrSlug in MODE_LABELS) {
    return MODE_LABELS[modeOrSlug as ArcadePackMode];
  }
  const option = ARCADE_GAME_OPTIONS.find((item) => item.slug === modeOrSlug);
  return option?.label ?? MODE_LABELS[resolveModeForGameSlug(modeOrSlug as ArcadeGameTargetSlug)];
}

export function getArcadePackItemCount(
  input: ArcadeGamePack | Partial<ArcadePackPayload>
): number {
  const payload = "payload" in input ? input.payload : input;
  const mode = payload.mode ?? resolveModeForGameSlug(payload.gameSlug);
  switch (mode) {
    case "grammar_fill":
      return payload.grammarQuestions?.length ?? 0;
    case "true_false":
      return payload.trueFalseItems?.length ?? 0;
    case "ordering":
      return payload.orderingItems?.length ?? 0;
    case "grouping":
      return (
        payload.groupingItems?.reduce(
          (sum, group) => sum + (Array.isArray(group.items) ? group.items.length : 0),
          0
        ) ?? 0
      );
    case "crossword":
      return payload.crosswordItems?.length ?? 0;
    case "vocab":
    default:
      return payload.words?.length ?? 0;
  }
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
    ...(typeof raw?.useImages === "boolean" ? { useImages: raw.useImages } : {}),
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

    const trueFalseItems: TrueFalseItem[] = Array.isArray(parsed.trueFalseItems)
      ? parsed.trueFalseItems
          .filter(
            (item) =>
              item &&
              typeof item.statement === "string" &&
              typeof item.isTrue === "boolean"
          )
          .map((item, idx) => ({
            id: typeof item.id === "string" && item.id ? item.id : `${row.id}_tf${idx}`,
            statement: item.statement.trim(),
            isTrue: item.isTrue,
            ...(typeof item.explanation === "string" && item.explanation.trim()
              ? { explanation: item.explanation.trim() }
              : {}),
          }))
          .filter((item) => item.statement.length > 0)
      : [];

    const orderingItems: OrderingItem[] = Array.isArray(parsed.orderingItems)
      ? parsed.orderingItems
          .filter(
            (item) =>
              item &&
              typeof item.prompt === "string" &&
              Array.isArray(item.items)
          )
          .map((item, idx) => ({
            id: typeof item.id === "string" && item.id ? item.id : `${row.id}_ord${idx}`,
            prompt: item.prompt.trim(),
            items: item.items.map((part) => String(part).trim()).filter(Boolean),
            ...(typeof item.explanation === "string" && item.explanation.trim()
              ? { explanation: item.explanation.trim() }
              : {}),
          }))
          .filter((item) => item.prompt.length > 0 && item.items.length > 0)
      : [];

    const groupingItems: GroupingItem[] = Array.isArray(parsed.groupingItems)
      ? parsed.groupingItems
          .filter(
            (item) =>
              item &&
              typeof item.groupName === "string" &&
              Array.isArray(item.items)
          )
          .map((item, idx) => ({
            id: typeof item.id === "string" && item.id ? item.id : `${row.id}_grp${idx}`,
            groupName: item.groupName.trim(),
            items: item.items.map((part) => String(part).trim()).filter(Boolean),
          }))
          .filter((item) => item.groupName.length > 0 && item.items.length > 0)
      : [];

    const crosswordItems: CrosswordItem[] = Array.isArray(parsed.crosswordItems)
      ? parsed.crosswordItems
          .filter(
            (item) =>
              item &&
              typeof item.answer === "string" &&
              typeof item.clue === "string"
          )
          .map((item, idx) => ({
            id: typeof item.id === "string" && item.id ? item.id : `${row.id}_cw${idx}`,
            answer: item.answer.trim(),
            clue: item.clue.trim(),
            ...(typeof item.hint === "string" && item.hint.trim()
              ? { hint: item.hint.trim() }
              : {}),
          }))
          .filter((item) => item.answer.length > 0 && item.clue.length > 0)
      : [];

    const explicitMode: ArcadePackMode | null =
      parsed.mode === "grammar_fill" ||
      parsed.mode === "true_false" ||
      parsed.mode === "ordering" ||
      parsed.mode === "grouping" ||
      parsed.mode === "crossword" ||
      parsed.mode === "vocab"
        ? parsed.mode
        : null;

    const slugMode = resolveModeForGameSlug(parsed.gameSlug);
    const resolvedMode: ArcadePackMode =
      explicitMode ??
      (slugMode !== "vocab"
        ? slugMode
        : grammarQuestions.length > 0 && words.length === 0
          ? "grammar_fill"
          : trueFalseItems.length > 0 && words.length === 0
            ? "true_false"
            : orderingItems.length > 0 && words.length === 0
              ? "ordering"
              : groupingItems.length > 0 && words.length === 0
                ? "grouping"
                : crosswordItems.length > 0 && words.length === 0
                  ? "crossword"
                  : "vocab");

    const isGrammar = resolvedMode === "grammar_fill";
    const resolvedPayloadForCount: Partial<ArcadePackPayload> = {
      mode: resolvedMode,
      gameSlug: parsed.gameSlug ?? "all",
      words,
      grammarQuestions,
      trueFalseItems,
      orderingItems,
      groupingItems,
      crosswordItems,
    };
    const itemCount = getArcadePackItemCount(resolvedPayloadForCount);

    if (itemCount === 0) return null;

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
      questionCount: Number(row.question_count ?? itemCount),
      createdAt: row.created_at,
      dueDate: row.due_date ?? null,
      timeLimitSec: row.time_limit_sec ?? options?.timeLimitSec ?? null,
      payload: {
        mode: resolvedMode,
        gameSlug: isGrammar ? "bosluk-doldurma" : (parsed.gameSlug ?? "all"),
        unitSlug: parsed.unitSlug ?? null,
        unitId: parsed.unitId ?? null,
        ...(typeof parsed.topic === "string" && parsed.topic.trim()
          ? { topic: parsed.topic.trim() }
          : {}),
        difficulty: validDifficulty,
        useAsDefault: Boolean(parsed.useAsDefault),
        notes: typeof parsed.notes === "string" ? parsed.notes : "",
        words,
        ...(distractors.length > 0 ? { distractors } : {}),
        ...(options ? { options } : {}),
        grammarQuestions: grammarQuestions.length > 0 ? grammarQuestions : undefined,
        ...(trueFalseItems.length > 0 ? { trueFalseItems } : {}),
        ...(orderingItems.length > 0 ? { orderingItems } : {}),
        ...(groupingItems.length > 0 ? { groupingItems } : {}),
        ...(crosswordItems.length > 0 ? { crosswordItems } : {}),
      },
    };
  } catch {
    return null;
  }
}

export function getSwitchableTemplatesForPack(
  pack: ArcadeGamePack
): StudioTemplateMeta[] {
  const mode = pack.payload.mode ?? resolveModeForGameSlug(pack.payload.gameSlug);
  if (mode !== "vocab") {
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
