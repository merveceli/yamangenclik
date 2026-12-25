import { notFound } from "next/navigation";
import GameEngineClient from "@/components/CurriculumGameEngineClient";
import FlashcardsClient from "@/components/FlashcardsClient";
import ArcadeGameLauncher, {
  type ArcadeGameSlug,
} from "@/components/games/ArcadeGameLauncher";
import { getStudentSession } from "@/lib/auth/student-session";
import { resolveWordsForArcadeGame } from "@/lib/games/arcade-packs";
import { getUnitWordsAsArcadeWords } from "@/data/unitLessons";
import type { Difficulty } from "@/games/types";

export const dynamic = "force-dynamic";

const ARCADE_MODES: ArcadeGameSlug[] = [
  "balon-patlat",
  "kostebek-yakala",
  "labirent-avcisi",
  "ucak-yolculugu",
  "hafiza-kartlari",
];

const VALID_MODES = [
  "listen_find",
  "word_hunt",
  "quick_fill",
  "matching",
  "letter_order",
  "quiz_marathon",
  "flashcards",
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

  if (ARCADE_MODES.includes(mod as ArcadeGameSlug)) {
    const sp = await searchParams;
    const packId =
      typeof sp.packId === "string" && sp.packId.trim()
        ? sp.packId.trim()
        : null;
    const unitSlug =
      typeof sp.unit === "string" && sp.unit.trim() ? sp.unit.trim() : null;
    const queryDifficulty = parseDifficultyParam(sp.difficulty);

    const session = await getStudentSession();
    const resolved = session
      ? await resolveWordsForArcadeGame({
          schoolId: session.schoolId,
          classId: session.classId,
          gameSlug: mod,
          packId,
          unitSlug,
        })
      : {
          words: getUnitWordsAsArcadeWords(unitSlug ?? undefined),
          sourceLabel: "5. Sınıf Müfredat Kelimeleri",
          sourceType: "sample" as const,
          unitSlug,
          packId: null,
          difficulty: undefined,
        };

    return (
      <ArcadeGameLauncher
        slug={mod as ArcadeGameSlug}
        initialWords={resolved.words}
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
