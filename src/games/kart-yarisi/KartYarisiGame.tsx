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
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
import AddToNotebookButton from "@/components/AddToNotebookButton";
import { useArcadeGameOnResult } from "@/components/games/ArcadeGameContext";
import { createGameAudio } from "@/games/audio";
import { GAME_MASCOT_ASSETS, type Difficulty, type GameResult, type Word } from "@/games/types";
import { calcReward } from "@/games/utils";
import {
  MAX_LIVES,
  POINTS_PER_CORRECT,
  QUESTIONS_PER_LAP,
  TOTAL_LAPS,
  TOTAL_QUESTIONS,
  TURBO_DURATION_MS,
  buildRaceQuestions,
  getGateDurationMs,
  getInitialRaceSeed,
  getLapFromIndex,
  type LaneIndex,
  type RaceQuestion,
} from "./logic";
import "./KartYarisiGame.css";

export interface KartYarisiGameProps {
  words: Word[];
  distractors?: Word[];
  difficulty?: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

interface RivalKart {
  lane: LaneIndex;
  /** Depth along road: 0 = far horizon, 1 = right beside player, >1 = behind camera */
  z: number;
  speedOffset: number;
  bodyColor: string;
  trimColor: string;
  helmetColor: string;
  wobblePhase: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: "flame" | "smoke" | "spark" | "confetti";
}

interface Cloud {
  x: number; // 0..1 fraction
  y: number; // 0..0.3 fraction
  scale: number;
  speed: number;
}

interface FeedbackState {
  selectedLane: LaneIndex;
  correctLane: LaneIndex;
  isCorrect: boolean;
  label: string;
  isLapUp: boolean;
}

const LANE_CENTERS = [-0.62, 0, 0.62] as const;

function createInitialRivals(): RivalKart[] {
  return [
    { lane: 0, z: 0.42, speedOffset: 0.018, bodyColor: "#2563EB", trimColor: "#93C5FD", helmetColor: "#FACC15", wobblePhase: 0.4 },
    { lane: 2, z: 0.62, speedOffset: -0.012, bodyColor: "#10B981", trimColor: "#A7F3D0", helmetColor: "#FFFFFF", wobblePhase: 1.9 },
    { lane: 1, z: 0.31, speedOffset: 0.025, bodyColor: "#F59E0B", trimColor: "#FEF08A", helmetColor: "#EF4444", wobblePhase: 3.1 },
    { lane: 0, z: 0.76, speedOffset: -0.02, bodyColor: "#8B5CF6", trimColor: "#DDD6FE", helmetColor: "#F472B6", wobblePhase: 4.5 },
  ];
}

function createInitialClouds(): Cloud[] {
  return [
    { x: 0.12, y: 0.08, scale: 0.95, speed: 0.008 },
    { x: 0.42, y: 0.05, scale: 1.15, speed: 0.006 },
    { x: 0.74, y: 0.1, scale: 0.85, speed: 0.01 },
    { x: 0.91, y: 0.06, scale: 0.7, speed: 0.007 },
  ];
}

function playTurboWhoosh(muted: boolean): void {
  if (muted || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(180, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(640, ctx.currentTime + 0.18);
    osc.frequency.exponentialRampToValueAtTime(320, ctx.currentTime + 0.38);
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.42);
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Ignore audio errors
  }
}

export default function KartYarisiGame({
  words,
  distractors = [],
  difficulty = "medium",
  onBack,
  onOtherGame,
}: KartYarisiGameProps) {
  const onGameResult = useArcadeGameOnResult();
  const audio = useMemo(() => createGameAudio(), []);

  const [seed, setSeed] = useState<number>(() => getInitialRaceSeed(words, difficulty));
  const [questions, setQuestions] = useState<RaceQuestion[]>(() =>
    buildRaceQuestions(words, distractors, getInitialRaceSeed(words, difficulty), TOTAL_QUESTIONS, false)
  );
  const [isRetryMode, setIsRetryMode] = useState(false);

  const [questionIndex, setQuestionIndex] = useState(0);
  const [lane, setLane] = useState<LaneIndex>(1);
  const [score, setScore] = useState(0);
  const [scoreBumpKey, setScoreBumpKey] = useState(0);
  const [lives, setLives] = useState(MAX_LIVES);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [wrongWords, setWrongWords] = useState<Word[]>([]);

  const [turboCharges, setTurboCharges] = useState(0);
  const [turboActive, setTurboActive] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [muted, setMuted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [finishedResult, setFinishedResult] = useState<GameResult | null>(null);
  const [endReason, setEndReason] = useState<"completed" | "lives_out" | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gateBarRef = useRef<HTMLDivElement | null>(null);
  const pointerLockRef = useRef(false);
  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turboTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Simulation refs shared cleanly with the rAF loop (zero React re-renders per frame)
  const simRef = useRef({
    roadScroll: 0,
    speed: 1.0,
    targetSpeed: 1.0,
    playerX: 0, // interpolated lane center (-0.62, 0, 0.62)
    targetLane: 1 as LaneIndex,
    curve: 0,
    curveTime: 0,
    gateZ: 0.08, // 0 = horizon, 1 = player bumper
    gateRushing: false,
    gateResolved: false,
    turboUntil: 0,
    slowUntil: 0,
    hitFlash: 0,
    correctFlash: 0,
    shakeTime: 0,
    bannerUntil: 0,
    bannerText: "",
    rivals: createInitialRivals(),
    particles: [] as Particle[],
    clouds: createInitialClouds(),
    reducedMotion: false,
  });

  // Live mirrors for rAF callbacks
  const stateRef = useRef({
    questionIndex,
    questions,
    score,
    lives,
    correctCount,
    wrongCount,
    wrongWords,
    turboCharges,
    showHelp,
    finished: false,
    muted,
    difficulty,
  });

  useEffect(() => {
    stateRef.current = {
      questionIndex,
      questions,
      score,
      lives,
      correctCount,
      wrongCount,
      wrongWords,
      turboCharges,
      showHelp,
      finished: Boolean(finishedResult),
      muted,
      difficulty,
    };
  }, [
    questionIndex,
    questions,
    score,
    lives,
    correctCount,
    wrongCount,
    wrongWords,
    turboCharges,
    showHelp,
    finishedResult,
    muted,
    difficulty,
  ]);

  const totalQuestions = questions.length;
  const activeQuestion = questions[questionIndex] ?? null;
  const currentLap = isRetryMode ? 1 : getLapFromIndex(correctCount);
  const progressPct =
    totalQuestions > 0 ? Math.min(100, Math.round((questionIndex / totalQuestions) * 100)) : 0;

  useEffect(() => {
    startTimeRef.current = Date.now();
    if (typeof window !== "undefined") {
      simRef.current.reducedMotion = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
    }
    queueMicrotask(() => {
      setMuted(audio.isMuted());
    });
    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      if (turboTimerRef.current) clearTimeout(turboTimerRef.current);
    };
  }, [audio]);

  const finishRace = useCallback(
    (
      reason: "completed" | "lives_out",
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

  const spawnParticles = useCallback(
    (kind: Particle["kind"], count: number, originXNorm: number, originYNorm: number) => {
      if (simRef.current.reducedMotion && kind !== "confetti") return;
      const list = simRef.current.particles;
      for (let i = 0; i < count; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        if (kind === "flame") {
          list.push({
            x: originXNorm + (Math.random() - 0.5) * 0.04,
            y: originYNorm,
            vx: (Math.random() - 0.5) * 0.08,
            vy: 0.25 + Math.random() * 0.28,
            life: 0,
            maxLife: 0.28 + Math.random() * 0.18,
            size: 5 + Math.random() * 8,
            color: i % 2 === 0 ? "#FDE047" : "#38BDF8",
            kind,
          });
        } else if (kind === "smoke") {
          list.push({
            x: originXNorm + (Math.random() - 0.5) * 0.06,
            y: originYNorm,
            vx: (Math.random() - 0.5) * 0.14,
            vy: -0.08 - Math.random() * 0.14,
            life: 0,
            maxLife: 0.5 + Math.random() * 0.3,
            size: 8 + Math.random() * 12,
            color: i % 2 === 0 ? "#94A3B8" : "#CBD5E1",
            kind,
          });
        } else if (kind === "spark") {
          list.push({
            x: originXNorm,
            y: originYNorm,
            vx: Math.cos(angle) * (0.12 + Math.random() * 0.25),
            vy: Math.sin(angle) * (0.12 + Math.random() * 0.25),
            life: 0,
            maxLife: 0.35 + Math.random() * 0.2,
            size: 3 + Math.random() * 4,
            color: i % 2 === 0 ? "#FDE047" : "#34D399",
            kind,
          });
        } else {
          const palette = ["#F43F5E", "#FDE047", "#34D399", "#38BDF8", "#A78BFA"];
          list.push({
            x: originXNorm + (Math.random() - 0.5) * 0.5,
            y: originYNorm + (Math.random() - 0.5) * 0.15,
            vx: (Math.random() - 0.5) * 0.35,
            vy: -0.25 - Math.random() * 0.3,
            life: 0,
            maxLife: 1.0 + Math.random() * 0.6,
            size: 5 + Math.random() * 6,
            color: palette[i % palette.length],
            kind,
          });
        }
      }
      if (list.length > 140) {
        list.splice(0, list.length - 140);
      }
    },
    []
  );

  const activateTurbo = useCallback(() => {
    const snap = stateRef.current;
    if (snap.finished || snap.showHelp || snap.turboCharges <= 0) return;
    const now = performance.now();
    simRef.current.turboUntil = now + TURBO_DURATION_MS;
    simRef.current.targetSpeed = 2.15;
    simRef.current.shakeTime = 0.22;
    setTurboCharges((c) => Math.max(0, c - 1));
    setTurboActive(true);
    playTurboWhoosh(snap.muted);
    // Overtake rivals dramatically
    simRef.current.rivals = simRef.current.rivals.map((r) => ({
      ...r,
      z: Math.min(1.08, r.z + 0.16),
    }));
    spawnParticles("spark", 18, 0.5 + simRef.current.playerX * 0.28, 0.8);
    if (turboTimerRef.current) clearTimeout(turboTimerRef.current);
    turboTimerRef.current = setTimeout(() => {
      setTurboActive(false);
    }, TURBO_DURATION_MS);
  }, [spawnParticles]);

  const evaluateGateCrossing = useCallback(
    (chosenLane: LaneIndex) => {
      const snap = stateRef.current;
      const q = snap.questions[snap.questionIndex];
      if (!q || snap.finished || simRef.current.gateResolved) return;

      simRef.current.gateResolved = true;
      simRef.current.gateRushing = false;
      const chosenOption = q.options[chosenLane];
      const correctOption = q.options.find((o) => o.isCorrect) ?? q.options[0];
      const now = performance.now();
      const playerNormX = 0.5 + simRef.current.playerX * 0.28;

      if (chosenOption.isCorrect) {
        const nextCorrect = snap.correctCount + 1;
        const nextScore = snap.score + POINTS_PER_CORRECT;
        const isLapUp = !isRetryMode && nextCorrect > 0 && nextCorrect % QUESTIONS_PER_LAP === 0 && nextCorrect < TOTAL_QUESTIONS;

        setScore(nextScore);
        setCorrectCount(nextCorrect);
        setScoreBumpKey((k) => k + 1);
        setTurboCharges((c) => Math.min(3, c + 1));
        setFeedback({
          selectedLane: chosenLane,
          correctLane: correctOption.lane,
          isCorrect: true,
          label: isLapUp
            ? `LAP ${getLapFromIndex(nextCorrect)} BAŞLADI! +${POINTS_PER_CORRECT} XP`
            : `+${POINTS_PER_CORRECT} XP · Turbo Hazır! ⚡`,
          isLapUp,
        });

        simRef.current.correctFlash = 1;
        simRef.current.turboUntil = Math.max(simRef.current.turboUntil, now + 950);
        audio.sfx("correct");
        if (isLapUp) {
          simRef.current.bannerUntil = now + 1800;
          simRef.current.bannerText = `LAP ${getLapFromIndex(nextCorrect)}!`;
          spawnParticles("confetti", 34, 0.5, 0.45);
        } else {
          spawnParticles("spark", 14, playerNormX, 0.72);
        }
        // Push rivals back slightly (player pulls ahead)
        simRef.current.rivals = simRef.current.rivals.map((r) => {
          const nextZ = r.z + 0.14;
          if (nextZ > 1.18) {
            return {
              ...r,
              z: 0.12 + Math.random() * 0.16,
              lane: ((r.lane + 1 + Math.floor(Math.random() * 2)) % 3) as LaneIndex,
            };
          }
          return { ...r, z: nextZ };
        });

        if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = setTimeout(() => {
          const nextIdx = snap.questionIndex + 1;
          if (nextIdx >= snap.questions.length) {
            spawnParticles("confetti", 40, 0.5, 0.4);
            finishRace("completed", nextCorrect, snap.wrongCount, nextScore, snap.wrongWords);
            return;
          }
          setQuestionIndex(nextIdx);
          setFeedback(null);
          simRef.current.gateZ = 0.04;
          simRef.current.gateResolved = false;
        }, isLapUp ? 1250 : 880);
      } else {
        const nextWrong = snap.wrongCount + 1;
        const nextLives = Math.max(0, snap.lives - 1);
        const alreadyInWrong = snap.wrongWords.some((w) => w.id === q.word.id);
        const nextWrongWords = alreadyInWrong ? snap.wrongWords : [...snap.wrongWords, q.word];

        setWrongCount(nextWrong);
        setLives(nextLives);
        setWrongWords(nextWrongWords);
        setFeedback({
          selectedLane: chosenLane,
          correctLane: correctOption.lane,
          isCorrect: false,
          label: `Doğrusu: ${correctOption.letter}) ${correctOption.label}`,
          isLapUp: false,
        });

        simRef.current.slowUntil = now + 1100;
        simRef.current.hitFlash = 1;
        simRef.current.shakeTime = 0.34;
        audio.sfx("wrong");
        spawnParticles("smoke", 16, playerNormX, 0.8);

        // Rivals surge ahead!
        simRef.current.rivals = simRef.current.rivals.map((r) => ({
          ...r,
          z: Math.max(0.2, r.z - 0.14),
        }));

        if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = setTimeout(() => {
          if (nextLives <= 0) {
            finishRace("lives_out", snap.correctCount, nextWrong, snap.score, nextWrongWords);
            return;
          }
          const nextIdx = snap.questionIndex + 1;
          if (nextIdx >= snap.questions.length) {
            finishRace("completed", snap.correctCount, nextWrong, snap.score, nextWrongWords);
            return;
          }
          setQuestionIndex(nextIdx);
          setFeedback(null);
          simRef.current.gateZ = 0.04;
          simRef.current.gateResolved = false;
        }, 1250);
      }
    },
    [audio, finishRace, isRetryMode, spawnParticles]
  );

  const steerToLane = useCallback((nextLane: LaneIndex, rushGate = false) => {
    const snap = stateRef.current;
    if (snap.finished || snap.showHelp || simRef.current.gateResolved) return;
    setLane(nextLane);
    simRef.current.targetLane = nextLane;
    if (rushGate) {
      simRef.current.gateRushing = true;
    }
    audio.sfx("click");
  }, [audio]);

  const steerDelta = useCallback(
    (delta: -1 | 1) => {
      const current = simRef.current.targetLane;
      const next = Math.max(0, Math.min(2, current + delta)) as LaneIndex;
      if (next !== current) {
        steerToLane(next, false);
      }
    },
    [steerToLane]
  );

  // Keyboard support: ArrowLeft / ArrowRight / A / D / Space (Turbo)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (stateRef.current.finished || stateRef.current.showHelp) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        steerDelta(-1);
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        steerDelta(1);
      } else if (e.key === " ") {
        e.preventDefault();
        activateTurbo();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activateTurbo, steerDelta]);

  // Keep evaluateGateCrossing accessible to rAF loop without re-subscribing
  const evalRef = useRef(evaluateGateCrossing);
  useEffect(() => {
    evalRef.current = evaluateGateCrossing;
  }, [evaluateGateCrossing]);

  // ── Main HTML5 Canvas 2D Pseudo-3D Racing Engine ──
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 1;
    let height = 1;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);

    let rafId = 0;
    let lastTs = performance.now();

    const drawKart = (
      cx: number,
      cy: number,
      scale: number,
      bodyColor: string,
      trimColor: string,
      helmetColor: string,
      tilt: number,
      isPlayer: boolean,
      isTurbo: boolean
    ) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.rotate(tilt);

      // Ground shadow
      ctx.fillStyle = "rgba(15, 23, 42, 0.36)";
      ctx.beginPath();
      ctx.ellipse(0, 18, 42, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rear rubber tires
      ctx.fillStyle = "#111827";
      roundRect(ctx, -40, 2, 16, 22, 5);
      ctx.fill();
      roundRect(ctx, 24, 2, 16, 22, 5);
      ctx.fill();

      // Tire shine treads
      ctx.fillStyle = "#374151";
      ctx.fillRect(-36, 7, 8, 3);
      ctx.fillRect(-36, 14, 8, 3);
      ctx.fillRect(28, 7, 8, 3);
      ctx.fillRect(28, 14, 8, 3);

      // Exhaust pipes
      ctx.fillStyle = "#64748B";
      roundRect(ctx, -19, 10, 9, 12, 3);
      ctx.fill();
      roundRect(ctx, 10, 10, 9, 12, 3);
      ctx.fill();

      // Exhaust turbo flames for player
      if (isPlayer && isTurbo) {
        const flicker = 0.8 + Math.sin(performance.now() * 0.045) * 0.35;
        ctx.fillStyle = "#38BDF8";
        ctx.beginPath();
        ctx.moveTo(-19, 18);
        ctx.lineTo(-14.5, 18 + 26 * flicker);
        ctx.lineTo(-10, 18);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(10, 18);
        ctx.lineTo(14.5, 18 + 26 * flicker);
        ctx.lineTo(19, 18);
        ctx.fill();

        ctx.fillStyle = "#FEF08A";
        ctx.beginPath();
        ctx.moveTo(-17, 18);
        ctx.lineTo(-14.5, 18 + 15 * flicker);
        ctx.lineTo(-12, 18);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(12, 18);
        ctx.lineTo(14.5, 18 + 15 * flicker);
        ctx.lineTo(17, 18);
        ctx.fill();
      }

      // Main chassis body
      ctx.fillStyle = bodyColor;
      ctx.strokeStyle = "#1E293B";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-29, 14);
      ctx.lineTo(-33, -6);
      ctx.quadraticCurveTo(-24, -18, 0, -19);
      ctx.quadraticCurveTo(24, -18, 33, -6);
      ctx.lineTo(29, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Racing center stripe
      ctx.fillStyle = trimColor;
      roundRect(ctx, -7, -18, 14, 30, 4);
      ctx.fill();

      // Rear wing spoiler
      ctx.fillStyle = bodyColor;
      roundRect(ctx, -35, -14, 70, 9, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(-26, -12, 52, 3);

      // Cute helmeted driver head (back view)
      ctx.fillStyle = "#1E293B";
      ctx.beginPath();
      ctx.ellipse(0, -19, 12, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = helmetColor;
      ctx.strokeStyle = "#1E293B";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, -30, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Helmet glossy highlight
      ctx.fillStyle = "rgba(255,255,255,0.65)";
      ctx.beginPath();
      ctx.ellipse(-5, -36, 5, 3, -0.45, 0, Math.PI * 2);
      ctx.fill();

      // Cute flowing scarf for player kart
      if (isPlayer) {
        const wave = Math.sin(performance.now() * 0.015) * (isTurbo ? 8 : 4);
        ctx.strokeStyle = "#FDE047";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(6, -18);
        ctx.quadraticCurveTo(16, -14 + wave, 26, -16 - wave * 0.6);
        ctx.stroke();
      }

      // Tail lights
      ctx.fillStyle = isTurbo ? "#38BDF8" : "#FEF08A";
      ctx.fillRect(-24, 3, 9, 5);
      ctx.fillRect(15, 3, 9, 5);

      ctx.restore();
    };

    const drawTree = (x: number, y: number, s: number) => {
      if (s < 0.05) return;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(s, s);
      // Trunk
      ctx.fillStyle = "#78350F";
      ctx.fillRect(-6, -24, 12, 28);
      // Pine layers
      ctx.fillStyle = "#15803D";
      ctx.beginPath();
      ctx.moveTo(0, -76);
      ctx.lineTo(-28, -32);
      ctx.lineTo(28, -32);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#22C55E";
      ctx.beginPath();
      ctx.moveTo(0, -96);
      ctx.lineTo(-22, -54);
      ctx.lineTo(22, -54);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#4ADE80";
      ctx.beginPath();
      ctx.moveTo(0, -106);
      ctx.lineTo(-14, -74);
      ctx.lineTo(14, -74);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const frame = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const sim = simRef.current;
      const snap = stateRef.current;
      const isPaused = snap.showHelp || snap.finished;
      const isTurboNow = ts < sim.turboUntil;
      const isSlowNow = ts < sim.slowUntil;

      if (!isPaused) {
        const baseTarget = isTurboNow ? 2.25 : isSlowNow ? 0.45 : sim.gateRushing ? 1.8 : 1.0;
        sim.targetSpeed = baseTarget;
        sim.speed += (sim.targetSpeed - sim.speed) * Math.min(1, dt * 6);
        sim.roadScroll = (sim.roadScroll + dt * 2.5 * sim.speed) % 1000;
        sim.curveTime += dt * 0.45 * sim.speed;
        sim.curve = sim.reducedMotion ? 0 : Math.sin(sim.curveTime) * 0.14;

        // Smooth lane interpolation
        const targetX = LANE_CENTERS[sim.targetLane];
        sim.playerX += (targetX - sim.playerX) * Math.min(1, dt * 11);

        // Gate progression
        if (!sim.gateResolved) {
          const gateMs = getGateDurationMs(snap.difficulty);
          const rushBoost = sim.gateRushing ? 4.4 : isTurboNow ? 1.25 : 1.0;
          sim.gateZ += (dt * 1000 * rushBoost) / gateMs;
          if (sim.gateZ >= 1.0) {
            sim.gateZ = 1.0;
            evalRef.current(sim.targetLane);
          }
        }

        // Update rival karts
        for (const r of sim.rivals) {
          r.wobblePhase += dt * 3;
          const relSpeed = isTurboNow ? 0.24 : isSlowNow ? -0.18 : r.speedOffset;
          r.z += relSpeed * dt;
          if (r.z > 1.25) {
            r.z = 0.08 + Math.random() * 0.14;
            r.lane = ((r.lane + 1 + Math.floor(Math.random() * 2)) % 3) as LaneIndex;
          } else if (r.z < 0.06) {
            r.z = 0.95;
          }
        }

        // Continuous turbo exhaust flames
        if (isTurboNow && !sim.reducedMotion && Math.random() < 0.65) {
          const pxNorm = 0.5 + sim.playerX * 0.28;
          sim.particles.push({
            x: pxNorm + (Math.random() - 0.5) * 0.03,
            y: 0.85,
            vx: (Math.random() - 0.5) * 0.05,
            vy: 0.28 + Math.random() * 0.18,
            life: 0,
            maxLife: 0.22,
            size: 5 + Math.random() * 5,
            color: Math.random() < 0.5 ? "#38BDF8" : "#FDE047",
            kind: "flame",
          });
        }
      }

      // Clouds drift gently even on idle
      for (const c of sim.clouds) {
        c.x -= c.speed * dt;
        if (c.x < -0.18) c.x = 1.18;
      }

      // Decay flashes & shake
      sim.hitFlash = Math.max(0, sim.hitFlash - dt * 2.8);
      sim.correctFlash = Math.max(0, sim.correctFlash - dt * 2.8);
      sim.shakeTime = Math.max(0, sim.shakeTime - dt);

      // Update gate countdown bar via ref (no React render)
      if (gateBarRef.current) {
        const clamped = Math.max(0, Math.min(1, sim.gateZ));
        gateBarRef.current.style.transform = `scaleX(${clamped})`;
      }

      // ── Render Scene ──
      const horizonY = height * 0.31;
      const roadBottomHalfW = Math.min(width * 0.46, 370);
      const roadTopHalfW = roadBottomHalfW * 0.11;
      const vanishX = width * 0.5 + sim.curve * width * 0.26;

      ctx.save();
      if (sim.shakeTime > 0 && !sim.reducedMotion) {
        const mag = sim.shakeTime * 14;
        ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
      }

      // 1. Sky gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, horizonY);
      skyGrad.addColorStop(0, "#1E78D6");
      skyGrad.addColorStop(0.65, "#60B5F7");
      skyGrad.addColorStop(1, "#C4ECFF");
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, horizonY + 2);

      // Warm sun glow
      const sunX = width * 0.82;
      const sunY = horizonY * 0.42;
      const sunGrad = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 58);
      sunGrad.addColorStop(0, "rgba(255, 249, 196, 0.98)");
      sunGrad.addColorStop(0.4, "rgba(254, 240, 138, 0.45)");
      sunGrad.addColorStop(1, "rgba(254, 240, 138, 0)");
      ctx.fillStyle = sunGrad;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 58, 0, Math.PI * 2);
      ctx.fill();

      // Clouds
      ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
      for (const c of sim.clouds) {
        const cx = c.x * width;
        const cy = c.y * height;
        const s = c.scale * Math.min(1.1, width / 500);
        ctx.beginPath();
        ctx.ellipse(cx, cy, 34 * s, 13 * s, 0, 0, Math.PI * 2);
        ctx.ellipse(cx - 18 * s, cy - 6 * s, 16 * s, 13 * s, 0, 0, Math.PI * 2);
        ctx.ellipse(cx + 12 * s, cy - 9 * s, 20 * s, 15 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rolling distant hills
      ctx.fillStyle = "#4ADE80";
      ctx.beginPath();
      ctx.moveTo(0, horizonY);
      ctx.quadraticCurveTo(width * 0.2, horizonY - 26, width * 0.42, horizonY);
      ctx.quadraticCurveTo(width * 0.72, horizonY - 34, width, horizonY - 4);
      ctx.lineTo(width, horizonY + 4);
      ctx.lineTo(0, horizonY + 4);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#22C55E";
      ctx.beginPath();
      ctx.moveTo(0, horizonY + 2);
      ctx.quadraticCurveTo(width * 0.28, horizonY - 14, width * 0.56, horizonY + 2);
      ctx.quadraticCurveTo(width * 0.84, horizonY - 18, width, horizonY + 2);
      ctx.lineTo(width, horizonY + 4);
      ctx.lineTo(0, horizonY + 4);
      ctx.closePath();
      ctx.fill();

      // 2. Ground grass bands (perspective-sliced Outrun style)
      const slices = 26;
      const roadHeight = height - horizonY;

      const project = (depth: number) => {
        // Non-linear perspective curve
        const p = Math.pow(depth, 1.85);
        const y = horizonY + p * roadHeight;
        const halfW = roadTopHalfW + p * (roadBottomHalfW - roadTopHalfW);
        const curveShift = (1 - p) * (1 - p) * sim.curve * width * 0.24;
        const centerX = width * 0.5 + curveShift;
        return { y, halfW, centerX, scale: p };
      };

      for (let i = 0; i < slices; i += 1) {
        const d0 = i / slices;
        const d1 = (i + 1) / slices;
        const p0 = project(d0);
        const p1 = project(d1);

        // Band stripe index driven by road scroll
        const worldZ = (1 / Math.max(0.08, d0 + 0.08)) * 0.7 + sim.roadScroll * 1.4;
        const stripe = Math.floor(worldZ * 1.6) % 2 === 0;

        // Grass
        ctx.fillStyle = stripe ? "#22A94F" : "#1C9144";
        ctx.fillRect(0, p0.y, width, p1.y - p0.y + 1.5);

        // Red/white rumble curbs
        const curbW0 = p0.halfW * 0.095;
        const curbW1 = p1.halfW * 0.095;
        ctx.fillStyle = stripe ? "#EF4444" : "#F8FAFC";
        ctx.beginPath();
        ctx.moveTo(p0.centerX - p0.halfW - curbW0, p0.y);
        ctx.lineTo(p0.centerX - p0.halfW, p0.y);
        ctx.lineTo(p1.centerX - p1.halfW, p1.y + 1.5);
        ctx.lineTo(p1.centerX - p1.halfW - curbW1, p1.y + 1.5);
        ctx.closePath();
        ctx.fill();

        ctx.beginPath();
        ctx.moveTo(p0.centerX + p0.halfW, p0.y);
        ctx.lineTo(p0.centerX + p0.halfW + curbW0, p0.y);
        ctx.lineTo(p1.centerX + p1.halfW + curbW1, p1.y + 1.5);
        ctx.lineTo(p1.centerX + p1.halfW, p1.y + 1.5);
        ctx.closePath();
        ctx.fill();

        // Asphalt surface
        ctx.fillStyle = stripe ? "#3F4756" : "#373F4E";
        ctx.beginPath();
        ctx.moveTo(p0.centerX - p0.halfW, p0.y);
        ctx.lineTo(p0.centerX + p0.halfW, p0.y);
        ctx.lineTo(p1.centerX + p1.halfW, p1.y + 1.5);
        ctx.lineTo(p1.centerX - p1.halfW, p1.y + 1.5);
        ctx.closePath();
        ctx.fill();

        // Dashed white lane dividers separating the 3 lanes
        if (stripe) {
          ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
          for (const divider of [-0.33, 0.33]) {
            const lw0 = Math.max(1.2, p0.halfW * 0.024);
            const lw1 = Math.max(1.5, p1.halfW * 0.024);
            ctx.beginPath();
            ctx.moveTo(p0.centerX + p0.halfW * divider - lw0, p0.y);
            ctx.lineTo(p0.centerX + p0.halfW * divider + lw0, p0.y);
            ctx.lineTo(p1.centerX + p1.halfW * divider + lw1, p1.y + 1.5);
            ctx.lineTo(p1.centerX + p1.halfW * divider - lw1, p1.y + 1.5);
            ctx.closePath();
            ctx.fill();
          }
        }
      }

      // 3. Roadside fences & scrolling pine trees
      const treeCount = 7;
      for (let i = 0; i < treeCount; i += 1) {
        const raw = ((i / treeCount) + (sim.roadScroll * 0.24) % 1) % 1;
        const p = project(raw);
        const fenceOffset = p.halfW * 1.24;
        const treeOffset = p.halfW * 1.48;
        const scale = 0.25 + p.scale * 1.1;

        // Wooden fence posts
        ctx.fillStyle = "#B45309";
        ctx.fillRect(p.centerX - fenceOffset - 3 * scale, p.y - 22 * scale, 6 * scale, 22 * scale);
        ctx.fillRect(p.centerX + fenceOffset - 3 * scale, p.y - 22 * scale, 6 * scale, 22 * scale);
        ctx.fillStyle = "#F59E0B";
        ctx.fillRect(p.centerX - fenceOffset - 22 * scale, p.y - 16 * scale, 22 * scale, 4 * scale);
        ctx.fillRect(p.centerX + fenceOffset, p.y - 16 * scale, 22 * scale, 4 * scale);

        // Trees on left & right shoulders
        drawTree(p.centerX - treeOffset, p.y, scale);
        drawTree(p.centerX + treeOffset, p.y, scale);
      }

      // 4. Approaching 3-lane Answer Gate strip on the asphalt
      const activeQ = snap.questions[snap.questionIndex];
      if (activeQ && !snap.finished) {
        const gProj = project(Math.max(0.06, Math.min(1.0, sim.gateZ)));
        const laneW = (gProj.halfW * 2) / 3;
        const stripH = Math.max(8, 22 * gProj.scale);

        for (let li = 0; li < 3; li += 1) {
          const opt = activeQ.options[li];
          const lx = gProj.centerX - gProj.halfW + li * laneW;
          const isPlayerInLane = sim.targetLane === li;

          if (sim.gateResolved) {
            ctx.fillStyle = opt.isCorrect ? "rgba(16, 185, 129, 0.9)" : "rgba(239, 68, 68, 0.72)";
          } else if (isPlayerInLane) {
            ctx.fillStyle = "rgba(251, 146, 60, 0.85)";
          } else {
            ctx.fillStyle = li === 0 ? "rgba(59, 130, 246, 0.52)" : li === 1 ? "rgba(168, 85, 247, 0.52)" : "rgba(236, 72, 153, 0.52)";
          }

          ctx.fillRect(lx + 2, gProj.y - stripH, laneW - 4, stripH);

          // Bold A / B / C ground marker on gate line
          if (gProj.scale > 0.16) {
            ctx.fillStyle = "#FFFFFF";
            ctx.font = `900 ${Math.round(Math.max(10, 22 * gProj.scale))}px sans-serif`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(opt.letter, lx + laneW / 2, gProj.y - stripH / 2);
          }
        }

        // Checkered thin trim line along the gate bar
        const sqCount = 12;
        const sqW = (gProj.halfW * 2) / sqCount;
        for (let s = 0; s < sqCount; s += 1) {
          ctx.fillStyle = s % 2 === 0 ? "#FFFFFF" : "#0F172A";
          ctx.fillRect(gProj.centerX - gProj.halfW + s * sqW, gProj.y - 4 * gProj.scale - 2, sqW, Math.max(2, 4 * gProj.scale));
        }
      }

      // 5. Rival karts (sorted back-to-front by z)
      const sortedRivals = [...sim.rivals].sort((a, b) => a.z - b.z);
      for (const r of sortedRivals) {
        if (r.z < 0.08 || r.z > 1.15) continue;
        const p = project(Math.min(1.0, r.z));
        const rx = p.centerX + LANE_CENTERS[r.lane] * p.halfW;
        const rScale = 0.24 + p.scale * 0.72;
        const tilt = Math.sin(r.wobblePhase) * 0.04;
        drawKart(rx, p.y - 8 * rScale, rScale, r.bodyColor, r.trimColor, r.helmetColor, tilt, false, false);
      }

      // 6. Player Kart (cute pink/coral-red kart, rear view)
      const playerProj = project(0.86);
      const px = playerProj.centerX + sim.playerX * playerProj.halfW;
      const py = Math.min(height - 92, playerProj.y);
      const steerTilt = (LANE_CENTERS[sim.targetLane] - sim.playerX) * 0.24;
      const playerScale = Math.min(1.18, Math.max(0.86, width / 560));
      drawKart(px, py, playerScale, "#EC4899", "#FFFFFF", "#FDE047", steerTilt, true, isTurboNow);

      // 7. Speed lines when Turbo is active
      if (isTurboNow && !sim.reducedMotion) {
        ctx.strokeStyle = "rgba(254, 240, 138, 0.72)";
        ctx.lineWidth = 3;
        for (let i = 0; i < 14; i += 1) {
          const angle = (i / 14) * Math.PI * 2 + (ts * 0.01) % 0.45;
          const rStart = Math.min(width, height) * (0.28 + ((i * 37) % 10) * 0.02);
          const rEnd = Math.max(width, height) * 0.72;
          ctx.beginPath();
          ctx.moveTo(vanishX + Math.cos(angle) * rStart, horizonY + Math.sin(angle) * rStart * 0.7);
          ctx.lineTo(vanishX + Math.cos(angle) * rEnd, horizonY + Math.sin(angle) * rEnd * 0.7);
          ctx.stroke();
        }
      }

      // 8. Particle effects (flames, smoke, sparks, confetti)
      const particles = sim.particles;
      for (let i = particles.length - 1; i >= 0; i -= 1) {
        const pt = particles[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        if (pt.kind === "confetti") pt.vy += 0.55 * dt;
        const alpha = 1 - pt.life / pt.maxLife;
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.fillStyle = pt.color;
        if (pt.kind === "confetti") {
          ctx.fillRect(pt.x * width, pt.y * height, pt.size, pt.size * 0.65);
        } else {
          ctx.beginPath();
          ctx.arc(pt.x * width, pt.y * height, pt.size * (pt.kind === "smoke" ? 1 + pt.life * 1.6 : 1), 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // 9. Lap-up Banner
      if (ts < sim.bannerUntil) {
        ctx.save();
        ctx.fillStyle = "rgba(15, 23, 42, 0.78)";
        roundRect(ctx, width / 2 - 110, height * 0.34 - 28, 220, 56, 18);
        ctx.fill();
        ctx.strokeStyle = "#FDE047";
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = "#FEF08A";
        ctx.font = "900 28px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(sim.bannerText, width / 2, height * 0.34);
        ctx.restore();
      }

      // 10. Subtle edge feedback flash
      if (sim.hitFlash > 0) {
        ctx.fillStyle = `rgba(239, 68, 68, ${sim.hitFlash * 0.28})`;
        ctx.fillRect(0, 0, width, height);
      } else if (sim.correctFlash > 0) {
        ctx.fillStyle = `rgba(16, 185, 129, ${sim.correctFlash * 0.22})`;
        ctx.fillRect(0, 0, width, height);
      }

      ctx.restore();
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, []);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audio.setMuted(next);
  };

  const resetRace = (nextQuestions: RaceQuestion[], nextSeed: number, retryMode: boolean) => {
    if (advanceTimerRef.current) {
      clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    if (turboTimerRef.current) {
      clearTimeout(turboTimerRef.current);
      turboTimerRef.current = null;
    }
    audio.sfx("click");
    setSeed(nextSeed);
    setQuestions(nextQuestions);
    setIsRetryMode(retryMode);
    setQuestionIndex(0);
    setLane(1);
    setScore(0);
    setLives(MAX_LIVES);
    setCorrectCount(0);
    setWrongCount(0);
    setWrongWords([]);
    setTurboCharges(0);
    setTurboActive(false);
    setFeedback(null);
    setFinishedResult(null);
    setEndReason(null);
    startTimeRef.current = Date.now();
    reportedRef.current = false;

    const sim = simRef.current;
    sim.targetLane = 1;
    sim.playerX = 0;
    sim.gateZ = 0.04;
    sim.gateResolved = false;
    sim.gateRushing = false;
    sim.turboUntil = 0;
    sim.slowUntil = 0;
    sim.bannerUntil = 0;
    sim.rivals = createInitialRivals();
    sim.particles = [];
  };

  const handleNewRace = () => {
    const nextSeed = seed + 48271 + Math.floor(Math.random() * 5000);
    resetRace(
      buildRaceQuestions(words, distractors, nextSeed, TOTAL_QUESTIONS, false),
      nextSeed,
      false
    );
  };

  const handleReplayWrong = () => {
    if (wrongWords.length === 0) return;
    const nextSeed = seed + 7919 + Math.floor(Math.random() * 1000);
    resetRace(
      buildRaceQuestions(wrongWords, [...words, ...distractors], nextSeed, wrongWords.length, true),
      nextSeed,
      true
    );
  };

  const reward = finishedResult ? calcReward(finishedResult) : null;

  return (
    <div className="kr-root">
      {/* Top Progress & HUD Bar */}
      <header className="kr-topbar">
        <div className="kr-topbar-inner">
          <div className="kr-hud-left">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onBack();
              }}
              aria-label="Oyunlara dön"
              className="kr-icon-btn kr-icon-btn--square"
            >
              <ArrowLeft size={18} />
            </button>

            <div className="kr-progress-wrap" aria-label={`Tur ${currentLap} / ${TOTAL_LAPS}`}>
              <div className="kr-progress-meta">
                <span>{isRetryMode ? "Tekrar Yarışı" : `Lap ${currentLap}/${TOTAL_LAPS}`}</span>
                <span>
                  {Math.min(questionIndex + 1, totalQuestions)}/{totalQuestions}
                </span>
              </div>
              <div className="kr-progress-track">
                <div className="kr-progress-fill" style={{ width: `${progressPct}%` }} />
                <span
                  className="kr-progress-car"
                  style={{ left: `${Math.max(4, Math.min(94, progressPct))}%` }}
                  aria-hidden="true"
                >
                  <svg viewBox="0 0 24 14" width="20" height="12">
                    <rect x="2" y="5" width="20" height="6" rx="3" fill="#EC4899" stroke="#FFFFFF" strokeWidth="1.2" />
                    <path d="M6 5 L9 1.5 H16 L19 5 Z" fill="#FDE047" />
                    <circle cx="7" cy="11.5" r="2.2" fill="#0F172A" />
                    <circle cx="17" cy="11.5" r="2.2" fill="#0F172A" />
                  </svg>
                </span>
                <span className="kr-progress-flag" aria-hidden="true">
                  <Flag size={12} fill="#FFFFFF" color="#0F172A" />
                </span>
              </div>
            </div>
          </div>

          <div className="kr-hud-right">
            <div
              className="kr-hearts"
              aria-label={`Can: ${lives} / ${MAX_LIVES}`}
            >
              {Array.from({ length: MAX_LIVES }).map((_, idx) => (
                <Heart
                  key={idx}
                  size={15}
                  fill={idx < lives ? "#EF4444" : "rgba(255,255,255,0.2)"}
                  color={idx < lives ? "#FECACA" : "rgba(255,255,255,0.35)"}
                />
              ))}
            </div>

            <div
              key={scoreBumpKey}
              className={`kr-score-badge ${scoreBumpKey > 0 ? "kr-score-badge--bump" : ""}`}
              aria-label={`Skor: ${score}`}
            >
              <Star size={14} fill="#F59E0B" color="#D97706" />
              <span>{score}</span>
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                audio.sfx("click");
                setShowHelp(true);
              }}
              aria-label="Yardım"
              className="kr-icon-btn"
            >
              <HelpCircle size={17} />
              <span className="kr-hud-btn-label">Yardım</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleToggleMute();
              }}
              aria-label={muted ? "Sesi aç" : "Sesi kapat"}
              className={`kr-icon-btn kr-icon-btn--square ${muted ? "kr-icon-btn--muted" : ""}`}
            >
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
          </div>
        </div>
      </header>

      {/* Cream Question Card */}
      {activeQuestion && (
        <section className="kr-question-zone" aria-label="Soru kartı">
          <div className="kr-question-card">
            <h1 className="kr-question-text">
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
        {activeQuestion && (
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
                  stateClass = "kr-lane-sign--wrong-muted";
                }
              } else if (isSelected) {
                stateClass = "kr-lane-sign--active";
                statusText = "Seçili Şerit";
              }

              return (
                <button
                  key={`${activeQuestion.id}_${opt.lane}`}
                  type="button"
                  disabled={Boolean(feedback)}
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
        {feedback && (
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

        {/* Touch-First Bottom Controls (<, > and ⚡ Turbo) */}
        <div className="kr-controls">
          <div className="kr-steer-group">
            <button
              type="button"
              disabled={lane === 0 || Boolean(feedback)}
              onPointerDown={(e) => {
                e.preventDefault();
                steerDelta(-1);
              }}
              aria-label="Sol şeride geç"
              className="kr-steer-btn"
            >
              <ChevronLeft size={32} strokeWidth={3} />
            </button>
            <button
              type="button"
              disabled={lane === 2 || Boolean(feedback)}
              onPointerDown={(e) => {
                e.preventDefault();
                steerDelta(1);
              }}
              aria-label="Sağ şeride geç"
              className="kr-steer-btn"
            >
              <ChevronRight size={32} strokeWidth={3} />
            </button>
          </div>

          <button
            type="button"
            disabled={turboCharges <= 0 && !turboActive}
            onPointerDown={(e) => {
              e.preventDefault();
              activateTurbo();
            }}
            aria-label={`Turbo kullan (${turboCharges} hak)`}
            className={`kr-turbo-btn ${
              turboActive
                ? "kr-turbo-btn--active"
                : turboCharges > 0
                  ? "kr-turbo-btn--ready"
                  : "kr-turbo-btn--empty"
            }`}
          >
            <Zap size={22} fill={turboCharges > 0 || turboActive ? "#FDE047" : "none"} />
            <span>Turbo</span>
            <span className="kr-turbo-sub">
              {turboActive ? "AKTİF!" : turboCharges > 0 ? `×${turboCharges}` : "0"}
            </span>
          </button>
        </div>
      </div>

      {/* Help Modal */}
      {showHelp && (
        <div
          className="kr-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kr-help-title"
          onClick={() => setShowHelp(false)}
        >
          <div className="kr-modal" onClick={(e) => e.stopPropagation()}>
            <h2 id="kr-help-title" className="kr-modal-title">
              Nasıl Oynanır?
            </h2>
            <ol className="kr-steps-list">
              <li className="kr-step-item">
                <span className="kr-step-num">1</span>
                <span>Üstteki krem kartta sorulan İngilizce veya Türkçe kelimeyi oku.</span>
              </li>
              <li className="kr-step-item">
                <span className="kr-step-num">2</span>
                <span>Alt köşedeki <strong>&lt; &gt;</strong> butonları (veya klavyede A/D, Sol/Sağ ok) ile doğru şeride geç. Doğrudan şerit tabelasına da dokunabilirsin!</span>
              </li>
              <li className="kr-step-item">
                <span className="kr-step-num">3</span>
                <span>Doğru şerit <strong>+10 XP</strong> ve <strong>⚡ Turbo</strong> verir. Her 10 doğru cevap 1 turu tamamlar (Lap 1 → 2 → 3).</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="kr-action-btn kr-action-btn--green"
            >
              Yarışa Dön
            </button>
          </div>
        </div>
      )}

      {/* Result Screen */}
      {finishedResult && reward && (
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
            <div>
              <h2 id="kr-result-title" className="kr-modal-title">
                {endReason === "lives_out"
                  ? "Yarış Bitti!"
                  : wrongWords.length === 0
                    ? "Şampiyon! Kusursuz Yarış!"
                    : "Bitiş Çizgisine Ulaştın!"}
              </h2>
              <p className="kr-modal-sub">
                {endReason === "lives_out"
                  ? `${correctCount} doğru şerit geçtin · Tekrar deneyip bitiş bayrağını gör!`
                  : `Lap ${currentLap}/${TOTAL_LAPS} · ${correctCount}/${totalQuestions} doğru · +${reward.xp} XP`}
              </p>
            </div>

            <div className="kr-stats-grid">
              <div className="kr-stat-tile kr-stat-tile--green">
                <span className="kr-tile-label">Doğru</span>
                <span className="kr-tile-value">{correctCount}</span>
              </div>
              <div className="kr-stat-tile kr-stat-tile--red">
                <span className="kr-tile-label">Yanlış</span>
                <span className="kr-tile-value">{wrongCount}</span>
              </div>
              <div className="kr-stat-tile">
                <span className="kr-tile-label">Skor</span>
                <span className="kr-tile-value">{score}</span>
              </div>
              <div className="kr-stat-tile kr-stat-tile--amber">
                <span className="kr-tile-label">Yıldız</span>
                <span className="kr-tile-value">
                  <Star size={16} fill="#F59E0B" color="#F59E0B" />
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
                onClick={handleNewRace}
                className="kr-action-btn kr-action-btn--green"
              >
                <RotateCcw size={17} />
                Yeni Yarış Başlat
              </button>
              <button
                type="button"
                onClick={handleReplayWrong}
                disabled={wrongWords.length === 0}
                className="kr-action-btn kr-action-btn--orange"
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

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
