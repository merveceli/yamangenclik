"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Flame,
  Layers,
  RotateCcw,
  Trophy,
  Volume2,
  ChevronRight,
} from "lucide-react";
import {
  curriculumData,
  MEB_THEMES,
  THEME_LABELS_TR,
  type CurriculumWord,
} from "@/data/curriculum";
import {
  playWordPronunciation,
  speakTurkishText,
  stopAllPronunciation,
  warmUpSpeechSynthesis,
} from "@/lib/audio/client";
import {
  playCorrectSfx,
  playFinishSfx,
  playTapSfx,
  playWrongSfx,
} from "@/games/audio";
import FlashcardImage from "@/components/flashcards/FlashcardImage";
import "@/components/flashcards/FlashcardsHub.css";

const ROUND_SIZE = 10;

function shuffleCards(list: CurriculumWord[]): CurriculumWord[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function FlashcardsClient() {
  const [selectedTheme, setSelectedTheme] = useState<string>("all");
  const [level, setLevel] = useState(1);
  const [deck, setDeck] = useState<CurriculumWord[]>(() =>
    curriculumData.slice(0, ROUND_SIZE)
  );
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [learnedIds, setLearnedIds] = useState<Set<string>>(new Set());
  const [reviewIds, setReviewIds] = useState<Set<string>>(new Set());
  const [roundWrongIds, setRoundWrongIds] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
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

  const themePool = useMemo(() => {
    if (selectedTheme === "all") return curriculumData;
    return curriculumData.filter((item) => item.theme === selectedTheme);
  }, [selectedTheme]);

  const currentCard = deck[currentIndex] ?? deck[0];

  function startNewRound(sourcePool: CurriculumWord[], nextLevel?: number) {
    if (typeof nextLevel === "number") setLevel(nextLevel);
    stopAllPronunciation();
    setDeck(shuffleCards(sourcePool).slice(0, ROUND_SIZE));
    setCurrentIndex(0);
    setIsFlipped(false);
    setRoundWrongIds([]);
    setFinished(false);
    setFeedback(null);
    setCombo(0);
    setXpBurst(null);
    setFeedbackAnim(null);
  }

  function handleThemeChange(theme: string) {
    flushReviewQueue();
    playTapSfx();
    setSelectedTheme(theme);
    const pool =
      theme === "all"
        ? curriculumData
        : curriculumData.filter((item) => item.theme === theme);
    startNewRound(pool, 1);
  }

  function goNext() {
    stopAllPronunciation();
    setIsFlipped(false);
    if (currentIndex + 1 >= deck.length) {
      playFinishSfx();
      setFinished(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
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
      label: nextCombo >= 2 ? `+10 · ${nextCombo}x` : "+10",
    });
    setLearnedIds((prev) => new Set(prev).add(currentCard.id));
<<<<<<< HEAD
    setFeedback(`"${currentCard.word}" öğrenildi olarak işaretlendi.`);
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setFeedback(null), 1600);
=======
    setFeedback(`"${currentCard.word}" öğrenildi!`);
    setTimeout(() => setFeedback(null), 1300);
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e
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
    setRoundWrongIds((prev) =>
      prev.includes(wordId) ? prev : [...prev, wordId]
    );
    pendingReviewIdsRef.current.add(wordId);
<<<<<<< HEAD
    setFeedback(`"${currentCard.word}" Kelime Defterim'e (Tekrar Et) eklendi.`);
    if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => setFeedback(null), 1800);
=======
    setFeedback(`"${currentCard.word}" tekrar listesine eklendi.`);
    setTimeout(() => setFeedback(null), 1500);
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e
    goNext();
  }

  if (!currentCard) {
    return (
      <div className="game-table-wood rounded-3xl border-2 border-[#D6BA8A] p-8 text-center">
        <p className="text-sm font-bold text-[#5C4026]">
          Bu ünitede henüz bilgi kartı bulunmuyor.
        </p>
      </div>
    );
  }

  if (finished) {
    const wrongWords = curriculumData.filter((w) => roundWrongIds.includes(w.id));
    return (
      <div className="game-table-wood game-stage-viewport items-center justify-center p-3 sm:p-6">
        <div className="game-result-modal mx-auto">
          <div className="game-result-header">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#FFE9A6] border-2 border-[#D99E28] text-[#7A4D00] shadow-[0_4px_0_rgba(180,126,20,0.2)]">
              <Trophy className="h-8 w-8" />
            </div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#342213] mt-2">
              Harika İş! Kart Turu Bitti
            </h2>
            <p className="text-xs font-bold text-[#7A5D3B] mt-0.5">
              Seviye {level} tamamlandı · Sıradaki yeni kartlara geçebilirsin
            </p>
          </div>

          <div className="game-result-body">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl bg-[#EEF8D6] border-2 border-[#A6CA5B] p-3">
                <div className="text-[11px] font-bold text-[#496A16]">Öğrenilen</div>
                <div className="text-xl font-extrabold text-[#2F520E]">
                  {learnedIds.size}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FFEAE0] border-2 border-[#EB9A76] p-3">
                <div className="text-[11px] font-bold text-[#943B16]">Tekrar</div>
                <div className="text-xl font-extrabold text-[#C2410C]">
                  {roundWrongIds.length}
                </div>
              </div>
            </div>

            {wrongWords.length > 0 && (
              <div className="rounded-2xl bg-[#FFF9ED] border-2 border-[#E2C899] p-3 text-left space-y-1.5">
                <div className="text-xs font-extrabold text-[#8A4F19]">
                  Tekrar Edilecek Kelimeler
                </div>
                {wrongWords.map((w) => (
                  <div
                    key={w.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-[#E6D3B0] px-2.5 py-1.5"
                  >
                    <span className="game-text-safe font-extrabold text-[#312113]">
                      {w.word}
                    </span>
                    <span className="game-text-safe text-[#6D553B]">
                      {w.turkishMeaning}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="game-result-actions">
            <button
              type="button"
              onPointerDown={() => startNewRound(themePool, level + 1)}
              className="game-btn-3d w-full py-2.5 px-4 rounded-2xl bg-[#76AC36] border-2 border-[#4B751B] text-white font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-[0_4px_0_#3F6415]"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              Sonraki Seviye / Yeni Tur
            </button>
            {roundWrongIds.length > 0 && (
              <button
                type="button"
                onPointerDown={() => startNewRound(wrongWords)}
                className="game-btn-3d w-full py-2.5 px-4 rounded-2xl bg-[#FF823F] border-2 border-[#C85316] text-white font-extrabold cursor-pointer shadow-[0_4px_0_#A9420E]"
              >
                Yanlışlarımla Tekrar Oyna
              </button>
            )}
            <Link
              href="/oyunlar"
              className="game-btn-3d w-full py-2.5 px-4 rounded-2xl bg-[#FFFDF7] border-2 border-[#CBB189] text-[#47301C] font-bold flex items-center justify-center shadow-[0_3px_0_#B89C70]"
            >
              Farklı Oyun Seç
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const progressPct =
    deck.length > 0 ? Math.round(((currentIndex + 1) / deck.length) * 100) : 0;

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
<<<<<<< HEAD
    <div className="game-touch-stage game-stage-viewport relative mx-auto max-w-2xl space-y-3 sm:space-y-5">
=======
    <div className="game-table-wood game-stage-viewport game-touch-stage relative mx-auto max-w-2xl sm:rounded-3xl sm:border-2 sm:border-[#D6BA8A] sm:shadow-[0_10px_28px_rgba(74,48,18,0.12)] p-2.5 sm:p-5 gap-2.5 sm:gap-3.5">
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e
      {xpBurst && (
        <div
          key={xpBurst.key}
          aria-hidden="true"
          className="game-float-xp pointer-events-none absolute top-14 left-1/2 z-30 -translate-x-1/2 rounded-full bg-[#FFE066] border-2 border-[#C48E15] px-3.5 py-1 text-sm font-black text-[#4E3100] shadow-md"
        >
          {xpBurst.label}
        </div>
      )}

      {/* Compact Warm Top Header */}
      <div className="shrink-0 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Link
              href="/oyunlar"
              className="game-touch-target inline-flex items-center gap-1.5 rounded-xl border-2 border-[#C9A36B] bg-[#FFF9ED] px-3 py-1.5 text-xs font-extrabold text-[#47301C] hover:bg-[#F5E8CE] shadow-[0_2px_0_rgba(148,112,62,0.18)]"
            >
              <ArrowLeft className="h-4 w-4" />
              Oyunlar
            </Link>
            <span className="inline-flex items-center rounded-lg border-2 border-[#D4982F] bg-[#FFE7B0] px-2 py-0.5 text-[11px] font-extrabold text-[#633D00]">
              Seviye {level}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {combo >= 2 && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-[#FFE5D6] border-2 border-[#D76F3E] px-2.5 py-1 text-xs font-black text-[#9A3A18]">
                <Flame className="h-3.5 w-3.5 fill-current text-[#E85D2F]" />
                {combo}x
              </span>
            )}
            <div className="inline-flex items-center gap-1.5 rounded-xl border-2 border-[#D4B584] bg-[#FFF9ED] px-3 py-1.5 text-xs font-extrabold text-[#3B2514]">
              <Layers className="h-4 w-4 text-[#D96934]" />
              {currentIndex + 1} / {deck.length}
            </div>
          </div>
        </div>

        <div
          className="h-2 w-full overflow-hidden rounded-full bg-[#DFCCA7]"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#FF823F] via-[#F4B942] to-[#74B43A] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Scrollable single-row unit chips so mobile viewport stays clean */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              handleThemeChange("all");
            }}
            className={`shrink-0 min-h-[40px] cursor-pointer rounded-xl px-3 py-1.5 text-xs font-extrabold border-2 transition touch-manipulation ${
              selectedTheme === "all"
                ? "bg-[#D96934] border-[#A3451A] text-white shadow-[0_2px_0_#853612]"
                : "bg-[#FFFDF7] border-[#D6BA8A] text-[#4C2F18]"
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
              className={`shrink-0 min-h-[40px] cursor-pointer rounded-xl px-3 py-1.5 text-xs font-extrabold border-2 transition touch-manipulation ${
                selectedTheme === theme
                  ? "bg-[#D96934] border-[#A3451A] text-white shadow-[0_2px_0_#853612]"
                  : "bg-[#FFFDF7] border-[#D6BA8A] text-[#4C2F18]"
              }`}
            >
              {THEME_LABELS_TR[theme]}
            </button>
          ))}
        </div>
      </div>

      {/* Smooth 3D Flip Card */}
      <div
<<<<<<< HEAD
        className={`cursor-pointer select-none touch-manipulation ${cardAnimClass}`}
        style={{ perspective: "1200px" }}
=======
        key={`fc-${currentCard.id}-${feedbackKey}`}
        className={`flex-1 min-h-[260px] game-flip-scene cursor-pointer select-none touch-manipulation ${
          feedbackAnim === "correct"
            ? "game-pop-glow"
            : feedbackAnim === "wrong"
              ? "game-shake"
              : ""
        }`}
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e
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
<<<<<<< HEAD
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
=======
        <div className={`game-flip-inner min-h-[260px] ${isFlipped ? "is-flipped" : ""}`}>
          {/* Front Face */}
          <div className="game-flip-face justify-between rounded-[26px] border-[3px] border-[#C9A36B] bg-gradient-to-b from-[#FFFDF7] to-[#F7ECD6] p-4 sm:p-6 shadow-[0_8px_0_#B48D56,0_16px_30px_rgba(74,40,14,0.16)]">
            <div className="w-full flex items-center justify-between gap-2">
              <span className="rounded-xl bg-[#E9F4D4] border border-[#9DC065] px-2.5 py-1 text-[11px] font-extrabold text-[#2F5511]">
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e
                {THEME_LABELS_TR[currentCard.theme]}
              </span>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  playWordPronunciation(currentCard.word);
                }}
                className="game-touch-target inline-flex items-center gap-1.5 rounded-xl border-2 border-[#C85316] bg-[#FF823F] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-[0_3px_0_#A9420E] cursor-pointer"
                title="Telaffuzu dinle"
              >
                <Volume2 className="h-4 w-4" />
                Dinle
              </button>
            </div>

            <div className="flex flex-1 flex-col items-center justify-center gap-2.5 py-2 text-center">
              <FlashcardImage
                english={currentCard.word}
                turkish={currentCard.turkishMeaning}
                category={THEME_LABELS_TR[currentCard.theme]}
                exampleSentence={currentCard.contextSentence}
              />
              <div
                className={`max-w-full break-words leading-tight font-black text-[#342213] ${
                  currentCard.word.length > 13
                    ? "text-2xl sm:text-3xl"
                    : "text-3xl sm:text-4xl"
                }`}
              >
                {currentCard.word}
              </div>
              {currentCard.phonetic && (
                <div className="rounded-xl bg-white/80 border border-[#DFCCA7] px-3 py-1 font-mono text-xs font-semibold text-[#6D5234]">
                  {currentCard.phonetic}
                  {currentCard.turkishPronunciation
                    ? ` • ${currentCard.turkishPronunciation}`
                    : ""}
                </div>
              )}
            </div>

            <div className="text-center text-xs font-bold text-[#7A5D3B]">
              Türkçe anlamını görmek için karta dokun
            </div>
          </div>

          {/* Back Face */}
          <div className="game-flip-face game-flip-face--back justify-between rounded-[26px] border-[3px] border-[#D98A4A] bg-gradient-to-b from-[#FFF9EE] to-[#FDE7CE] p-4 sm:p-6 shadow-[0_8px_0_#B87139,0_16px_30px_rgba(74,40,14,0.16)]">
            <div className="w-full flex items-center justify-between gap-2">
              <span className="rounded-xl bg-white/85 border border-[#E0BE98] px-2.5 py-1 text-[11px] font-extrabold text-[#6E3D14]">
                Türkçe Anlamı
              </span>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  playWordPronunciation(currentCard.word);
                }}
                className="game-touch-target inline-flex items-center gap-1.5 rounded-xl bg-[#76AC36] border-2 border-[#4B751B] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-[0_3px_0_#3F6415] cursor-pointer"
                title="İngilizce telaffuzu dinle"
              >
                <Volume2 className="h-4 w-4" />
                EN Dinle
              </button>
            </div>

            <div className="flex flex-1 flex-col items-center justify-center gap-2.5 overflow-y-auto py-2 text-center w-full">
              <div
                className={`max-w-full break-words leading-tight font-black text-[#342213] ${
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
                className="game-touch-target inline-flex items-center gap-1.5 rounded-xl border-2 border-[#DFC49C] bg-white px-3.5 py-1.5 text-xs font-bold text-[#47301C] cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" />
                TR Dinle
              </button>
              {currentCard.contextSentence && (
                <div className="w-full rounded-2xl border border-[#DFC49C] bg-white/90 p-3 text-left">
                  <p className="game-text-safe font-bold text-[#342213]">
                    {currentCard.contextSentence}
                  </p>
                  {currentCard.englishDefinition && (
                    <p className="mt-1 text-xs font-medium text-[#705A40]">
                      {currentCard.englishDefinition}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="text-center text-xs font-bold text-[#7A5D3B]">
              Ön yüze dönmek için karta dokun
            </div>
          </div>
        </div>
      </div>

      {/* Tactile Action Buttons */}
      <div className="shrink-0 grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            handleNeedsReview();
          }}
          className="game-btn-3d flex items-center justify-center gap-2 rounded-2xl border-2 border-[#C85316] bg-[#FF823F] px-3 py-3 text-sm font-extrabold text-white cursor-pointer shadow-[0_4px_0_#A9420E]"
        >
          <RotateCcw className="h-4 w-4 shrink-0" />
          Tekrar Et
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            handleLearned();
          }}
          className="game-btn-3d flex items-center justify-center gap-2 rounded-2xl border-2 border-[#4B751B] bg-[#76AC36] px-3 py-3 text-sm font-extrabold text-white cursor-pointer shadow-[0_4px_0_#3F6415]"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          Öğrendim
        </button>
      </div>

      {feedback && (
        <div className="shrink-0 rounded-xl border border-[#D4B584] bg-[#FFF9ED] px-3 py-1.5 text-center text-xs font-extrabold text-[#47301C]">
          {feedback}
        </div>
      )}

      <div className="shrink-0 flex items-center justify-between rounded-xl border-2 border-[#DEC69B] bg-[#FFF9ED]/92 px-3 py-1.5 text-xs font-extrabold text-[#5E4224]">
        <span>Öğrenilen: {learnedIds.size}</span>
        <span>Tekrar: {reviewIds.size}</span>
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            playTapSfx();
            goNext();
          }}
          className="game-touch-target inline-flex items-center gap-1 px-2 text-[#3B2514] cursor-pointer"
        >
          Geç
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
