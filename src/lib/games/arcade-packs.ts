import { createSupabaseAdminClient } from "@/lib/supabase/server";
import type { Difficulty, Word } from "@/games/types";
import {
  UNIT_LESSONS,
  getUnitLessonBySlug,
  getUnitWordsAsArcadeWords,
} from "@/data/unitLessons";
import sampleData from "@/data/gameSampleData.json";
import {
  ARCADE_PACK_PREFIX,
  ARCADE_GAME_OPTIONS,
  isArcadePackDescription,
  serializeArcadePack,
  parseArcadePackRow,
  type ArcadeGameTargetSlug,
  type ArcadePackPayload,
  type ArcadeGamePack,
} from "@/lib/games/arcade-pack-shared";

export {
  ARCADE_PACK_PREFIX,
  ARCADE_GAME_OPTIONS,
  isArcadePackDescription,
  serializeArcadePack,
  parseArcadePackRow,
  type ArcadeGameTargetSlug,
  type ArcadePackPayload,
  type ArcadeGamePack,
};

export async function listPublishedArcadePacksForStudent(
  schoolId: string,
  classId?: string | null
): Promise<ArcadeGamePack[]> {
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("activities")
      .select(
        "id, title, description, type, target_class_ids, question_count, is_published, created_at"
      )
      .eq("school_id", schoolId)
      .eq("type", "game")
      .eq("is_published", true)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error || !data) return [];

    return data
      .map(parseArcadePackRow)
      .filter((p): p is ArcadeGamePack => Boolean(p))
      .filter((p) => {
        if (p.targetClassIds.length === 0) return true;
        return Boolean(classId && p.targetClassIds.includes(classId));
      });
  } catch {
    return [];
  }
}

export async function getPublishedArcadePackById(
  id: string
): Promise<ArcadeGamePack | null> {
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("activities")
      .select(
        "id, title, description, type, target_class_ids, question_count, is_published, created_at"
      )
      .eq("id", id)
      .eq("type", "game")
      .eq("is_published", true)
      .maybeSingle();

    if (error || !data) return null;
    return parseArcadePackRow(data);
  } catch {
    return null;
  }
}

export interface ResolvedArcadeWordsResult {
  words: Word[];
  sourceLabel: string;
  sourceType: "pack" | "unit" | "default_pack" | "school_words" | "sample";
  difficulty?: Difficulty;
  packId?: string | null;
  unitSlug?: string | null;
}

/**
 * Resolves arcade game words in clear priority order:
 * 1) Explicit teacher Arcade Planet pack (`packId`)
 * 2) Explicit unit slug (`unitSlug` e.g. "school-life")
 * 3) Teacher's default Arcade Planet pack for the student's class & game slug
 * 4) School's approved Supabase words
 * 5) Curated 5-unit starter vocabulary / sample data fallback
 */
export async function resolveWordsForArcadeGame(params: {
  schoolId: string;
  classId?: string | null;
  gameSlug?: string;
  packId?: string | null;
  unitSlug?: string | null;
}): Promise<ResolvedArcadeWordsResult> {
  const packs = await listPublishedArcadePacksForStudent(
    params.schoolId,
    params.classId
  );

  // 1) Explicit packId
  if (params.packId) {
    const matched = packs.find((p) => p.id === params.packId);
    if (matched && matched.payload.words.length >= 2) {
      return {
        words: matched.payload.words,
        sourceLabel: matched.title,
        sourceType: "pack",
        difficulty: matched.payload.difficulty,
        packId: matched.id,
        unitSlug: matched.payload.unitSlug,
      };
    }
  }

  // 2) Explicit unitSlug (try matching Supabase unit words first, then merge with unit lesson vocab)
  if (params.unitSlug && params.unitSlug !== "all") {
    const lesson = getUnitLessonBySlug(params.unitSlug);
    if (lesson) {
      let dbUnitWords: Word[] = [];
      try {
        const admin = createSupabaseAdminClient();
        const { data: units } = await admin
          .from("units")
          .select("id, title, order_index")
          .eq("school_id", params.schoolId);

        const matchedUnit = (units ?? []).find(
          (u) =>
            u.order_index === lesson.number ||
            u.title.toLowerCase().includes(lesson.titleEn.toLowerCase()) ||
            u.title.toLowerCase().includes(lesson.titleTr.toLowerCase())
        );

        if (matchedUnit) {
          const { data: wRows } = await admin
            .from("words")
            .select("id, english, turkish, image_url")
            .eq("school_id", params.schoolId)
            .eq("unit_id", matchedUnit.id)
            .eq("status", "approved");

          dbUnitWords = (wRows ?? [])
            .filter((w) => w.english?.trim() && w.turkish?.trim())
            .map((w) => ({
              id: w.id,
              en: w.english.trim(),
              tr: w.turkish.trim(),
              category: lesson.titleTr,
              imageUrl: w.image_url ?? null,
            }));
        }
      } catch {
        dbUnitWords = [];
      }

      const fallbackWords = getUnitWordsAsArcadeWords(lesson.slug);
      const seenEn = new Set(dbUnitWords.map((w) => w.en.toLowerCase()));
      const merged = [
        ...dbUnitWords,
        ...(dbUnitWords.length >= 6
          ? []
          : fallbackWords.filter((fw) => !seenEn.has(fw.en.toLowerCase()))),
      ];

      return {
        words: merged,
        sourceLabel: `${lesson.number}. Ünite: ${lesson.titleTr}`,
        sourceType: "unit",
        unitSlug: lesson.slug,
      };
    }
  }

  // 3) Teacher's default Arcade Planet vocab pack for this class & game slug
  const vocabPacks = packs.filter(
    (p) =>
      p.payload.mode !== "grammar_fill" &&
      p.payload.gameSlug !== "bosluk-doldurma" &&
      p.payload.words.length >= 2
  );
  const defaultPack =
    vocabPacks.find(
      (p) => p.payload.useAsDefault && p.payload.gameSlug === params.gameSlug
    ) ??
    vocabPacks.find(
      (p) => p.payload.useAsDefault && p.payload.gameSlug === "all"
    ) ??
    null;

  if (defaultPack && defaultPack.payload.words.length >= 2) {
    return {
      words: defaultPack.payload.words,
      sourceLabel: `Öğretmen Seçimi: ${defaultPack.title}`,
      sourceType: "default_pack",
      difficulty: defaultPack.payload.difficulty,
      packId: defaultPack.id,
      unitSlug: defaultPack.payload.unitSlug,
    };
  }

  // 4) School's approved Supabase words
  try {
    const admin = createSupabaseAdminClient();
    const [{ data: dbWords }, { data: dbUnits }] = await Promise.all([
      admin
        .from("words")
        .select("id, english, turkish, unit_id, image_url")
        .eq("school_id", params.schoolId)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(80),
      admin
        .from("units")
        .select("id, title")
        .eq("school_id", params.schoolId),
    ]);

    const unitMap = new Map((dbUnits ?? []).map((u) => [u.id, u.title]));
    const formatted = (dbWords ?? [])
      .filter((w) => w.english?.trim() && w.turkish?.trim())
      .map((w) => ({
        id: w.id,
        en: w.english.trim(),
        tr: w.turkish.trim(),
        category: (w.unit_id && unitMap.get(w.unit_id)) || "Ortak Havuz",
        imageUrl: w.image_url ?? null,
      }));

    if (formatted.length >= 6) {
      return {
        words: formatted,
        sourceLabel: "Okul Kelime Havuzu",
        sourceType: "school_words",
      };
    }
  } catch {
    // Fallback cleanly below
  }

  // 5) Unit starter vocabulary or sample data
  const starter = UNIT_LESSONS[0] ? getUnitWordsAsArcadeWords() : [];
  return {
    words: starter.length >= 6 ? starter : (sampleData.words as Word[]),
    sourceLabel: "5. Sınıf Müfredat Kelimeleri",
    sourceType: "sample",
  };
}
