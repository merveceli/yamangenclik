"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  Layers,
  RotateCcw,
  Volume2,
  ChevronRight,
} from "lucide-react";
import {
  curriculumData,
  MEB_THEMES,
  THEME_LABELS_TR,
} from "@/data/curriculum";
import {
  playWordPronunciation,
  speakTurkishText,
  stopAllPronunciation,
  warmUpSpeechSynthesis,
} from "@/lib/audio/client";
import {
  playCorrectSfx,
  playTapSfx,
  playWrongSfx,
} from "@/games/audio";
import FlashcardImage from "@/components/flashcards/FlashcardImage";
import "@/components/flashcards/FlashcardsHub.css";

export default function FlashcardsClient() {
  const [selectedTheme, setSelectedTheme] = useState<string>("all");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [learnedIds, setLearnedIds] = useState<Set<string>>(new Set());
  const [reviewIds, setReviewIds] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<string | null>(null);
  const [combo, setCombo] = useState(0);
  const [feedbackAnim, setFeedbackAnim] = useState<"correct" | "wrong" | null>(null);
  const [feedbackKey, setFeedbackKey] = useState(0);
  const [xpBurst, setXpBurst] = useState<{ key: number; label: string } | null>(null);
  const pendingReviewIdsRef = useRef<Set<string>>(new Set());
  const feedbackTimerRef = useRef<number | null>(null);

  const flushReviewQueue = useCallback(() => {
    const ids = Array.from(pendingReviewIdsRef.current);
    if (ids.length === 0) return;
    pendingReviewIdsRef.current.clear();
    ids.forEach((wordId) => {
      void fetch("/api/student/notebook", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wordId, needsReview: true }),
        keepalive: true,
      }).catch(() => {
        // Ignore network errors so the student can continue studying smoothly
      });
    });
  }, []);

  useEffect(() => {
    warmUpSpeechSynthesis();
    const handlePageHide = () => flushReviewQueue();
    window.addEventListener("pagehide", handlePageHide);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
      flushReviewQueue();
      stopAllPronunciation();
    };
  }, [flushReviewQueue]);

  const cards = useMemo(() => {
    if (selectedTheme === "all") return curriculumData;
    return curriculumData.filter((item) => item.theme === selectedTheme);
  }, [selectedTheme]);

  const currentCard = cards[currentIndex] ?? cards[0];

  function handleThemeChange(theme: string) {
    flushReviewQueue();
    playTapSfx();
    setSelectedTheme(theme);
    setCurrentIndex(0);
    setIsFlipped(false);
    setFeedback(null);
    setCombo(0);
    setXpBurst(null);
    setFeedbackAnim(null);
  }

  function goNext() {
    stopAllPronunciation();
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1 < cards.length ? prev + 1 : 0));
  }

  function handleLearned() {
    if (!currentCard) return;
    const nextCombo = combo + 1;
    setCombo(nextCombo);
    playCorrectSfx(nextCombo);
    setFeedbackAnim("correct");
    setFeedbackKey((k) => k + 1);
    setXpBurst({
      key: Date.now(),
      label: nextCombo >= 2 ? `+10 XP · ${nextCombo}x` : "+10 XP",
    });
    setLearnedIds((prev) => new Set(prev).add(currentCard.id));
    setFeedback(`"${currentCard.word}" öğrenildi olarak işaretlendi.`);
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setFeedback(null), 1600);
    goNext();
  }

  function handleNeedsReview() {
    if (!currentCard) return;
    const wordId = currentCard.id;
    setCombo(0);
    setXpBurst(null);
    playWrongSfx();
    setFeedbackAnim("wrong");
    setFeedbackKey((k) => k + 1);
    setReviewIds((prev) => new Set(prev).add(wordId));
    pendingReviewIdsRef.current.add(wordId);
    setFeedback(`"${currentCard.word}" Kelime Defterim'e (Tekrar Et) eklendi.`);
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setFeedback(null), 1800);
    goNext();
  }

  if (!currentCard) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-sm font-semibold text-slate-500">
          Bu ünitede henüz bilgi kartı bulunmuyor.
        </p>
      </div>
    );
  }

  const progressPct =
    cards.length > 0 ? Math.round(((currentIndex + 1) / cards.length) * 100) : 0;

  const cardAnimClass =
    feedbackAnim === "correct"
      ? feedbackKey % 2 === 0
        ? "game-pop-glow-a"
        : "game-pop-glow-b"
      : feedbackAnim === "wrong"
        ? feedbackKey % 2 === 0
          ? "game-shake-a"
          : "game-shake-b"
        : "";

  return (
    <div className="game-touch-stage game-stage-viewport relative mx-auto max-w-2xl space-y-3 sm:space-y-5">
      {xpBurst && (
        <div
          key={xpBurst.key}
          aria-hidden="true"
          className="game-float-xp pointer-events-none absolute top-16 left-1/2 z-30 -translate-x-1/2 rounded-full bg-[#C5EF54] px-3.5 py-1 text-sm font-black text-[#202020] shadow-md"
        >
          {xpBurst.label}
        </div>
      )}

      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/oyunlar"
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition touch-manipulation"
          >
            <ArrowLeft className="h-4 w-4" />
            Oyunlara Dön
          </Link>

          <div className="flex items-center gap-2">
            {combo >= 2 && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-[#FF7139] px-3 py-2 text-xs font-black text-[#18181b]">
                <Flame className="h-3.5 w-3.5" />
                {combo}x
              </span>
            )}
            <div className="inline-flex items-center gap-2 rounded-xl bg-[#FFFDF7] px-3.5 py-2 text-xs font-extrabold text-[#202020]">
              <Layers className="h-4 w-4" />
              Kart {currentIndex + 1} / {cards.length}
            </div>
          </div>
        </div>
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5DFD0]"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#FF7139] to-[#C5EF54] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Title & Theme Filter */}
      <div className="space-y-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">
            Bilgi Kartları (Flashcards)
          </h1>
          <p className="text-sm font-semibold text-slate-500">
            Karta dokunarak cevabı ve telaffuzu gör, öğrendiklerini ayır.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              handleThemeChange("all");
            }}
            className={`min-h-[48px] cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold transition touch-manipulation ${
              selectedTheme === "all"
                ? "bg-[#202020] text-[#F6F3EA] shadow-sm"
                : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
            }`}
          >
            Tüm Üniteler
          </button>
          {MEB_THEMES.map((theme) => (
            <button
              key={theme}
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleThemeChange(theme);
              }}
              className={`min-h-[48px] cursor-pointer rounded-lg px-3.5 py-2 text-xs font-bold transition touch-manipulation ${
                selectedTheme === theme
                  ? "bg-[#202020] text-[#F6F3EA] shadow-sm"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
              }`}
            >
              {THEME_LABELS_TR[theme]}
            </button>
          ))}
        </div>
      </div>

      {/* 3D Flip Card */}
      <div
        className={`cursor-pointer select-none touch-manipulation ${cardAnimClass}`}
        style={{ perspective: "1200px" }}
        role="button"
        tabIndex={0}
        onPointerDown={(e) => {
          e.preventDefault();
          playTapSfx();
          setIsFlipped((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            playTapSfx();
            setIsFlipped((prev) => !prev);
          }
        }}
      >
        <div
          className="relative min-h-[clamp(270px,46dvh,420px)] w-full transition-transform duration-200"
          style={{
            transformStyle: "preserve-3d",
            WebkitTransformStyle: "preserve-3d",
            transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
          }}
        >
          {/* Front Face: English word + AI image */}
          <div
            className="absolute inset-0 flex flex-col justify-between rounded-3xl border border-[#DDD7C8] bg-[#FFFDF7] p-6 shadow-md"
            style={{
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(0deg)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-[#F2EDE2] px-3 py-1 text-[11px] font-extrabold text-[#4A463E]">
                {THEME_LABELS_TR[currentCard.theme]}
              </span>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  playWordPronunciation(currentCard.word);
                }}
                className="min-h-[48px] inline-flex items-center gap-1.5 rounded-full border border-[#DDD7C8] bg-white px-4 py-2 text-xs font-extrabold text-[#202020] hover:border-[#FF7139] transition cursor-pointer touch-manipulation"
                title="Telaffuzu dinle"
              >
                <Volume2 className="h-4 w-4" />
                Dinle
              </button>
            </div>

            <div className="flex flex-1 flex-col items-center justify-center gap-3 py-3 text-center">
              <FlashcardImage
                english={currentCard.word}
                turkish={currentCard.turkishMeaning}
                category={THEME_LABELS_TR[currentCard.theme]}
                exampleSentence={currentCard.contextSentence}
              />
              <div
                className={`max-w-full break-words leading-tight font-black text-[#202020] ${
                  currentCard.word.length > 13
                    ? "text-2xl sm:text-3xl"
                    : "text-3xl sm:text-4xl"
                }`}
              >
                {currentCard.word}
              </div>
              {currentCard.phonetic && (
                <div className="rounded-full bg-[#F2EDE2] px-3 py-1 font-mono text-xs font-semibold text-[#5E5A52]">
                  {currentCard.phonetic}
                  {currentCard.turkishPronunciation
                    ? ` • ${currentCard.turkishPronunciation}`
                    : ""}
                </div>
              )}
            </div>

            <div className="text-center text-xs font-bold text-[#6F6A60]">
              Türkçe anlamını görmek için karta dokun
            </div>
          </div>

          {/* Back Face: Turkish meaning + example sentence */}
          <div
            className="absolute inset-0 flex flex-col justify-between rounded-3xl border border-[#F26E35]/35 bg-gradient-to-br from-[#FFFAF4] to-[#FDE8D6] p-6 shadow-md"
            style={{
              backfaceVisibility: "hidden",
              WebkitBackfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-full bg-white/80 px-3 py-1 text-[11px] font-extrabold text-[#202020]">
                Türkçe Anlamı
              </span>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  playWordPronunciation(currentCard.word);
                }}
                className="min-h-[48px] inline-flex items-center gap-1.5 rounded-full bg-[#202020] px-4 py-2 text-xs font-bold text-[#F6F3EA] hover:bg-[#333] transition cursor-pointer touch-manipulation"
                title="İngilizce telaffuzu dinle"
              >
                <Volume2 className="h-4 w-4" />
                EN Dinle
              </button>
            </div>

            <div className="flex flex-1 flex-col items-center justify-center gap-3 overflow-y-auto py-3 text-center">
              <div
                className={`max-w-full break-words leading-tight font-black text-[#202020] ${
                  currentCard.turkishMeaning.length > 18
                    ? "text-xl sm:text-2xl"
                    : "text-2xl sm:text-3xl"
                }`}
              >
                {currentCard.turkishMeaning}
              </div>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  speakTurkishText(currentCard.turkishMeaning);
                }}
                className="min-h-[48px] inline-flex items-center gap-1.5 rounded-full border border-[#202020]/15 bg-white/85 px-4 py-2 text-xs font-bold text-[#202020] hover:bg-white transition cursor-pointer touch-manipulation"
                title="Türkçe anlamını dinle"
              >
                <Volume2 className="h-3.5 w-3.5" />
                TR Dinle
              </button>
              <span className="rounded-full bg-white/75 px-3 py-0.5 text-xs font-bold text-[#5E5A52]">
                {currentCard.word}
              </span>
              {currentCard.contextSentence && (
                <div className="w-full rounded-2xl border border-[#202020]/10 bg-white/85 p-3.5 text-left">
                  <p className="text-sm font-bold text-[#202020]">
                    {currentCard.contextSentence}
                  </p>
                  {currentCard.englishDefinition && (
                    <p className="mt-1 text-xs font-medium text-[#6F6A60]">
                      {currentCard.englishDefinition}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="text-center text-xs font-bold text-[#6F6A60]">
              Ön yüze dönmek için karta dokun
            </div>
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            handleNeedsReview();
          }}
          className="min-h-[52px] flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-extrabold text-rose-700 hover:bg-rose-100 transition cursor-pointer touch-manipulation active:scale-[0.98]"
        >
          <RotateCcw className="h-4 w-4" />
          Tekrar Et
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            handleLearned();
          }}
          className="min-h-[52px] flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white hover:bg-emerald-700 transition cursor-pointer touch-manipulation active:scale-[0.98]"
        >
          <CheckCircle2 className="h-4 w-4" />
          Öğrendim
        </button>
      </div>

      {/* Feedback & Session Stats */}
      {feedback && (
        <div className="rounded-xl border border-[#DDD7C8] bg-[#FFFDF7] px-4 py-2.5 text-center text-xs font-bold text-[#202020]">
          {feedback}
        </div>
      )}

      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-500">
        <span>Öğrenilen: {learnedIds.size}</span>
        <span>Tekrar Listesi: {reviewIds.size}</span>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            playTapSfx();
            goNext();
          }}
          className="min-h-[48px] inline-flex items-center gap-1 px-2 text-[#202020] hover:text-[#202020] cursor-pointer touch-manipulation"
        >
          Sonraki Kart
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
