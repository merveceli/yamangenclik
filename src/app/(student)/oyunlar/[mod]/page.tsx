import { notFound } from "next/navigation";
import GameEngineClient from "@/components/CurriculumGameEngineClient";
import FlashcardsClient from "@/components/FlashcardsClient";
import ArcadeGameLauncher, {
  type ArcadeGameSlug,
} from "@/components/games/ArcadeGameLauncher";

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

export default async function GameModePage({
  params,
}: {
  params: Promise<{ mod: string }>;
}) {
  const { mod } = await params;
  if (!VALID_MODES.includes(mod)) {
    notFound();
  }

  if (ARCADE_MODES.includes(mod as ArcadeGameSlug)) {
    return <ArcadeGameLauncher slug={mod as ArcadeGameSlug} />;
  }

  if (mod === "flashcards") {
    return <FlashcardsClient />;
  }

  return <GameEngineClient mode={mod} />;
}
