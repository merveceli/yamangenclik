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
        "id, title, description, type, target_class_ids, question_count, is_published, created_at, due_date, time_limit_sec"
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
        "id, title, description, type, target_class_ids, question_count, is_published, created_at, due_date, time_limit_sec"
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

export async function getCrossUnitDistractorsForPack(
  pack: ArcadeGamePack
): Promise<Word[]> {
  if (Array.isArray(pack.payload.distractors) && pack.payload.distractors.length > 0) {
    return pack.payload.distractors;
  }
  try {
    const admin = createSupabaseAdminClient();
    const { data } = await admin
      .from("activities")
      .select("school_id")
      .eq("id", pack.id)
      .maybeSingle();

    const targetWords = pack.payload.words ?? [];
    if (!data?.school_id) {
      return getOtherUnitLessonDistractors(targetWords, pack.payload.unitSlug, 40);
    }

    const targetCategory =
      targetWords.length > 0 &&
      new Set(targetWords.map((w) => normalizeText(w.category))).size === 1
        ? targetWords[0].category
        : pack.payload.unitSlug
          ? getUnitLessonBySlug(pack.payload.unitSlug)?.titleTr ?? null
          : null;

    return await resolveCrossUnitDistractors({
      schoolId: data.school_id,
      targetWords,
      excludeUnitSlug: pack.payload.unitSlug,
      targetCategory,
    });
  } catch {
    return getOtherUnitLessonDistractors(
      pack.payload.words ?? [],
      pack.payload.unitSlug,
      40
    );
  }
}

export interface ResolvedArcadeWordsResult {
  words: Word[];
  distractors: Word[];
  targetCategory?: string | null;
  sourceLabel: string;
  sourceType: "pack" | "unit" | "default_pack" | "school_words" | "sample";
  difficulty?: Difficulty;
  packId?: string | null;
  unitSlug?: string | null;
}

function normalizeText(value?: string | null): string {
  return (value ?? "").trim().toLowerCase();
}

function shuffleList<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function dedupeExcludingTargets(
  candidates: Word[],
  targetWords: Word[],
  limit = 40
): Word[] {
  const targetIds = new Set(targetWords.map((w) => w.id));
  const targetEns = new Set(targetWords.map((w) => normalizeText(w.en)).filter(Boolean));
  const targetTrs = new Set(targetWords.map((w) => normalizeText(w.tr)).filter(Boolean));
  const seenEn = new Set<string>();
  const out: Word[] = [];

  for (const w of shuffleList(candidates)) {
    const enKey = normalizeText(w.en);
    const trKey = normalizeText(w.tr);
    if (!enKey || !trKey) continue;
    if (targetIds.has(w.id)) continue;
    if (targetEns.has(enKey) || targetTrs.has(trKey)) continue;
    if (seenEn.has(enKey)) continue;
    seenEn.add(enKey);
    out.push(w);
    if (out.length >= limit) break;
  }

  return out;
}

/**
 * Builds distractor words from other `UNIT_LESSONS` units when DB words are unavailable.
 */
export function getOtherUnitLessonDistractors(
  targetWords: Word[],
  excludeUnitSlug?: string | null,
  limit = 40
): Word[] {
  const otherUnits =
    excludeUnitSlug && excludeUnitSlug !== "all"
      ? UNIT_LESSONS.filter((u) => u.slug !== excludeUnitSlug)
      : UNIT_LESSONS;

  const pool: Word[] = otherUnits.flatMap((unit) =>
    unit.vocabulary.map((item) => ({
      id: item.id,
      en: item.en,
      tr: item.tr,
      category: unit.titleTr,
    }))
  );

  return dedupeExcludingTargets(pool, targetWords, limit);
}

/**
 * Queries Supabase for approved words from OTHER units than the target set.
 * If the school's DB only has a single unit, falls back to distinct-meaning words
 * (from DB first, then other curriculum units so games always have valid distractors).
 */
async function resolveCrossUnitDistractors(params: {
  schoolId: string;
  targetWords: Word[];
  excludeUnitIds?: string[];
  excludeUnitSlug?: string | null;
  targetCategory?: string | null;
  limit?: number;
}): Promise<Word[]> {
  const limit = params.limit ?? 40;
  const excludeIds = new Set(params.excludeUnitIds ?? []);
  const normTargetCat = normalizeText(params.targetCategory);

  try {
    const admin = createSupabaseAdminClient();
    const [{ data: dbUnits }, { data: dbWords }] = await Promise.all([
      admin
        .from("units")
        .select("id, title, order_index")
        .eq("school_id", params.schoolId),
      admin
        .from("words")
        .select("id, english, turkish, unit_id, image_url")
        .eq("school_id", params.schoolId)
        .eq("status", "approved")
        .limit(300),
    ]);

    const unitRows = dbUnits ?? [];
    const unitMap = new Map(unitRows.map((u) => [u.id, u.title]));

    // If an explicit unitSlug was provided without pre-resolved unit IDs, match it.
    if (params.excludeUnitSlug && params.excludeUnitSlug !== "all" && excludeIds.size === 0) {
      const lesson = getUnitLessonBySlug(params.excludeUnitSlug);
      if (lesson) {
        for (const u of unitRows) {
          if (
            u.order_index === lesson.number ||
            u.title.toLowerCase().includes(lesson.titleEn.toLowerCase()) ||
            u.title.toLowerCase().includes(lesson.titleTr.toLowerCase())
          ) {
            excludeIds.add(u.id);
          }
        }
      }
    }

    const mappedDbWords: Array<Word & { unitId: string | null }> = (dbWords ?? [])
      .filter((w) => w.english?.trim() && w.turkish?.trim())
      .map((w) => ({
        id: w.id,
        en: w.english.trim(),
        tr: w.turkish.trim(),
        category: (w.unit_id && unitMap.get(w.unit_id)) || "Ortak Havuz",
        imageUrl: w.image_url ?? null,
        unitId: w.unit_id ?? null,
      }));

    // 1) Words strictly from OTHER DB units
    const otherUnitWords = mappedDbWords.filter((w) => {
      if (excludeIds.size > 0) {
        return !w.unitId || !excludeIds.has(w.unitId);
      }
      if (normTargetCat) {
        return normalizeText(w.category) !== normTargetCat;
      }
      return true;
    });

    const uniqueOtherDb = dedupeExcludingTargets(
      otherUnitWords.map(({ unitId: _unitId, ...w }) => {
        void _unitId;
        return w;
      }),
      params.targetWords,
      limit
    );

    if (uniqueOtherDb.length >= 6) {
      return uniqueOtherDb;
    }

    // 2) Fallback: single-unit DB — try any other DB words with distinct meanings
    const distinctMeaningDb = dedupeExcludingTargets(
      mappedDbWords.map(({ unitId: _unitId, ...w }) => {
        void _unitId;
        return w;
      }),
      params.targetWords,
      limit
    );

    const combinedDb = dedupeExcludingTargets(
      [...uniqueOtherDb, ...distinctMeaningDb],
      params.targetWords,
      limit
    );

    if (combinedDb.length >= 6) {
      return combinedDb;
    }

    // 3) Supplement with curriculum words from other units if DB has fewer than 6 distractors
    const curriculumOthers = getOtherUnitLessonDistractors(
      [...params.targetWords, ...combinedDb],
      params.excludeUnitSlug,
      limit - combinedDb.length
    );

    return [...combinedDb, ...curriculumOthers].slice(0, limit);
  } catch {
    return getOtherUnitLessonDistractors(
      params.targetWords,
      params.excludeUnitSlug,
      limit
    );
  }
}

/**
 * Resolves arcade game words + genuine cross-unit distractors in priority order:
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
      const rawPackCat =
        matched.payload.words.length > 0 &&
        new Set(matched.payload.words.map((w) => normalizeText(w.category))).size === 1
          ? matched.payload.words[0].category
          : matched.payload.unitSlug
            ? getUnitLessonBySlug(matched.payload.unitSlug)?.titleTr ?? null
            : null;
      const targetCategory =
        rawPackCat && normalizeText(rawPackCat) !== "ortak havuz"
          ? rawPackCat
          : matched.payload.unitSlug
            ? getUnitLessonBySlug(matched.payload.unitSlug)?.titleTr ?? null
            : null;
      const distractors =
        Array.isArray(matched.payload.distractors) &&
        matched.payload.distractors.length > 0
          ? matched.payload.distractors
          : await resolveCrossUnitDistractors({
              schoolId: params.schoolId,
              targetWords: matched.payload.words,
              excludeUnitSlug: matched.payload.unitSlug,
              targetCategory,
            });
      return {
        words: matched.payload.words,
        distractors,
        targetCategory,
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
      let matchedUnitIds: string[] = [];
      try {
        const admin = createSupabaseAdminClient();
        const { data: units } = await admin
          .from("units")
          .select("id, title, order_index")
          .eq("school_id", params.schoolId);

        const matchedUnits = (units ?? []).filter(
          (u) =>
            u.order_index === lesson.number ||
            u.title.toLowerCase().includes(lesson.titleEn.toLowerCase()) ||
            u.title.toLowerCase().includes(lesson.titleTr.toLowerCase())
        );
        matchedUnitIds = matchedUnits.map((u) => u.id);

        if (matchedUnitIds.length > 0) {
          const { data: wRows } = await admin
            .from("words")
            .select("id, english, turkish, image_url")
            .eq("school_id", params.schoolId)
            .in("unit_id", matchedUnitIds)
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

      // Normalize all words in the selected unit to the same unit category label
      const fallbackWords = getUnitWordsAsArcadeWords(lesson.slug).map((fw) => ({
        ...fw,
        category: lesson.titleTr,
      }));
      const seenEn = new Set(dbUnitWords.map((w) => w.en.toLowerCase()));
      const merged = [
        ...dbUnitWords,
        ...(dbUnitWords.length >= 6
          ? []
          : fallbackWords.filter((fw) => !seenEn.has(fw.en.toLowerCase()))),
      ];

      const distractors = await resolveCrossUnitDistractors({
        schoolId: params.schoolId,
        targetWords: merged,
        excludeUnitIds: matchedUnitIds,
        excludeUnitSlug: lesson.slug,
        targetCategory: lesson.titleTr,
      });

      return {
        words: merged,
        distractors,
        targetCategory: lesson.titleTr,
        sourceLabel: `${lesson.number}. Ünite: ${lesson.titleTr}`,
        sourceType: "unit",
        unitSlug: lesson.slug,
      };
    }
  }

  // 3) Teacher's default Arcade Planet vocab pack for this class & game slug
  const vocabPacks = packs.filter(
    (p) =>
      (!p.payload.mode || p.payload.mode === "vocab") &&
      p.payload.gameSlug !== "bosluk-doldurma" &&
      p.payload.gameSlug !== "true_false" &&
      p.payload.gameSlug !== "ordering" &&
      p.payload.gameSlug !== "grouping" &&
      p.payload.gameSlug !== "crossword" &&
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
    const rawDefaultCat =
      defaultPack.payload.words.length > 0 &&
      new Set(defaultPack.payload.words.map((w) => normalizeText(w.category))).size === 1
        ? defaultPack.payload.words[0].category
        : defaultPack.payload.unitSlug
          ? getUnitLessonBySlug(defaultPack.payload.unitSlug)?.titleTr ?? null
          : null;
    const targetCategory =
      rawDefaultCat && normalizeText(rawDefaultCat) !== "ortak havuz"
        ? rawDefaultCat
        : defaultPack.payload.unitSlug
          ? getUnitLessonBySlug(defaultPack.payload.unitSlug)?.titleTr ?? null
          : null;
    const distractors =
      Array.isArray(defaultPack.payload.distractors) &&
      defaultPack.payload.distractors.length > 0
        ? defaultPack.payload.distractors
        : await resolveCrossUnitDistractors({
            schoolId: params.schoolId,
            targetWords: defaultPack.payload.words,
            excludeUnitSlug: defaultPack.payload.unitSlug,
            targetCategory,
          });
    return {
      words: defaultPack.payload.words,
      distractors,
      targetCategory,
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
        .limit(300),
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
      const uniqueCats = new Set(formatted.map((w) => normalizeText(w.category)));
      const soleCategory = uniqueCats.size === 1 ? formatted[0].category : null;
      const safeTargetCategory =
        soleCategory && normalizeText(soleCategory) !== "ortak havuz"
          ? soleCategory
          : null;
      const distractors =
        uniqueCats.size >= 2
          ? formatted
          : getOtherUnitLessonDistractors(formatted, null, 40);
      return {
        words: formatted,
        distractors,
        targetCategory: safeTargetCategory,
        sourceLabel: "Okul Kelime Havuzu",
        sourceType: "school_words",
      };
    }
  } catch {
    // Fallback cleanly below
  }

  // 5) Unit starter vocabulary or sample data
  const starter = UNIT_LESSONS[0]
    ? UNIT_LESSONS.flatMap((unit) =>
        unit.vocabulary.map((item) => ({
          id: item.id,
          en: item.en,
          tr: item.tr,
          category: unit.titleTr,
        }))
      )
    : [];
  const finalWords = starter.length >= 6 ? starter : (sampleData.words as Word[]);
  return {
    words: finalWords,
    distractors: finalWords,
    sourceLabel: "5. Sınıf Müfredat Kelimeleri",
    sourceType: "sample",
  };
}

