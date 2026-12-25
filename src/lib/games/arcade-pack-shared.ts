import type { Difficulty, Word } from "@/games/types";

export const ARCADE_PACK_PREFIX = "[ARCADE_PACK]";

export type ArcadeGameTargetSlug =
  | "all"
  | "balon-patlat"
  | "kostebek-yakala"
  | "labirent-avcisi"
  | "ucak-yolculugu"
  | "hafiza-kartlari";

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
];

export interface ArcadePackPayload {
  gameSlug: ArcadeGameTargetSlug;
  unitSlug: string | null;
  unitId: string | null;
  difficulty: Difficulty;
  useAsDefault: boolean;
  notes?: string;
  words: Word[];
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
    const words = Array.isArray(parsed.words)
      ? parsed.words
          .filter((w) => w && typeof w.en === "string" && typeof w.tr === "string")
          .map((w, idx) => ({
            id: typeof w.id === "string" && w.id ? w.id : `${row.id}_w${idx}`,
            en: w.en.trim(),
            tr: w.tr.trim(),
            category:
              typeof w.category === "string" && w.category.trim()
                ? w.category.trim()
                : "Genel",
          }))
          .filter((w) => w.en.length > 0 && w.tr.length > 0)
      : [];

    if (words.length === 0) return null;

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
      questionCount: Number(row.question_count ?? words.length),
      createdAt: row.created_at,
      payload: {
        gameSlug: parsed.gameSlug ?? "all",
        unitSlug: parsed.unitSlug ?? null,
        unitId: parsed.unitId ?? null,
        difficulty: validDifficulty,
        useAsDefault: Boolean(parsed.useAsDefault),
        notes: typeof parsed.notes === "string" ? parsed.notes : "",
        words,
      },
    };
  } catch {
    return null;
  }
}
