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
  warmUpSpeechSynthesis,
} from "@/lib/audio/client";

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

  function handleThemeChange(theme: string) {
    setSelectedTheme(theme);
    setCurrentIndex(0);
    setIsFlipped(false);
    setFeedback(null);
  }

  function goNext() {
    setIsFlipped(false);
    setCurrentIndex((prev) => (prev + 1 < cards.length ? prev + 1 : 0));
  }

  function handleLearned() {
    if (!currentCard) return;
    setLearnedIds((prev) => new Set(prev).add(currentCard.id));
    setFeedback(`"${currentCard.word}" öğrenildi olarak işaretlendi.`);
    setTimeout(() => setFeedback(null), 2000);
    goNext();
  }

  async function handleNeedsReview() {
    if (!currentCard) return;
    setReviewIds((prev) => new Set(prev).add(currentCard.id));
    setFeedback(`"${currentCard.word}" Kelime Defterim'e (Tekrar Et) eklendi.`);
    setTimeout(() => setFeedback(null), 2200);

    try {
      await fetch("/api/student/notebook", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wordId: currentCard.id, needsReview: true }),
      });
    } catch {
      // Ignore network errors so the student can continue studying smoothly
    }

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
                ? "bg-[#FFFDF7] text-white shadow-sm"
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
                  ? "bg-[#FFFDF7] text-white shadow-sm"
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
        style={{ perspective: "1000px" }}
        onClick={() => setIsFlipped((prev) => !prev)}
      >
        <div
          className="relative h-72 w-full transition-transform duration-500"
          style={{
            transformStyle: "preserve-3d",
            transform: isFlipped ? "rotateY(180deg)" : "rotateY(0deg)",
          }}
        >
          {/* Front Face */}
          <div
            className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            style={{ backfaceVisibility: "hidden" }}
          >
            <div className="flex items-center justify-between">
              <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600">
                {THEME_LABELS_TR[currentCard.theme]}
              </span>
              <span className="text-xs font-semibold text-slate-400">
                Ön Yüz
              </span>
            </div>

            <div className="space-y-3 text-center">
              <p className="text-lg font-extrabold text-slate-800 sm:text-xl leading-relaxed">
                {currentCard.contextSentence}
              </p>
              <p className="text-xs font-semibold text-slate-400">
                {currentCard.englishDefinition}
              </p>
            </div>

            <div className="text-center text-xs font-bold text-[#202020]">
              Cevabı görmek için karta tıkla
            </div>
          </div>

          {/* Back Face */}
          <div
            className="absolute inset-0 flex flex-col justify-between rounded-2xl border border-[#DDD7C8] bg-[#FFFDF7]/60 p-6 shadow-sm"
            style={{
              backfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
            }}
          >
            <div className="flex items-center justify-between">
              <span className="rounded-lg bg-[#FFFDF7] px-2.5 py-1 text-[11px] font-bold text-[#202020]">
                Cevap
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  playWordPronunciation(currentCard.word);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FFFDF7] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#FFFDF7] transition cursor-pointer"
                title="Telaffuzu dinle"
              >
                <Volume2 className="h-4 w-4" />
                Dinle
              </button>
            </div>

            <div className="space-y-2 text-center">
              <div className="text-3xl font-black text-slate-900">
                {currentCard.word}
              </div>
              <div className="font-mono text-xs text-slate-500">
                {currentCard.phonetic} • {currentCard.turkishPronunciation}
              </div>
              <div className="text-lg font-extrabold text-[#202020]">
                {currentCard.turkishMeaning}
              </div>
            </div>

            <div className="text-center text-xs font-semibold text-slate-500">
              Tekrar çevirmek için tıkla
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
