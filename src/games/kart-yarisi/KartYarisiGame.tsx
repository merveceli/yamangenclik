"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Compass,
  Flag,
  Heart,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import AddToNotebookButton from "@/components/AddToNotebookButton";
import { useArcadeGameOnResult } from "@/components/games/ArcadeGameContext";
import { GAME_MASCOT_ASSETS, type Difficulty, type GameResult, type Word } from "@/games/types";
import { calcReward } from "@/games/utils";
import {
  MAX_LIVES,
  POINTS_PER_CORRECT,
  TOTAL_QUESTIONS,
  TOTAL_RACERS,
  TURBO_DURATION_MS,
  TURBO_ENERGY_MAX,
  TURBO_ENERGY_PER_CORRECT,
  TURBO_STREAK_BONUS,
  buildRaceQuestions,
  computeRaceRank,
  dedupeWords,
  getGateDurationMs,
  getInitialRaceSeed,
  getLapInfo,
  getRaceRewardSummary,
  getTrackCurveAt,
  type LaneIndex,
  type RaceQuestion,
} from "./logic";
import { createRaceAudio, type RaceAudioController } from "./raceAudio";
import {
  renderKartTrack,
  type FloatingPopup,
  type RaceParticle,
  type RivalKartEntity,
  type TrackCloud,
} from "./trackRenderer";
import "./KartYarisiGame.css";

export interface KartYarisiGameProps {
  words: Word[];
  distractors?: Word[];
  difficulty?: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

type RacePhase =
  | "TITLE_MENU"
  | "COUNTDOWN"
  | "PLAYING"
  | "PAUSED"
  | "FINISH_LINE"
  | "GAME_OVER";

interface FeedbackState {
  selectedLane: LaneIndex;
  correctLane: LaneIndex;
  isCorrect: boolean;
  label: string;
  isLapUp: boolean;
}

const LANE_CENTERS = [-0.62, 0, 0.62] as const;

function createInitialRivals(): RivalKartEntity[] {
  return [
    {
      id: 1,
      lane: 0,
      targetLane: 0,
      x: LANE_CENTERS[0],
      z: 0.42,
      speedOffset: 0.014,
      bodyColor: "#2563EB",
      trimColor: "#BFDBFE",
      helmetColor: "#FACC15",
      wobblePhase: 0.4,
      passedPlayer: false,
      bumpTimer: 0,
    },
    {
      id: 2,
      lane: 2,
      targetLane: 2,
      x: LANE_CENTERS[2],
      z: 0.6,
      speedOffset: -0.012,
      bodyColor: "#10B981",
      trimColor: "#A7F3D0",
      helmetColor: "#FFFFFF",
      wobblePhase: 1.9,
      passedPlayer: false,
      bumpTimer: 0,
    },
    {
      id: 3,
      lane: 1,
      targetLane: 1,
      x: LANE_CENTERS[1],
      z: 0.28,
      speedOffset: 0.022,
      bodyColor: "#F59E0B",
      trimColor: "#FEF08A",
      helmetColor: "#EF4444",
      wobblePhase: 3.1,
      passedPlayer: false,
      bumpTimer: 0,
    },
    {
      id: 4,
      lane: 0,
      targetLane: 0,
      x: LANE_CENTERS[0],
      z: 0.74,
      speedOffset: -0.018,
      bodyColor: "#8B5CF6",
      trimColor: "#DDD6FE",
      helmetColor: "#F472B6",
      wobblePhase: 4.5,
      passedPlayer: false,
      bumpTimer: 0,
    },
  ];
}

function createInitialClouds(): TrackCloud[] {
  return [
    { x: 0.1, y: 0.08, scale: 0.92, speed: 0.008 },
    { x: 0.4, y: 0.05, scale: 1.15, speed: 0.006 },
    { x: 0.72, y: 0.09, scale: 0.85, speed: 0.01 },
    { x: 0.92, y: 0.06, scale: 0.72, speed: 0.007 },
  ];
}

export default function KartYarisiGame({
  words,
  distractors = [],
  difficulty = "medium",
  onBack,
  onOtherGame,
}: KartYarisiGameProps) {
  const onGameResult = useArcadeGameOnResult();
  const raceAudioRef = useRef<RaceAudioController | null>(null);

  const initialSeed = useMemo(
    () => getInitialRaceSeed(words, difficulty),
    [words, difficulty]
  );

  const [phase, setPhase] = useState<RacePhase>("TITLE_MENU");
  const [countdownVal, setCountdownVal] = useState<3 | 2 | 1 | 0>(3);
  const [pausedByHidden, setPausedByHidden] = useState(false);

  const [seed, setSeed] = useState<number>(initialSeed);
  const [questions, setQuestions] = useState<RaceQuestion[]>(() =>
    buildRaceQuestions(words, distractors, initialSeed, TOTAL_QUESTIONS, false)
  );
  const [isRetryMode, setIsRetryMode] = useState(false);

  const [questionIndex, setQuestionIndex] = useState(0);
  const [lane, setLane] = useState<LaneIndex>(1);
  const [score, setScore] = useState(0);
  const [scoreBumpKey, setScoreBumpKey] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [streak, setStreak] = useState(0);
  const [overtakes, setOvertakes] = useState(0);
  const [wrongWords, setWrongWords] = useState<Word[]>([]);

  const [turboEnergy, setTurboEnergy] = useState(0);
  const [turboActive, setTurboActive] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [muted, setMuted] = useState(false);
  const [finishedResult, setFinishedResult] = useState<GameResult | null>(null);
  const [endReason, setEndReason] = useState<"completed" | "lives_out" | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gateBarRef = useRef<HTMLDivElement | null>(null);
  const pointerLockRef = useRef(false);
  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);

  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turboTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const countdownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const finishTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Ref mirrors read inside rAF without restarting loop
  const phaseRef = useRef<RacePhase>(phase);
  const laneRef = useRef<LaneIndex>(lane);
  const feedbackRef = useRef<FeedbackState | null>(feedback);
  const turboActiveRef = useRef(turboActive);
  const mutedRef = useRef(muted);
  const difficultyRef = useRef(difficulty);

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    laneRef.current = lane;
  }, [lane]);
  useEffect(() => {
    feedbackRef.current = feedback;
  }, [feedback]);
  useEffect(() => {
    turboActiveRef.current = turboActive;
  }, [turboActive]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);
  useEffect(() => {
    difficultyRef.current = difficulty;
  }, [difficulty]);

  const simRef = useRef({
    roadScroll: 0,
    speed: 0.45,
    targetSpeed: 0.45,
    playerX: 0,
    playerTilt: 0,
    wheelPhase: 0,
    scarfPhase: 0,
    shakeAmount: 0,
    brakeGlow: 0,
    turboFlash: 0,
    gateZ: 0.06,
    gateResolved: false,
    archZ: null as number | null,
    archLabel: null as string | null,
    archCheckered: false,
    hitFlash: 0,
    hitFlashColor: "#C5EF54",
    timeSec: 0,
    rivals: createInitialRivals(),
    particles: [] as RaceParticle[],
    popups: [] as FloatingPopup[],
    clouds: createInitialClouds(),
    width: 800,
    height: 460,
  });

  // Create reusable race audio controller once & dispose cleanly on unmount
  useEffect(() => {
    const controller = createRaceAudio();
    raceAudioRef.current = controller;
    const initialMuted = controller.isMuted();
    if (initialMuted) {
      queueMicrotask(() => setMuted(true));
    }

    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      if (turboTimerRef.current) clearTimeout(turboTimerRef.current);
      if (countdownTimerRef.current) clearTimeout(countdownTimerRef.current);
      if (finishTimerRef.current) clearTimeout(finishTimerRef.current);
      controller.dispose();
      raceAudioRef.current = null;
    };
  }, []);

  const clearTimers = useCallback(() => {
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (turboTimerRef.current) {
      clearTimeout(turboTimerRef.current);
      turboTimerRef.current = null;
    }
    if (countdownTimerRef.current) {
      clearTimeout(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    if (finishTimerRef.current) {
      clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
  }, []);

  const pushPopup = useCallback(
    (text: string, color: string, stroke = "#202020", scale = 1, xFrac?: number) => {
      const sim = simRef.current;
      sim.popups.push({
        x: xFrac ?? 0.5 + sim.playerX * 0.34,
        y: 0.63,
        text,
        color,
        stroke,
        life: 1.05,
        maxLife: 1.05,
        scale,
      });
    },
    []
  );

  const spawnBurst = useCallback(
    (kind: RaceParticle["kind"], count: number, yFrac = 0.78) => {
      const sim = simRef.current;
      const w = sim.width || 640;
      const h = sim.height || 400;
      const cx = w * 0.5 + sim.playerX * (w * 0.43);
      const cy = h * yFrac;
      const colors =
        kind === "confetti"
          ? ["#FF7139", "#C5EF54", "#FACC15", "#38BDF8", "#F472B6", "#FFFFFF"]
          : kind === "flame"
            ? ["#38BDF8", "#7DD3FC", "#FDE047", "#FF7139"]
            : kind === "spark"
              ? ["#FDE047", "#FFFFFF", "#FF7139"]
              : ["#FFF3D6", "#E5E7EB", "#CBD5E1"];

      for (let i = 0; i < count; i += 1) {
        if (kind === "confetti") {
          sim.particles.push({
            x: Math.random() * w,
            y: -12 - Math.random() * 80,
            vx: (Math.random() - 0.5) * 110,
            vy: 140 + Math.random() * 190,
            life: 2.2 + Math.random() * 1.1,
            maxLife: 3.3,
            size: 5 + Math.random() * 5,
            color: colors[i % colors.length],
            kind,
          });
        } else {
          sim.particles.push({
            x: cx + (Math.random() - 0.5) * 64,
            y: cy + (Math.random() - 0.5) * 18,
            vx: (Math.random() - 0.5) * 170,
            vy: -50 - Math.random() * 130,
            life: 0.42 + Math.random() * 0.35,
            maxLife: 0.77,
            size: kind === "smoke" ? 7 + Math.random() * 6 : 4 + Math.random() * 4,
            color: colors[i % colors.length],
            kind,
          });
        }
      }
    },
    []
  );

  const activeQuestion = questions[questionIndex] ?? null;
  const totalQuestions = Math.max(1, questions.length);
  const lapInfo = getLapInfo(questionIndex, totalQuestions, isRetryMode);
  const currentRank = computeRaceRank(
    correctCount,
    wrongCount,
    streak,
    overtakes,
    turboActive,
    TOTAL_RACERS
  );

  const finishRaceRef = useRef<
    (
      reason: "completed" | "lives_out",
      finalCorrect: number,
      finalWrong: number,
      finalWrongIds: string[],
      finalScore: number
    ) => void
  >(() => {});

  const finishRace = useCallback(
    (
      reason: "completed" | "lives_out",
      finalCorrect: number,
      finalWrong: number,
      finalWrongIds: string[],
      finalScore: number
    ) => {
      if (reportedRef.current) return;
      reportedRef.current = true;
      if (advanceTimerRef.current) {
        clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = null;
      }
      if (turboTimerRef.current) {
        clearTimeout(turboTimerRef.current);
        turboTimerRef.current = null;
      }
      setTurboActive(false);

      const durationMs = Math.max(
        500,
        Date.now() - (startTimeRef.current || Date.now())
      );
      const result: GameResult = {
        correct: finalCorrect,
        wrong: finalWrong,
        wrongItemIds: finalWrongIds,
        score: finalScore,
        durationMs,
      };

      const sim = simRef.current;
      sim.archZ = 0.08;
      sim.archLabel = reason === "completed" ? "BİTİŞ!" : "YARIŞ BİTTİ";
      sim.archCheckered = true;
      sim.targetSpeed = reason === "completed" ? 1.55 : 0.25;

      raceAudioRef.current?.setEngineState(0.5, false, false);
      raceAudioRef.current?.playFinish(reason === "completed");

      if (reason === "completed") {
        setPhase("FINISH_LINE");
        spawnBurst("confetti", 72);
        pushPopup("BİTİŞ BAYRAĞI!", "#FDE047", "#202020", 1.25, 0.5);
        finishTimerRef.current = setTimeout(() => {
          setEndReason(reason);
          setFinishedResult(result);
          setPhase("GAME_OVER");
          onGameResult?.(result);
        }, 1250);
      } else {
        setEndReason(reason);
        setFinishedResult(result);
        setPhase("GAME_OVER");
        onGameResult?.(result);
      }
    },
    [onGameResult, pushPopup, spawnBurst]
  );

  useEffect(() => {
    finishRaceRef.current = finishRace;
  }, [finishRace]);

  const evalRef = useRef<(selectedLane: LaneIndex) => void>(() => {});

  const evaluateLane = useCallback(
    (selectedLane: LaneIndex) => {
      if (phaseRef.current !== "PLAYING" || !activeQuestion || feedbackRef.current) return;

      const sim = simRef.current;
      sim.gateResolved = true;
      const chosenOption = activeQuestion.options[selectedLane];
      const correctOption =
        activeQuestion.options.find((o) => o.isCorrect) ?? activeQuestion.options[0];
      const isCorrect = chosenOption.isCorrect;

      let nextCorrect = correctCount;
      let nextWrong = wrongCount;
      let nextScore = score;
      let nextLives = lives;
      let nextStreak = streak;
      let nextWrongWords = wrongWords;
      let isLapUp = false;

      const prevLap = getLapInfo(questionIndex, totalQuestions, isRetryMode).currentLap;
      const nextIndex = questionIndex + 1;
      const willFinishAll = nextIndex >= totalQuestions;
      const nextLapInfo = getLapInfo(nextIndex, totalQuestions, isRetryMode);

      if (isCorrect) {
        nextCorrect += 1;
        nextStreak += 1;
        nextScore += POINTS_PER_CORRECT;
        setCorrectCount(nextCorrect);
        setStreak(nextStreak);
        setScore(nextScore);
        setScoreBumpKey((k) => k + 1);

        const gain =
          TURBO_ENERGY_PER_CORRECT + (nextStreak >= 2 ? TURBO_STREAK_BONUS : 0);
        setTurboEnergy((prev) => {
          const updated = Math.min(TURBO_ENERGY_MAX, prev + gain);
          if (prev < TURBO_ENERGY_MAX && updated >= TURBO_ENERGY_MAX) {
            pushPopup("⚡ TURBO HAZIR!", "#38BDF8", "#202020", 1.05, 0.5);
          }
          return updated;
        });

        sim.targetSpeed = Math.min(2.15, 1.38 + nextStreak * 0.05);
        sim.hitFlash = 0.7;
        sim.hitFlashColor = "#C5EF54";
        sim.brakeGlow = 0;

        spawnBurst("spark", 14);
        pushPopup(`+${POINTS_PER_CORRECT} XP`, "#C5EF54", "#202020", 1.15);

        if (!willFinishAll && nextLapInfo.currentLap > prevLap) {
          isLapUp = true;
          sim.archZ = 0.08;
          sim.archLabel = `TUR ${nextLapInfo.currentLap}!`;
          sim.archCheckered = true;
          raceAudioRef.current?.playLapComplete();
          spawnBurst("confetti", 32);
          pushPopup(`TUR ${nextLapInfo.currentLap}!`, "#FDE047", "#202020", 1.25, 0.5);
        } else {
          raceAudioRef.current?.playCorrect(nextStreak);
        }

        // Push rivals slightly back to visually sell speeding ahead
        sim.rivals = sim.rivals.map((r) => ({ ...r, z: r.z + 0.09 }));
      } else {
        nextWrong += 1;
        nextLives = Math.max(0, lives - 1);
        nextStreak = 0;
        nextWrongWords = dedupeWords([...wrongWords, activeQuestion.word]);
        setWrongCount(nextWrong);
        setLives(nextLives);
        setStreak(0);
        setWrongWords(nextWrongWords);

        sim.targetSpeed = 0.58;
        sim.shakeAmount = 10;
        sim.brakeGlow = 1;
        sim.hitFlash = 0.85;
        sim.hitFlashColor = "#EF4444";

        spawnBurst("smoke", 12);
        pushPopup("−1 CAN", "#FCA5A5", "#7F1D1D", 1.05);
        raceAudioRef.current?.playWrong();

        // Rivals surge slightly ahead on mistake
        sim.rivals = sim.rivals.map((r) => ({
          ...r,
          z: Math.max(0.18, r.z - 0.09),
        }));
      }

      const feedbackLabel = isLapUp
        ? `🏁 Tur ${nextLapInfo.currentLap} Başladı! +${POINTS_PER_CORRECT} XP`
        : isCorrect
          ? nextStreak >= 3
            ? `🔥 ${nextStreak} Seri! Doğru · +${POINTS_PER_CORRECT} XP`
            : `✓ Doğru! +${POINTS_PER_CORRECT} XP`
          : `✕ Yanlış · Doğrusu: ${correctOption.letter} — ${correctOption.label}`;

      setFeedback({
        selectedLane,
        correctLane: correctOption.lane,
        isCorrect,
        label: feedbackLabel,
        isLapUp,
      });

      const outOfLives = nextLives <= 0;
      const delayMs = isLapUp ? 1300 : isCorrect ? 720 : 1200;

      advanceTimerRef.current = setTimeout(() => {
        if (outOfLives) {
          finishRaceRef.current(
            "lives_out",
            nextCorrect,
            nextWrong,
            nextWrongWords.map((w) => w.id),
            nextScore
          );
          return;
        }

        if (willFinishAll) {
          finishRaceRef.current(
            "completed",
            nextCorrect,
            nextWrong,
            nextWrongWords.map((w) => w.id),
            nextScore
          );
          return;
        }

        setFeedback(null);
        setQuestionIndex(nextIndex);
        simRef.current.gateZ = 0.06;
        simRef.current.gateResolved = false;
        simRef.current.targetSpeed = turboActiveRef.current ? 2.25 : 1.08;
      }, delayMs);
    },
    [
      activeQuestion,
      correctCount,
      isRetryMode,
      lives,
      pushPopup,
      questionIndex,
      score,
      spawnBurst,
      streak,
      totalQuestions,
      wrongCount,
      wrongWords,
    ]
  );

  useEffect(() => {
    evalRef.current = evaluateLane;
  }, [evaluateLane]);

  const steerToLane = useCallback(
    (target: LaneIndex, confirmImmediately = false) => {
      if (phaseRef.current !== "PLAYING" || feedbackRef.current) return;
      raceAudioRef.current?.unlock();
      if (laneRef.current !== target) {
        raceAudioRef.current?.playLaneSwitch();
        setLane(target);
      }
      if (confirmImmediately) {
        evaluateLane(target);
      }
    },
    [evaluateLane]
  );

  const steerDelta = useCallback(
    (delta: -1 | 1) => {
      const next = Math.max(0, Math.min(2, laneRef.current + delta)) as LaneIndex;
      steerToLane(next, false);
    },
    [steerToLane]
  );

  const activateTurbo = useCallback(() => {
    if (phaseRef.current !== "PLAYING") return;
    if (turboActiveRef.current) return;
    setTurboEnergy((prev) => {
      if (prev < TURBO_ENERGY_MAX) return prev;
      raceAudioRef.current?.unlock();
      raceAudioRef.current?.playTurbo();
      setTurboActive(true);
      const sim = simRef.current;
      sim.targetSpeed = 2.35;
      sim.turboFlash = 1;
      sim.hitFlash = 0.55;
      sim.hitFlashColor = "#38BDF8";
      spawnBurst("flame", 18, 0.84);
      pushPopup("⚡ TURBO!", "#38BDF8", "#0C4A6E", 1.25, 0.5);

      if (turboTimerRef.current) clearTimeout(turboTimerRef.current);
      turboTimerRef.current = setTimeout(() => {
        setTurboActive(false);
        simRef.current.targetSpeed = 1.08;
      }, TURBO_DURATION_MS);

      return 0;
    });
  }, [pushPopup, spawnBurst]);

  const startCountdown = useCallback(() => {
    clearTimers();
    raceAudioRef.current?.unlock();
    setPhase("COUNTDOWN");
    setCountdownVal(3);
    simRef.current.archZ = 0.25;
    simRef.current.archLabel = "BAŞLANGIÇ";
    simRef.current.archCheckered = true;
    simRef.current.targetSpeed = 0.3;
    raceAudioRef.current?.playCountdownBeep(false);

    let step = 3;
    const tick = () => {
      step -= 1;
      if (step > 0) {
        setCountdownVal(step as 2 | 1);
        raceAudioRef.current?.playCountdownBeep(false);
        countdownTimerRef.current = setTimeout(tick, 750);
      } else {
        setCountdownVal(0);
        raceAudioRef.current?.playCountdownBeep(true);
        startTimeRef.current = Date.now();
        simRef.current.targetSpeed = 1.08;
        simRef.current.gateZ = 0.06;
        simRef.current.gateResolved = false;
        setPhase("PLAYING");
        countdownTimerRef.current = setTimeout(() => {
          setCountdownVal(3);
        }, 550);
      }
    };

    countdownTimerRef.current = setTimeout(tick, 750);
  }, [clearTimers]);

  const resetRace = useCallback(
    (sourceWords: Word[], retryFlag: boolean, autoStart: boolean) => {
      clearTimers();
      const nextSeed = seed + 7919;
      setSeed(nextSeed);
      const targetLen = retryFlag ? sourceWords.length : TOTAL_QUESTIONS;
      const nextQuestions = buildRaceQuestions(
        sourceWords,
        distractors,
        nextSeed,
        targetLen,
        retryFlag
      );
      setQuestions(nextQuestions);
      setIsRetryMode(retryFlag);
      setQuestionIndex(0);
      setLane(1);
      setScore(0);
      setLives(MAX_LIVES);
      setCorrectCount(0);
      setWrongCount(0);
      setStreak(0);
      setOvertakes(0);
      setWrongWords([]);
      setTurboEnergy(0);
      setTurboActive(false);
      setFeedback(null);
      setFinishedResult(null);
      setEndReason(null);
      setPausedByHidden(false);
      reportedRef.current = false;

      const sim = simRef.current;
      sim.roadScroll = 0;
      sim.speed = 0.35;
      sim.targetSpeed = 0.35;
      sim.playerX = 0;
      sim.playerTilt = 0;
      sim.gateZ = 0.06;
      sim.gateResolved = false;
      sim.shakeAmount = 0;
      sim.brakeGlow = 0;
      sim.hitFlash = 0;
      sim.archZ = null;
      sim.archLabel = null;
      sim.rivals = createInitialRivals();
      sim.particles = [];
      sim.popups = [];

      if (autoStart) {
        startCountdown();
      } else {
        setPhase("TITLE_MENU");
      }
    },
    [clearTimers, distractors, seed, startCountdown]
  );

  const togglePause = useCallback(() => {
    setPhase((prev) => {
      if (prev === "PLAYING") {
        raceAudioRef.current?.setEngineState(0.4, false, false);
        return "PAUSED";
      }
      if (prev === "PAUSED") {
        setPausedByHidden(false);
        return "PLAYING";
      }
      return prev;
    });
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      raceAudioRef.current?.setMuted(next);
      return next;
    });
  }, []);

  // Auto-pause immediately when browser tab is backgrounded
  useEffect(() => {
    const onVisibility = () => {
      if (document.hidden && phaseRef.current === "PLAYING") {
        raceAudioRef.current?.setEngineState(0.4, false, false);
        setPausedByHidden(true);
        setPhase("PAUSED");
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  // Keyboard controls (Arrows, A/D, Space Turbo, Escape/P Pause)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "p" || e.key === "P") {
        if (phaseRef.current === "PLAYING" || phaseRef.current === "PAUSED") {
          e.preventDefault();
          togglePause();
        }
        return;
      }

      if (phaseRef.current !== "PLAYING") return;

      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        steerDelta(-1);
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        steerDelta(1);
      } else if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        activateTurbo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activateTurbo, steerDelta, togglePause]);

  // Main Canvas rAF loop with ResizeObserver HiDPI scaling
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      simRef.current.width = rect.width;
      simRef.current.height = rect.height;
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    let rafId = 0;
    let lastTs = performance.now();

    const loop = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const sim = simRef.current;
      const curPhase = phaseRef.current;
      const activePlay = curPhase === "PLAYING";
      const moving =
        curPhase === "PLAYING" ||
        curPhase === "FINISH_LINE" ||
        curPhase === "TITLE_MENU" ||
        curPhase === "COUNTDOWN";

      if (moving) {
        sim.timeSec += dt;
        const speedLerpTarget =
          curPhase === "TITLE_MENU"
            ? 0.48
            : curPhase === "COUNTDOWN"
              ? 0.16
              : sim.targetSpeed;
        sim.speed += (speedLerpTarget - sim.speed) * Math.min(1, dt * 4.5);
        sim.roadScroll += dt * sim.speed * 0.62;
        sim.wheelPhase += dt * sim.speed * 4.5;
        sim.scarfPhase += dt * (7 + sim.speed * 5.2);

        // Move clouds
        for (const c of sim.clouds) {
          c.x += c.speed * dt;
          if (c.x > 1.15) c.x = -0.15;
        }

        // Smooth lane interpolation + lean tilt
        const desiredX = LANE_CENTERS[laneRef.current];
        const dx = desiredX - sim.playerX;
        sim.playerX += dx * Math.min(1, dt * 13);
        sim.playerTilt = Math.max(-0.22, Math.min(0.22, dx * 0.55));

        // Update gate progression only while actively playing & awaiting answer
        if (activePlay && !sim.gateResolved && !feedbackRef.current) {
          const gateDurSec = getGateDurationMs(difficultyRef.current) / 1000;
          const boostMul = turboActiveRef.current ? 1.28 : 1.0;
          sim.gateZ += (dt / gateDurSec) * boostMul;
          if (gateBarRef.current) {
            const pct = Math.max(0, Math.min(100, (1 - sim.gateZ) * 100));
            gateBarRef.current.style.transform = `scaleX(${pct / 100})`;
          }
          if (sim.gateZ >= 0.96) {
            evalRef.current(laneRef.current);
          }
        } else if (gateBarRef.current) {
          gateBarRef.current.style.transform = `scaleX(${feedbackRef.current ? 0 : 1})`;
        }

        // Checkered gantry arch approaching camera
        if (sim.archZ !== null) {
          sim.archZ += dt * Math.max(0.35, sim.speed * 0.52);
          if (sim.archZ > 1.18) {
            sim.archZ = null;
          }
        }

        // Rival kart AI, overtaking detection & bump collision sparks
        for (const r of sim.rivals) {
          const rSpeed = activePlay
            ? (sim.speed - 0.85) * 0.28 + r.speedOffset + (turboActiveRef.current ? 0.36 : 0)
            : 0.04;
          const prevZ = r.z;
          r.z += rSpeed * dt;
          r.bumpTimer = Math.max(0, r.bumpTimer - dt);

          // Gently drift toward target lane
          const rTargetX = LANE_CENTERS[r.targetLane];
          r.x += (rTargetX - r.x) * Math.min(1, dt * 3.2);

          // Detect overtake when player surges past a rival!
          if (activePlay && prevZ < 0.84 && r.z >= 0.84 && !r.passedPlayer) {
            r.passedPlayer = true;
            setOvertakes((n) => n + 1);
            raceAudioRef.current?.playOvertake();
            pushPopup("SOLLADIN!", "#FDE047", "#202020", 0.95);
            spawnBurst("spark", 6);
          }

          // Gentle bump spark if close beside player lane
          if (
            activePlay &&
            Math.abs(r.z - 0.82) < 0.055 &&
            Math.abs(r.x - sim.playerX) < 0.32 &&
            r.bumpTimer <= 0
          ) {
            r.bumpTimer = 0.6;
            sim.shakeAmount = Math.max(sim.shakeAmount, 4.5);
            spawnBurst("spark", 5);
          }

          if (r.z > 1.12) {
            r.z = 0.1 + Math.random() * 0.12;
            r.lane = Math.floor(Math.random() * 3) as LaneIndex;
            r.targetLane = r.lane;
            r.x = LANE_CENTERS[r.lane];
            r.passedPlayer = false;
          } else if (r.z < 0.07) {
            r.z = 0.08;
            r.passedPlayer = false;
          }
        }

        // Continuous turbo exhaust flames
        if (turboActiveRef.current && Math.random() < 0.65) {
          const w = sim.width;
          const h = sim.height;
          sim.particles.push({
            x: w * 0.5 + sim.playerX * (w * 0.43) + (Math.random() - 0.5) * 32,
            y: h * 0.82,
            vx: (Math.random() - 0.5) * 40,
            vy: 80 + Math.random() * 120,
            life: 0.25 + Math.random() * 0.16,
            maxLife: 0.41,
            size: 5 + Math.random() * 4,
            color: Math.random() > 0.45 ? "#38BDF8" : "#FDE047",
            kind: "flame",
          });
        }

        // Sync engine hum cleanly to speed & active play state
        raceAudioRef.current?.setEngineState(
          sim.speed,
          turboActiveRef.current,
          activePlay && !mutedRef.current
        );
      } else {
        raceAudioRef.current?.setEngineState(0.4, false, false);
      }

      // Decay flashes & shake smoothly
      sim.shakeAmount = Math.max(0, sim.shakeAmount - dt * 24);
      sim.brakeGlow = Math.max(0, sim.brakeGlow - dt * 1.8);
      sim.hitFlash = Math.max(0, sim.hitFlash - dt * 2.2);
      sim.turboFlash = Math.max(0, sim.turboFlash - dt * 2.4);

      // Update particles & floating popups
      for (let i = sim.particles.length - 1; i >= 0; i -= 1) {
        const p = sim.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          sim.particles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === "confetti") {
          p.vx *= 0.99;
        }
      }

      for (let i = sim.popups.length - 1; i >= 0; i -= 1) {
        const pop = sim.popups[i];
        pop.life -= dt;
        if (pop.life <= 0) {
          sim.popups.splice(i, 1);
        }
      }

      const curve = getTrackCurveAt(sim.roadScroll);
      const fb = feedbackRef.current;

      renderKartTrack(ctx, sim.width, sim.height, {
        roadScroll: sim.roadScroll,
        speed: sim.speed,
        curve,
        playerX: sim.playerX,
        playerTilt: sim.playerTilt,
        wheelPhase: sim.wheelPhase,
        scarfPhase: sim.scarfPhase,
        shakeAmount: sim.shakeAmount,
        brakeGlow: sim.brakeGlow,
        turboActive: turboActiveRef.current,
        turboFlash: sim.turboFlash,
        selectedLane: laneRef.current,
        gateZ: sim.gateZ,
        gateVisible: activePlay || curPhase === "PAUSED",
        gateFeedback: fb
          ? {
              selectedLane: fb.selectedLane,
              correctLane: fb.correctLane,
              isCorrect: fb.isCorrect,
            }
          : null,
        archZ: sim.archZ,
        archLabel: sim.archLabel,
        archCheckered: sim.archCheckered,
        rivals: sim.rivals,
        particles: sim.particles,
        popups: sim.popups,
        clouds: sim.clouds,
        hitFlash: sim.hitFlash,
        hitFlashColor: sim.hitFlashColor,
        timeSec: sim.timeSec,
      });

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [pushPopup, spawnBurst]);

  const reward = finishedResult ? calcReward(finishedResult) : null;
  const accuracyPct =
    correctCount + wrongCount > 0
      ? Math.round((correctCount / (correctCount + wrongCount)) * 100)
      : 0;
  const rewardSummary = getRaceRewardSummary(currentRank, accuracyPct, endReason);
  const turboReady = turboEnergy >= TURBO_ENERGY_MAX && !turboActive;

  return (
    <div className="kr-root">
      {/* Compact Warm Top HUD */}
      <header className="kr-topbar">
        <div className="kr-topbar-left">
          <button
            type="button"
            onClick={() => {
              clearTimers();
              raceAudioRef.current?.setEngineState(0.4, false, false);
              onBack();
            }}
            className="kr-icon-btn"
            aria-label="Oyunlara dön"
          >
            <ArrowLeft size={18} strokeWidth={2.5} />
          </button>

          <div className="kr-lap-badge" aria-label={`Tur ${lapInfo.currentLap} / ${lapInfo.totalLaps}`}>
            <Flag size={13} strokeWidth={2.8} />
            <span>
              {isRetryMode ? "TEKRAR" : `TUR ${lapInfo.currentLap}/${lapInfo.totalLaps}`}
            </span>
          </div>

          <div className="kr-rank-badge" aria-label={`Sıralama ${currentRank} / ${TOTAL_RACERS}`}>
            <Trophy size={13} strokeWidth={2.6} />
            <span>{currentRank}./{TOTAL_RACERS}</span>
          </div>
        </div>

        <div className="kr-progress-wrap" aria-hidden="true">
          <div className="kr-progress-track">
            <div
              className="kr-progress-fill"
              style={{ width: `${Math.round(lapInfo.overallProgress * 100)}%` }}
            />
          </div>
        </div>

        <div className="kr-topbar-right">
          <span
            key={scoreBumpKey}
            className={`kr-stat-chip kr-stat-chip--score ${scoreBumpKey > 0 ? "kr-bump" : ""}`}
            aria-label={`Skor: ${score}`}
          >
            {score} XP
          </span>

          <span className="kr-stat-chip kr-stat-chip--ok" aria-label={`Doğru: ${correctCount}`}>
            ✓ {correctCount}
          </span>

          <span className="kr-hearts" aria-label={`Kalan can: ${lives}`}>
            {Array.from({ length: MAX_LIVES }).map((_, i) => (
              <Heart
                key={i}
                size={16}
                strokeWidth={2.2}
                fill={i < lives ? "#EA4C3A" : "transparent"}
                color={i < lives ? "#EA4C3A" : "#C4B59E"}
              />
            ))}
          </span>

          <button
            type="button"
            onClick={toggleMute}
            className="kr-icon-btn"
            aria-label={muted ? "Sesi aç" : "Sesi kapat"}
          >
            {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
          </button>

          {phase === "PLAYING" || phase === "PAUSED" ? (
            <button
              type="button"
              onClick={togglePause}
              className="kr-icon-btn"
              aria-label={phase === "PAUSED" ? "Devam et" : "Duraklat ve yardım"}
            >
              {phase === "PAUSED" ? <Play size={18} /> : <Pause size={18} />}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setPhase("PAUSED")}
              className="kr-icon-btn"
              aria-label="Yardım"
            >
              <HelpCircle size={18} />
            </button>
          )}
        </div>
      </header>

      {/* Cream Question Card pinned cleanly above the track */}
      {activeQuestion && (phase === "PLAYING" || phase === "PAUSED" || phase === "COUNTDOWN") && (
        <section className="kr-question-strip" aria-live="polite">
          <div className="kr-question-card">
            <div className="kr-question-meta">
              <span>
                Soru {lapInfo.questionInLap}/{lapInfo.questionsInLap}
              </span>
              <span className="kr-turbo-mini" aria-label={`Turbo enerjisi %${turboEnergy}`}>
                <Zap size={12} fill={turboReady || turboActive ? "#EA6A3A" : "none"} />
                <span className="kr-turbo-mini-track">
                  <span
                    className={`kr-turbo-mini-fill ${turboReady || turboActive ? "is-ready" : ""}`}
                    style={{ width: `${turboActive ? 100 : turboEnergy}%` }}
                  />
                </span>
                <span>{turboActive ? "AKTİF" : `${turboEnergy}%`}</span>
              </span>
            </div>
            <h1 className="kr-question-title">
              {activeQuestion.promptPrefix}{" "}
              <span className="kr-question-highlight">{activeQuestion.promptHighlight}</span>{" "}
              {activeQuestion.promptSuffix}
            </h1>
          </div>
        </section>
      )}

      {/* Pseudo-3D Racing Track Stage */}
      <div className="kr-stage">
        <div className="kr-gate-bar" aria-hidden="true">
          <div ref={gateBarRef} className="kr-gate-bar-fill" />
        </div>

        <canvas ref={canvasRef} className="kr-canvas" aria-label="Kart yarışı pisti" />

        {/* Overhead 3-Lane Answer Signboards */}
        {activeQuestion && (phase === "PLAYING" || phase === "PAUSED") && (
          <div className="kr-lanes-overlay" role="group" aria-label="Cevap şeritleri">
            {activeQuestion.options.map((opt) => {
              const isSelected = lane === opt.lane;
              let stateClass = "";
              let statusText = "";
              if (feedback) {
                if (opt.isCorrect) {
                  stateClass = "kr-lane-sign--correct";
                  statusText = "✓ Doğru";
                } else if (opt.lane === feedback.selectedLane && !feedback.isCorrect) {
                  stateClass = "kr-lane-sign--wrong";
                  statusText = "✕ Yanlış";
                } else {
                  stateClass = "kr-lane-sign--muted";
                }
              } else if (isSelected) {
                stateClass = "kr-lane-sign--active";
                statusText = "Seçili";
              }

              return (
                <button
                  key={`${activeQuestion.id}_${opt.lane}`}
                  type="button"
                  disabled={Boolean(feedback) || phase !== "PLAYING"}
                  onPointerDown={(e) => {
                    e.preventDefault();
                    pointerLockRef.current = true;
                    steerToLane(opt.lane, true);
                  }}
                  onClick={() => {
                    if (pointerLockRef.current) {
                      pointerLockRef.current = false;
                      return;
                    }
                    steerToLane(opt.lane, true);
                  }}
                  className={`kr-lane-sign ${stateClass}`}
                  aria-label={`${opt.letter} şeridi: ${opt.label}`}
                >
                  <span className="kr-lane-key">ŞERİT {opt.letter}</span>
                  <span className="kr-lane-label">{opt.label}</span>
                  {statusText && <span className="kr-lane-indicator">{statusText}</span>}
                </button>
              );
            })}
          </div>
        )}

        {/* Toast Feedback */}
        {feedback && phase === "PLAYING" && (
          <div
            role="status"
            aria-live="polite"
            className={`kr-toast ${
              feedback.isLapUp
                ? "kr-toast--lap"
                : feedback.isCorrect
                  ? "kr-toast--correct"
                  : "kr-toast--wrong"
            }`}
          >
            {feedback.label}
          </div>
        )}

        {/* 3 - 2 - 1 - BAŞLA Countdown Gantry Overlay */}
        {phase === "COUNTDOWN" && (
          <div className="kr-countdown-layer" aria-live="assertive">
            <div className="kr-lights-box" aria-hidden="true">
              <span className={`kr-light ${countdownVal <= 3 && countdownVal > 0 ? "is-red" : countdownVal === 0 ? "is-green" : ""}`} />
              <span className={`kr-light ${countdownVal <= 2 && countdownVal > 0 ? "is-amber" : countdownVal === 0 ? "is-green" : ""}`} />
              <span className={`kr-light ${countdownVal === 0 ? "is-green" : ""}`} />
            </div>
            <div key={countdownVal} className="kr-countdown-text">
              {countdownVal === 0 ? "BAŞLA!" : countdownVal}
            </div>
          </div>
        )}

        {/* Touch-First Bottom Controls (<, > and ⚡ Turbo) */}
        {(phase === "PLAYING" || phase === "COUNTDOWN") && (
          <div className="kr-controls">
            <div className="kr-steer-group">
              <button
                type="button"
                disabled={lane === 0 || Boolean(feedback) || phase !== "PLAYING"}
                onPointerDown={(e) => {
                  e.preventDefault();
                  steerDelta(-1);
                }}
                aria-label="Sol şeride geç"
                className="kr-steer-btn"
              >
                <ChevronLeft size={34} strokeWidth={3} />
              </button>
              <button
                type="button"
                disabled={lane === 2 || Boolean(feedback) || phase !== "PLAYING"}
                onPointerDown={(e) => {
                  e.preventDefault();
                  steerDelta(1);
                }}
                aria-label="Sağ şeride geç"
                className="kr-steer-btn"
              >
                <ChevronRight size={34} strokeWidth={3} />
              </button>
            </div>

            <button
              type="button"
              disabled={!turboReady && !turboActive}
              onPointerDown={(e) => {
                e.preventDefault();
                activateTurbo();
              }}
              aria-label={
                turboActive
                  ? "Turbo aktif"
                  : turboReady
                    ? "Turbo kullan"
                    : `Turbo doluyor: %${turboEnergy}`
              }
              className={`kr-turbo-btn ${
                turboActive
                  ? "kr-turbo-btn--active"
                  : turboReady
                    ? "kr-turbo-btn--ready"
                    : "kr-turbo-btn--charging"
              }`}
            >
              <span
                className="kr-turbo-fill"
                style={{ width: `${turboActive ? 100 : turboEnergy}%` }}
                aria-hidden="true"
              />
              <span className="kr-turbo-content">
                <Zap size={22} fill={turboReady || turboActive ? "#FDE047" : "none"} />
                <span>Turbo</span>
                <span className="kr-turbo-sub">
                  {turboActive ? "AKTİF!" : turboReady ? "HAZIR" : `%${turboEnergy}`}
                </span>
              </span>
            </button>
          </div>
        )}
      </div>

      {/* TITLE MENU Overlay */}
      {phase === "TITLE_MENU" && (
        <div className="kr-overlay" role="dialog" aria-modal="true" aria-labelledby="kr-title-heading">
          <div className="kr-modal kr-modal--title">
            <div className="kr-cover-frame">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/games/cover-kart-yarisi.jpg"
                alt="Kart Yarışı kapak görseli"
                referrerPolicy="no-referrer"
                className="kr-cover-img"
              />
            </div>

            <h1 id="kr-title-heading" className="kr-modal-title">
              Kart Yarışı
            </h1>
            <p className="kr-modal-sub">
              3 şeritli pistte doğru cevaba sür, Turbo enerjisini doldur ve rakipleri sollayıp bitiş bayrağını kap!
            </p>

            <div className="kr-info-strip">
              <div className="kr-info-box">
                <span className="kr-info-val">3 Tur</span>
                <span className="kr-info-lbl">{totalQuestions} soru</span>
              </div>
              <div className="kr-info-box">
                <span className="kr-info-val">A · B · C</span>
                <span className="kr-info-lbl">3 şerit</span>
              </div>
              <div className="kr-info-box">
                <span className="kr-info-val">⚡ Turbo</span>
                <span className="kr-info-lbl">2 doğruda dolar</span>
              </div>
            </div>

            <button
              type="button"
              onClick={startCountdown}
              className="kr-action-btn kr-action-btn--primary"
            >
              <Play size={19} fill="currentColor" />
              Yarışı Başlat!
            </button>
            <button
              type="button"
              onClick={onBack}
              className="kr-action-btn kr-action-btn--cream"
            >
              Oyunlara Dön
            </button>
          </div>
        </div>
      )}

      {/* PAUSED / HELP Modal */}
      {phase === "PAUSED" && (
        <div
          className="kr-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kr-help-title"
          onClick={togglePause}
        >
          <div className="kr-modal" onClick={(e) => e.stopPropagation()}>
            <h2 id="kr-help-title" className="kr-modal-title">
              {pausedByHidden ? "Yarış Duraklatıldı" : "Nasıl Oynanır?"}
            </h2>
            <p className="kr-modal-sub">
              {pausedByHidden
                ? "Sekme arka plana geçtiği için yarış güvenle durduruldu."
                : "Kısa kontroller ve yarış kuralları:"}
            </p>
            <ol className="kr-steps-list">
              <li className="kr-step-item">
                <span className="kr-step-num">1</span>
                <span>Üstteki soruyu oku ve A, B veya C şeridindeki doğru cevabı bul.</span>
              </li>
              <li className="kr-step-item">
                <span className="kr-step-num">2</span>
                <span>
                  Klavyede <strong>A / D</strong> veya <strong>Sol / Sağ ok</strong>, mobilde{" "}
                  <strong>&lt; &gt;</strong> butonlarını kullan. İstersen doğrudan şerit tabelasına dokun!
                </span>
              </li>
              <li className="kr-step-item">
                <span className="kr-step-num">3</span>
                <span>
                  Her doğru cevap <strong>+10 XP</strong> ve Turbo enerjisi kazandırır. %100 dolunca{" "}
                  <strong>Space</strong> veya <strong>⚡ Turbo</strong> ile rakipleri solla!
                </span>
              </li>
            </ol>
            <div className="kr-result-actions">
              <button
                type="button"
                onClick={togglePause}
                className="kr-action-btn kr-action-btn--primary"
              >
                <Play size={18} fill="currentColor" />
                Yarışa Dön
              </button>
              <button
                type="button"
                onClick={() => resetRace(words, false, true)}
                className="kr-action-btn kr-action-btn--cream"
              >
                <RotateCcw size={17} />
                Baştan Başlat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Race Result Podium Screen */}
      {phase === "GAME_OVER" && finishedResult && reward && (
        <div
          className="kr-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kr-result-title"
        >
          <div className="kr-modal">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={
                endReason === "completed" && reward.stars >= 2
                  ? GAME_MASCOT_ASSETS.celebratingSrc
                  : endReason === "lives_out"
                    ? GAME_MASCOT_ASSETS.thinkingSrc
                    : GAME_MASCOT_ASSETS.happySrc
              }
              alt="Maskot baykuş"
              referrerPolicy="no-referrer"
              className="kr-modal-mascot"
            />
            <div className="kr-result-header">
              <span className={`kr-reward-tag kr-reward-tag--${rewardSummary.tone}`}>
                <Trophy size={14} />
                {rewardSummary.badge}
              </span>
              <h2 id="kr-result-title" className="kr-modal-title">
                {endReason === "lives_out"
                  ? "Yarış Sona Erdi"
                  : wrongWords.length === 0
                    ? "Kusursuz Şampiyonluk!"
                    : "Bitiş Çizgisine Ulaştın!"}
              </h2>
              <p className="kr-modal-sub">{rewardSummary.title}</p>
            </div>

            <div className="kr-stats-grid">
              <div className="kr-stat-tile kr-stat-tile--orange">
                <span className="kr-tile-label">Sıra</span>
                <span className="kr-tile-value">{currentRank}. / {TOTAL_RACERS}</span>
              </div>
              <div className="kr-stat-tile kr-stat-tile--lime">
                <span className="kr-tile-label">Toplam XP</span>
                <span className="kr-tile-value">+{reward.xp}</span>
              </div>
              <div className="kr-stat-tile kr-stat-tile--green">
                <span className="kr-tile-label">Doğru</span>
                <span className="kr-tile-value">{correctCount}</span>
              </div>
              <div className="kr-stat-tile kr-stat-tile--red">
                <span className="kr-tile-label">Yanlış</span>
                <span className="kr-tile-value">{wrongCount}</span>
              </div>
              <div className="kr-stat-tile">
                <span className="kr-tile-label">Doğruluk</span>
                <span className="kr-tile-value">%{accuracyPct}</span>
              </div>
              <div className="kr-stat-tile kr-stat-tile--amber">
                <span className="kr-tile-label">Yıldız</span>
                <span className="kr-tile-value">
                  <Star size={16} fill="#E59E0B" color="#E59E0B" />
                  {reward.stars}
                </span>
              </div>
            </div>

            {wrongWords.length > 0 && (
              <div className="kr-wrong-list">
                <div className="kr-wrong-title">
                  Zorlandığın Kelimeler ({wrongWords.length})
                </div>
                {wrongWords.map((w) => (
                  <div key={w.id} className="kr-wrong-row">
                    <div>
                      <div className="kr-wrong-en">{w.en}</div>
                      <div className="kr-wrong-tr">{w.tr}</div>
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

            <div className="kr-result-actions">
              <button
                type="button"
                onClick={() => resetRace(words, false, true)}
                className="kr-action-btn kr-action-btn--primary"
              >
                <RotateCcw size={17} />
                Yeni Yarış Başlat
              </button>
              <button
                type="button"
                onClick={() => resetRace(wrongWords, true, true)}
                disabled={wrongWords.length === 0}
                className="kr-action-btn kr-action-btn--lime"
              >
                Yanlışlarımla Tekrar Oyna
                {wrongWords.length > 0 ? ` (${wrongWords.length})` : ""}
              </button>
              <button
                type="button"
                onClick={onOtherGame}
                className="kr-action-btn kr-action-btn--cream"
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
