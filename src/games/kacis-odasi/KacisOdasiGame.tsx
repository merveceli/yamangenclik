"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Clock,
  DoorOpen,
  KeyRound,
  Lightbulb,
  Lock,
  LockOpen,
  RotateCcw,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useArcadeGameOnResult } from "@/components/games/ArcadeGameContext";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, Word } from "@/games/types";
import {
  CARDS_PER_ROOM,
  TOTAL_CARDS,
  TOTAL_ROOMS,
  buildEscapeRooms,
  formatElapsedSeconds,
  getInitialSeed,
  getPointsForDifficulty,
  type EscapeCard,
  type EscapeRoom,
} from "./logic";
import "./KacisOdasiGame.css";

export interface KacisOdasiGameProps {
  words: Word[];
  distractors?: Word[];
  difficulty?: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

export default function KacisOdasiGame({
  words,
  distractors = [],
  difficulty = "easy",
  onBack,
  onOtherGame,
}: KacisOdasiGameProps) {
  const onGameResult = useArcadeGameOnResult();
  const audio = useMemo(() => createGameAudio(), []);

  const [level, setLevel] = useState(1);
  const [seed, setSeed] = useState<number>(() => getInitialSeed(words, difficulty));
  const [rooms, setRooms] = useState<EscapeRoom[]>(() =>
    buildEscapeRooms(words, distractors, difficulty, getInitialSeed(words, difficulty))
  );
  const [roomIndex, setRoomIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [scoreBump, setScoreBump] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [muted, setMuted] = useState(false);

  // Active modal card
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [wrongOption, setWrongOption] = useState<string | null>(null);
  const [wrongShakeKey, setWrongShakeKey] = useState(0);
  const [solvedOption, setSolvedOption] = useState<string | null>(null);
  const [latestDigitSlot, setLatestDigitSlot] = useState<number | null>(null);

  // Tracking accuracy for Supabase GameResult
  const [wrongCount, setWrongCount] = useState(0);
  const wrongItemIdsRef = useRef<Set<string>>(new Set());
  const missedCardIdsRef = useRef<Set<string>>(new Set());
  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Transition states
  const [phase, setPhase] = useState<"playing" | "room_cleared" | "won">("playing");

  const currentRoom = rooms[roomIndex] ?? rooms[0];
  const activeCard: EscapeCard | null = useMemo(() => {
    if (!activeCardId || !currentRoom) return null;
    return currentRoom.cards.find((c) => c.id === activeCardId) ?? null;
  }, [activeCardId, currentRoom]);

  const unlockedInRoom = currentRoom
    ? currentRoom.cards.filter((c) => c.unlocked).length
    : 0;
  const totalUnlocked = useMemo(
    () => rooms.reduce((sum, r) => sum + r.cards.filter((c) => c.unlocked).length, 0),
    [rooms]
  );

  // Sync mute state + start clock on mount (avoids Date.now() during render)
  useEffect(() => {
    startTimeRef.current = Date.now();
    queueMicrotask(() => {
      setMuted(audio.isMuted());
    });
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, [audio]);

  // Live elapsed timer
  useEffect(() => {
    if (phase === "won") return;
    const interval = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [phase]);

  // Close modal with Escape key on desktop
  useEffect(() => {
    if (!activeCardId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveCardId(null);
        setShowHint(false);
        setWrongOption(null);
        setSolvedOption(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeCardId]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audio.setMuted(next);
  };

  const handleOpenCard = (card: EscapeCard) => {
    if (card.unlocked || phase !== "playing" || solvedOption) return;
    audio.sfx("click");
    setActiveCardId(card.id);
    setShowHint(false);
    setWrongOption(null);
    setSolvedOption(null);
  };

  const handleCloseModal = () => {
    if (solvedOption) return;
    setActiveCardId(null);
    setShowHint(false);
    setWrongOption(null);
  };

  const handleSelectOption = (option: string) => {
    if (!activeCard || solvedOption) return;

    const isCorrect =
      option.trim().toLowerCase() === activeCard.word.en.trim().toLowerCase();

    if (!isCorrect) {
      audio.sfx("wrong");
      setWrongOption(option);
      setWrongShakeKey((k) => k + 1);
      setWrongCount((c) => c + 1);
      missedCardIdsRef.current.add(activeCard.id);
      wrongItemIdsRef.current.add(activeCard.word.id);
      return;
    }

    // Correct answer!
    audio.sfx("correct");
    setSolvedOption(option);
    setWrongOption(null);

    const basePoints = getPointsForDifficulty(difficulty);
    const bonusPoints = !showHint && !missedCardIdsRef.current.has(activeCard.id) ? 20 : 0;
    const earned = basePoints + bonusPoints;

    const nextRooms = rooms.map((room, rIdx) => {
      if (rIdx !== roomIndex) return room;
      return {
        ...room,
        cards: room.cards.map((card) =>
          card.id === activeCard.id ? { ...card, unlocked: true } : card
        ),
      };
    });

    const slotUnlocked = activeCard.slotIndex;
    const nextUnlockedInRoom = nextRooms[roomIndex].cards.filter((c) => c.unlocked).length;
    const nextScore = score + earned;

    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      setRooms(nextRooms);
      setScore(nextScore);
      setScoreBump((b) => b + 1);
      setLatestDigitSlot(slotUnlocked);
      setActiveCardId(null);
      setShowHint(false);
      setSolvedOption(null);

      if (nextUnlockedInRoom >= CARDS_PER_ROOM) {
        audio.sfx("finish");
        if (roomIndex + 1 >= TOTAL_ROOMS) {
          setPhase("won");
          if (!reportedRef.current) {
            reportedRef.current = true;
            const durationMs =
              startTimeRef.current > 0
                ? Math.max(1000, Date.now() - startTimeRef.current)
                : elapsedSec * 1000;
            onGameResult?.({
              correct: TOTAL_CARDS,
              wrong: wrongCount,
              wrongItemIds: Array.from(wrongItemIdsRef.current),
              score: nextScore,
              durationMs,
            });
          }
        } else {
          setPhase("room_cleared");
        }
      }
    }, 320);
  };

  const handleEnterNextRoom = () => {
    audio.sfx("click");
    setRoomIndex((prev) => Math.min(prev + 1, TOTAL_ROOMS - 1));
    setLatestDigitSlot(null);
    setPhase("playing");
  };

  const handleReplayNewWords = () => {
    audio.sfx("click");
    const nextSeed = seed + 104729 + Math.floor(Math.random() * 10000);
    setSeed(nextSeed);
    setLevel((prev) => prev + 1);
    setRooms(buildEscapeRooms(words, distractors, difficulty, nextSeed));
    setRoomIndex(0);
    setScore(0);
    setElapsedSec(0);
    setWrongCount(0);
    setLatestDigitSlot(null);
    setActiveCardId(null);
    setShowHint(false);
    setWrongOption(null);
    setSolvedOption(null);
    wrongItemIdsRef.current = new Set();
    missedCardIdsRef.current = new Set();
    startTimeRef.current = Date.now();
    reportedRef.current = false;
    setPhase("playing");
  };

  const roomSolvedAll = unlockedInRoom >= CARDS_PER_ROOM;
  const xpReward = Math.max(15, Math.round(score / 25));

  return (
    <div className="ko-root" role="region" aria-label="Kaçış Odası Oyunu">
      {/* Warm ambient glow */}
      <div className="ko-ambient" aria-hidden="true">
        <span className="ko-orb ko-orb--1" />
        <span className="ko-orb ko-orb--2" />
        <span className="ko-orb ko-orb--3" />
      </div>

      {/* Top HUD */}
      <header className="ko-hud">
        <div className="ko-hud-left">
          <button
            type="button"
            className="ko-icon-btn"
            onPointerDown={onBack}
            aria-label="Oyunlara dön"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="ko-title-wrap">
            <span className="ko-title">Kaçış Odası</span>
            <span className="ko-subtitle">
              Seviye {level} · Oda {roomIndex + 1}/{TOTAL_ROOMS}
            </span>
          </div>
        </div>

        <div className="ko-hud-right">
          <div className="ko-stat-pill" aria-label="Süre">
            <Clock className="w-3.5 h-3.5" />
            <span>{formatElapsedSeconds(elapsedSec)}</span>
          </div>
          <div
            key={scoreBump}
            className={`ko-stat-pill ko-stat-pill--gold ${scoreBump > 0 ? "ko-score-bounce" : ""}`}
            aria-label="Puan"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{score}</span>
          </div>
          <button
            type="button"
            className="ko-icon-btn"
            onPointerDown={handleToggleMute}
            aria-label={muted ? "Sesi aç" : "Sesi kapat"}
          >
            {muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>
        </div>
      </header>

      {/* Room Progress Strip */}
      <div className="ko-room-bar">
        <div className="ko-room-steps" aria-label="Oda ilerlemesi">
          {rooms.map((r, idx) => {
            const done = r.cards.every((c) => c.unlocked);
            const active = idx === roomIndex;
            return (
              <span
                key={r.index}
                className={`ko-room-step ${
                  done
                    ? "ko-room-step--done"
                    : active
                      ? "ko-room-step--active"
                      : ""
                }`}
              >
                {done ? <LockOpen className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                <span>Oda {idx + 1}</span>
              </span>
            );
          })}
        </div>
        <span className="ko-room-title">{currentRoom?.themeTitle}</span>
      </div>

      {/* Main 6-Card Grid */}
      <main className="ko-stage">
        <div className="ko-grid">
          {currentRoom?.cards.map((card, idx) => (
            <button
              key={card.id}
              type="button"
              disabled={card.unlocked || phase !== "playing"}
              className={`ko-card ${card.unlocked ? "ko-card--unlocked" : ""}`}
              onPointerDown={() => handleOpenCard(card)}
              aria-label={
                card.unlocked
                  ? `Kilit açıldı: ${card.word.en}, şifre rakamı ${card.digit}`
                  : `Kilitli kart ${idx + 1}: ${card.word.tr}. Açmak için dokun.`
              }
            >
              <span className="ko-card-slot-num">#{idx + 1}</span>

              {card.unlocked ? (
                <span className="ko-card-digit-badge" aria-hidden="true">
                  {card.digit}
                </span>
              ) : (
                <span className="ko-card-lock-badge" aria-hidden="true">
                  <Lock className="w-4 h-4" />
                </span>
              )}

              <span className="ko-card-icon" aria-hidden="true">
                {card.unlocked ? "🔓" : card.clueIcon}
              </span>
              <span className="ko-card-meaning">{card.word.tr}</span>
              {card.unlocked ? (
                <span className="ko-card-en-revealed">{card.word.en}</span>
              ) : (
                <span className="ko-card-sub">{card.clueTag}</span>
              )}
            </button>
          ))}
        </div>
      </main>

      {/* Exit Door & 6-Digit Password Dock */}
      <footer className="ko-door-dock">
        <div className="ko-door-inner">
          <div
            className={`ko-door-visual ${roomSolvedAll ? "ko-door-visual--open" : ""}`}
            aria-hidden="true"
          >
            {roomSolvedAll ? (
              <DoorOpen className="w-6 h-6 text-[#3d2413]" />
            ) : (
              <KeyRound className="w-5 h-5 text-[#ffe28a]" />
            )}
            <span className="ko-door-knob" />
          </div>

          <div className="ko-door-panel">
            <div className="ko-door-label">
              <span>Çıkış Kapısı</span>
              <span>· {unlockedInRoom}/{CARDS_PER_ROOM}</span>
            </div>
            <div className="ko-code-row" aria-label="6 haneli şifre">
              {currentRoom?.cards.map((card, idx) => (
                <span
                  key={card.id}
                  className={`ko-code-box ${
                    card.unlocked ? "ko-code-box--filled" : ""
                  } ${
                    card.unlocked && latestDigitSlot === idx
                      ? "ko-code-box--latest"
                      : ""
                  }`}
                >
                  {card.unlocked ? card.digit : "?"}
                </span>
              ))}
            </div>
          </div>
        </div>
      </footer>

      {/* Question Modal */}
      {activeCard && phase === "playing" && (
        <div
          className="ko-modal-backdrop"
          onPointerDown={(e) => {
            if (e.target === e.currentTarget) handleCloseModal();
          }}
        >
          <div
            className="ko-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ko-modal-title"
          >
            <div className="ko-modal-header">
              <span className="ko-modal-badge">
                <Lock className="w-3.5 h-3.5" />
                <span>
                  Oda {roomIndex + 1}/3 · Kart #{activeCard.slotIndex + 1}
                </span>
              </span>
              <button
                type="button"
                className="ko-modal-close"
                onPointerDown={handleCloseModal}
                aria-label="Kapat"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="ko-modal-prompt-box">
              <span className="ko-modal-situation">
                {activeCard.clueIcon} {activeCard.situationPrompt}
              </span>
              {activeCard.contextSentence && (
                <div className="ko-modal-context">
                  “{activeCard.contextSentence}”
                </div>
              )}
            </div>

            <div className="ko-modal-question-row">
              <h2 id="ko-modal-title" className="ko-modal-question">
                {activeCard.questionText}
              </h2>
              {showHint && (
                <button
                  type="button"
                  className="ko-speak-btn"
                  onPointerDown={() => audio.speak(activeCard.word.en)}
                  aria-label="Kelimeyi dinle"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
              )}
            </div>

            <div className="ko-options-grid">
              {activeCard.options.map((option) => {
                const isWrong = wrongOption === option;
                const isSolved = solvedOption === option;
                return (
                  <button
                    key={`${option}-${isWrong ? wrongShakeKey : 0}`}
                    type="button"
                    className={`ko-option-btn ${
                      isSolved
                        ? "ko-option-btn--correct"
                        : isWrong
                          ? "ko-option-btn--wrong"
                          : ""
                    }`}
                    onPointerDown={() => handleSelectOption(option)}
                  >
                    {option}
                  </button>
                );
              })}
            </div>

            {wrongOption && (
              <p className="ko-feedback-wrong" role="status">
                Tekrar dene! İstersen aşağıdan ipucu açabilirsin.
              </p>
            )}

            <div className="ko-hint-row">
              <button
                type="button"
                className="ko-hint-btn"
                onPointerDown={() => {
                  audio.sfx("click");
                  setShowHint((prev) => !prev);
                }}
              >
                <Lightbulb className="w-4 h-4" />
                <span>{showHint ? "İpucunu gizle" : "İpucu göster"}</span>
              </button>
              {showHint && (
                <div className="ko-hint-box">
                  <span>{activeCard.hintFirstLetter}</span>
                  <span>{activeCard.hintNote}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Room Cleared Transition Overlay (after Room 1 or Room 2) */}
      {phase === "room_cleared" && (
        <div className="ko-modal-backdrop">
          <div className="ko-overlay-card" role="dialog" aria-modal="true">
            <div className="ko-overlay-emblem">
              <DoorOpen className="w-9 h-9" />
            </div>
            <h2 className="ko-overlay-title">
              Kapı açıldı! Seviye {level}, Oda {roomIndex + 2} / {TOTAL_ROOMS}
            </h2>
            <p className="ko-overlay-desc">
              {currentRoom?.themeTitle} şifresi çözüldü! Bir sonraki odanın kilitleri seni bekliyor.
            </p>
            <div className="ko-code-pill-row" aria-label="Çözülen şifre">
              {currentRoom?.cards.map((c) => (
                <span key={c.id} className="ko-code-mini">
                  {c.digit}
                </span>
              ))}
            </div>
            <div className="ko-actions">
              <button
                type="button"
                className="ko-btn-gold"
                onPointerDown={handleEnterNextRoom}
              >
                <DoorOpen className="w-5 h-5" />
                <span>Odaya gir</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Final Celebration Modal (after Room 3) */}
      {phase === "won" && (
        <div className="ko-modal-backdrop">
          <div className="ko-overlay-card" role="dialog" aria-modal="true">
            <div className="ko-overlay-emblem ko-overlay-emblem--win">
              <Trophy className="w-9 h-9" />
            </div>
            <h2 className="ko-overlay-title">Tebrikler! Odalardan Kaçtın!</h2>
            <p className="ko-overlay-desc">
              Seviye {level} tamamlandı. 3 odanın tüm şifrelerini çözerek çıkış kapısını açtın!
            </p>

            <div className="ko-stats-grid">
              <div className="ko-stat-tile">
                <strong>{score}</strong>
                <span>Puan</span>
              </div>
              <div className="ko-stat-tile">
                <strong>+{xpReward}</strong>
                <span>XP</span>
              </div>
              <div className="ko-stat-tile">
                <strong>{formatElapsedSeconds(elapsedSec)}</strong>
                <span>Süre</span>
              </div>
            </div>

            <div className="ko-stat-pill ko-stat-pill--cream">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {totalUnlocked}/{TOTAL_CARDS} kilit çözüldü
              </span>
            </div>

            <div className="ko-actions">
              <button
                type="button"
                className="ko-btn-primary"
                onPointerDown={handleReplayNewWords}
              >
                <RotateCcw className="w-5 h-5" />
                <span>Yeni Kelimelerle Tekrar Oyna</span>
              </button>
              <button
                type="button"
                className="ko-btn-secondary"
                onPointerDown={onOtherGame}
              >
                <span>Farklı Oyun Seç</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
