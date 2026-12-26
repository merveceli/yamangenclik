"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { BookOpenText, Sparkles } from "lucide-react";
import { UNIT_LESSONS } from "@/data/unitLessons";
import type { Difficulty, Word } from "@/games/types";
import { ArcadeGameWordsProvider } from "@/components/games/ArcadeGameContext";

export interface ArcadeFinishAnswerLog {
  wordId: string;
  isCorrect: boolean;
  responseTimeMs?: number;
}

export interface ArcadeFinishPayload {
  durationSec: number;
  answers: ArcadeFinishAnswerLog[];
}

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

export interface ArcadeGameLauncherProps {
  slug: ArcadeGameSlug;
  initialWords: Word[];
  initialDistractors?: Word[];
  initialTargetCategory?: string | null;
  sourceLabel: string;
  initialDifficulty?: Difficulty;
  initialUnitSlug?: string | null;
  packId?: string | null;
}

export default function ArcadeGameLauncher({
  slug,
  initialWords,
  initialDistractors = [],
  initialTargetCategory = null,
  sourceLabel,
  initialDifficulty = "easy",
  initialUnitSlug = null,
  packId = null,
}: ArcadeGameLauncherProps) {
  const router = useRouter();
  const [difficulty, setDifficulty] = useState<Difficulty>(initialDifficulty);
  const [words, setWords] = useState<Word[]>(initialWords);
  const [distractors, setDistractors] = useState<Word[]>(initialDistractors);
  const [targetCategory, setTargetCategory] = useState<string | null>(
    initialTargetCategory
  );
  const [activeSourceLabel, setActiveSourceLabel] = useState(sourceLabel);
  const [selectedUnit, setSelectedUnit] = useState<string>(
    packId ? "pack" : initialUnitSlug ?? "default"
  );
  const [loadingWords, setLoadingWords] = useState(false);
  const [savedXp, setSavedXp] = useState<number | null>(null);

  const onBack = () => router.push("/oyunlar");
  const onOtherGame = () => router.push("/oyunlar");

  const handleFinishSubmit = useCallback(
    async (payload: ArcadeFinishPayload) => {
      if (!payload.answers.length) return;
      try {
        const res = await fetch("/api/student/games/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gameMode: slug,
            durationSec: Math.max(0, Math.round(payload.durationSec)),
            answers: payload.answers,
          }),
          keepalive: true,
        });
        if (res.ok) {
          const data = (await res.json()) as { score?: number };
          if (typeof data.score === "number") {
            setSavedXp(data.score);
          }
          router.refresh();
        }
      } catch {
        // Ignore transient offline errors; game completion UI stays responsive
      }
    },
    [slug, router]
  );

  const handleUnitSwitch = async (nextValue: string) => {
    setSelectedUnit(nextValue);
    setSavedXp(null);
    setLoadingWords(true);
    try {
      const qs = new URLSearchParams({ slug });
      if (nextValue === "pack" && packId) {
        qs.set("packId", packId);
      } else if (nextValue !== "default" && nextValue !== "all") {
        qs.set("unit", nextValue);
      }
      const res = await fetch(`/api/student/games/words?${qs.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as {
          words?: Word[];
          distractors?: Word[];
          targetCategory?: string | null;
          sourceLabel?: string;
        };
        if (Array.isArray(data.words) && data.words.length >= 2) {
          setWords(data.words);
          setDistractors(Array.isArray(data.distractors) ? data.distractors : []);
          setTargetCategory(data.targetCategory ?? null);
          if (data.sourceLabel) setActiveSourceLabel(data.sourceLabel);
        }
      }
    } finally {
      setLoadingWords(false);
    }
  };

  const gameKeySuffix = `${selectedUnit}-${difficulty}-${words[0]?.id ?? "w"}-${distractors.length}`;

  return (
    <ArcadeGameWordsProvider words={words}>
      <div className="space-y-2 sm:space-y-3 game-touch-stage">
        {/* Active Word Source + Unit Switcher + Difficulty */}
        <div className="rounded-2xl bg-[#202020] text-[#F6F3EA] border border-black/20 px-3 py-2 sm:px-4 sm:py-3 flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#C5EF54]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate max-w-[220px] sm:max-w-none">
                {loadingWords ? "Kelimeler yükleniyor..." : activeSourceLabel}
              </span>
            </span>
            <span className="text-[11px] font-bold text-white/60">
              · {words.length} kelime
            </span>
            {selectedUnit !== "default" && selectedUnit !== "pack" && (
              <Link
                href={`/dersler/${selectedUnit}`}
                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#FF9D76] hover:underline ml-1"
              >
                <BookOpenText className="w-3.5 h-3.5" />
                Konu Anlatımı
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <select
              value={selectedUnit}
              onChange={(e) => handleUnitSwitch(e.target.value)}
              aria-label="Kelime kaynağı veya ünite seç"
              className="min-h-[48px] px-2.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-[#FF7139] touch-manipulation"
            >
              {packId && (
                <option value="pack" className="text-[#202020]">
                  Öğretmen Görevi
                </option>
              )}
              <option value="default" className="text-[#202020]">
                Varsayılan (Öğretmen / Havuz)
              </option>
              {UNIT_LESSONS.map((u) => (
                <option key={u.slug} value={u.slug} className="text-[#202020]">
                  {u.number}. Ünite: {u.titleTr}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1.5">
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
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setSavedXp(null);
                    setDifficulty(d.id);
                  }}
                  className={`min-h-[48px] min-w-[48px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors touch-manipulation cursor-pointer ${
                    difficulty === d.id
                      ? "bg-[#FF7139] text-white border-[#FF7139]"
                      : "bg-white/5 text-slate-200 border-white/10 hover:text-white"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {slug === "balon-patlat" && (
          <BalonPatlatGame
            key={`balon-${gameKeySuffix}`}
            words={words}
            distractors={distractors}
            difficulty={difficulty}
            onBack={onBack}
            onOtherGame={onOtherGame}
            onFinish={handleFinishSubmit}
            savedXp={savedXp}
          />
        )}
        {slug === "kostebek-yakala" && (
          <KostebekYakalaGame
            key={`kostebek-${gameKeySuffix}`}
            words={words}
            distractors={distractors}
            targetLabel={targetCategory ?? undefined}
            difficulty={difficulty}
            onBack={onBack}
            onOtherGame={onOtherGame}
            onFinish={handleFinishSubmit}
            savedXp={savedXp}
          />
        )}
        {slug === "labirent-avcisi" && (
          <LabirentAvcisiGame
            key={`labirent-${gameKeySuffix}`}
            words={words}
            distractors={distractors}
            difficulty={difficulty}
            onBack={onBack}
            onOtherGame={onOtherGame}
            onFinish={handleFinishSubmit}
            savedXp={savedXp}
          />
        )}
        {slug === "ucak-yolculugu" && (
          <UcakYolculuguGame
            key={`ucak-${gameKeySuffix}`}
            words={words}
            distractors={distractors}
            difficulty={difficulty}
            onBack={onBack}
            onOtherGame={onOtherGame}
            onFinish={handleFinishSubmit}
            savedXp={savedXp}
          />
        )}
        {slug === "hafiza-kartlari" && (
          <HafizaKartlariGame
            key={`hafiza-${gameKeySuffix}`}
            words={words}
            difficulty={difficulty}
            onBack={onBack}
            onOtherGame={onOtherGame}
            onFinish={handleFinishSubmit}
            savedXp={savedXp}
          />
        )}
      </div>
    </ArcadeGameWordsProvider>
  );
}
