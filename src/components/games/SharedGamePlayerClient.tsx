"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useCallback, useState } from "react";
import { ArrowLeft, CheckCircle2, Gamepad2, Share2 } from "lucide-react";
import type { Difficulty, GameResult, Word } from "@/games/types";
import {
  DEFAULT_GAME_OPTIONS,
  buildWhatsAppShareUrl,
  type ArcadeGamePack,
} from "@/lib/games/arcade-pack-shared";
import { getArcadeGameShareMeta } from "@/lib/games/share-meta";
import { ArcadeGameWordsProvider } from "@/components/games/ArcadeGameContext";
import GrammarFillGame from "@/components/games/GrammarFillGame";
import {
  StudioLeaderboard,
  StudioMatchingGame,
  StudioQuizMarathonGame,
  type StudioGameOutcome,
} from "@/components/games/StudioGamePlayers";
import {
  StudioCrosswordGame,
  StudioFlashcardDeckGame,
  StudioGroupingGame,
  StudioOrderingGame,
  StudioTrueFalseGame,
  StudioWordSearchGame,
} from "@/components/games/ExtendedGamePlayers";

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

type VocabSlug =
  | "kostebek-yakala"
  | "balon-patlat"
  | "hafiza-kartlari"
  | "bilgi-kartlari"
  | "word_search"
  | "kacis-odasi"
  | "kisa-cevap"
  | "blok-cek"
  | "kart-yarisi"
  | "patron-savasi"
  | "matching"
  | "quiz_marathon"
  | "labirent-avcisi"
  | "ucak-yolculugu";

const VOCAB_MODES: Array<{ slug: VocabSlug; label: string }> = [
  { slug: "quiz_marathon", label: "Quiz" },
  { slug: "matching", label: "Eşleştirme" },
  { slug: "word_search", label: "Kelime Avı" },
  { slug: "hafiza-kartlari", label: "Hafıza" },
  { slug: "bilgi-kartlari", label: "Bilgi Kartları" },
  { slug: "balon-patlat", label: "Balon Patlat" },
  { slug: "kostebek-yakala", label: "Köstebek" },
  { slug: "kacis-odasi", label: "Kaçış Odası" },
  { slug: "kisa-cevap", label: "Kısa Cevap" },
  { slug: "blok-cek", label: "Blok Çek" },
  { slug: "kart-yarisi", label: "Kart Yarışı" },
  { slug: "patron-savasi", label: "Patron Savaşı" },
  { slug: "labirent-avcisi", label: "Labirent" },
  { slug: "ucak-yolculugu", label: "Uçak" },
];

export default function SharedGamePlayerClient({
  pack,
  distractors = [],
  shareUrl,
}: {
  pack: ArcadeGamePack;
  distractors?: Word[];
  shareUrl: string;
}) {
  const isGrammar =
    pack.payload.mode === "grammar_fill" ||
    pack.payload.gameSlug === "bosluk-doldurma";
  const isTrueFalse =
    pack.payload.mode === "true_false" ||
    pack.payload.gameSlug === "true_false";
  const isOrdering =
    pack.payload.mode === "ordering" || pack.payload.gameSlug === "ordering";
  const isGrouping =
    pack.payload.mode === "grouping" || pack.payload.gameSlug === "grouping";
  const isCrossword =
    pack.payload.mode === "crossword" || pack.payload.gameSlug === "crossword";
  const isStructuredMode =
    isGrammar || isTrueFalse || isOrdering || isGrouping || isCrossword;

  const nonVocabSlugs = new Set([
    "all",
    "bosluk-doldurma",
    "true_false",
    "ordering",
    "grouping",
    "crossword",
  ]);
  const initialVocabSlug: VocabSlug = !nonVocabSlugs.has(pack.payload.gameSlug)
    ? (pack.payload.gameSlug as VocabSlug)
    : "balon-patlat";

  const [activeSlug, setActiveSlug] = useState<VocabSlug>(initialVocabSlug);
  const [difficulty, setDifficulty] = useState<Difficulty>(
    pack.payload.difficulty
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [leaderboardKey, setLeaderboardKey] = useState(0);

  const effectiveOptions = pack.payload.options ?? DEFAULT_GAME_OPTIONS;
  const effectiveDistractors =
    Array.isArray(pack.payload.distractors) && pack.payload.distractors.length > 0
      ? pack.payload.distractors
      : distractors;

  const shareMeta = getArcadeGameShareMeta(pack);
  const whatsappUrl = buildWhatsAppShareUrl(
    pack.title,
    shareUrl,
    isGrammar,
    shareMeta
  );

  const submitOutcome = useCallback(
    async (outcome: StudioGameOutcome, slug: string) => {
      try {
        const res = await fetch("/api/student/games/assignment-submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            activityId: pack.id,
            gameSlug: slug,
            score: outcome.score,
            correctCount: outcome.correctCount,
            wrongCount: outcome.wrongCount,
            durationSec: outcome.durationSec,
          }),
        });
        const data = (await res.json()) as {
          ok?: boolean;
          skipped?: boolean;
          attemptCount?: number;
          xpEarned?: number;
        };
        if (res.ok && data.ok) {
          setSavedNotice(
            `Sonucun kaydedildi (${data.attemptCount}. deneme${
              data.xpEarned ? ` · +${data.xpEarned} XP` : ""
            })!`
          );
          setLeaderboardKey((k) => k + 1);
        }
      } catch {
        // Guest or offline play: ignore silently
      }
    },
    [pack.id]
  );

  const handleArcadeResult = useCallback(
    (result: GameResult) => {
      void submitOutcome(
        {
          correctCount: result.correct,
          wrongCount: result.wrong,
          score: result.score,
          durationSec: Math.round(result.durationMs / 1000),
        },
        activeSlug
      );
    },
    [activeSlug, submitOutcome]
  );

  return (
    <div className="min-h-screen bg-[#F6F3EA] text-[#202020] pb-14">
      {/* Branded Public Header */}
      <header className="bg-[#202020] text-[#F6F3EA] border-b border-black px-4 py-3.5">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/school/logo.png"
              alt="Yaman Dede İmam Hatip Ortaokulu"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl bg-white object-contain p-0.5"
            />
            <div>
              <div className="text-sm font-black text-white leading-tight">
                Yaman Gençlik
              </div>
              <div className="text-[11px] font-bold text-[#C5EF54]">
                Oyun &amp; Ödev Stüdyosu
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#1fb959] text-white text-xs font-black transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              WhatsApp
            </a>
            <Link
              href="/oyunlar"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Tüm Oyunlar
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-6 space-y-4">
        {savedNotice && (
          <div className="rounded-2xl bg-[#ECFDF3] border-2 border-[#0F7A3E] px-4 py-3 text-sm font-extrabold text-[#0F7A3E] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {savedNotice}
          </div>
        )}

        {isStructuredMode ? (
          isGrammar ? (
            <GrammarFillGame
              title={pack.title}
              questions={pack.payload.grammarQuestions ?? []}
              notes={pack.payload.notes}
              shareUrl={shareUrl}
              backHref="/oyunlar"
              backLabel="Tüm Oyunlar"
              onComplete={(outcome) =>
                void submitOutcome(outcome, "bosluk-doldurma")
              }
            />
          ) : (
            <div className="space-y-3">
              <div className="rounded-2xl bg-white border-2 border-[#DDD7C8] p-4 space-y-0.5">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#F26E35]">
                  <Gamepad2 className="w-3.5 h-3.5" />
                  {shareMeta.modeLabel}
                  {effectiveOptions.timeLimitSec
                    ? ` · ${effectiveOptions.timeLimitSec}sn`
                    : ""}
                </div>
                <h1 className="text-lg font-black text-[#202020]">
                  {pack.title}
                </h1>
                {pack.payload.notes && (
                  <p className="text-xs font-semibold text-[#6E6759]">
                    {pack.payload.notes}
                  </p>
                )}
              </div>

              {isTrueFalse && (
                <StudioTrueFalseGame
                  items={pack.payload.trueFalseItems ?? []}
                  options={effectiveOptions}
                  onComplete={(outcome) =>
                    void submitOutcome(outcome, "true_false")
                  }
                />
              )}
              {isOrdering && (
                <StudioOrderingGame
                  items={pack.payload.orderingItems ?? []}
                  options={effectiveOptions}
                  onComplete={(outcome) =>
                    void submitOutcome(outcome, "ordering")
                  }
                />
              )}
              {isGrouping && (
                <StudioGroupingGame
                  groups={pack.payload.groupingItems ?? []}
                  onComplete={(outcome) =>
                    void submitOutcome(outcome, "grouping")
                  }
                />
              )}
              {isCrossword && (
                <StudioCrosswordGame
                  items={pack.payload.crosswordItems ?? []}
                  onComplete={(outcome) =>
                    void submitOutcome(outcome, "crossword")
                  }
                />
              )}
            </div>
          )
        ) : (
          <ArcadeGameWordsProvider
            words={pack.payload.words}
            onResult={handleArcadeResult}
          >
            <div className="space-y-3">
              <div className="rounded-2xl bg-white border-2 border-[#DDD7C8] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#FF7139]">
                    <Gamepad2 className="w-3.5 h-3.5" />
                    Öğretmen Oyunu · {pack.payload.words.length} kelime
                    {effectiveOptions.timeLimitSec
                      ? ` · ${effectiveOptions.timeLimitSec}sn`
                      : ""}
                    {effectiveOptions.lives
                      ? ` · ${effectiveOptions.lives} can`
                      : ""}
                  </div>
                  <h1 className="text-lg font-black text-[#202020]">
                    {pack.title}
                  </h1>
                  {pack.payload.notes && (
                    <p className="text-xs font-semibold text-[#6E6759]">
                      {pack.payload.notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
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
                      className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-colors ${
                        difficulty === d.id
                          ? "bg-[#202020] text-[#C5EF54] border-[#202020]"
                          : "bg-[#F6F3EA] text-[#202020] border-[#DDD7C8]"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Game Mode Switcher (Tek İçerik -> Çoklu Oyun) */}
              <div className="flex flex-wrap gap-2">
                {VOCAB_MODES.map((m) => (
                  <button
                    key={m.slug}
                    type="button"
                    onClick={() => setActiveSlug(m.slug)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-colors ${
                      activeSlug === m.slug
                        ? "bg-[#FF7139] border-[#FF7139] text-white"
                        : "bg-white border-[#DDD7C8] text-[#202020] hover:border-[#202020]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {activeSlug === "matching" && (
                <StudioMatchingGame
                  key={`shared-matching-${difficulty}`}
                  words={pack.payload.words}
                  options={effectiveOptions}
                  onComplete={(outcome) =>
                    void submitOutcome(outcome, "matching")
                  }
                />
              )}
              {activeSlug === "quiz_marathon" && (
                <StudioQuizMarathonGame
                  key={`shared-quiz-${difficulty}`}
                  words={pack.payload.words}
                  distractors={effectiveDistractors}
                  options={effectiveOptions}
                  onComplete={(outcome) =>
                    void submitOutcome(outcome, "quiz_marathon")
                  }
                />
              )}
              {activeSlug === "word_search" && (
                <StudioWordSearchGame
                  key={`shared-word-search-${difficulty}`}
                  words={pack.payload.words}
                  options={effectiveOptions}
                  onComplete={(outcome) =>
                    void submitOutcome(outcome, "word_search")
                  }
                />
              )}
              {activeSlug === "bilgi-kartlari" && (
                <StudioFlashcardDeckGame
                  key={`shared-flashcards-${difficulty}`}
                  words={pack.payload.words}
                  options={effectiveOptions}
                  onComplete={(outcome) =>
                    void submitOutcome(outcome, "bilgi-kartlari")
                  }
                />
              )}
              {activeSlug === "balon-patlat" && (
                <BalonPatlatGame
                  key={`shared-balon-${difficulty}`}
                  words={pack.payload.words}
                  distractors={effectiveDistractors}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("hafiza-kartlari")}
                />
              )}
              {activeSlug === "kostebek-yakala" && (
                <KostebekYakalaGame
                  key={`shared-kostebek-${difficulty}`}
                  words={pack.payload.words}
                  distractors={effectiveDistractors}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("balon-patlat")}
                />
              )}
              {activeSlug === "labirent-avcisi" && (
                <LabirentAvcisiGame
                  key={`shared-labirent-${difficulty}`}
                  words={pack.payload.words}
                  distractors={effectiveDistractors}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("ucak-yolculugu")}
                />
              )}
              {activeSlug === "ucak-yolculugu" && (
                <UcakYolculuguGame
                  key={`shared-ucak-${difficulty}`}
                  words={pack.payload.words}
                  distractors={effectiveDistractors}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("balon-patlat")}
                />
              )}
              {activeSlug === "hafiza-kartlari" && (
                <HafizaKartlariGame
                  key={`shared-hafiza-${difficulty}`}
                  words={pack.payload.words}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("matching")}
                />
              )}
              {activeSlug === "kacis-odasi" && (
                <KacisOdasiGame
                  key={`shared-kacis-${difficulty}`}
                  words={pack.payload.words}
                  distractors={effectiveDistractors}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("hafiza-kartlari")}
                />
              )}
              {activeSlug === "kisa-cevap" && (
                <KisaCevapGame
                  key={`shared-kisacevap-${difficulty}`}
                  words={pack.payload.words}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("balon-patlat")}
                />
              )}
              {activeSlug === "blok-cek" && (
                <BlokCekGame
                  key={`shared-blokcek-${difficulty}`}
                  words={pack.payload.words}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("kisa-cevap")}
                />
              )}
              {activeSlug === "kart-yarisi" && (
                <KartYarisiGame
                  key={`shared-kartyarisi-${difficulty}`}
                  words={pack.payload.words}
                  distractors={effectiveDistractors}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("balon-patlat")}
                />
              )}
              {activeSlug === "patron-savasi" && (
                <PatronSavasiGame
                  key={`shared-patronsavasi-${difficulty}`}
                  words={pack.payload.words}
                  distractors={effectiveDistractors}
                  grammarQuestions={pack.payload.grammarQuestions}
                  unitSlug={pack.payload.unitSlug}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("balon-patlat")}
                />
              )}
            </div>
          </ArcadeGameWordsProvider>
        )}

        {effectiveOptions.showLeaderboard && (
          <StudioLeaderboard
            activityId={pack.id}
            refreshKey={leaderboardKey}
          />
        )}
      </main>
    </div>
  );
}
