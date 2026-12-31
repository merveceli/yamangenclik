"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { BookOpenText, Sparkles } from "lucide-react";
import { UNIT_LESSONS } from "@/data/unitLessons";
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
const KacisOdasiGame = dynamic(
  () => import("@/games/kacis-odasi/KacisOdasiGame"),
  { ssr: false }
);
const KisaCevapGame = dynamic(
  () => import("@/games/kisa-cevap/KisaCevapGame"),
  { ssr: false }
);
const BlokCekGame = dynamic(
  () => import("@/games/blok-cek/BlokCekGame"),
  { ssr: false }
);
const KartYarisiGame = dynamic(
  () => import("@/games/kart-yarisi/KartYarisiGame"),
  { ssr: false }
);
const PatronSavasiGame = dynamic(
  () => import("@/games/patron-savasi/PatronSavasiGame"),
  { ssr: false }
);

export type ArcadeGameSlug =
  | "balon-patlat"
  | "kostebek-yakala"
  | "labirent-avcisi"
  | "ucak-yolculugu"
  | "hafiza-kartlari"
  | "kacis-odasi"
  | "kisa-cevap"
  | "blok-cek"
  | "kart-yarisi"
  | "patron-savasi";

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

  const onBack = () => router.push("/oyunlar");
  const onOtherGame = () => router.push("/oyunlar");

  const applyLocalUnitWords = (nextValue: string) => {
    const lesson =
      nextValue !== "default" && nextValue !== "all" && nextValue !== "pack"
        ? UNIT_LESSONS.find((u) => u.slug === nextValue) ?? null
        : null;
    const nextWords: Word[] = lesson
      ? lesson.vocabulary.map((item) => ({
          id: item.id,
          en: item.en,
          tr: item.tr,
          category: lesson.titleTr,
        }))
      : UNIT_LESSONS.flatMap((unit) =>
          unit.vocabulary.map((item) => ({
            id: item.id,
            en: item.en,
            tr: item.tr,
            category: unit.titleTr,
          }))
        );
    const otherWords: Word[] = lesson
      ? UNIT_LESSONS.filter((u) => u.slug !== lesson.slug).flatMap((unit) =>
          unit.vocabulary.map((item) => ({
            id: item.id,
            en: item.en,
            tr: item.tr,
            category: unit.titleTr,
          }))
        )
      : nextWords;
    if (nextWords.length >= 2) {
      setWords(nextWords);
      setDistractors(otherWords.slice(0, 40));
      setTargetCategory(lesson?.titleTr ?? null);
      setActiveSourceLabel(
        lesson
          ? `${lesson.number}. Ünite: ${lesson.titleTr}`
          : "5. Sınıf Müfredat Kelimeleri"
      );
    }
  };

  const handleUnitSwitch = async (nextValue: string) => {
    setSelectedUnit(nextValue);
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
          return;
        }
      }
      applyLocalUnitWords(nextValue);
    } catch {
      applyLocalUnitWords(nextValue);
    } finally {
      setLoadingWords(false);
    }
  };

  const gameKeySuffix = `${selectedUnit}-${difficulty}-${words[0]?.id ?? "w"}-${distractors.length}`;

  return (
    <ArcadeGameWordsProvider words={words}>
      <div className="space-y-3">
        {/* Active Word Source + Unit Switcher + Difficulty */}
        <div className="rounded-2xl bg-[#202020] text-[#F6F3EA] border border-black/20 p-3 sm:px-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#C5EF54]">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate max-w-[260px] sm:max-w-none">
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

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedUnit}
              onChange={(e) => handleUnitSwitch(e.target.value)}
              aria-label="Kelime kaynağı veya ünite seç"
              className="px-2.5 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-bold text-white focus:outline-none focus:border-[#FF7139]"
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
                  onClick={() => setDifficulty(d.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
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
            key={`kisa-${gameKeySuffix}`}
            words={words}
            difficulty={difficulty}
            onBack={onBack}
            onOtherGame={onOtherGame}
          />
        )}
        {slug === "blok-cek" && (
          <BlokCekGame
            key={`blok-${gameKeySuffix}`}
            words={words}
            difficulty={difficulty}
            onBack={onBack}
            onOtherGame={onOtherGame}
          />
        )}
        {slug === "kart-yarisi" && (
          <KartYarisiGame
            key={`kart-${gameKeySuffix}`}
            words={words}
            distractors={distractors}
            difficulty={difficulty}
            onBack={onBack}
            onOtherGame={onOtherGame}
          />
        )}
        {slug === "patron-savasi" && (
          <PatronSavasiGame
            key={`patron-${gameKeySuffix}`}
            words={words}
            distractors={distractors}
            difficulty={difficulty}
            onBack={onBack}
            onOtherGame={onOtherGame}
          />
        )}
      </div>
    </ArcadeGameWordsProvider>
  );
}
