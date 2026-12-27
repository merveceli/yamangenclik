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
  const [playMode, setPlayMode] = useState<PlayMode>("choice");
  const [level, setLevel] = useState(1);
  const [activeQuestions, setActiveQuestions] =
    useState<GrammarBlankQuestion[]>(questions);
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
  const [wrongQuestions, setWrongQuestions] = useState<GrammarBlankQuestion[]>([]);
  const [finished, setFinished] = useState(false);
  const [feedbackKey, setFeedbackKey] = useState(0);
  const [xpBurst, setXpBurst] = useState<{ key: number; label: string } | null>(null);

  const orderedQuestions = useMemo(() => {
    void seed;
    return shuffleArray(activeQuestions).map((q) => ({
      ...q,
      shuffledOptions: shuffleArray(q.options),
    }));
  }, [activeQuestions, seed]);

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
        label: nextStreak >= 2 ? `+10 · ${nextStreak}x` : "+10",
      });
    } else {
      setStreak(0);
      setXpBurst(null);
      setWrongQuestions((prev) =>
        prev.some((q) => q.sentence === current.sentence) ? prev : [...prev, current]
      );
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

  const startRound = (pool: GrammarBlankQuestion[], nextLevel?: number) => {
    playTapSfx();
    if (typeof nextLevel === "number") setLevel(nextLevel);
    setActiveQuestions(pool);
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
    setWrongQuestions([]);
    setXpBurst(null);
    setFinished(false);
  };

  if (!current || total === 0) {
    return (
      <div className="rounded-3xl bg-[#FFFDF7] border-2 border-[#DDCEB2] p-8 text-center space-y-3">
        <p className="text-base font-extrabold text-[#342213]">
          Bu oyunda henüz soru bulunmuyor.
        </p>
        <Link
          href={backHref}
          className="game-btn-3d inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-[#FFFDF7] border-2 border-[#CBB189] text-[#47301C] text-sm font-extrabold"
        >
          <ArrowLeft className="w-4 h-4" />
          Farklı Oyun Seç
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
      <div className="game-stage-viewport items-center justify-center p-3 bg-gradient-to-b from-[#FFFDF7] via-[#F7F1E3] to-[#EAF1DF]">
        <div className="game-result-modal mx-auto">
          <div className="game-result-header">
            <div className="w-14 h-14 rounded-2xl bg-[#FFE9A6] border-2 border-[#D99E28] text-[#7A4D00] flex items-center justify-center mx-auto shadow-[0_4px_0_rgba(180,126,20,0.2)]">
              <Trophy className="w-8 h-8" />
            </div>
            <h2 className="game-prompt-safe font-extrabold text-[#342213] mt-2">
              Harika İş! Tur Tamamlandı
            </h2>
            <p className="text-xs font-bold text-[#7A5D3B] mt-0.5">
              Seviye {level} · {title}
            </p>
          </div>

          <div className="game-result-body">
            <p className="text-sm font-semibold text-[#6D553B] text-center">
              {accuracy >= 80
                ? "Grammar kurallarına çok hakimsin!"
                : accuracy >= 50
                  ? "Güzel ilerliyorsun! Yanlışları tekrar edelim."
                  : "Bir tur daha deneyelim, çok daha iyi olacak!"}
            </p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-[#FFF6DC] border-2 border-[#E5C163] p-2.5">
                <div className="text-lg sm:text-xl font-black text-[#613F00]">
                  {score}
                </div>
                <div className="text-[11px] font-bold text-[#7A5400]">Puan</div>
              </div>
              <div className="rounded-2xl bg-[#EEF8D6] border-2 border-[#A6CA5B] p-2.5">
                <div className="text-lg sm:text-xl font-black text-[#2F520E]">
                  {correctCount}/{total}
                </div>
                <div className="text-[11px] font-bold text-[#496A16]">
                  %{accuracy}
                </div>
              </div>
              <div className="rounded-2xl bg-[#FFEAE0] border-2 border-[#EB9A76] p-2.5">
                <div className="text-lg sm:text-xl font-black text-[#C2410C]">
                  {bestStreak}x
                </div>
                <div className="text-[11px] font-bold text-[#943B16]">Seri</div>
              </div>
            </div>
          </div>

          <div className="game-result-actions">
            <button
              type="button"
              onPointerDown={() => startRound(questions, level + 1)}
              className="game-btn-3d w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#76AC36] border-2 border-[#4B751B] text-white text-sm font-extrabold cursor-pointer shadow-[0_4px_0_#3F6415]"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              Sonraki Seviye / Yeni Tur
            </button>
            {wrongQuestions.length > 0 && (
              <button
                type="button"
                onPointerDown={() => startRound(wrongQuestions)}
                className="game-btn-3d w-full px-5 py-2.5 rounded-2xl bg-[#FF823F] border-2 border-[#C85316] text-white text-sm font-extrabold cursor-pointer shadow-[0_4px_0_#A9420E]"
              >
                Yanlışlarımla Tekrar Oyna
              </button>
            )}
            {whatsappUrl && (
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="game-btn-3d w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#25D366] border-2 border-[#179647] text-white text-sm font-extrabold"
              >
                <Share2 className="w-4 h-4" />
                WhatsApp&apos;ta Paylaş
              </a>
            )}
            <Link
              href={backHref}
              className="game-btn-3d w-full inline-flex items-center justify-center px-5 py-2.5 rounded-2xl bg-[#FFFDF7] border-2 border-[#CBB189] text-[#47301C] text-sm font-bold shadow-[0_3px_0_#B89C70]"
            >
              Farklı Oyun Seç
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="game-stage-viewport game-touch-stage relative max-w-3xl mx-auto p-2.5 sm:p-5 gap-2.5 sm:gap-3.5 bg-gradient-to-b from-[#FFFDF7] via-[#F7F1E3] to-[#EAF1DF] sm:rounded-3xl sm:border-2 sm:border-[#DDCEB2]">
      {xpBurst && (
        <div
          key={xpBurst.key}
          aria-hidden="true"
          className="game-float-xp pointer-events-none absolute top-16 left-1/2 z-30 -translate-x-1/2 rounded-full bg-[#FFE066] border-2 border-[#C48E15] px-3.5 py-1 text-sm font-black text-[#4E3100] shadow-md"
        >
          {xpBurst.label}
        </div>
      )}

      {/* Warm Cream Top Bar */}
      <div className="shrink-0 rounded-2xl bg-[#FFF9ED] border-2 border-[#DAC49D] p-3 flex flex-wrap items-center justify-between gap-2 shadow-[0_3px_0_rgba(148,118,74,0.14)]">
        <div className="flex items-center gap-2 min-w-0">
          <Link
            href={backHref}
            className="game-touch-target inline-flex items-center justify-center rounded-xl bg-white border-2 border-[#D4B88C] px-2.5 text-[#47301C] hover:bg-[#F5EBD6]"
            aria-label="Geri dön"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-[#4E7A17]">
                <Sparkles className="w-3.5 h-3.5 text-[#E06D2F]" />
                Grammar Boşluk Doldurma
              </span>
              <span className="rounded-lg bg-[#FFE7B0] border border-[#D4982F] px-2 py-0.5 text-[10px] font-extrabold text-[#633D00]">
                Seviye {level}
              </span>
            </div>
            <h1 className="game-text-safe font-extrabold text-[#342213]">
              {title}
            </h1>
            {notes && (
              <p className="text-[11px] font-semibold text-[#7A6144]">{notes}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              playTapSfx();
              setPlayMode("choice");
            }}
            className={`game-btn-3d min-h-[42px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 cursor-pointer ${
              playMode === "choice"
                ? "bg-[#76AC36] border-[#4B751B] text-white"
                : "bg-white border-[#D6BA8A] text-[#4C2F18]"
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
            className={`game-btn-3d min-h-[42px] inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 cursor-pointer ${
              playMode === "type"
                ? "bg-[#76AC36] border-[#4B751B] text-white"
                : "bg-white border-[#D6BA8A] text-[#4C2F18]"
            }`}
          >
            <Keyboard className="w-3.5 h-3.5" />
            Yazarak
          </button>
        </div>
      </div>

      {/* Progress Strip */}
      <div className="shrink-0 space-y-1.5 px-1">
        <div className="flex items-center justify-between text-xs font-extrabold text-[#47301C]">
          <span>
            Soru {currentIndex + 1} / {total}
          </span>
          <div className="flex items-center gap-2.5">
            {streak >= 2 && (
              <span className="inline-flex items-center gap-1 text-[#C2410C]">
                <Flame className="w-4 h-4 fill-current text-[#E85D2F]" />
                {streak}x
              </span>
            )}
            <span className="text-[#4E7A17]">{score} puan</span>
          </div>
        </div>
        <div className="h-2 w-full rounded-full bg-[#E3D5BC] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#FF823F] via-[#F4B942] to-[#74B43A] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Scrollable Question Card Area */}
      <div className="flex-1 min-h-0 overflow-y-auto pb-2">
        <section
          key={`q-${currentIndex}-${feedbackKey}`}
          className={`rounded-3xl bg-[#FFFDF8] border-2 border-[#DDCEB2] shadow-[0_6px_0_rgba(164,134,88,0.14)] p-4 sm:p-7 space-y-4 ${
            isSubmitted ? (isCorrect ? "game-pop-glow" : "game-shake") : ""
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="px-3 py-1 rounded-xl bg-[#E9F4D4] border border-[#9DC065] text-[#2F5511] text-xs font-extrabold">
              {current.grammarTopic}
            </span>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                if (isSubmitted) playWordPronunciation(fullSentenceWithAnswer);
              }}
              disabled={!isSubmitted}
              className={`game-touch-target inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold border-2 ${
                isSubmitted
                  ? "bg-[#FF823F] text-white border-[#C85316] cursor-pointer"
                  : "bg-[#F4EBDA] text-[#9E8B70] border-[#DECDB0] cursor-not-allowed"
              }`}
            >
              <Volume2 className="w-4 h-4" />
              Dinle
            </button>
          </div>

          <p className="text-lg sm:text-2xl font-extrabold text-[#322214] leading-snug text-center py-2">
            {parts[0]}
            <span
              className={`inline-block mx-1.5 px-3.5 py-0.5 rounded-2xl border-b-4 align-baseline transition-all ${
                !isSubmitted
                  ? "bg-[#FFF4D6] border-[#D39E32] text-[#8A5600] min-w-[84px]"
                  : isCorrect
                    ? "bg-[#EAF6D2] border-[#6BA22D] text-[#2F520E]"
                    : "bg-[#FFEAE0] border-[#D4542E] text-[#9A2E11]"
              }`}
            >
              {displayedBlank}
            </span>
            {parts.slice(1).join("___")}
          </p>

          {playMode === "choice" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {current.shuffledOptions.map((opt) => {
                const isChosen =
                  selectedOption?.trim().toLowerCase() === opt.trim().toLowerCase();
                const isRightOpt =
                  opt.trim().toLowerCase() === current.answer.trim().toLowerCase();

                let style =
                  "bg-white border-[#D6C19B] text-[#352414] shadow-[0_4px_0_#C4AC82] hover:border-[#D97A3A]";
                if (isSubmitted) {
                  if (isRightOpt) {
                    style =
                      "bg-[#EAF6D2] border-[#76AC36] text-[#284D11] shadow-[0_3px_0_#588524]";
                  } else if (isChosen && !isRightOpt) {
                    style =
                      "bg-[#FFEAE0] border-[#D95B34] text-[#9A2E11] shadow-[0_3px_0_#B44522]";
                  } else {
                    style =
                      "bg-[#F6F0E4] border-[#E3D6BE] text-[#9B8A72] opacity-65";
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
                    className={`game-btn-3d game-text-safe min-h-[52px] px-4 py-2.5 rounded-2xl border-2 font-extrabold flex items-center justify-between gap-2 cursor-pointer ${style}`}
                  >
                    <span className="game-text-safe text-left">{opt}</span>
                    {isSubmitted && isRightOpt && (
                      <CheckCircle2 className="w-5 h-5 text-[#4B7F18] shrink-0" />
                    )}
                    {isSubmitted && isChosen && !isRightOpt && (
                      <XCircle className="w-5 h-5 text-[#C2410C] shrink-0" />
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
                className="flex-1 min-h-[48px] px-4 py-3 rounded-2xl bg-white border-2 border-[#D4BF99] focus:border-[#76AC36] focus:outline-none text-base font-bold text-[#342213]"
              />
              {!isSubmitted && (
                <button
                  type="submit"
                  className="game-btn-3d px-6 py-3 rounded-2xl bg-[#FF823F] border-2 border-[#C85316] text-white text-sm font-extrabold shadow-[0_4px_0_#A9420E] shrink-0 cursor-pointer"
                >
                  Kontrol Et
                </button>
              )}
            </form>
          )}

          {isSubmitted && (
            <div className="space-y-3">
              <div
                className={`rounded-2xl p-3.5 border-2 flex items-start gap-2.5 ${
                  isCorrect
                    ? "bg-[#EAF6D2] border-[#76AC36] text-[#284D11]"
                    : "bg-[#FFEAE0] border-[#D95B34] text-[#8E2A10]"
                }`}
              >
                {isCorrect ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5 text-sm">
                  <div className="font-extrabold">
                    {isCorrect
                      ? "Harika! Doğru cevap"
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
                className="game-btn-3d w-full py-3 rounded-2xl bg-[#76AC36] border-2 border-[#4B751B] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer shadow-[0_4px_0_#3F6415]"
              >
                {currentIndex + 1 >= total ? "Sonucu Gör" : "Sonraki Soru"}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
