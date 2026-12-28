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
const KacisOdasiGame = dynamic(
  () => import("@/games/kacis-odasi/KacisOdasiGame"),
  { ssr: false }
);
const KisaCevapGame = dynamic(
  () => import("@/games/kisa-cevap/KisaCevapGame"),
  { ssr: false }
);

export type ArcadeGameSlug =
  | "balon-patlat"
  | "kostebek-yakala"
  | "labirent-avcisi"
  | "ucak-yolculugu"
  | "hafiza-kartlari"
  | "kacis-odasi"
  | "kisa-cevap";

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
<<<<<<< HEAD
      <div className="space-y-2 sm:space-y-3 game-touch-stage">
        {/* Active Word Source + Unit Switcher + Difficulty */}
        <div className="rounded-2xl bg-[#202020] text-[#F6F3EA] border border-black/20 px-3 py-2 sm:px-4 sm:py-3 flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#C5EF54]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate max-w-[220px] sm:max-w-none">
=======
      <div className="arcade-launcher-shell">
        {/* Compact Warm Unit & Difficulty Strip */}
        <div className="shrink-0 bg-[#FFF9ED] text-[#3A2413] border-b-2 sm:border-2 sm:rounded-2xl border-[#DCC49D] px-2.5 py-2 sm:px-4 sm:py-2.5 flex flex-col md:flex-row md:items-center justify-between gap-2 shadow-[0_3px_0_rgba(164,126,74,0.12)]">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#4E7A17] min-w-0">
              <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#E06D2F]" />
              <span className="break-words">
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e
                {loadingWords ? "Kelimeler yükleniyor..." : activeSourceLabel}
              </span>
            </span>
            <span className="text-[11px] font-bold text-[#7A6144]">
              · {words.length} kelime
            </span>
            {selectedUnit !== "default" && selectedUnit !== "pack" && (
              <Link
                href={`/dersler/${selectedUnit}`}
                className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#C9521C] hover:underline"
              >
                <BookOpenText className="w-3.5 h-3.5" />
                Konu Anlatımı
              </Link>
            )}
          </div>

<<<<<<< HEAD
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <select
              value={selectedUnit}
              onChange={(e) => handleUnitSwitch(e.target.value)}
              aria-label="Kelime kaynağı veya ünite seç"
              className="min-h-[48px] px-2.5 py-2 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-[#FF7139] touch-manipulation"
=======
          <div className="flex flex-wrap items-center gap-1.5 w-full md:w-auto">
            <select
              value={selectedUnit}
              onChange={(e) => handleUnitSwitch(e.target.value)}
              aria-label="Ünite seç"
              className="flex-1 sm:flex-none min-w-[140px] min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white border-2 border-[#D4B88C] text-xs font-bold text-[#3A2413] focus:outline-none focus:border-[#E06D2F]"
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e
            >
              {packId && (
                <option value="pack">Öğretmen Görevi</option>
              )}
              <option value="default">Tüm 5. Sınıf Üniteleri</option>
              {UNIT_LESSONS.map((u) => (
                <option key={u.slug} value={u.slug}>
                  {u.number}. Ünite: {u.titleTr}
                </option>
              ))}
            </select>

<<<<<<< HEAD
            <div className="flex items-center gap-1.5">
=======
            <div className="flex items-center gap-1 shrink-0">
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e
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
<<<<<<< HEAD
                  onPointerDown={(e) => {
                    e.preventDefault();
                    setSavedXp(null);
                    setDifficulty(d.id);
                  }}
                  className={`min-h-[48px] min-w-[48px] px-3 py-2 rounded-xl text-xs font-semibold border transition-colors touch-manipulation cursor-pointer ${
=======
                  onPointerDown={() => setDifficulty(d.id)}
                  className={`min-h-[40px] min-w-[48px] px-2.5 py-1.5 rounded-xl text-xs font-extrabold leading-tight border-2 transition-colors touch-manipulation cursor-pointer ${
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e
                    difficulty === d.id
                      ? "bg-[#E26932] text-white border-[#AE4618] shadow-[0_2px_0_#943A12]"
                      : "bg-white text-[#523920] border-[#D8C29F] hover:bg-[#F7ECD7]"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
        </div>

<<<<<<< HEAD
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
=======
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden sm:rounded-3xl sm:border-2 sm:border-[#DCC49D] sm:shadow-[0_10px_28px_rgba(74,48,18,0.1)]">
          {slug === "balon-patlat" && (
            <BalonPatlatGame
              key={`balon-${gameKeySuffix}`}
              words={words}
              distractors={distractors}
              difficulty={difficulty}
              onBack={onBack}
              onOtherGame={onOtherGame}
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
            />
          )}
          {slug === "hafiza-kartlari" && (
            <HafizaKartlariGame
              key={`hafiza-${gameKeySuffix}`}
              words={words}
              difficulty={difficulty}
              onBack={onBack}
              onOtherGame={onOtherGame}
            />
          )}
          {slug === "kacis-odasi" && (
            <KacisOdasiGame
              key={`kacis-${gameKeySuffix}`}
              words={words}
              distractors={distractors}
              difficulty={difficulty}
              onBack={onBack}
              onOtherGame={onOtherGame}
            />
          )}
          {slug === "kisa-cevap" && (
            <KisaCevapGame
              key={`kisacevap-${gameKeySuffix}`}
              words={words}
              difficulty={difficulty}
              onBack={onBack}
              onOtherGame={onOtherGame}
            />
          )}
        </div>
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e
      </div>
    </ArcadeGameWordsProvider>
  );
}
