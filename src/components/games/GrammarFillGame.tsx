"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flame,
  Keyboard,
  ListChecks,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  Volume2,
  XCircle,
} from "lucide-react";
import { playWordPronunciation } from "@/lib/audio/client";
import { playCorrectSfx, playFinishSfx, playTapSfx, playWrongSfx } from "@/games/audio";
import type { GrammarBlankQuestion } from "@/data/grammarQuestions";
import { buildWhatsAppShareUrl } from "@/lib/games/arcade-pack-shared";
import { useGameTheme } from "@/lib/games/game-themes";
import GameThemePicker from "@/components/games/GameThemePicker";

type PlayMode = "choice" | "type";

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function GrammarFillGame({
  title,
  questions,
  notes,
  shareUrl,
  backHref = "/oyunlar",
  backLabel = "Oyunlara Dön",
  onComplete,
}: {
  title: string;
  questions: GrammarBlankQuestion[];
  notes?: string;
  shareUrl?: string;
  backHref?: string;
  backLabel?: string;
  onComplete?: (outcome: {
    correctCount: number;
    wrongCount: number;
    score: number;
    durationSec: number;
  }) => void;
}) {
  const { themeId, setTheme } = useGameTheme();
  const [playMode, setPlayMode] = useState<PlayMode>("choice");
  const [seed, setSeed] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [typedValue, setTypedValue] = useState("");
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const [feedbackKey, setFeedbackKey] = useState(0);
  const [xpBurst, setXpBurst] = useState<{ key: number; label: string } | null>(null);

  const orderedQuestions = useMemo(() => {
    void seed;
    return questions.map((q) => ({
      ...q,
      shuffledOptions: shuffleArray(q.options),
    }));
  }, [questions, seed]);

  const current = orderedQuestions[currentIndex];
  const total = orderedQuestions.length;
  const progressPct =
    total > 0 ? Math.round(((currentIndex + (isSubmitted ? 1 : 0)) / total) * 100) : 0;

  const fullSentenceWithAnswer = current
    ? current.sentence.replace("___", current.answer)
    : "";

  const submitAnswer = (value: string) => {
    if (!current || isSubmitted) return;
    const cleaned = value.trim();
    if (!cleaned) return;

    const correct =
      cleaned.toLowerCase() === current.answer.trim().toLowerCase();
    setSelectedOption(cleaned);
    setIsSubmitted(true);
    setIsCorrect(correct);

    const nextFeedbackKey = feedbackKey + 1;
    if (correct) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setBestStreak((prev) => Math.max(prev, nextStreak));
      setCorrectCount((prev) => prev + 1);
      setScore((prev) => prev + 100 + Math.min(50, (nextStreak - 1) * 15));
      playCorrectSfx(nextStreak);
      setXpBurst({
        key: nextFeedbackKey,
        label: nextStreak >= 2 ? `+10 XP · ${nextStreak}x` : "+10 XP",
      });
    } else {
      setStreak(0);
      setXpBurst(null);
      playWrongSfx();
    }
    setFeedbackKey(nextFeedbackKey);
  };

  const handleNext = () => {
    playTapSfx();
    if (currentIndex + 1 >= total) {
      playFinishSfx();
      setFinished(true);
      onComplete?.({
        correctCount,
        wrongCount: Math.max(0, total - correctCount),
        score,
        durationSec: 0,
      });
      return;
    }
    setCurrentIndex((prev) => prev + 1);
    setSelectedOption(null);
    setTypedValue("");
    setIsSubmitted(false);
    setIsCorrect(false);
    setXpBurst(null);
  };

  const handleRestart = () => {
    playTapSfx();
    setSeed((prev) => prev + 1);
    setCurrentIndex(0);
    setSelectedOption(null);
    setTypedValue("");
    setIsSubmitted(false);
    setIsCorrect(false);
    setScore(0);
    setStreak(0);
    setBestStreak(0);
    setCorrectCount(0);
    setXpBurst(null);
    setFinished(false);
  };

  if (!current || total === 0) {
    return (
      <div className="rounded-3xl bg-white border-2 border-[#DDD7C8] p-8 text-center space-y-3">
        <p className="text-base font-black text-[#202020]">
          Bu oyunda henüz soru bulunmuyor.
        </p>
        <Link
          href={backHref}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#202020] text-[#F6F3EA] text-xs font-black"
        >
          <ArrowLeft className="w-4 h-4" />
          {backLabel}
        </Link>
      </div>
    );
  }

  const accuracy = Math.round((correctCount / Math.max(1, total)) * 100);
  const parts = current.sentence.split("___");
  const displayedBlank = isSubmitted
    ? isCorrect
      ? selectedOption
      : current.answer
    : "______";

  const whatsappUrl = shareUrl
    ? buildWhatsAppShareUrl(title, shareUrl, true)
    : null;

  if (finished) {
    return (
      <div
        data-game-theme={themeId}
        className="gt-stage max-w-2xl w-full max-h-[90dvh] flex flex-col mx-auto overflow-hidden !p-0"
      >
        <div
          style={{ background: "var(--gt-header-bg)", color: "var(--gt-header-text)" }}
          className="sticky top-0 z-10 shrink-0 p-5 sm:p-6 text-center space-y-2"
        >
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#C5EF54] text-[#202020] flex items-center justify-center mx-auto">
            <Trophy className="w-7 h-7" />
          </div>
          <div className="text-xs font-black uppercase tracking-wider text-[#C5EF54]">
            Tebrikler! Oyun Tamamlandı
          </div>
          <h2 className="game-prompt-safe font-black text-white">
            {title}
          </h2>
        </div>

        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          <p className="text-sm font-semibold gt-muted-text text-center">
            {accuracy >= 80
              ? "Harika iş çıkardın! Grammar kurallarına çok hakimsin."
              : accuracy >= 50
                ? "Güzel ilerliyorsun! Tekrar oynayarak tam puan alabilirsin."
                : "Bir kez daha deneyelim, bu sefer çok daha iyi olacak!"}
          </p>
          <div className="grid grid-cols-3 gap-2.5 sm:gap-3 text-center">
            <div className="rounded-2xl gt-card p-3 sm:p-4">
              <div className="text-xl sm:text-2xl font-black text-[#FF7139]">{score}</div>
              <div className="game-text-safe font-extrabold gt-muted-text">
                Toplam Puan
              </div>
            </div>
            <div className="rounded-2xl gt-card p-3 sm:p-4">
              <div className="text-xl sm:text-2xl font-black text-emerald-600">
                {correctCount}/{total}
              </div>
              <div className="game-text-safe font-extrabold gt-muted-text">
                Doğru (%{accuracy})
              </div>
            </div>
            <div className="rounded-2xl gt-card p-3 sm:p-4">
              <div className="text-xl sm:text-2xl font-black" style={{ color: "var(--gt-text)" }}>
                {bestStreak}x
              </div>
              <div className="game-text-safe font-extrabold gt-muted-text">
                En İyi Seri
              </div>
            </div>
          </div>
        </div>

        <div className="sticky bottom-0 z-10 shrink-0 bg-[#F3EDE2] border-t border-[#DDD7C8] p-4 flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={handleRestart}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#FF7139] hover:bg-[#eb612a] text-white text-sm font-black transition-colors touch-manipulation"
          >
            <RotateCcw className="w-4 h-4" />
            Tekrar Oyna
          </button>
          {whatsappUrl && (
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#25D366] hover:bg-[#1fb959] text-white text-sm font-black transition-colors touch-manipulation"
            >
              <Share2 className="w-4 h-4" />
              WhatsApp&apos;ta Paylaş
            </a>
          )}
          <Link
            href={backHref}
            className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-white border-2 border-[#DDD7C8] hover:border-[#202020] text-[#202020] text-sm font-black transition-colors touch-manipulation"
          >
            <ArrowLeft className="w-4 h-4" />
            {backLabel}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div
      data-game-theme={themeId}
      className="gt-stage game-touch-stage relative max-w-3xl mx-auto space-y-4 pb-8"
    >
      {xpBurst && (
        <div
          key={xpBurst.key}
          aria-hidden="true"
          className="game-float-xp pointer-events-none absolute top-16 left-1/2 z-30 -translate-x-1/2 rounded-full bg-[#C5EF54] px-3.5 py-1 text-sm font-black text-[#202020] shadow-md"
        >
          {xpBurst.label}
        </div>
      )}

      {/* Top Meta Bar */}
      <div
        style={{
          background: "var(--gt-header-bg)",
          color: "var(--gt-header-text)",
          borderColor: "var(--gt-header-border)",
        }}
        className="rounded-2xl border p-4 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#C5EF54]">
              <Sparkles className="w-3.5 h-3.5" />
              Grammar Boşluk Doldurma
            </div>
            <h1 className="game-prompt-safe font-black text-white">
              {title}
            </h1>
            {notes && (
              <p className="text-xs font-medium text-white/75">{notes}</p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              playTapSfx();
              setPlayMode("choice");
            }}
            className={`min-h-[48px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black border transition-colors touch-manipulation cursor-pointer ${
              playMode === "choice"
                ? "bg-[#C5EF54] border-[#C5EF54] text-[#202020]"
                : "bg-white/10 border-white/15 text-white/80"
            }`}
          >
            <ListChecks className="w-3.5 h-3.5" />
            Şıklı
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              playTapSfx();
              setPlayMode("type");
            }}
            className={`min-h-[48px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-black border transition-colors touch-manipulation cursor-pointer ${
              playMode === "type"
                ? "bg-[#C5EF54] border-[#C5EF54] text-[#202020]"
                : "bg-white/10 border-white/15 text-white/80"
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            Yazarak
          </button>
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
          <span className="text-[11px] font-bold text-white/80">
            Arka Plan Teması
          </span>
          <GameThemePicker
            themeId={themeId}
            onSelect={setTheme}
            compact
            tone="dark"
          />
        </div>
      </div>

      {/* Progress & Score */}
      <div className="gt-card rounded-2xl px-4 py-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-black">
          <span style={{ color: "var(--gt-text)" }}>
            Soru {currentIndex + 1} / {total}
          </span>
          <div className="flex items-center gap-3">
            {streak >= 2 && (
              <span className="inline-flex items-center gap-1 text-[#FF7139]">
                <Flame className="w-4 h-4 fill-current" />
                {streak}x Seri!
              </span>
            )}
            <span className="text-[#FF7139]">{score} puan</span>
          </div>
        </div>
        <div className="gt-progress-track h-2.5 w-full rounded-full overflow-hidden">
          <div
            className="h-full rounded-full bg-[#FF7139] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Question Card */}
      <section
        key={`q-${currentIndex}-${feedbackKey}`}
        className={`gt-card rounded-3xl p-5 sm:p-8 space-y-5 ${
          isSubmitted ? (isCorrect ? "game-pop-glow" : "game-shake") : ""
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <span className="px-3 py-1 rounded-xl bg-[#FFF1EA] border border-[#FF7139]/40 text-[#C2410C] text-xs font-black">
            {current.grammarTopic}
          </span>

          <button
            type="button"
            onClick={() => playWordPronunciation(fullSentenceWithAnswer)}
            disabled={!isSubmitted}
            title={
              isSubmitted
                ? "Doğru cümleyi İngilizce dinle"
                : "Cevapladıktan sonra cümleyi dinleyebilirsin"
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black border transition-colors ${
              isSubmitted
                ? "bg-[#202020] text-[#F6F3EA] border-[#202020] hover:bg-[#353535]"
                : "bg-[#F6F3EA] text-[#9E9789] border-[#DDD7C8] cursor-not-allowed"
            }`}
          >
            <Volume2 className="w-4 h-4" />
            Dinle
          </button>
        </div>

        {/* Sentence with animated blank */}
        <p
          style={{ color: "var(--gt-text)" }}
          className="text-xl sm:text-3xl font-black leading-snug text-center py-4"
        >
          {parts[0]}
          <span
            className={`inline-block mx-1.5 px-4 py-1 rounded-2xl border-b-4 align-baseline transition-all ${
              !isSubmitted
                ? "bg-[#FFF1EA] border-[#FF7139] text-[#FF7139] min-w-[96px]"
                : isCorrect
                  ? "bg-emerald-100 border-emerald-600 text-emerald-800"
                  : "bg-rose-100 border-rose-600 text-rose-800"
            }`}
          >
            {displayedBlank}
          </span>
          {parts.slice(1).join("___")}
        </p>

        {/* Answer Input Area */}
        {playMode === "choice" ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {current.shuffledOptions.map((opt) => {
              const isChosen =
                selectedOption?.trim().toLowerCase() === opt.trim().toLowerCase();
              const isRightOpt =
                opt.trim().toLowerCase() === current.answer.trim().toLowerCase();

              let style = "gt-choice-btn active:scale-[0.98]";
              if (isSubmitted) {
                if (isRightOpt) {
                  style =
                    "bg-emerald-50 border-emerald-600 text-emerald-900";
                } else if (isChosen && !isRightOpt) {
                  style = "bg-rose-50 border-rose-500 text-rose-900";
                } else {
                  style =
                    "bg-[#F6F3EA] border-[#E8E2D5] text-[#9A9385] opacity-70";
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={isSubmitted}
                  onPointerDown={(e) => {
                    if (isSubmitted) return;
                    e.preventDefault();
                    submitAnswer(opt);
                  }}
                  className={`game-text-safe min-h-[52px] px-4 py-3 rounded-2xl border-2 font-black flex items-center justify-between gap-2 transition-all touch-manipulation select-none cursor-pointer ${style}`}
                >
                  <span className="game-text-safe text-left">{opt}</span>
                  {isSubmitted && isRightOpt && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                  {isSubmitted && isChosen && !isRightOpt && (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitAnswer(typedValue);
            }}
            className="flex flex-col sm:flex-row gap-2.5"
          >
            <input
              type="text"
              value={typedValue}
              disabled={isSubmitted}
              onChange={(e) => setTypedValue(e.target.value)}
              placeholder="Boşluğa gelecek kelimeyi yaz..."
              autoComplete="off"
              className="flex-1 px-4 py-3.5 rounded-2xl bg-white border-2 border-[#DDD7C8] focus:border-[#202020] focus:outline-none text-base font-bold text-[#202020]"
            />
            {!isSubmitted && (
              <button
                type="submit"
                className="px-6 py-3.5 rounded-2xl bg-[#FF7139] hover:bg-[#eb612a] text-white text-sm font-black transition-colors shrink-0"
              >
                Kontrol Et
              </button>
            )}
          </form>
        )}

        {/* Instant Feedback & Explanation */}
        {isSubmitted && (
          <div className="space-y-4">
            <div
              className={`rounded-2xl p-4 border-2 flex items-start gap-3 ${
                isCorrect
                  ? "bg-emerald-50 border-emerald-500 text-emerald-950"
                  : "bg-rose-50 border-rose-400 text-rose-950"
              }`}
            >
              {isCorrect ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              )}
              <div className="space-y-1 text-sm">
                <div className="font-black">
                  {isCorrect
                    ? "Harika! Doğru cevap 🎉"
                    : `Doğru cevap: "${current.answer}"`}
                </div>
                {current.explanation && (
                  <p className="font-semibold opacity-90">
                    {current.explanation}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleNext();
              }}
              className="min-h-[52px] w-full py-3.5 rounded-2xl bg-[#202020] hover:bg-[#353535] text-[#F6F3EA] text-sm font-black inline-flex items-center justify-center gap-2 transition-colors touch-manipulation cursor-pointer"
            >
              {currentIndex + 1 >= total ? "Sonucu Gör" : "Sonraki Soru"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
