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
  | "bosluk-doldurma"
  | "word_search"
  | "bilgi-kartlari"
  | "true_false"
  | "ordering"
  | "grouping"
  | "crossword";

export type StudioTemplateEditorKind =
  | "target_distractor"
  | "pair_list"
  | "grammar_fill"
  | "true_false"
  | "ordering"
  | "grouping"
  | "crossword";

export type ArcadePackMode =
  | "vocab"
  | "grammar_fill"
  | "true_false"
  | "ordering"
  | "grouping"
  | "crossword";

export interface TrueFalseItem {
  id: string;
  statement: string;
  isTrue: boolean;
  explanation?: string;
  imageUrl?: string | null;
}

export interface OrderingItem {
  id: string;
  prompt: string;
  items: string[];
  hint?: string;
  imageUrl?: string | null;
}

export interface GroupingItem {
  id: string;
  name: string;
  words: string[];
}

export interface CrosswordItem {
  id: string;
  answer: string;
  clue: string;
}

export interface ArcadeGameOptions {
  timeLimitSec: number | null; // null = Süresiz, 60 | 90 | 120 | ...
  lives: number | null; // 3 | 5 | null (Sınırsız)
  shuffleQuestions: boolean;
  showCorrectOnWrong: boolean;
  showLeaderboard: boolean;
  useImages?: boolean;
  questionCount?: number;
}

export const DEFAULT_GAME_OPTIONS: ArcadeGameOptions = {
  timeLimitSec: 90,
  lives: 3,
  shuffleQuestions: true,
  showCorrectOnWrong: true,
  showLeaderboard: true,
  useImages: true,
  questionCount: 10,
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
    label: "Kelime Eşleştirme",
    shortLabel: "Eşleştirme",
    dataTypeBadge: "İngilizce - Türkçe İkili",
    description: "İngilizce kelimeleri ve Türkçe anlamlarını hızla birbirine bağla.",
    editorKind: "pair_list",
    accentColor: "#B45309",
    emoji: "🔗",
    minItems: 2,
  },
  {
    slug: "quiz_marathon",
    label: "Çoktan Seçmeli Test",
    shortLabel: "Quiz",
    dataTypeBadge: "İngilizce - Türkçe İkili",
    description: "Çoktan seçmeli hızlı bilgi yarışması ile sınıf liderliğini kap.",
    editorKind: "pair_list",
    accentColor: "#C2410C",
    emoji: "⚡",
    minItems: 2,
  },
  {
    slug: "bosluk-doldurma",
    label: "Boşluk Doldurma",
    shortLabel: "Boşluk Doldur",
    dataTypeBadge: "Boşluklu Cümle",
    description: "Cümledeki ___ boşluğuna uygun dil bilgisini veya kelimeyi seç.",
    editorKind: "grammar_fill",
    accentColor: "#D9480F",
    emoji: "✍️",
    minItems: 2,
  },
  {
    slug: "word_search",
    label: "Kelime Avı",
    shortLabel: "Kelime Avı",
    dataTypeBadge: "İngilizce - Türkçe İkili",
    description: "Harf tablosu içine gizlenmiş İngilizce kelimeleri ipuçlarıyla bul.",
    editorKind: "pair_list",
    accentColor: "#3F6212",
    emoji: "🔎",
    minItems: 2,
  },
  {
    slug: "bilgi-kartlari",
    label: "Bilgi Kartları",
    shortLabel: "Bilgi Kartı",
    dataTypeBadge: "İngilizce - Türkçe İkili",
    description: "Ön yüz İngilizce, arka yüz Türkçe ve örnek cümle ile çevirmeli öğrenme.",
    editorKind: "pair_list",
    accentColor: "#4D7C0F",
    emoji: "🗂️",
    minItems: 2,
  },
  {
    slug: "true_false",
    label: "Doğru / Yanlış",
    shortLabel: "Doğru/Yanlış",
    dataTypeBadge: "Doğru-Yanlış İfadeler",
    description: "Verilen İngilizce ifadelerin doğru mu yanlış mı olduğuna karar ver.",
    editorKind: "true_false",
    accentColor: "#0F766E",
    emoji: "⚖️",
    minItems: 2,
  },
  {
    slug: "ordering",
    label: "Sıralama Oyunu",
    shortLabel: "Sıralama",
    dataTypeBadge: "Sıralı Parçalar",
    description: "Karışık kelimeleri veya olayları doğru sıraya diz.",
    editorKind: "ordering",
    accentColor: "#9A3412",
    emoji: "🔢",
    minItems: 1,
  },
  {
    slug: "grouping",
    label: "Kelime Gruplandırma",
    shortLabel: "Gruplandırma",
    dataTypeBadge: "Kategori Grupları",
    description: "Verilen kelimeleri doğru başlık altındaki gruplara yerleştir.",
    editorKind: "grouping",
    accentColor: "#65A30D",
    emoji: "🧺",
    minItems: 2,
  },
  {
    slug: "crossword",
    label: "Bulmaca",
    shortLabel: "Bulmaca",
    dataTypeBadge: "İpucu ve Cevap",
    description: "Verilen ipuçlarına göre İngilizce kelimeleri çengel bulmacaya yerleştir.",
    editorKind: "crossword",
    accentColor: "#A16207",
    emoji: "🧩",
    minItems: 2,
  },
];

export const ARCADE_GAME_OPTIONS: Array<{
  slug: ArcadeGameTargetSlug;
  label: string;
}> = [
  { slug: "all", label: "Tüm Mobil Oyunlar" },
  { slug: "quiz_marathon", label: "Çoktan Seçmeli Test" },
  { slug: "matching", label: "Kelime Eşleştirme" },
  { slug: "word_search", label: "Kelime Avı" },
  { slug: "hafiza-kartlari", label: "Hafıza Kartları" },
  { slug: "bilgi-kartlari", label: "Bilgi Kartları" },
  { slug: "bosluk-doldurma", label: "Boşluk Doldurma" },
  { slug: "true_false", label: "Doğru / Yanlış" },
  { slug: "ordering", label: "Sıralama Oyunu" },
  { slug: "grouping", label: "Kelime Gruplandırma" },
  { slug: "crossword", label: "Bulmaca" },
  { slug: "balon-patlat", label: "Balon Patlat" },
  { slug: "kostebek-yakala", label: "Köstebek Yakala" },
  { slug: "labirent-avcisi", label: "Labirent Avcısı" },
  { slug: "ucak-yolculugu", label: "Uçak Yolculuğu" },
  { slug: "kacis-odasi", label: "Kaçış Odası" },
  { slug: "kisa-cevap", label: "Kısa Cevap" },
  { slug: "blok-cek", label: "Blok Çek" },
  { slug: "kart-yarisi", label: "Kart Yarışı" },
  { slug: "patron-savasi", label: "Patron Savaşı" },
];

export interface ArcadePackPayload {
  mode?: ArcadePackMode;
  gameSlug: ArcadeGameTargetSlug;
  topic?: string;
  unitSlug: string | null;
  unitId: string | null;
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

export function resolveModeForGameSlug(
  slug: ArcadeGameTargetSlug
): ArcadePackMode {
  if (slug === "bosluk-doldurma") return "grammar_fill";
  if (slug === "true_false") return "true_false";
  if (slug === "ordering") return "ordering";
  if (slug === "grouping") return "grouping";
  if (slug === "crossword") return "crossword";
  return "vocab";
}

export function getArcadePackItemCount(payload: ArcadePackPayload): number {
  const mode = payload.mode ?? resolveModeForGameSlug(payload.gameSlug);
  if (mode === "grammar_fill") return payload.grammarQuestions?.length ?? 0;
  if (mode === "true_false") return payload.trueFalseItems?.length ?? 0;
  if (mode === "ordering") return payload.orderingItems?.length ?? 0;
  if (mode === "grouping") return payload.groupingItems?.length ?? 0;
  if (mode === "crossword") return payload.crosswordItems?.length ?? 0;
  return payload.words?.length ?? 0;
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

  const rawCount = raw?.questionCount;
  const questionCount =
    typeof rawCount === "number" && Number.isFinite(rawCount) && rawCount >= 2
      ? Math.min(30, Math.round(rawCount))
      : DEFAULT_GAME_OPTIONS.questionCount;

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
    useImages:
      typeof raw?.useImages === "boolean"
        ? raw.useImages
        : DEFAULT_GAME_OPTIONS.useImages,
    questionCount,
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
      const imageUrl =
        typeof w.imageUrl === "string" && w.imageUrl.trim() ? w.imageUrl.trim() : undefined;
      const alts = Array.isArray(w.alts)
        ? w.alts.map((a: unknown) => String(a).trim()).filter(Boolean).slice(0, 3)
        : undefined;
      return {
        id: typeof w.id === "string" && w.id ? w.id : `${prefix}${idx}`,
        en: w.en.trim(),
        tr: w.tr.trim(),
        category:
          typeof w.category === "string" && w.category.trim()
            ? w.category.trim()
            : "Genel",
        ...(emoji ? { emoji } : {}),
        ...(imageUrl ? { imageUrl } : {}),
        ...(alts && alts.length > 0 ? { alts } : {}),
      };
    })
    .filter((w) => w.en.length > 0 && w.tr.length > 0);
}

function sanitizeTrueFalseList(raw: unknown, prefix: string): TrueFalseItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === "object")
    .map((item, idx) => {
      const obj = item as Partial<TrueFalseItem>;
      const statement = String(obj.statement ?? "").trim();
      const imageUrl =
        typeof obj.imageUrl === "string" && obj.imageUrl.trim()
          ? obj.imageUrl.trim()
          : undefined;
      return {
        id: typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : `${prefix}_${idx + 1}`,
        statement,
        isTrue: Boolean(obj.isTrue),
        explanation: typeof obj.explanation === "string" ? obj.explanation.trim() : "",
        ...(imageUrl ? { imageUrl } : {}),
      };
    })
    .filter((item) => item.statement.length > 0);
}

function sanitizeOrderingList(raw: unknown, prefix: string): OrderingItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === "object")
    .map((item, idx) => {
      const obj = item as Partial<OrderingItem>;
      const prompt = String(obj.prompt ?? "").trim();
      const items = Array.isArray(obj.items)
        ? obj.items.map((x) => String(x).trim()).filter(Boolean).slice(0, 10)
        : [];
      const imageUrl =
        typeof obj.imageUrl === "string" && obj.imageUrl.trim()
          ? obj.imageUrl.trim()
          : undefined;
      return {
        id: typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : `${prefix}_${idx + 1}`,
        prompt: prompt || "Doğru sıraya dizin",
        items,
        hint: typeof obj.hint === "string" ? obj.hint.trim() : "",
        ...(imageUrl ? { imageUrl } : {}),
      };
    })
    .filter((item) => item.items.length >= 2);
}

function sanitizeGroupingList(raw: unknown, prefix: string): GroupingItem[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item) => item && typeof item === "object")
    .map((item, idx) => {
      const obj = item as Partial<GroupingItem>;
      const name = String(obj.name ?? "").trim();
      const words = Array.isArray(obj.words)
        ? Array.from(new Set(obj.words.map((x) => String(x).trim()).filter(Boolean))).slice(0, 12)
        : [];
      return {
        id: typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : `${prefix}_${idx + 1}`,
        name,
        words,
      };
    })
    .filter((item) => item.name.length > 0 && item.words.length >= 1);
}

function sanitizeCrosswordList(raw: unknown, prefix: string): CrosswordItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  return raw
    .filter((item) => item && typeof item === "object")
    .map((item, idx) => {
      const obj = item as Partial<CrosswordItem>;
      const answer = String(obj.answer ?? "")
        .trim()
        .replace(/[^a-zA-Z0-9\s-]/g, "")
        .trim();
      const clue = String(obj.clue ?? "").trim();
      return {
        id: typeof obj.id === "string" && obj.id.trim() ? obj.id.trim() : `${prefix}_${idx + 1}`,
        answer,
        clue,
      };
    })
    .filter((item) => {
      if (item.answer.length < 2 || !item.clue) return false;
      const key = item.answer.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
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

    const trueFalseItems = sanitizeTrueFalseList(parsed.trueFalseItems, `${row.id}_tf`);
    const orderingItems = sanitizeOrderingList(parsed.orderingItems, `${row.id}_ord`);
    const groupingItems = sanitizeGroupingList(parsed.groupingItems, `${row.id}_grp`);
    const crosswordItems = sanitizeCrosswordList(parsed.crosswordItems, `${row.id}_cw`);

    const resolvedMode: ArcadePackMode = (() => {
      if (parsed.mode === "grammar_fill" || parsed.gameSlug === "bosluk-doldurma") {
        return "grammar_fill";
      }
      if (parsed.mode === "true_false" || parsed.gameSlug === "true_false") {
        return "true_false";
      }
      if (parsed.mode === "ordering" || parsed.gameSlug === "ordering") {
        return "ordering";
      }
      if (parsed.mode === "grouping" || parsed.gameSlug === "grouping") {
        return "grouping";
      }
      if (parsed.mode === "crossword" || parsed.gameSlug === "crossword") {
        return "crossword";
      }
      if (grammarQuestions.length > 0 && words.length === 0) return "grammar_fill";
      if (trueFalseItems.length > 0 && words.length === 0) return "true_false";
      if (orderingItems.length > 0 && words.length === 0) return "ordering";
      if (groupingItems.length > 0 && words.length === 0) return "grouping";
      if (crosswordItems.length > 0 && words.length === 0) return "crossword";
      return "vocab";
    })();

    if (resolvedMode === "vocab" && words.length === 0) return null;
    if (resolvedMode === "grammar_fill" && grammarQuestions.length === 0) return null;
    if (resolvedMode === "true_false" && trueFalseItems.length === 0) return null;
    if (resolvedMode === "ordering" && orderingItems.length === 0) return null;
    if (resolvedMode === "grouping" && groupingItems.length === 0) return null;
    if (resolvedMode === "crossword" && crosswordItems.length === 0) return null;

    const validDifficulty: Difficulty =
      parsed.difficulty === "medium" || parsed.difficulty === "hard"
        ? parsed.difficulty
        : "easy";

    const options = parsed.options
      ? normalizeGameOptions(parsed.options, row.time_limit_sec)
      : row.time_limit_sec !== undefined
        ? normalizeGameOptions({ timeLimitSec: row.time_limit_sec }, row.time_limit_sec)
        : undefined;

    const gameSlug: ArcadeGameTargetSlug =
      resolvedMode === "grammar_fill"
        ? "bosluk-doldurma"
        : resolvedMode === "true_false"
          ? "true_false"
          : resolvedMode === "ordering"
            ? "ordering"
            : resolvedMode === "grouping"
              ? "grouping"
              : resolvedMode === "crossword"
                ? "crossword"
                : (parsed.gameSlug ?? "all");

    const countByMode =
      resolvedMode === "grammar_fill"
        ? grammarQuestions.length
        : resolvedMode === "true_false"
          ? trueFalseItems.length
          : resolvedMode === "ordering"
            ? orderingItems.length
            : resolvedMode === "grouping"
              ? groupingItems.length
              : resolvedMode === "crossword"
                ? crosswordItems.length
                : words.length;

    return {
      id: row.id,
      title: row.title,
      isPublished: Boolean(row.is_published),
      targetClassIds: Array.isArray(row.target_class_ids)
        ? row.target_class_ids
        : [],
      questionCount: Number(row.question_count ?? countByMode),
      createdAt: row.created_at,
      dueDate: row.due_date ?? null,
      timeLimitSec: row.time_limit_sec ?? options?.timeLimitSec ?? null,
      payload: {
        mode: resolvedMode,
        gameSlug,
        topic: typeof parsed.topic === "string" ? parsed.topic.trim() : undefined,
        unitSlug: parsed.unitSlug ?? null,
        unitId: parsed.unitId ?? null,
        difficulty: validDifficulty,
        useAsDefault: Boolean(parsed.useAsDefault),
        notes: typeof parsed.notes === "string" ? parsed.notes : "",
        words,
        ...(distractors.length > 0 ? { distractors } : {}),
        ...(options ? { options } : {}),
        ...(grammarQuestions.length > 0 ? { grammarQuestions } : {}),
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
  return STUDIO_TEMPLATES.filter(
    (t) => t.editorKind === "target_distractor" || t.editorKind === "pair_list"
  );
}

export function getArcadeModeLabel(slug: ArcadeGameTargetSlug): string {
  const found = ARCADE_GAME_OPTIONS.find((item) => item.slug === slug);
  if (found) return found.label;
  return "İngilizce Oyunu";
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
