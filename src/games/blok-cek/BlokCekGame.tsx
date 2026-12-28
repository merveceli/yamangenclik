"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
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
  MAX_WOBBLE,
  POINTS_PER_CORRECT,
  ROUND_SIZE,
  buildBlokCekClues,
  getInitialSeed,
  type BlockOption,
  type PullBlockClue,
} from "./logic";
import "./BlokCekGame.css";

export interface BlokCekGameProps {
  words: Word[];
  difficulty?: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

const TOWER_ROWS = [0, 1, 2, 3, 4, 5, 6, 7];

export default function BlokCekGame({
  words,
  difficulty = "medium",
  onBack,
  onOtherGame,
}: BlokCekGameProps) {
  const onGameResult = useArcadeGameOnResult();
  const audio = useMemo(() => createGameAudio(), []);

  const [seed, setSeed] = useState<number>(() => getInitialSeed(words, difficulty));
  const [clues, setClues] = useState<PullBlockClue[]>(() =>
    buildBlokCekClues(words, getInitialSeed(words, difficulty), ROUND_SIZE, false)
  );
  const [isRetryMode, setIsRetryMode] = useState(false);

  const [clueIndex, setClueIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [scoreBumpKey, setScoreBumpKey] = useState(0);
  const [burstKey, setBurstKey] = useState(0);
  const [wobbleCount, setWobbleCount] = useState(0);
  const [wobbleAnimKey, setWobbleAnimKey] = useState(0);
  const [stackedCount, setStackedCount] = useState(0);

  const [solvedOptionId, setSolvedOptionId] = useState<string | null>(null);
  const [failedOptionIds, setFailedOptionIds] = useState<Record<string, true>>({});
  const [lastWrongLabel, setLastWrongLabel] = useState<string | null>(null);
  const [towerCollapsed, setTowerCollapsed] = useState(false);

  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [wrongWords, setWrongWords] = useState<Word[]>([]);

  const [muted, setMuted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [finishedResult, setFinishedResult] = useState<GameResult | null>(null);
  const [endReason, setEndReason] = useState<"completed" | "collapsed" | null>(null);

  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);
  const collapseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerLockRef = useRef(false);

  const totalClues = clues.length;
  const activeClue = clues[clueIndex] ?? null;

  const optionByRow = useMemo(() => {
    const map = new Map<number, BlockOption>();
    if (!activeClue) return map;
    for (const opt of activeClue.options) {
      map.set(opt.rowIndex, opt);
    }
    return map;
  }, [activeClue]);

  useEffect(() => {
    startTimeRef.current = Date.now();
    queueMicrotask(() => {
      setMuted(audio.isMuted());
    });
    return () => {
      if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
    };
  }, [audio]);

  const finishGame = useCallback(
    (
      reason: "completed" | "collapsed",
      finalCorrect: number,
      finalWrong: number,
      finalScore: number,
      finalWrongWords: Word[]
    ) => {
      const durationMs =
        startTimeRef.current > 0 ? Math.max(1000, Date.now() - startTimeRef.current) : 1000;
      const result: GameResult = {
        correct: finalCorrect,
        wrong: finalWrong,
        wrongItemIds: finalWrongWords.map((w) => w.id),
        score: finalScore,
        durationMs,
      };
      setEndReason(reason);
      setFinishedResult(result);
      audio.sfx("finish");
      if (!reportedRef.current) {
        reportedRef.current = true;
        onGameResult?.(result);
      }
    },
    [audio, onGameResult]
  );

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audio.setMuted(next);
  };

  const handlePullBlock = (opt: BlockOption) => {
    if (!activeClue || solvedOptionId || towerCollapsed || finishedResult) return;
    if (failedOptionIds[opt.id]) return;

    if (opt.isCorrect) {
      const nextScore = score + POINTS_PER_CORRECT;
      const nextCorrect = correctCount + 1;
      setSolvedOptionId(opt.id);
      setLastWrongLabel(null);
      setScore(nextScore);
      setCorrectCount(nextCorrect);
      setStackedCount((prev) => prev + 1);
      setScoreBumpKey((k) => k + 1);
      setBurstKey((k) => k + 1);
      audio.sfx("correct");
    } else {
      const nextWobble = Math.min(MAX_WOBBLE, wobbleCount + 1);
      const nextWrong = wrongCount + 1;
      const alreadyRecorded = wrongWords.some((w) => w.id === activeClue.word.id);
      const nextWrongWords = alreadyRecorded ? wrongWords : [...wrongWords, activeClue.word];

      setFailedOptionIds((prev) => ({ ...prev, [opt.id]: true }));
      setLastWrongLabel(opt.label);
      setWobbleCount(nextWobble);
      setWobbleAnimKey((k) => k + 1);
      setWrongCount(nextWrong);
      setWrongWords(nextWrongWords);
      audio.sfx("wrong");

      if (nextWobble >= MAX_WOBBLE) {
        setTowerCollapsed(true);
        if (collapseTimerRef.current) clearTimeout(collapseTimerRef.current);
        collapseTimerRef.current = setTimeout(() => {
          finishGame("collapsed", correctCount, nextWrong, score, nextWrongWords);
        }, 980);
      }
    }
  };

  const handleNextClue = () => {
    if (!solvedOptionId || towerCollapsed || finishedResult) return;
    audio.sfx("click");
    const nextIndex = clueIndex + 1;
    if (nextIndex >= totalClues) {
      finishGame("completed", correctCount, wrongCount, score, wrongWords);
      return;
    }
    setClueIndex(nextIndex);
    setSolvedOptionId(null);
    setFailedOptionIds({});
    setLastWrongLabel(null);
  };

  const handleListenWord = () => {
    if (!activeClue) return;
    audio.speak(activeClue.correctSpelling);
  };

  const resetRound = (nextClues: PullBlockClue[], nextSeed: number, retryMode: boolean) => {
    if (collapseTimerRef.current) {
      clearTimeout(collapseTimerRef.current);
      collapseTimerRef.current = null;
    }
    audio.sfx("click");
    setSeed(nextSeed);
    setClues(nextClues);
    setIsRetryMode(retryMode);
    setClueIndex(0);
    setScore(0);
    setWobbleCount(0);
    setWobbleAnimKey(0);
    setStackedCount(0);
    setSolvedOptionId(null);
    setFailedOptionIds({});
    setLastWrongLabel(null);
    setTowerCollapsed(false);
    setCorrectCount(0);
    setWrongCount(0);
    setWrongWords([]);
    setFinishedResult(null);
    setEndReason(null);
    startTimeRef.current = Date.now();
    reportedRef.current = false;
  };

  const handleNewRound = () => {
    const nextSeed = seed + 73129 + Math.floor(Math.random() * 5000);
    resetRound(buildBlokCekClues(words, nextSeed, ROUND_SIZE, false), nextSeed, false);
  };

  const handleReplayWrong = () => {
    if (wrongWords.length === 0) return;
    const nextSeed = seed + 3917 + Math.floor(Math.random() * 1000);
    resetRound(buildBlokCekClues(wrongWords, nextSeed, ROUND_SIZE, true), nextSeed, true);
  };

  const reward = finishedResult ? calcReward(finishedResult) : null;
  const displayedBonusBricks = Math.min(stackedCount, 6);

  return (
    <div className="bc-root">
      <div className="bc-studio-glow" aria-hidden="true" />

      {/* Top HUD Bar */}
      <header className="bc-topbar">
        <div className="bc-topbar-inner">
          <div className="bc-hud-left">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onBack();
              }}
              aria-label="Oyunlara dön"
              className="bc-hud-btn bc-hud-btn--square"
            >
              <ArrowLeft size={19} />
            </button>

            <div
              key={scoreBumpKey}
              className={`bc-stat-pill bc-stat-pill--score ${scoreBumpKey > 0 ? "bc-stat-pill--bump" : ""}`}
              aria-label={`Skor: ${score}`}
            >
              <span className="bc-pill-label">SKOR</span>
              <span className="bc-pill-value">{score}</span>
            </div>

            <div className="bc-stat-pill" aria-live="polite">
              <span className="bc-pill-label">{isRetryMode ? "TEKRAR" : "İPUCU"}</span>
              <span className="bc-pill-value">
                {totalClues > 0 ? `${Math.min(clueIndex + 1, totalClues)}/${totalClues}` : "0/0"}
              </span>
            </div>
          </div>

          <div className="bc-hud-right">
            <div
              className="bc-wobble-pill"
              aria-label={`Denge hatası: ${wobbleCount} / ${MAX_WOBBLE}`}
            >
              <span className="bc-pill-label">DENGE</span>
              <div className="bc-wobble-boxes" aria-hidden="true">
                {Array.from({ length: MAX_WOBBLE }).map((_, idx) => (
                  <span
                    key={idx}
                    className={`bc-wobble-box ${idx < wobbleCount ? "bc-wobble-box--filled" : ""}`}
                  />
                ))}
              </div>
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                audio.sfx("click");
                setShowHelp(true);
              }}
              aria-label="Yardım"
              className="bc-hud-btn"
            >
              <HelpCircle size={17} />
              <span className="bc-hud-btn-label">Yardım</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleToggleMute();
              }}
              aria-label={muted ? "Sesi aç" : "Sesi kapat"}
              className={`bc-hud-btn bc-hud-btn--square ${muted ? "bc-hud-btn--muted" : ""}`}
            >
              {muted ? <VolumeX size={19} /> : <Volume2 size={19} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Play Stage */}
      <main className="bc-main">
        {/* Top Cream Clue Card */}
        {activeClue && (
          <section className="bc-clue-card" aria-label="İpucu kartı">
            {burstKey > 0 && solvedOptionId && (
              <div key={burstKey} className="bc-score-burst" aria-hidden="true">
                +{POINTS_PER_CORRECT}
              </div>
            )}
            <div className="bc-clue-kicker">Doğru yazılışı taşıyan bloğu çek</div>
            <h1 className="bc-clue-text">{activeClue.clueText}</h1>
          </section>
        )}

        {/* 3D CSS Wooden Jenga Tower */}
        <div className="bc-tower-stage">
          <div
            key={towerCollapsed ? "collapsed" : wobbleAnimKey > 0 ? `wobble-${wobbleAnimKey}` : "steady"}
            className={`bc-tower-wrap ${
              towerCollapsed
                ? "bc-tower-wrap--collapsed"
                : wobbleAnimKey > 0
                  ? "bc-tower-wrap--wobble"
                  : ""
            }`}
          >
            {/* Pulled correct blocks stack at the top of the tower */}
            {displayedBonusBricks > 0 && (
              <div className="bc-bonus-stack" aria-hidden="true">
                {Array.from({ length: displayedBonusBricks }).map((_, idx) => (
                  <div key={idx} className="bc-bonus-brick" />
                ))}
              </div>
            )}

            <div className="bc-tower-rows">
              {TOWER_ROWS.map((rowIdx) => {
                const option = optionByRow.get(rowIdx);
                if (option) {
                  const isSolvedThis = solvedOptionId === option.id;
                  const isFailedThis = Boolean(failedOptionIds[option.id]);
                  const isDimmed = Boolean(solvedOptionId && !isSolvedThis);

                  return (
                    <button
                      key={`${activeClue?.id ?? "c"}-${option.id}`}
                      type="button"
                      disabled={Boolean(solvedOptionId) || isFailedThis || towerCollapsed}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        pointerLockRef.current = true;
                        handlePullBlock(option);
                      }}
                      onClick={() => {
                        if (pointerLockRef.current) {
                          pointerLockRef.current = false;
                          return;
                        }
                        handlePullBlock(option);
                      }}
                      aria-label={`${option.label} bloğunu çek`}
                      className={`bc-option-block ${
                        isSolvedThis
                          ? "bc-option-block--correct"
                          : isFailedThis
                            ? "bc-option-block--wrong"
                            : isDimmed
                              ? "bc-option-block--dim"
                              : ""
                      }`}
                    >
                      {option.label}
                    </button>
                  );
                }

                return (
                  <div
                    key={`row-${rowIdx}`}
                    className={`bc-passive-row ${rowIdx % 2 === 1 ? "bc-passive-row--alt" : ""}`}
                    aria-hidden="true"
                  >
                    <span className="bc-wood-piece" />
                    <span className="bc-wood-piece" />
                    <span className="bc-wood-piece" />
                  </div>
                );
              })}
            </div>

            <div className="bc-wooden-base" aria-hidden="true" />
          </div>
        </div>

        {/* Bottom Feedback & Next Button */}
        <section className="bc-feedback-area" aria-live="polite">
          {solvedOptionId && activeClue ? (
            <div className="bc-feedback-card bc-feedback-card--correct">
              <div className="bc-feedback-text">
                Harika! &lsquo;{activeClue.correctSpelling}&rsquo; doğru yazılış. Blok tepeye eklendi.
              </div>
              <div className="bc-feedback-actions">
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleListenWord();
                  }}
                  aria-label="Kelimeyi dinle"
                  className="bc-btn-listen"
                >
                  <Volume2 size={18} />
                </button>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    handleNextClue();
                  }}
                  className="bc-btn-next"
                >
                  Sonraki
                  <ArrowRight size={17} />
                </button>
              </div>
            </div>
          ) : towerCollapsed ? (
            <div className="bc-feedback-card bc-feedback-card--wrong">
              <div className="bc-feedback-text">
                Kule dengesini kaybetti ve devrildi! Sonuçlar hazırlanıyor...
              </div>
            </div>
          ) : lastWrongLabel ? (
            <div className="bc-feedback-card bc-feedback-card--wrong">
              <div className="bc-feedback-text">
                &lsquo;{lastWrongLabel}&rsquo; yanlış yazılış! Kule sallandı, tekrar dene. ({MAX_WOBBLE - wobbleCount} denge hakkın kaldı)
              </div>
            </div>
          ) : (
            <div className="bc-feedback-card bc-feedback-card--idle">
              Parlayan 3 bloktan doğru yazılışa sahip olanına dokunarak çek.
            </div>
          )}
        </section>
      </main>

      {/* Help Modal */}
      {showHelp && (
        <div
          className="bc-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bc-help-title"
          onClick={() => setShowHelp(false)}
        >
          <div className="bc-modal" onClick={(e) => e.stopPropagation()}>
            <h2 id="bc-help-title" className="bc-modal-title">
              Nasıl Oynanır?
            </h2>
            <ol className="bc-steps-list">
              <li className="bc-step-item">
                <span className="bc-step-num">1</span>
                <span>Üstteki krem kartta verilen Türkçe anlam veya ipucunu oku.</span>
              </li>
              <li className="bc-step-item">
                <span className="bc-step-num">2</span>
                <span>Kulede parlayan 3 blok aynı kelimenin farklı yazılışlarını taşır. Sadece 1 tanesi doğrudur!</span>
              </li>
              <li className="bc-step-item">
                <span className="bc-step-num">3</span>
                <span>Doğru blok kulenin en üstüne eklenir (+10 puan). 3 yanlış çekişte denge dolar ve kule devrilir.</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="bc-action-btn bc-action-btn--green"
            >
              Anladım
            </button>
          </div>
        </div>
      )}

      {/* Result Screen */}
      {finishedResult && reward && (
        <div
          className="bc-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="bc-result-title"
        >
          <div className="bc-modal">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={
                endReason === "completed" && reward.stars >= 2
                  ? GAME_MASCOT_ASSETS.celebratingSrc
                  : endReason === "collapsed"
                    ? GAME_MASCOT_ASSETS.thinkingSrc
                    : GAME_MASCOT_ASSETS.happySrc
              }
              alt="Maskot baykuş"
              referrerPolicy="no-referrer"
              className="bc-modal-mascot"
            />
            <div>
              <h2 id="bc-result-title" className="bc-modal-title">
                {endReason === "collapsed"
                  ? "Kule Devrildi!"
                  : wrongWords.length === 0
                    ? "Muhteşem! Kusursuz Denge!"
                    : "Tebrikler! 12 İpucu Tamamlandı"}
              </h2>
              <p className="bc-modal-sub">
                {endReason === "collapsed"
                  ? `${correctCount} bloğu tepeye ekledin · Tekrar deneyip kuleyi ayakta tut!`
                  : `${totalClues} ipucunda ${correctCount} doğru blok çektin · +${reward.xp} XP`}
              </p>
            </div>

            <div className="bc-stats-grid">
              <div className="bc-stat-tile bc-stat-tile--green">
                <span className="bc-tile-label">Doğru</span>
                <span className="bc-tile-value">{correctCount}</span>
              </div>
              <div className="bc-stat-tile bc-stat-tile--red">
                <span className="bc-tile-label">Yanlış</span>
                <span className="bc-tile-value">{wrongCount}</span>
              </div>
              <div className="bc-stat-tile">
                <span className="bc-tile-label">Skor</span>
                <span className="bc-tile-value">{score}</span>
              </div>
              <div className="bc-stat-tile bc-stat-tile--amber">
                <span className="bc-tile-label">Yıldız</span>
                <span className="bc-tile-value">
                  <Star size={17} fill="#F59E0B" color="#F59E0B" />
                  {reward.stars}
                </span>
              </div>
            </div>

            {wrongWords.length > 0 && (
              <div className="bc-wrong-list">
                <div className="bc-wrong-title">
                  Zorlandığın Kelimeler ({wrongWords.length})
                </div>
                {wrongWords.map((w) => (
                  <div key={w.id} className="bc-wrong-row">
                    <div>
                      <div className="bc-wrong-en">{w.en}</div>
                      <div className="bc-wrong-tr">{w.tr}</div>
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

            <div className="bc-result-actions">
              <button
                type="button"
                onClick={handleNewRound}
                className="bc-action-btn bc-action-btn--green"
              >
                <RotateCcw size={17} />
                Yeni Tur Oyna
              </button>
              <button
                type="button"
                onClick={handleReplayWrong}
                disabled={wrongWords.length === 0}
                className="bc-action-btn bc-action-btn--orange"
              >
                Yanlışlarımla Tekrar Oyna
                {wrongWords.length > 0 ? ` (${wrongWords.length})` : ""}
              </button>
              <button
                type="button"
                onClick={onOtherGame}
                className="bc-action-btn bc-action-btn--cream"
              >
                <Compass size={17} />
                Farklı Oyun Seç
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
