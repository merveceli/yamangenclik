"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState } from "react";
import sampleData from "@/data/gameSampleData.json";
import type { Difficulty, Word } from "@/games/types";
import { ArcadeGameWordsProvider } from "@/components/games/ArcadeGameContext";

const BalonPatlatGame = dynamic(
  () => import("@/games/balon-patlat/BalonPatlatGame"),
  { ssr: false }
);
const KostebekYakalaGame = dynamic(
  () => import("@/games/kostebek-yakala/KostebekYakalaGame"),
  { ssr: false }
);
const LabirentAvcisiGame = dynamic(
  () => import("@/games/labirent-avcisi/LabirentAvcisiGame"),
  { ssr: false }
);
const UcakYolculuguGame = dynamic(
  () => import("@/games/ucak-yolculugu/UcakYolculuguGame"),
  { ssr: false }
);
const HafizaKartlariGame = dynamic(
  () => import("@/games/hafiza-kartlari/HafizaKartlariGame"),
  { ssr: false }
);

export type ArcadeGameSlug =
  | "balon-patlat"
  | "kostebek-yakala"
  | "labirent-avcisi"
  | "ucak-yolculugu"
  | "hafiza-kartlari";

export default function ArcadeGameLauncher({
  slug,
}: {
  slug: ArcadeGameSlug;
}) {
  const router = useRouter();
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const words = sampleData.words as Word[];

  const onBack = () => router.push("/oyunlar");
  const onOtherGame = () => router.push("/oyunlar");

  return (
    <ArcadeGameWordsProvider words={words}>
    <div className="space-y-3">
      <div className="flex items-center justify-end gap-2">
        {(
          [
            { id: "easy", label: "Kolay" },
            { id: "medium", label: "Orta" },
            { id: "hard", label: "Zor" },
          ] as const
        ).map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => setDifficulty(d.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
              difficulty === d.id
                ? "bg-[#FF7139] text-white border-[#FF7139]"
                : "bg-[#202020] text-slate-300 border-white/10 hover:text-white"
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>

      {slug === "balon-patlat" && (
        <BalonPatlatGame
          key={`balon-${difficulty}`}
          words={words}
          difficulty={difficulty}
          onBack={onBack}
          onOtherGame={onOtherGame}
        />
      )}
      {slug === "kostebek-yakala" && (
        <KostebekYakalaGame
          key={`kostebek-${difficulty}`}
          words={words}
          difficulty={difficulty}
          onBack={onBack}
          onOtherGame={onOtherGame}
        />
      )}
      {slug === "labirent-avcisi" && (
        <LabirentAvcisiGame
          key={`labirent-${difficulty}`}
          words={words}
          difficulty={difficulty}
          onBack={onBack}
          onOtherGame={onOtherGame}
        />
      )}
      {slug === "ucak-yolculugu" && (
        <UcakYolculuguGame
          key={`ucak-${difficulty}`}
          words={words}
          difficulty={difficulty}
          onBack={onBack}
          onOtherGame={onOtherGame}
        />
      )}
      {slug === "hafiza-kartlari" && (
        <HafizaKartlariGame
          key={`hafiza-${difficulty}`}
          words={words}
          difficulty={difficulty}
          onBack={onBack}
          onOtherGame={onOtherGame}
        />
      )}
    </div>
    </ArcadeGameWordsProvider>
  );
}
