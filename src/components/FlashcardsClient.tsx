"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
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
import FlashcardImage, {
  fetchWordImageClient,
} from "@/components/flashcards/FlashcardImage";
import "@/components/flashcards/FlashcardsHub.css";

export default function FlashcardsClient() {
  const [selectedTheme, setSelectedTheme] = useState<string>("all");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [learnedIds, setLearnedIds] = useState<Set<string>>(new Set());
  const [reviewIds, setReviewIds] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    warmUpSpeechSynthesis();
  }, []);

  const cards = useMemo(() => {
    if (selectedTheme === "all") return curriculumData;
    return curriculumData.filter((item) => item.theme === selectedTheme);
  }, [selectedTheme]);

  const currentCard = cards[currentIndex] ?? cards[0];

  useEffect(() => {
    if (cards.length <= 1) return;
    for (let offset = 1; offset <= 3; offset++) {
      const nextCard = cards[(currentIndex + offset) % cards.length];
      if (nextCard && nextCard !== currentCard) {
        fetchWordImageClient({
          english: nextCard.word,
          turkish: nextCard.turkishMeaning,
          exampleSentence: nextCard.contextSentence,
        });
      }
    }
  }, [cards, currentIndex, currentCard]);

  function handleThemeChange(theme: string) {
    setSelectedTheme(theme);
    setCurrentIndex(0);
    setIsFlipped(false);
    setFeedback(null);
  }

  function goNext() {
    stopAllPronunciation();
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1 < cards.length ? prev + 1 : 0));
  }

  function handleLearned() {
    if (!currentCard) return;
    setLearnedIds((prev) => new Set(prev).add(currentCard.id));
    setFeedback(`"${currentCard.word}" öğrenildi olarak işaretlendi.`);
    setTimeout(() => setFeedback(null), 1600);
    goNext();
  }

  function handleNeedsReview() {
    if (!currentCard) return;
    const wordId = currentCard.id;
    setReviewIds((prev) => new Set(prev).add(wordId));
    setFeedback(`"${currentCard.word}" Kelime Defterim'e (Tekrar Et) eklendi.`);
    setTimeout(() => setFeedback(null), 1800);

    // Advance immediately without waiting on network
    goNext();

    void fetch("/api/student/notebook", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wordId, needsReview: true }),
    }).catch(() => {
      // Ignore network errors so the student can continue studying smoothly
    });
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

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/oyunlar"
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 transition"
        >
          <ArrowLeft className="h-4 w-4" />
          Oyunlara Dön
        </Link>

        <div className="inline-flex items-center gap-2 rounded-xl bg-[#FFFDF7] px-3.5 py-2 text-xs font-extrabold text-[#202020]">
          <Layers className="h-4 w-4" />
          Kart {currentIndex + 1} / {cards.length}
        </div>
      </div>

      {/* Title & Theme Filter */}
      <div className="space-y-3">
        <div>
          <h1 className="text-2xl font-black text-slate-900">
            Bilgi Kartları (Flashcards)
          </h1>
          <p className="text-sm font-semibold text-slate-500">
            Karta tıklayarak cevabı ve telaffuzu gör, öğrendiklerini ayır.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => handleThemeChange("all")}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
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
              onClick={() => handleThemeChange(theme)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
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
        className="cursor-pointer select-none"
        style={{ perspective: "1200px" }}
        role="button"
        tabIndex={0}
        onClick={() => setIsFlipped((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            setIsFlipped((prev) => !prev);
          }
        }}
      >
        <div
          className="relative min-h-[420px] w-full transition-transform duration-200"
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
                onClick={(e) => {
                  e.stopPropagation();
                  playWordPronunciation(currentCard.word);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD7C8] bg-white px-3.5 py-1.5 text-xs font-extrabold text-[#202020] hover:border-[#FF7139] transition cursor-pointer"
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
                exampleSentence={currentCard.contextSentence}
              />
              <div className="text-3xl font-black text-[#202020] sm:text-4xl">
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
                onClick={(e) => {
                  e.stopPropagation();
                  playWordPronunciation(currentCard.word);
                }}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#202020] px-3.5 py-1.5 text-xs font-bold text-[#F6F3EA] hover:bg-[#333] transition cursor-pointer"
                title="İngilizce telaffuzu dinle"
              >
                <Volume2 className="h-4 w-4" />
                EN Dinle
              </button>
            </div>

            <div className="flex flex-1 flex-col items-center justify-center gap-3 overflow-y-auto py-3 text-center">
              <div className="text-3xl font-black text-[#202020]">
                {currentCard.turkishMeaning}
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  speakTurkishText(currentCard.turkishMeaning);
                }}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#202020]/15 bg-white/85 px-3 py-1 text-xs font-bold text-[#202020] hover:bg-white transition cursor-pointer"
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
          onClick={handleNeedsReview}
          className="flex items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-extrabold text-rose-700 hover:bg-rose-100 transition cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          Tekrar Et
        </button>

        <button
          type="button"
          onClick={handleLearned}
          className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white hover:bg-emerald-700 transition cursor-pointer"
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

      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs font-bold text-slate-500">
        <span>Öğrenilen: {learnedIds.size}</span>
        <span>Tekrar Listesi: {reviewIds.size}</span>
        <button
          type="button"
          onClick={goNext}
          className="inline-flex items-center gap-1 text-[#202020] hover:text-[#202020] cursor-pointer"
        >
          Sonraki Kart
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
