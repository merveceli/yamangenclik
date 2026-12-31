import { notFound, redirect } from "next/navigation";
import GameEngineClient from "@/components/CurriculumGameEngineClient";
import FlashcardsClient from "@/components/FlashcardsClient";
import ArcadeGameLauncher, {
  type ArcadeGameSlug,
} from "@/components/games/ArcadeGameLauncher";
import GrammarFillGame from "@/components/games/GrammarFillGame";
import { getStudentSession } from "@/lib/auth/student-session";
import {
  getPublishedArcadePackById,
  getOtherUnitLessonDistractors,
  resolveWordsForArcadeGame,
} from "@/lib/games/arcade-packs";
import { UNIT_LESSONS, getUnitLessonBySlug } from "@/data/unitLessons";
import { getGrammarQuestionsByUnit } from "@/data/grammarQuestions";
import type { Difficulty } from "@/games/types";

export const dynamic = "force-dynamic";

const ARCADE_MODES: ArcadeGameSlug[] = [
  "balon-patlat",
  "kostebek-yakala",
  "labirent-avcisi",
  "ucak-yolculugu",
  "hafiza-kartlari",
  "kacis-odasi",
  "kisa-cevap",
  "blok-cek",
  "kart-yarisi",
  "patron-savasi",
];

const VALID_MODES = [
  "listen_find",
  "word_hunt",
  "quick_fill",
  "matching",
  "letter_order",
  "quiz_marathon",
  "flashcards",
  "word_test",
  "bosluk-doldurma",
  ...ARCADE_MODES,
];

function parseDifficultyParam(raw?: string | string[]): Difficulty | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value === "easy" || value === "kolay") return "easy";
  if (value === "medium" || value === "orta") return "medium";
  if (value === "hard" || value === "zor") return "hard";
  return undefined;
}

export default async function GameModePage({
  params,
  searchParams,
}: {
  params: Promise<{ mod: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { mod } = await params;
  if (!VALID_MODES.includes(mod)) {
    notFound();
  }

  if (mod === "word_test") {
    const session = await getStudentSession();
    if (session) {
      redirect("/etkinlikler");
    }
    return <GameEngineClient mode="quiz_marathon" />;
  }

  const sp = await searchParams;

  if (mod === "bosluk-doldurma") {
    const packId =
      typeof sp.packId === "string" && sp.packId.trim()
        ? sp.packId.trim()
        : null;
    const unitSlug =
      typeof sp.unit === "string" && sp.unit.trim() ? sp.unit.trim() : null;

    if (packId) {
      const pack = await getPublishedArcadePackById(packId);
      if (pack && pack.payload.grammarQuestions?.length) {
        return (
          <GrammarFillGame
            title={pack.title}
            questions={pack.payload.grammarQuestions}
            notes={pack.payload.notes}
            backHref="/oyunlar"
            backLabel="Oyunlara Dön"
          />
        );
      }
    }

    const lesson = unitSlug ? getUnitLessonBySlug(unitSlug) : null;
    const questions = getGrammarQuestionsByUnit(unitSlug);
    const title = lesson
      ? `${lesson.number}. Ünite: ${lesson.titleTr} — Grammar`
      : "5. Sınıf Grammar Boşluk Doldurma";

    return (
      <GrammarFillGame
        title={title}
        questions={questions}
        backHref="/oyunlar"
        backLabel="Oyunlara Dön"
      />
    );
  }

  if (ARCADE_MODES.includes(mod as ArcadeGameSlug)) {
    const packId =
      typeof sp.packId === "string" && sp.packId.trim()
        ? sp.packId.trim()
        : null;
    const unitSlug =
      typeof sp.unit === "string" && sp.unit.trim() ? sp.unit.trim() : null;
    const queryDifficulty = parseDifficultyParam(sp.difficulty);

    const session = await getStudentSession();
    const guestLesson = unitSlug ? getUnitLessonBySlug(unitSlug) : null;
    const guestWords = guestLesson
      ? guestLesson.vocabulary.map((item) => ({
          id: item.id,
          en: item.en,
          tr: item.tr,
          category: guestLesson.titleTr,
        }))
      : UNIT_LESSONS.flatMap((unit) =>
          unit.vocabulary.map((item) => ({
            id: item.id,
            en: item.en,
            tr: item.tr,
            category: unit.titleTr,
          }))
        );
    const guestDistractors = guestLesson
      ? getOtherUnitLessonDistractors(guestWords, guestLesson.slug, 40)
      : guestWords;

    const resolved = session
      ? await resolveWordsForArcadeGame({
          schoolId: session.schoolId,
          classId: session.classId,
          gameSlug: mod,
          packId,
          unitSlug,
        })
      : {
          words: guestWords,
          distractors: guestDistractors,
          targetCategory: guestLesson?.titleTr ?? null,
          sourceLabel: guestLesson
            ? `${guestLesson.number}. Ünite: ${guestLesson.titleTr}`
            : "5. Sınıf Müfredat Kelimeleri",
          sourceType: "sample" as const,
          unitSlug,
          packId: null,
          difficulty: undefined,
        };

    return (
      <ArcadeGameLauncher
        slug={mod as ArcadeGameSlug}
        initialWords={resolved.words}
        initialDistractors={resolved.distractors}
        initialTargetCategory={resolved.targetCategory ?? null}
        sourceLabel={resolved.sourceLabel}
        initialDifficulty={queryDifficulty ?? resolved.difficulty ?? "easy"}
        initialUnitSlug={resolved.unitSlug ?? unitSlug}
        packId={resolved.packId ?? packId}
      />
    );
  }

  if (mod === "flashcards") {
    return <FlashcardsClient />;
  }

  return <GameEngineClient mode={mod} />;
}
