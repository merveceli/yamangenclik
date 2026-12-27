"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Compass,
  HelpCircle,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from "lucide-react";
import AddToNotebookButton from "@/components/AddToNotebookButton";
import { useArcadeGameOnResult } from "@/components/games/ArcadeGameContext";
import { createGameAudio } from "@/games/audio";
import { GAME_MASCOT_ASSETS, type Difficulty, type GameResult, type Word } from "@/games/types";
import { calcReward } from "@/games/utils";
import {
  AUTO_NEXT_DELAY_MS,
  POINTS_PER_CORRECT,
  ROUND_SIZE,
  buildHintPattern,
  buildRoundWords,
  checkShortAnswer,
  getInitialSeed,
  getQuestionPresentation,
} from "./logic";
import "./KisaCevapGame.css";

export interface KisaCevapGameProps {
  words: Word[];
  difficulty?: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

type AnswerStatus = "idle" | "empty" | "correct" | "wrong";

export default function KisaCevapGame({
  words,
  difficulty = "easy",
  onBack,
  onOtherGame,
}: KisaCevapGameProps) {
  const onGameResult = useArcadeGameOnResult();
  const audio = useMemo(() => createGameAudio(), []);

  const [seed, setSeed] = useState<number>(() => getInitialSeed(words, difficulty));
  const [roundPool, setRoundPool] = useState<Word[]>(() =>
    buildRoundWords(words, getInitialSeed(words, difficulty), ROUND_SIZE)
  );
  const [isWrongRetryMode, setIsWrongRetryMode] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const [status, setStatus] = useState<AnswerStatus>("idle");
  const [shakeKey, setShakeKey] = useState(0);
  const [score, setScore] = useState(0);
  const [scoreBumpKey, setScoreBumpKey] = useState(0);
  const [showBurstKey, setShowBurstKey] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [muted, setMuted] = useState(false);

  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [wrongWords, setWrongWords] = useState<Word[]>([]);
  const [finishedResult, setFinishedResult] = useState<GameResult | null>(null);

  const [brokenImageKeys, setBrokenImageKeys] = useState<Record<string, true>>({});

  const inputRef = useRef<HTMLInputElement | null>(null);
  const inputCardRef = useRef<HTMLDivElement | null>(null);
  const nextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);

  const totalQuestions = roundPool.length;
  const currentWord = roundPool[currentIndex] ?? null;
  const presentation = useMemo(
    () => (currentWord ? getQuestionPresentation(currentWord) : null),
    [currentWord]
  );
  const hintInfo = useMemo(
    () => (currentWord ? buildHintPattern(currentWord.en) : null),
    [currentWord]
  );

  // Sync mute state + start clock on mount (avoids Date.now() during render)
  useEffect(() => {
    startTimeRef.current = Date.now();
    queueMicrotask(() => {
      setMuted(audio.isMuted());
    });
    return () => {
      if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
    };
  }, [audio]);

  // Autofocus input smoothly when moving to a new question (skip on finished screen)
  useEffect(() => {
    if (finishedResult || status !== "idle") return;
    const focusTimer = setTimeout(() => {
      inputRef.current?.focus({ preventScroll: true });
    }, 80);
    return () => clearTimeout(focusTimer);
  }, [currentIndex, finishedResult, status]);

  const finishRound = useCallback(
    (finalCorrect: number, finalWrong: number, finalScore: number, finalWrongWords: Word[]) => {
      const durationMs =
        startTimeRef.current > 0 ? Math.max(1000, Date.now() - startTimeRef.current) : 1000;
      const result: GameResult = {
        correct: finalCorrect,
        wrong: finalWrong,
        wrongItemIds: finalWrongWords.map((w) => w.id),
        score: finalScore,
        durationMs,
      };
      setFinishedResult(result);
      audio.sfx("finish");
      if (!reportedRef.current) {
        reportedRef.current = true;
        onGameResult?.(result);
      }
    },
    [audio, onGameResult]
  );

  const advanceToNext = useCallback(
    (finalCorrect: number, finalWrong: number, finalScore: number, finalWrongWords: Word[]) => {
      if (nextTimerRef.current) {
        clearTimeout(nextTimerRef.current);
        nextTimerRef.current = null;
      }
      const nextIndex = currentIndex + 1;
      if (nextIndex >= totalQuestions) {
        finishRound(finalCorrect, finalWrong, finalScore, finalWrongWords);
      } else {
        setCurrentIndex(nextIndex);
        setInputValue("");
        setStatus("idle");
        setShowHint(false);
      }
    },
    [currentIndex, totalQuestions, finishRound]
  );

  const handleContinueAfterWrong = useCallback(() => {
    if (status !== "wrong") return;
    audio.sfx("click");
    advanceToNext(correctCount, wrongCount, score, wrongWords);
  }, [status, audio, advanceToNext, correctCount, wrongCount, score, wrongWords]);

  // Allow Enter key to advance when wrong feedback is visible
  useEffect(() => {
    if (status !== "wrong" || finishedResult) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleContinueAfterWrong();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [status, finishedResult, handleContinueAfterWrong]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audio.setMuted(next);
  };

  const handleToggleHint = () => {
    audio.sfx("click");
    setShowHint((prev) => !prev);
  };

  const handleListenAnswer = () => {
    if (!currentWord) return;
    audio.speak(currentWord.en);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!currentWord || finishedResult) return;

    if (status === "wrong") {
      handleContinueAfterWrong();
      return;
    }
    if (status === "correct") return;

    const trimmed = inputValue.trim();
    if (!trimmed) {
      setStatus("empty");
      setShakeKey((k) => k + 1);
      inputRef.current?.focus();
      return;
    }

    const isCorrect = checkShortAnswer(trimmed, currentWord);
    if (isCorrect) {
      const nextScore = score + POINTS_PER_CORRECT;
      const nextCorrect = correctCount + 1;
      setStatus("correct");
      setScore(nextScore);
      setCorrectCount(nextCorrect);
      setScoreBumpKey((k) => k + 1);
      setShowBurstKey((k) => k + 1);
      audio.sfx("correct");

      if (nextTimerRef.current) clearTimeout(nextTimerRef.current);
      nextTimerRef.current = setTimeout(() => {
        advanceToNext(nextCorrect, wrongCount, nextScore, wrongWords);
      }, AUTO_NEXT_DELAY_MS);
    } else {
      const nextWrong = wrongCount + 1;
      const alreadyAdded = wrongWords.some((w) => w.id === currentWord.id);
      const nextWrongWords = alreadyAdded ? wrongWords : [...wrongWords, currentWord];
      setStatus("wrong");
      setShakeKey((k) => k + 1);
      setWrongCount(nextWrong);
      setWrongWords(nextWrongWords);
      audio.sfx("wrong");
      // Blur on mobile so the correct answer note & "Devam Et" button are clearly visible
      if (typeof window !== "undefined" && window.innerWidth <= 768) {
        inputRef.current?.blur();
      }
    }
  };

  const startRoundWithWords = (nextWords: Word[], nextSeed: number, retryMode: boolean) => {
    if (nextTimerRef.current) {
      clearTimeout(nextTimerRef.current);
      nextTimerRef.current = null;
    }
    audio.sfx("click");
    setSeed(nextSeed);
    setRoundPool(nextWords);
    setIsWrongRetryMode(retryMode);
    setCurrentIndex(0);
    setInputValue("");
    setStatus("idle");
    setScore(0);
    setShowHint(false);
    setCorrectCount(0);
    setWrongCount(0);
    setWrongWords([]);
    setFinishedResult(null);
    startTimeRef.current = Date.now();
    reportedRef.current = false;
  };

  const handlePlayNewRound = () => {
    const nextSeed = seed + 97531 + Math.floor(Math.random() * 5000);
    const nextPool = buildRoundWords(words, nextSeed, ROUND_SIZE);
    startRoundWithWords(nextPool, nextSeed, false);
  };

  const handleReplayWrong = () => {
    if (wrongWords.length === 0) return;
    const nextSeed = seed + 4123 + Math.floor(Math.random() * 1000);
    const retryPool = buildRoundWords(wrongWords, nextSeed, ROUND_SIZE);
    startRoundWithWords(retryPool, nextSeed, true);
  };

  const handleInputFocus = () => {
    setTimeout(() => {
      inputCardRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }, 180);
  };

  const progressPct =
    totalQuestions > 0
      ? Math.round(
          ((finishedResult ? totalQuestions : currentIndex + (status === "correct" ? 1 : 0)) /
            totalQuestions) *
            100
        )
      : 0;

  const reward = finishedResult ? calcReward(finishedResult) : null;
  const activeImageKey =
    currentWord && presentation?.imageUrl ? `${currentWord.id}:${presentation.imageUrl}` : "";
  const shouldShowImage = Boolean(
    presentation?.imageUrl && activeImageKey && !brokenImageKeys[activeImageKey]
  );

  return (
    <div className="sa-root">
      {/* Decorative Pastel Sky & Rolling Hills */}
      <div className="sa-backdrop" aria-hidden="true">
        <div className="sa-sun" />
        <div className="sa-cloud sa-cloud--1" />
        <div className="sa-cloud sa-cloud--2" />
        <div className="sa-cloud sa-cloud--3" />
        <div className="sa-hill sa-hill--back" />
        <div className="sa-hill sa-hill--left" />
        <div className="sa-hill sa-hill--right" />
      </div>

      {/* Top HUD Bar */}
      <header className="sa-topbar">
        <div className="sa-topbar-inner">
          <div className="sa-topbar-left">
            <button
              type="button"
              onClick={onBack}
              aria-label="Oyunlara dön"
              className="sa-icon-btn sa-icon-btn--square"
            >
              <ArrowLeft size={20} />
            </button>
            <div className="sa-badge sa-badge--progress" aria-live="polite">
              {totalQuestions > 0
                ? `Soru ${Math.min(currentIndex + 1, totalQuestions)} / ${totalQuestions}`
                : "Soru 0 / 0"}
            </div>
          </div>

          <div className="sa-topbar-right">
            <div
              key={scoreBumpKey}
              className={`sa-badge sa-badge--score ${scoreBumpKey > 0 ? "sa-badge--score-bump" : ""}`}
              aria-label={`Skor: ${score}`}
            >
              <span className="sa-score-label">Skor</span>
              <span>{score}</span>
            </div>

            {!finishedResult && currentWord && (
              <button
                type="button"
                onClick={handleToggleHint}
                aria-label="Yardım ve ipucu"
                aria-pressed={showHint}
                className={`sa-icon-btn sa-icon-btn--hint ${showHint ? "sa-icon-btn--hint-active" : ""}`}
              >
                <HelpCircle size={18} />
                <span className="sa-hint-text">İpucu</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? "Sesi aç" : "Sesi kapat"}
              className={`sa-icon-btn sa-icon-btn--square ${muted ? "sa-icon-btn--muted" : "sa-icon-btn--sound-on"}`}
            >
              {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
            </button>
          </div>
        </div>

        <div className="sa-progress-wrap" aria-hidden="true">
          <div className="sa-progress-track">
            <div className="sa-progress-fill" style={{ width: `${progressPct}%` }} />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="sa-main">
        {totalQuestions === 0 && (
          <div className="sa-empty-card">
            <span className="sa-visual-emoji" aria-hidden="true">
              📚
            </span>
            <h2 className="sa-result-title">Kelime Bulunamadı</h2>
            <p className="sa-result-sub">
              Bu ünitede oynanacak kelime henüz yok. Farklı bir ünite veya oyun seçebilirsin.
            </p>
            <button type="button" onClick={onOtherGame} className="sa-btn-primary">
              Farklı Oyun Seç
            </button>
          </div>
        )}

        {totalQuestions > 0 && !finishedResult && currentWord && presentation && (
          <>
            {/* Center Clean White Question Card */}
            <section
              className={`sa-question-card ${status === "correct" ? "sa-question-card--correct" : ""}`}
              aria-label="Soru kartı"
            >
              {showBurstKey > 0 && status === "correct" && (
                <div key={showBurstKey} className="sa-score-burst" aria-hidden="true">
                  +{POINTS_PER_CORRECT}
                </div>
              )}

              <span className="sa-category-label">
                {isWrongRetryMode ? "Tekrar · " : ""}
                {presentation.categoryLabel}
              </span>

              <div
                className="sa-visual-box"
                style={{
                  background: presentation.theme.bg,
                  borderColor: presentation.theme.border,
                }}
              >
                {shouldShowImage && presentation.imageUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={presentation.imageUrl}
                    alt={presentation.promptTr}
                    className="sa-visual-img"
                    referrerPolicy="no-referrer"
                    onError={() => {
                      setBrokenImageKeys((prev) => ({
                        ...prev,
                        [activeImageKey]: true,
                      }));
                    }}
                  />
                ) : (
                  <span className="sa-visual-emoji" role="img" aria-label={presentation.categoryLabel}>
                    {presentation.emoji}
                  </span>
                )}
              </div>

              <div className="sa-prompt-block">
                <h1 className="sa-prompt-word">{presentation.promptTr}</h1>
                <p className="sa-prompt-instruction">İngilizcesini yaz</p>
                {presentation.contextSentence && (
                  <p className="sa-context-line">{presentation.contextSentence}</p>
                )}
              </div>

              {showHint && hintInfo && (
                <div className="sa-hint-box" role="status" aria-live="polite">
                  <div className="sa-hint-pattern">{hintInfo.pattern}</div>
                  <div className="sa-hint-meta">
                    İlk harf: {hintInfo.firstLetter} · {hintInfo.letterCount} harf
                    {hintInfo.wordCount > 1 ? ` · ${hintInfo.wordCount} kelime` : ""}
                  </div>
                </div>
              )}
            </section>

            {/* Separate White Input Card */}
            <section ref={inputCardRef} className="sa-input-card" aria-label="Cevap alanı">
              <form className="sa-form" onSubmit={handleSubmit}>
                <input
                  key={status === "wrong" || status === "empty" ? `shake-${shakeKey}` : `input-${currentIndex}`}
                  ref={inputRef}
                  type="text"
                  value={inputValue}
                  onChange={(e) => {
                    setInputValue(e.target.value);
                    if (status === "empty") setStatus("idle");
                  }}
                  onFocus={handleInputFocus}
                  placeholder="Cevabını yaz..."
                  aria-label="İngilizce cevabını yaz"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  enterKeyHint={status === "wrong" ? "next" : "done"}
                  readOnly={status === "correct" || status === "wrong"}
                  className={`sa-input ${
                    status === "correct"
                      ? "sa-input--correct"
                      : status === "wrong" || status === "empty"
                        ? "sa-input--wrong"
                        : ""
                  }`}
                />

                {status === "idle" || status === "empty" ? (
                  <>
                    <p className="sa-input-hint">
                      {status === "empty"
                        ? "Önce bir cevap yazmalısın!"
                        : "Kontrol etmek için Enter'a bas"}
                    </p>
                    <button type="submit" className="sa-btn-primary">
                      <Check size={20} strokeWidth={3} />
                      Kontrol Et
                    </button>
                  </>
                ) : null}

                {status === "correct" && (
                  <div className="sa-feedback sa-feedback--correct" role="status" aria-live="polite">
                    <div className="sa-feedback-text">
                      <span className="sa-feedback-title">Harika! Doğru cevap (+10)</span>
                      <span className="sa-feedback-answer">{currentWord.en}</span>
                    </div>
                    <button
                      type="button"
                      onClick={handleListenAnswer}
                      aria-label="Kelimeyi dinle"
                      className="sa-listen-btn"
                    >
                      <Volume2 size={20} />
                    </button>
                  </div>
                )}

                {status === "wrong" && (
                  <>
                    <div className="sa-feedback sa-feedback--wrong" role="alert" aria-live="assertive">
                      <div className="sa-feedback-text">
                        <span className="sa-feedback-title">Doğru cevap:</span>
                        <span className="sa-feedback-answer">{currentWord.en}</span>
                      </div>
                      <button
                        type="button"
                        onClick={handleListenAnswer}
                        aria-label="Doğru cevabı dinle"
                        className="sa-listen-btn"
                      >
                        <Volume2 size={20} />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={handleContinueAfterWrong}
                      className="sa-btn-primary sa-btn-continue"
                    >
                      Devam Et
                      <ArrowRight size={20} strokeWidth={2.8} />
                    </button>
                  </>
                )}
              </form>
            </section>
          </>
        )}

        {/* Result Screen */}
        {finishedResult && reward && (
          <section className="sa-result-card" role="dialog" aria-modal="false" aria-labelledby="sa-result-heading">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={reward.stars >= 2 ? GAME_MASCOT_ASSETS.celebratingSrc : GAME_MASCOT_ASSETS.happySrc}
              alt="Maskot baykuş"
              referrerPolicy="no-referrer"
              className="sa-result-mascot"
            />
            <div>
              <h2 id="sa-result-heading" className="sa-result-title">
                {wrongWords.length === 0 ? "Muhteşem! Hatasız Tur!" : "Tebrikler! Tur Tamamlandı"}
              </h2>
              <p className="sa-result-sub">
                {isWrongRetryMode
                  ? "Yanlışlarını tekrar ettin. Hazırsan yeni tura geç!"
                  : `${totalQuestions} soruda ${correctCount} doğru yaptın · +${reward.xp} XP`}
              </p>
            </div>

            <div className="sa-stats-grid">
              <div className="sa-stat-tile sa-stat-tile--green">
                <span className="sa-stat-label">Doğru</span>
                <span className="sa-stat-value">{correctCount}</span>
              </div>
              <div className="sa-stat-tile sa-stat-tile--red">
                <span className="sa-stat-label">Yanlış</span>
                <span className="sa-stat-value">{wrongCount}</span>
              </div>
              <div className="sa-stat-tile">
                <span className="sa-stat-label">Skor</span>
                <span className="sa-stat-value">{score}</span>
              </div>
              <div className="sa-stat-tile sa-stat-tile--amber">
                <span className="sa-stat-label">Yıldız</span>
                <span className="sa-stat-value">
                  <Star size={18} fill="#F59E0B" color="#F59E0B" />
                  {reward.stars}
                </span>
              </div>
            </div>

            {wrongWords.length > 0 && (
              <div className="sa-wrong-list">
                <div className="sa-wrong-list-title">
                  Yanlış Yaptığın Kelimeler ({wrongWords.length})
                </div>
                {wrongWords.map((w) => (
                  <div key={w.id} className="sa-wrong-row">
                    <div>
                      <div className="sa-wrong-en">{w.en}</div>
                      <div className="sa-wrong-tr">{w.tr}</div>
                    </div>
                    <AddToNotebookButton
                      word={w.en}
                      meaning={w.tr}
                      unit={w.category}
                      variant="light"
                      compact
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="sa-result-actions">
              <button
                type="button"
                onClick={handlePlayNewRound}
                className="sa-btn-primary sa-btn-success"
              >
                <RotateCcw size={18} />
                Yeni Tur Oyna
              </button>
              <button
                type="button"
                onClick={handleReplayWrong}
                disabled={wrongWords.length === 0}
                className="sa-btn-primary sa-btn-continue"
              >
                Yanlışlarımla Tekrar Oyna
                {wrongWords.length > 0 ? ` (${wrongWords.length})` : ""}
              </button>
              <button
                type="button"
                onClick={onOtherGame}
                className="sa-btn-secondary"
              >
                <Compass size={18} />
                Farklı Oyun Seç
              </button>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
