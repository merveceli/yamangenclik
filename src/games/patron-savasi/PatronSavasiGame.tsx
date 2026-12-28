"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Heart,
  HelpCircle,
  RotateCcw,
  Swords,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useArcadeGameOnResult } from "@/components/games/ArcadeGameContext";
import type { GrammarBlankQuestion } from "@/data/grammarQuestions";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, GameResult, Word } from "@/games/types";
import {
  BossBlastSvg,
  GoblinBossSvg,
  KnightSvg,
  SlashWaveSvg,
  type BossPose,
  type KnightPose,
} from "./BattleArt";
import {
  BOSS_MAX_HP,
  HEART_BONUS,
  PLAYER_MAX_HP,
  POINTS_PER_HIT,
  buildBattleDeck,
  buildRetryBattleDeck,
  getBattleSeed,
  getBossPhase,
  type BattleQuestion,
} from "./logic";
import {
  playBattleUiSfx,
  playBossAttackSfx,
  playBossHitSfx,
  playDefeatSfx,
  playShieldDamageSfx,
  playSwordSlashSfx,
  playVictorySfx,
} from "./sfx";
import "./PatronSavasiGame.css";

export interface PatronSavasiGameProps {
  words: Word[];
  distractors?: Word[];
  grammarQuestions?: GrammarBlankQuestion[];
  unitSlug?: string | null;
  difficulty?: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

type BattlePhase =
  | "idle"
  | "knight_attack"
  | "boss_attack"
  | "feedback"
  | "victory_seq"
  | "defeat_seq"
  | "finished";

const ARENA_MOTES = [
  { left: "10%", dur: "4.8s", del: "0s", kind: "purple" },
  { left: "24%", dur: "5.4s", del: "1.1s", kind: "purple" },
  { left: "40%", dur: "4.2s", del: "0.4s", kind: "purple" },
  { left: "58%", dur: "5.1s", del: "1.7s", kind: "crimson" },
  { left: "72%", dur: "4.5s", del: "0.8s", kind: "crimson" },
  { left: "86%", dur: "5.6s", del: "0.2s", kind: "crimson" },
  { left: "50%", dur: "4.9s", del: "2.1s", kind: "gold" },
  { left: "34%", dur: "4.4s", del: "1.3s", kind: "gold" },
] as const;

function renderPrompt(prompt: string) {
  if (!prompt.includes("___")) {
    return prompt;
  }
  const parts = prompt.split("___");
  return (
    <>
      {parts.map((part, idx) => (
        <span key={idx}>
          {part}
          {idx < parts.length - 1 && <span className="ps-blank-slot">___</span>}
        </span>
      ))}
    </>
  );
}

export default function PatronSavasiGame({
  words,
  distractors = [],
  grammarQuestions,
  unitSlug = null,
  difficulty = "medium",
  onBack,
  onOtherGame,
}: PatronSavasiGameProps) {
  const onGameResult = useArcadeGameOnResult();
  const audio = useMemo(() => createGameAudio(), []);

  const initialSeed = useMemo(
    () => getBattleSeed(words, difficulty, unitSlug),
    [words, difficulty, unitSlug]
  );

  const [seed, setSeed] = useState<number>(initialSeed);
  const [deck, setDeck] = useState<BattleQuestion[]>(() =>
    buildBattleDeck({
      words,
      distractors,
      grammarQuestions,
      unitSlug,
      difficulty,
      seed: initialSeed,
    })
  );
  const [isRetryMode, setIsRetryMode] = useState(false);

  const [qIndex, setQIndex] = useState(0);
  const [bossMaxHp, setBossMaxHp] = useState(BOSS_MAX_HP);
  const [bossHp, setBossHp] = useState(BOSS_MAX_HP);
  const [playerHp, setPlayerHp] = useState(PLAYER_MAX_HP);
  const [lastLostHeartIdx, setLastLostHeartIdx] = useState<number | null>(null);

  const [score, setScore] = useState(0);
  const [bonusScore, setBonusScore] = useState(0);
  const [scoreBumpKey, setScoreBumpKey] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [wrongQuestions, setWrongQuestions] = useState<BattleQuestion[]>([]);

  const [phase, setPhase] = useState<BattlePhase>("idle");
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [lastOutcome, setLastOutcome] = useState<"hit" | "hurt" | null>(null);
  const [endReason, setEndReason] = useState<"victory" | "defeat" | null>(null);

  const [knightPose, setKnightPose] = useState<KnightPose>("idle");
  const [bossPose, setBossPose] = useState<BossPose>("idle");
  const [showSlashVfx, setShowSlashVfx] = useState(false);
  const [showBlastVfx, setShowBlastVfx] = useState(false);
  const [hitFlash, setHitFlash] = useState<"boss" | "player" | null>(null);
  const [dmgPop, setDmgPop] = useState<{ target: "boss" | "player"; text: string; key: number } | null>(null);
  const [screenShakeKey, setScreenShakeKey] = useState(0);

  const [muted, setMuted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);

  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);
  const answerLockRef = useRef(false);
  const pointerLockRef = useRef(false);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const activeQuestion = deck[qIndex] ?? null;
  const bossPhase = getBossPhase(bossHp);

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  }, []);

  useEffect(() => {
    startTimeRef.current = Date.now();
    queueMicrotask(() => {
      setMuted(audio.isMuted());
    });
    return () => {
      clearAllTimers();
    };
  }, [audio, clearAllTimers]);

  const finishBattle = useCallback(
    (
      reason: "victory" | "defeat",
      finalCorrect: number,
      finalWrong: number,
      baseScore: number,
      remainingHearts: number,
      finalWrongQs: BattleQuestion[]
    ) => {
      const earnedBonus = reason === "victory" ? Math.max(0, remainingHearts) * HEART_BONUS : 0;
      const totalScore = baseScore + earnedBonus;
      const durationMs =
        startTimeRef.current > 0 ? Math.max(1000, Date.now() - startTimeRef.current) : 1000;

      const result: GameResult = {
        correct: finalCorrect,
        wrong: finalWrong,
        wrongItemIds: finalWrongQs
          .map((q) => q.sourceWord?.id ?? q.id)
          .filter(Boolean),
        score: totalScore,
        durationMs,
      };

      setBonusScore(earnedBonus);
      setScore(totalScore);
      setEndReason(reason);
      setPhase("finished");

      if (!reportedRef.current) {
        reportedRef.current = true;
        onGameResult?.(result);
      }
    },
    [onGameResult]
  );

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audio.setMuted(next);
    if (!next) playBattleUiSfx();
  };

  const handleAnswer = useCallback(
    (optionIndex: number) => {
      if (phase !== "idle" || !activeQuestion || answerLockRef.current || showHelp) return;
      answerLockRef.current = true;

      const isCorrect = optionIndex === activeQuestion.correctIndex;
      setSelectedIndex(optionIndex);
      setLastOutcome(isCorrect ? "hit" : "hurt");

      if (isCorrect) {
        const nextScore = score + POINTS_PER_HIT;
        const nextCorrect = correctCount + 1;
        const nextBossHp = Math.max(0, bossHp - 1);

        setPhase("knight_attack");
        setKnightPose("attack");
        setShowSlashVfx(false);
        playSwordSlashSfx();

        // Impact beat when sword reaches Grammar Goblin
        schedule(() => {
          setShowSlashVfx(true);
          setBossPose("hit");
          setHitFlash("boss");
          setBossHp(nextBossHp);
          setScore(nextScore);
          setCorrectCount(nextCorrect);
          setScoreBumpKey((k) => k + 1);
          setDmgPop({ target: "boss", text: "-1 HP", key: Date.now() });
          playBossHitSfx();
        }, 320);

        schedule(() => {
          setHitFlash(null);
          setShowSlashVfx(false);
        }, 720);

        schedule(() => {
          setKnightPose("idle");
          setDmgPop(null);
          if (nextBossHp <= 0) {
            setBossPose("defeat");
            setKnightPose("victory");
            setPhase("victory_seq");
            playVictorySfx();
            schedule(() => {
              finishBattle("victory", nextCorrect, wrongCount, nextScore, playerHp, wrongQuestions);
            }, 1220);
          } else {
            setBossPose("idle");
            setPhase("feedback");
          }
        }, 840);
      } else {
        const nextWrong = wrongCount + 1;
        const nextPlayerHp = Math.max(0, playerHp - 1);
        const alreadySaved = wrongQuestions.some((q) => q.id === activeQuestion.id);
        const nextWrongQs = alreadySaved ? wrongQuestions : [...wrongQuestions, activeQuestion];

        setPhase("boss_attack");
        setBossPose("attack");
        playBossAttackSfx();

        // Impact beat when boss shockwave strikes knight's shield
        schedule(() => {
          setShowBlastVfx(true);
          setKnightPose("hurt");
          setHitFlash("player");
          setPlayerHp(nextPlayerHp);
          setLastLostHeartIdx(nextPlayerHp);
          setWrongCount(nextWrong);
          setWrongQuestions(nextWrongQs);
          setScreenShakeKey((k) => k + 1);
          setDmgPop({ target: "player", text: "-1 CAN", key: Date.now() });
          playShieldDamageSfx();
        }, 340);

        schedule(() => {
          setHitFlash(null);
          setShowBlastVfx(false);
        }, 760);

        schedule(() => {
          setBossPose("idle");
          setDmgPop(null);
          if (nextPlayerHp <= 0) {
            setKnightPose("defeat");
            setBossPose("victory");
            setPhase("defeat_seq");
            playDefeatSfx();
            schedule(() => {
              finishBattle("defeat", correctCount, nextWrong, score, 0, nextWrongQs);
            }, 1150);
          } else {
            setKnightPose("idle");
            setPhase("feedback");
          }
        }, 900);
      }
    },
    [
      phase,
      activeQuestion,
      showHelp,
      score,
      correctCount,
      bossHp,
      wrongCount,
      playerHp,
      wrongQuestions,
      schedule,
      finishBattle,
    ]
  );

  const handleContinue = useCallback(() => {
    if (phase !== "feedback") return;
    playBattleUiSfx();
    const nextIdx = qIndex + 1;

    // If retry deck finished safely without HP reaching 0, award victory!
    if (nextIdx >= deck.length) {
      if (isRetryMode) {
        setBossHp(0);
        setBossPose("defeat");
        setKnightPose("victory");
        setPhase("victory_seq");
        playVictorySfx();
        schedule(() => {
          finishBattle("victory", correctCount, wrongCount, score, playerHp, wrongQuestions);
        }, 1100);
        return;
      }
      const refill = buildBattleDeck({
        words,
        distractors,
        grammarQuestions,
        unitSlug,
        difficulty,
        seed: seed + nextIdx * 997,
      });
      setDeck((prev) => [...prev, ...refill]);
    }

    setQIndex(nextIdx);
    setSelectedIndex(null);
    setLastOutcome(null);
    setLastLostHeartIdx(null);
    answerLockRef.current = false;
    setPhase("idle");
  }, [
    phase,
    qIndex,
    deck.length,
    isRetryMode,
    correctCount,
    wrongCount,
    score,
    playerHp,
    wrongQuestions,
    schedule,
    finishBattle,
    words,
    distractors,
    grammarQuestions,
    unitSlug,
    difficulty,
    seed,
  ]);

  // Keyboard shortcuts: 1-4 answer select, Enter to continue after feedback
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (showHelp) return;
      if (phase === "idle") {
        if (e.key === "1") { e.preventDefault(); handleAnswer(0); }
        else if (e.key === "2") { e.preventDefault(); handleAnswer(1); }
        else if (e.key === "3") { e.preventDefault(); handleAnswer(2); }
        else if (e.key === "4") { e.preventDefault(); handleAnswer(3); }
      } else if (phase === "feedback" && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        handleContinue();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, showHelp, handleAnswer, handleContinue]);

  const resetBattle = (nextDeck: BattleQuestion[], nextSeed: number, retryMode: boolean, nextBossHp: number) => {
    clearAllTimers();
    playBattleUiSfx();
    setSeed(nextSeed);
    setDeck(nextDeck);
    setIsRetryMode(retryMode);
    setQIndex(0);
    setBossMaxHp(nextBossHp);
    setBossHp(nextBossHp);
    setPlayerHp(PLAYER_MAX_HP);
    setLastLostHeartIdx(null);
    setScore(0);
    setBonusScore(0);
    setScoreBumpKey(0);
    setCorrectCount(0);
    setWrongCount(0);
    setWrongQuestions([]);
    setSelectedIndex(null);
    setLastOutcome(null);
    setEndReason(null);
    setKnightPose("idle");
    setBossPose("idle");
    setShowSlashVfx(false);
    setShowBlastVfx(false);
    setHitFlash(null);
    setDmgPop(null);
    answerLockRef.current = false;
    reportedRef.current = false;
    startTimeRef.current = Date.now();
    setPhase("idle");
  };

  const handleNewBattle = () => {
    const nextSeed = seed + 51827 + Math.floor(Math.random() * 4000);
    const nextDeck = buildBattleDeck({
      words,
      distractors,
      grammarQuestions,
      unitSlug,
      difficulty,
      seed: nextSeed,
    });
    resetBattle(nextDeck, nextSeed, false, BOSS_MAX_HP);
  };

  const handleReplayWrong = () => {
    if (wrongQuestions.length === 0) return;
    const nextSeed = seed + 8821 + Math.floor(Math.random() * 1000);
    const retryDeck = buildRetryBattleDeck(wrongQuestions, nextSeed);
    const retryBossHp = Math.min(BOSS_MAX_HP, Math.max(1, retryDeck.length));
    resetBattle(retryDeck, nextSeed, true, retryBossHp);
  };

  const handleSpeakPrompt = () => {
    if (!activeQuestion?.speakText) return;
    audio.speak(activeQuestion.speakText);
  };

  const bossDefeatedCount = bossMaxHp - bossHp;
  const rootMoodClass =
    phase === "victory_seq" || (phase === "finished" && endReason === "victory")
      ? "ps-root--victory"
      : bossPhase.id === "critical"
        ? "ps-root--phase-critical"
        : bossPhase.id === "enraged"
          ? "ps-root--phase-enraged"
          : "";

  return (
    <div
      className={`ps-root ${rootMoodClass} ${screenShakeKey > 0 && phase === "boss_attack" ? "ps-root--screen-shake" : ""}`}
    >
      {/* Top Control Bar */}
      <header className="ps-topbar">
        <div className="ps-topbar-inner">
          <div className="ps-hud-left">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onBack();
              }}
              aria-label="Oyunlara dön"
              className="ps-hud-btn ps-hud-btn--square"
            >
              <ArrowLeft size={18} />
            </button>

            <div className="ps-hud-stats">
              <div
                key={scoreBumpKey}
                className={`ps-stat ps-stat--score ${scoreBumpKey > 0 ? "ps-stat--bump" : ""}`}
                aria-label={`Skor: ${score}`}
              >
                <span className="ps-stat-lbl">SKOR</span>
                <span className="ps-stat-val">{score}</span>
              </div>
              <span className="ps-stat-sep" aria-hidden="true" />
              <div className="ps-stat" aria-live="polite">
                <span className="ps-stat-lbl">{isRetryMode ? "TEKRAR" : "HASAR"}</span>
                <span className="ps-stat-val">
                  {bossDefeatedCount}/{bossMaxHp}
                </span>
              </div>
            </div>
          </div>

          <div className="ps-hud-right">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                playBattleUiSfx();
                setShowHelp(true);
              }}
              aria-label="Yardım"
              className="ps-hud-btn"
            >
              <HelpCircle size={18} />
              <span className="ps-hud-btn-label">Yardım</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleToggleMute();
              }}
              aria-label={muted ? "Sesi aç" : "Sesi kapat"}
              className={`ps-hud-btn ps-hud-btn--square ${muted ? "ps-hud-btn--muted" : ""}`}
            >
              {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Battle Area */}
      <main className="ps-main">
        {/* Atmospheric RPG Battle Arena */}
        <section className="ps-arena" aria-label="RPG Savaş Arenası">
          {/* Citadel architecture */}
          <div className="ps-arena-arch" aria-hidden="true">
            <div className="ps-arch-pillar ps-arch-pillar--l1" />
            <div className="ps-arch-pillar ps-arch-pillar--l2" />
            <div className="ps-arch-pillar ps-arch-pillar--r2" />
            <div className="ps-arch-pillar ps-arch-pillar--r1" />
            <div className="ps-arch-ring" />
            <div className="ps-arch-line ps-arch-line--left" />
            <div className="ps-arch-line ps-arch-line--right" />
          </div>

          {/* Ambient drifting particles */}
          <div className="ps-particles" aria-hidden="true">
            {ARENA_MOTES.map((m, i) => (
              <span
                key={i}
                className={`ps-mote ${m.kind === "crimson" ? "ps-mote--crimson" : m.kind === "gold" ? "ps-mote--gold" : ""}`}
                style={
                  {
                    left: m.left,
                    "--dur": m.dur,
                    "--del": m.del,
                  } as CSSProperties
                }
              />
            ))}
          </div>

          {/* Perspective stone battle floor */}
          <div className="ps-platform" aria-hidden="true">
            <div className="ps-platform-rune" />
          </div>

          {/* Combatants: Knight (Left) — VS (Center) — Grammar Goblin Boss (Right) */}
          <div className="ps-arena-fighters">
            {/* Player Knight */}
            <div className="ps-fighter-col ps-fighter-col--knight">
              <div className="ps-fighter-hud">
                <div className="ps-fighter-name">Şövalye</div>
                <div className="ps-hearts-row" aria-label={`Oyuncu canı: ${playerHp} / ${PLAYER_MAX_HP}`}>
                  {Array.from({ length: PLAYER_MAX_HP }).map((_, idx) => {
                    const alive = idx < playerHp;
                    const justLost = idx === lastLostHeartIdx;
                    return (
                      <span
                        key={idx}
                        className={`ps-heart ${!alive ? "ps-heart--empty" : ""} ${justLost ? "ps-heart--lost" : ""}`}
                      >
                        <Heart
                          size={16}
                          fill={alive ? "#ff4d6d" : "transparent"}
                          color={alive ? "#ff8fa3" : "#7a6d91"}
                        />
                      </span>
                    );
                  })}
                </div>
              </div>

              <div className="ps-sprite-wrap">
                <KnightSvg pose={knightPose} />
              </div>
              <div className="ps-fighter-shadow ps-fighter-shadow--knight" aria-hidden="true" />
            </div>

            {/* Center VS */}
            <div className="ps-vs-zone" aria-hidden="true">
              <div className="ps-vs-badge">VS</div>
            </div>

            {/* Grammar Goblin Boss */}
            <div className="ps-fighter-col ps-fighter-col--boss">
              <div className="ps-fighter-hud">
                <div className="ps-fighter-name ps-fighter-name--boss">
                  <span>Grammar Goblin</span>
                  <span className={`ps-boss-phase-tag ps-boss-phase-tag--${bossPhase.id}`}>
                    {bossPhase.label}
                  </span>
                </div>
                <div
                  className="ps-boss-hp-wrap"
                  aria-label={`Boss canı: ${bossHp} / ${bossMaxHp}`}
                >
                  <div
                    className="ps-boss-hp-grid"
                    style={{ gridTemplateColumns: `repeat(${bossMaxHp}, minmax(0, 1fr))` }}
                  >
                    {Array.from({ length: bossMaxHp }).map((_, idx) => {
                      const filled = idx < bossHp;
                      const isCritSeg = filled && bossHp === 1;
                      return (
                        <span
                          key={idx}
                          className={`ps-boss-seg ${filled ? (isCritSeg ? "ps-boss-seg--critical" : "ps-boss-seg--full") : ""}`}
                        />
                      );
                    })}
                  </div>
                  <div className="ps-boss-hp-meta">
                    <span>Kelime Canavarı</span>
                    <span>
                      {bossHp}/{bossMaxHp} HP
                    </span>
                  </div>
                </div>
              </div>

              <div className="ps-sprite-wrap">
                <GoblinBossSvg pose={bossPose} bossPhase={bossPhase.id} />
              </div>
              <div className="ps-fighter-shadow ps-fighter-shadow--boss" aria-hidden="true" />
            </div>
          </div>

          {/* Attack VFX & Damage Flash */}
          <div className="ps-vfx-layer" aria-hidden="true">
            {showSlashVfx && <SlashWaveSvg />}
            {showBlastVfx && <BossBlastSvg />}
            {dmgPop && (
              <div
                key={dmgPop.key}
                className={`ps-dmg-pop ${dmgPop.target === "boss" ? "ps-dmg-pop--boss" : "ps-dmg-pop--player"}`}
              >
                {dmgPop.text}
              </div>
            )}
          </div>

          {hitFlash && (
            <div
              className={`ps-hit-flash ${hitFlash === "boss" ? "ps-hit-flash--boss" : "ps-hit-flash--player"}`}
              aria-hidden="true"
            />
          )}
        </section>

        {/* Battle Question & 2×2 Moves Deck */}
        {activeQuestion && phase !== "finished" && (
          <section className="ps-command-deck" aria-label="Savaş sorusu">
            <div className="ps-question-card">
              <div className="ps-question-meta">
                <span className="ps-question-topic">
                  {activeQuestion.kind === "grammar" ? "Grammar" : "Kelime"} · {activeQuestion.topic}
                </span>
                {activeQuestion.speakText && (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleSpeakPrompt();
                    }}
                    aria-label="Soruyu sesli dinle"
                    className="ps-hud-btn ps-hud-btn--square"
                    style={{ minHeight: 36, width: 36, minWidth: 36 }}
                  >
                    <Volume2 size={16} />
                  </button>
                )}
              </div>
              <h1 className="ps-question-prompt">{renderPrompt(activeQuestion.prompt)}</h1>
            </div>

            {phase === "feedback" && lastOutcome ? (
              <div
                className={`ps-feedback-card ${lastOutcome === "hit" ? "ps-feedback-card--hit" : "ps-feedback-card--hurt"}`}
                aria-live="polite"
              >
                <div className="ps-feedback-copy">
                  <div className="ps-feedback-title">
                    {lastOutcome === "hit" ? "Harika vuruş!" : "Canavar sana hasar verdi!"}
                  </div>
                  <div className="ps-feedback-desc">
                    Doğru cevap: <strong>{activeQuestion.correctText}</strong> — {activeQuestion.explanation}
                  </div>
                </div>

                <div className="ps-feedback-actions">
                  {activeQuestion.speakText && (
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        handleSpeakPrompt();
                      }}
                      aria-label="Doğru cevabı dinle"
                      className="ps-btn-listen"
                    >
                      <Volume2 size={18} />
                    </button>
                  )}
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      handleContinue();
                    }}
                    className="ps-btn-continue"
                  >
                    Devam Et
                    <ArrowRight size={17} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="ps-options-grid" role="group" aria-label="Cevap seçenekleri">
                {activeQuestion.options.map((option, idx) => {
                  const isLocked = phase !== "idle";
                  const isSelected = selectedIndex === idx;
                  const isCorrectOpt = idx === activeQuestion.correctIndex;
                  const revealCorrect =
                    isLocked && lastOutcome === "hurt" && isCorrectOpt;
                  const stateClass = !isLocked
                    ? ""
                    : isSelected && lastOutcome === "hit"
                      ? "ps-option-btn--correct"
                      : isSelected && lastOutcome === "hurt"
                        ? "ps-option-btn--wrong"
                        : revealCorrect
                          ? "ps-option-btn--correct"
                          : "ps-option-btn--dim";

                  return (
                    <button
                      key={`${activeQuestion.id}-${idx}`}
                      type="button"
                      disabled={isLocked}
                      onPointerDown={(e) => {
                        e.preventDefault();
                        pointerLockRef.current = true;
                        handleAnswer(idx);
                      }}
                      onClick={() => {
                        if (pointerLockRef.current) {
                          pointerLockRef.current = false;
                          return;
                        }
                        handleAnswer(idx);
                      }}
                      className={`ps-option-btn ${stateClass}`}
                    >
                      <span className="ps-option-key">{idx + 1}</span>
                      <span className="ps-option-text">{option}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Help Modal */}
      {showHelp && (
        <div
          className="ps-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ps-help-title"
          onClick={() => setShowHelp(false)}
        >
          <div className="ps-modal" onClick={(e) => e.stopPropagation()}>
            <Swords size={34} color="#c084fc" />
            <h2 id="ps-help-title" className="ps-modal-title">
              Patron Savaşı Nasıl Oynanır?
            </h2>
            <ol className="ps-steps">
              <li className="ps-step">
                <span className="ps-step-num">1</span>
                <span>Grammar Goblin&apos;in 10 canı, senin ise 4 kalbin var.</span>
              </li>
              <li className="ps-step">
                <span className="ps-step-num">2</span>
                <span>Doğru cevabı seç (veya 1–4 tuşlarına bas) ve kılıç saldırısıyla canavardan 1 HP düşür (+10 puan).</span>
              </li>
              <li className="ps-step">
                <span className="ps-step-num">3</span>
                <span>Yanlış cevapta canavar saldırır ve 1 kalbin gider. Zaferde kalan her kalp için +{HEART_BONUS} bonus puan kazanırsın!</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="ps-action-btn ps-action-btn--primary"
            >
              Savaşa Dön
            </button>
          </div>
        </div>
      )}

      {/* Victory / Defeat Result Modal */}
      {phase === "finished" && endReason && (
        <div
          className="ps-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ps-result-title"
        >
          <div className={`ps-modal ${endReason === "victory" ? "ps-modal--victory" : "ps-modal--defeat"}`}>
            <h2 id="ps-result-title" className="ps-modal-title">
              {endReason === "victory" ? "ZAFER!" : "SAVAŞ SONA ERDİ"}
            </h2>
            <p className="ps-modal-sub">
              {endReason === "victory"
                ? `Harika mücadele! Grammar Goblin yenildi ve kalan ${playerHp} kalbin için +${bonusScore} bonus puan kazandın.`
                : "Pes etme! Yanlış yaptığın soruları tekrar ederek canavarı yeniden karşılayabilirsin."}
            </p>

            <div className="ps-stats-grid">
              <div className="ps-stat-tile ps-stat-tile--gold">
                <span className="ps-tile-lbl">Toplam Skor</span>
                <span className="ps-tile-val">{score}</span>
              </div>
              <div className="ps-stat-tile ps-stat-tile--green">
                <span className="ps-tile-lbl">Doğru</span>
                <span className="ps-tile-val">{correctCount}</span>
              </div>
              <div className="ps-stat-tile ps-stat-tile--red">
                <span className="ps-tile-lbl">Yanlış</span>
                <span className="ps-tile-val">{wrongCount}</span>
              </div>
              <div className="ps-stat-tile">
                <span className="ps-tile-lbl">Kalan Can</span>
                <span className="ps-tile-val">
                  {playerHp}/{PLAYER_MAX_HP}
                </span>
              </div>
              <div className="ps-stat-tile ps-stat-tile--gold" style={{ gridColumn: "span 2" }}>
                <span className="ps-tile-lbl">Kalp Bonus Puanı</span>
                <span className="ps-tile-val">+{bonusScore}</span>
              </div>
            </div>

            <div className="ps-result-actions">
              <button
                type="button"
                onClick={handleNewBattle}
                className="ps-action-btn ps-action-btn--primary"
              >
                <RotateCcw size={17} />
                Yeni Savaş Başlat
              </button>
              <button
                type="button"
                onClick={handleReplayWrong}
                disabled={wrongQuestions.length === 0}
                className="ps-action-btn ps-action-btn--retry"
              >
                Yanlışlarımla Tekrar Oyna
                {wrongQuestions.length > 0 ? ` (${wrongQuestions.length})` : ""}
              </button>
              <button
                type="button"
                onClick={onOtherGame}
                className="ps-action-btn ps-action-btn--secondary"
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
