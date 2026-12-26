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
  | "bosluk-doldurma";

export type ArcadePackMode = "vocab" | "grammar_fill";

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
  grammarQuestions?: GrammarBlankQuestion[];
}

export interface ArcadeGamePack {
  id: string;
  title: string;
  isPublished: boolean;
  targetClassIds: string[];
  questionCount: number;
  createdAt: string;
  payload: ArcadePackPayload;
}

export function isArcadePackDescription(desc?: string | null): boolean {
  return Boolean(desc && desc.startsWith(ARCADE_PACK_PREFIX));
}

export function serializeArcadePack(payload: ArcadePackPayload): string {
  return `${ARCADE_PACK_PREFIX}${JSON.stringify(payload)}`;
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
}): ArcadeGamePack | null {
  if (row.type !== "game" || !isArcadePackDescription(row.description)) {
    return null;
  }
  try {
    const rawJson = (row.description ?? "").slice(ARCADE_PACK_PREFIX.length);
    const parsed = JSON.parse(rawJson) as Partial<ArcadePackPayload>;

    const words: Word[] = Array.isArray(parsed.words)
      ? parsed.words
          .filter(
            (w) => w && typeof w.en === "string" && typeof w.tr === "string"
          )
          .map((w, idx) => ({
            id: typeof w.id === "string" && w.id ? w.id : `${row.id}_w${idx}`,
            en: w.en.trim(),
            tr: w.tr.trim(),
            category:
              typeof w.category === "string" && w.category.trim()
                ? w.category.trim()
                : "Genel",
            imageUrl:
              typeof w.imageUrl === "string" && w.imageUrl.trim()
                ? w.imageUrl.trim()
                : null,
          }))
          .filter((w) => w.en.length > 0 && w.tr.length > 0)
      : [];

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
      payload: {
        mode: isGrammar ? "grammar_fill" : "vocab",
        gameSlug: isGrammar ? "bosluk-doldurma" : (parsed.gameSlug ?? "all"),
        unitSlug: parsed.unitSlug ?? null,
        unitId: parsed.unitId ?? null,
        difficulty: validDifficulty,
        useAsDefault: Boolean(parsed.useAsDefault),
        notes: typeof parsed.notes === "string" ? parsed.notes : "",
        words,
        grammarQuestions: grammarQuestions.length > 0 ? grammarQuestions : undefined,
      },
    };
  } catch {
    return null;
  }
}

export interface GameShareMessageDetails {
  modeLabel?: string;
  unitLabel?: string | null;
  itemCountLabel?: string;
  difficultyLabel?: string;
}

export function buildGameShareMessage(
  title: string,
  shareUrl: string,
  isGrammar?: boolean,
  details?: GameShareMessageDetails
): string {
  const kind = isGrammar ? "Grammar Boşluk Doldurma" : "İngilizce Kelime";
  const header = details?.modeLabel
    ? `Merhaba! Yeni bir ${details.modeLabel} oyunu hazırladım: "${title}"`
    : `Merhaba! Yeni bir ${kind} oyunu hazırladım: "${title}"`;
  const metaParts = [
    details?.unitLabel,
    details?.itemCountLabel,
    details?.difficultyLabel ? `${details.difficultyLabel} seviye` : null,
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
