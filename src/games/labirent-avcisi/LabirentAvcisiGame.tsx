"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  Heart,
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
  ANSWER_ROOMS,
  GHOST_SPAWNS,
  MAZE_COLS,
  MAZE_DIFFICULTY,
  MAZE_ROWS,
  MAX_LIVES,
  NEON_MAZE_WALLS,
  PLAYER_SPAWN,
  POINTS_PER_CORRECT,
  TOTAL_MAZE_QUESTIONS,
  bfsNextStep,
  buildMazeQuestions,
  getRoomAt,
  isWall,
  type MazeQuestion,
  type RoomId,
} from "./logic";
import "./LabirentAvcisiGame.css";

interface LabirentAvcisiGameProps {
  words: Word[];
  distractors?: Word[];
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

type Dir = "up" | "down" | "left" | "right";

const DIR_VEC: Record<Dir, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

interface EntityState {
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  dir: Dir;
}

interface GhostState extends EntityState {
  id: number;
  lastBfsMs: number;
  color: "pink" | "orange";
}

function createGhosts(): GhostState[] {
  return [
    {
      id: 0,
      x: GHOST_SPAWNS[0].x,
      y: GHOST_SPAWNS[0].y,
      targetX: GHOST_SPAWNS[0].x,
      targetY: GHOST_SPAWNS[0].y,
      dir: "left",
      lastBfsMs: 0,
      color: "pink",
    },
    {
      id: 1,
      x: GHOST_SPAWNS[1].x,
      y: GHOST_SPAWNS[1].y,
      targetX: GHOST_SPAWNS[1].x,
      targetY: GHOST_SPAWNS[1].y,
      dir: "right",
      lastBfsMs: 0,
      color: "orange",
    },
  ];
}

function GhostSvg({ color, dir }: { color: "pink" | "orange"; dir: Dir }) {
  const fill = color === "pink" ? "#F472B6" : "#FB923C";
  const highlight = color === "pink" ? "#FBCFE8" : "#FED7AA";
  const eyeShiftX = dir === "left" ? -1.8 : dir === "right" ? 1.8 : 0;
  const eyeShiftY = dir === "up" ? -1.5 : dir === "down" ? 1.5 : 0;

  return (
    <svg viewBox="0 0 40 40" width="100%" height="100%" aria-hidden="true">
      <path
        d="M8 20 C8 10.5 13.5 5 20 5 C26.5 5 32 10.5 32 20 L32 34 L27.5 30.5 L23.5 34 L20 30.5 L16.5 34 L12.5 30.5 L8 34 Z"
        fill={fill}
        stroke="#FFFFFF"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <ellipse cx="14.5" cy="11.5" rx="3.2" ry="1.7" transform="rotate(-24 14.5 11.5)" fill={highlight} opacity="0.85" />
      <circle cx="15" cy="19" r="4.1" fill="#FFFFFF" />
      <circle cx="25" cy="19" r="4.1" fill="#FFFFFF" />
      <circle cx={15 + eyeShiftX} cy={19 + eyeShiftY} r="2.1" fill="#0F172A" />
      <circle cx={25 + eyeShiftX} cy={19 + eyeShiftY} r="2.1" fill="#0F172A" />
    </svg>
  );
}

export default function LabirentAvcisiGame({
  words,
  distractors = [],
  difficulty,
  onBack,
  onOtherGame,
}: LabirentAvcisiGameProps) {
  const onGameResult = useArcadeGameOnResult();
  const audio = useMemo(() => createGameAudio(), []);
  const cfg = MAZE_DIFFICULTY[difficulty];

  const [questions, setQuestions] = useState<MazeQuestion[]>(() =>
    buildMazeQuestions(words, distractors, TOTAL_MAZE_QUESTIONS, false)
  );
  const [questionIdx, setQuestionIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [scoreBumpKey, setScoreBumpKey] = useState(0);
  const [lives, setLives] = useState(cfg.lives);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [wrongWords, setWrongWords] = useState<Word[]>([]);

  const [solvedRoomId, setSolvedRoomId] = useState<RoomId | null>(null);
  const [wrongRoomIds, setWrongRoomIds] = useState<Partial<Record<RoomId, true>>>({});
  const [banner, setBanner] = useState<{ kind: "correct" | "wrong"; text: string } | null>(null);
  const [xpToastKey, setXpToastKey] = useState(0);
  const [shakeKey, setShakeKey] = useState(0);
  const [flashKey, setFlashKey] = useState(0);
  const [invulnActive, setInvulnActive] = useState(false);

  const [muted, setMuted] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [activeDir, setActiveDir] = useState<Dir | null>(null);
  const [ghostDirs, setGhostDirs] = useState<[Dir, Dir]>(["left", "right"]);
  const [finishedResult, setFinishedResult] = useState<GameResult | null>(null);
  const [endReason, setEndReason] = useState<"completed" | "lives_out" | null>(null);

  const playerElRef = useRef<HTMLDivElement | null>(null);
  const ghost0ElRef = useRef<HTMLDivElement | null>(null);
  const ghost1ElRef = useRef<HTMLDivElement | null>(null);
  const boardRef = useRef<HTMLDivElement | null>(null);

  const playerRef = useRef<EntityState>({
    x: PLAYER_SPAWN.x,
    y: PLAYER_SPAWN.y,
    targetX: PLAYER_SPAWN.x,
    targetY: PLAYER_SPAWN.y,
    dir: "right",
  });
  const ghostsRef = useRef<GhostState[]>(createGhosts());
  const queuedDirRef = useRef<Dir | null>(null);
  const invulnUntilRef = useRef<number>(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const startTimeRef = useRef<number>(0);
  const reportedRef = useRef(false);
  const advanceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const invulnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const roundLockedRef = useRef(false);

  const liveRef = useRef({
    questions,
    questionIdx,
    score,
    lives,
    correctCount,
    wrongCount,
    wrongWords,
    wrongRoomIds,
    showHelp,
    finished: false,
  });

  useEffect(() => {
    liveRef.current = {
      questions,
      questionIdx,
      score,
      lives,
      correctCount,
      wrongCount,
      wrongWords,
      wrongRoomIds,
      showHelp,
      finished: Boolean(finishedResult),
    };
  }, [
    questions,
    questionIdx,
    score,
    lives,
    correctCount,
    wrongCount,
    wrongWords,
    wrongRoomIds,
    showHelp,
    finishedResult,
  ]);

  const currentQuestion = questions[questionIdx] ?? null;
  const totalQuestions = questions.length;

  const positionEntity = (el: HTMLDivElement | null, x: number, y: number) => {
    if (!el) return;
    el.style.transform = `translate3d(${x * 100}%, ${y * 100}%, 0)`;
  };

  useEffect(() => {
    startTimeRef.current = Date.now();
    queueMicrotask(() => {
      setMuted(audio.isMuted());
    });
    positionEntity(playerElRef.current, PLAYER_SPAWN.x, PLAYER_SPAWN.y);
    positionEntity(ghost0ElRef.current, GHOST_SPAWNS[0].x, GHOST_SPAWNS[0].y);
    positionEntity(ghost1ElRef.current, GHOST_SPAWNS[1].x, GHOST_SPAWNS[1].y);

    return () => {
      if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
      if (invulnTimerRef.current) clearTimeout(invulnTimerRef.current);
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    };
  }, [audio]);

  const finishGame = useCallback(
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

  const resetPlayerToCenter = useCallback((withInvuln = true) => {
    playerRef.current = {
      x: PLAYER_SPAWN.x,
      y: PLAYER_SPAWN.y,
      targetX: PLAYER_SPAWN.x,
      targetY: PLAYER_SPAWN.y,
      dir: "right",
    };
    queuedDirRef.current = null;
    positionEntity(playerElRef.current, PLAYER_SPAWN.x, PLAYER_SPAWN.y);
    if (withInvuln) {
      invulnUntilRef.current = Date.now() + 1700;
      setInvulnActive(true);
      if (invulnTimerRef.current) clearTimeout(invulnTimerRef.current);
      invulnTimerRef.current = setTimeout(() => {
        setInvulnActive(false);
      }, 1700);
    }
  }, []);

  const resetGhosts = useCallback(() => {
    const fresh = createGhosts();
    ghostsRef.current = fresh;
    positionEntity(ghost0ElRef.current, fresh[0].x, fresh[0].y);
    positionEntity(ghost1ElRef.current, fresh[1].x, fresh[1].y);
    setGhostDirs(["left", "right"]);
  }, []);

  const triggerDamage = useCallback(
    (reasonText: string, wrongRoomId?: RoomId) => {
      const snap = liveRef.current;
      const q = snap.questions[snap.questionIdx];
      if (!q || snap.finished || roundLockedRef.current) return;

      audio.sfx("wrong");
      const nextLives = Math.max(0, snap.lives - 1);
      const nextWrong = snap.wrongCount + 1;
      const alreadyRecorded = snap.wrongWords.some((w) => w.id === q.target.id);
      const nextWrongWords = alreadyRecorded ? snap.wrongWords : [...snap.wrongWords, q.target];

      setLives(nextLives);
      setWrongCount(nextWrong);
      setWrongWords(nextWrongWords);
      setShakeKey((k) => k + 1);
      setFlashKey((k) => k + 1);
      setBanner({ kind: "wrong", text: reasonText });
      if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
      bannerTimerRef.current = setTimeout(() => setBanner(null), 900);

      if (wrongRoomId !== undefined) {
        setWrongRoomIds((prev) => ({ ...prev, [wrongRoomId]: true }));
      }

      resetPlayerToCenter(true);

      if (nextLives <= 0) {
        roundLockedRef.current = true;
        if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = setTimeout(() => {
          finishGame("lives_out", snap.correctCount, nextWrong, snap.score, nextWrongWords);
        }, 620);
      }
    },
    [audio, finishGame, resetPlayerToCenter]
  );

  const handleRoomEntered = useCallback(
    (roomId: RoomId) => {
      const snap = liveRef.current;
      const q = snap.questions[snap.questionIdx];
      if (!q || snap.finished || roundLockedRef.current) return;
      if (snap.wrongRoomIds[roomId]) return;

      const opt = q.options[roomId];
      if (!opt) return;

      if (opt.isCorrect) {
        roundLockedRef.current = true;
        const nextScore = snap.score + POINTS_PER_CORRECT;
        const nextCorrect = snap.correctCount + 1;
        setSolvedRoomId(roomId);
        setScore(nextScore);
        setCorrectCount(nextCorrect);
        setScoreBumpKey((k) => k + 1);
        setXpToastKey((k) => k + 1);
        setBanner({ kind: "correct", text: `+${POINTS_PER_CORRECT} XP · Harika!` });
        audio.sfx("correct");
        resetPlayerToCenter(true);

        if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
        advanceTimerRef.current = setTimeout(() => {
          setBanner(null);
          setSolvedRoomId(null);
          setWrongRoomIds({});
          roundLockedRef.current = false;

          const nextIdx = snap.questionIdx + 1;
          if (nextIdx >= snap.questions.length) {
            finishGame("completed", nextCorrect, snap.wrongCount, nextScore, snap.wrongWords);
            return;
          }
          setQuestionIdx(nextIdx);
          resetGhosts();
        }, 1000);
      } else {
        triggerDamage("Yanlış oda! -1 Can", roomId);
      }
    },
    [audio, finishGame, resetGhosts, resetPlayerToCenter, triggerDamage]
  );

  const roomHandlerRef = useRef(handleRoomEntered);
  const damageHandlerRef = useRef(triggerDamage);
  useEffect(() => {
    roomHandlerRef.current = handleRoomEntered;
    damageHandlerRef.current = triggerDamage;
  }, [handleRoomEntered, triggerDamage]);

  const setDirection = useCallback((dir: Dir) => {
    queuedDirRef.current = dir;
    setActiveDir(dir);
  }, []);

  // Keyboard controls (Arrows + WASD)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (liveRef.current.showHelp || liveRef.current.finished) return;
      const key = e.key.toLowerCase();
      if (key === "arrowup" || key === "w") {
        e.preventDefault();
        setDirection("up");
      } else if (key === "arrowdown" || key === "s") {
        e.preventDefault();
        setDirection("down");
      } else if (key === "arrowleft" || key === "a") {
        e.preventDefault();
        setDirection("left");
      } else if (key === "arrowright" || key === "d") {
        e.preventDefault();
        setDirection("right");
      }
    };
    const onKeyUp = () => {
      setActiveDir(null);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [setDirection]);

  // Smooth 60fps Maze Simulation Loop (zero React re-renders per frame)
  useEffect(() => {
    let rafId = 0;
    let lastTs = performance.now();

    const step = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const snap = liveRef.current;
      const paused = snap.showHelp || snap.finished || roundLockedRef.current;

      if (!paused) {
        const p = playerRef.current;
        const pAtTarget =
          Math.abs(p.x - p.targetX) < 0.02 && Math.abs(p.y - p.targetY) < 0.02;

        if (pAtTarget) {
          p.x = p.targetX;
          p.y = p.targetY;

          // Check corner answer room arrival
          const roomId = getRoomAt(Math.round(p.x), Math.round(p.y));
          if (roomId !== null && !snap.wrongRoomIds[roomId]) {
            roomHandlerRef.current(roomId);
          }

          // Smooth buffered steering (can turn immediately at intersections)
          const wanted = queuedDirRef.current;
          if (wanted) {
            const vec = DIR_VEC[wanted];
            const nx = p.x + vec.dx;
            const ny = p.y + vec.dy;
            if (!isWall(nx, ny)) {
              p.targetX = nx;
              p.targetY = ny;
              p.dir = wanted;
            }
          }
        } else {
          // Allow instant 180-degree reversal mid-corridor for ultra-responsive feel
          const wanted = queuedDirRef.current;
          if (wanted) {
            const opposite =
              (p.dir === "left" && wanted === "right") ||
              (p.dir === "right" && wanted === "left") ||
              (p.dir === "up" && wanted === "down") ||
              (p.dir === "down" && wanted === "up");
            if (opposite) {
              const prevX = Math.round(p.targetX - DIR_VEC[p.dir].dx);
              const prevY = Math.round(p.targetY - DIR_VEC[p.dir].dy);
              if (!isWall(prevX, prevY)) {
                p.targetX = prevX;
                p.targetY = prevY;
                p.dir = wanted;
              }
            }
          }

          const dx = p.targetX - p.x;
          const dy = p.targetY - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.0001) {
            const move = Math.min(dist, cfg.playerSpeed * dt);
            p.x += (dx / dist) * move;
            p.y += (dy / dist) * move;
          }
        }

        positionEntity(playerElRef.current, p.x, p.y);

        // Update Pink & Orange Ghosts
        const ghostSpeed = cfg.playerSpeed * cfg.ghostSpeedRatio;
        const nowMs = Date.now();
        let nextDir0: Dir | null = null;
        let nextDir1: Dir | null = null;

        ghostsRef.current = ghostsRef.current.map((ghost, idx) => {
          let gx = ghost.x;
          let gy = ghost.y;
          let gtx = ghost.targetX;
          let gty = ghost.targetY;
          let gDir = ghost.dir;
          let lastBfsMs = ghost.lastBfsMs;

          const atTarget = Math.abs(gx - gtx) < 0.02 && Math.abs(gy - gty) < 0.02;
          if (atTarget) {
            gx = gtx;
            gy = gty;
            if (nowMs - lastBfsMs >= 260) {
              lastBfsMs = nowMs;
              // Pink ghost chases player directly; orange ghost alternates slight flank target
              const goal =
                idx === 0
                  ? { x: Math.round(p.x), y: Math.round(p.y) }
                  : {
                      x: Math.max(0, Math.min(MAZE_COLS - 1, Math.round(p.x + DIR_VEC[p.dir].dx * 2))),
                      y: Math.max(0, Math.min(MAZE_ROWS - 1, Math.round(p.y + DIR_VEC[p.dir].dy * 2))),
                    };
              const safeGoal = isWall(goal.x, goal.y)
                ? { x: Math.round(p.x), y: Math.round(p.y) }
                : goal;
              const nextStep = bfsNextStep({ x: Math.round(gx), y: Math.round(gy) }, safeGoal, true);
              const sdx = nextStep.x - Math.round(gx);
              const sdy = nextStep.y - Math.round(gy);
              if (sdx < 0) gDir = "left";
              else if (sdx > 0) gDir = "right";
              else if (sdy < 0) gDir = "up";
              else if (sdy > 0) gDir = "down";
              gtx = nextStep.x;
              gty = nextStep.y;
              if (idx === 0 && gDir !== ghost.dir) nextDir0 = gDir;
              if (idx === 1 && gDir !== ghost.dir) nextDir1 = gDir;
            }
          } else {
            const dx = gtx - gx;
            const dy = gty - gy;
            const dist = Math.hypot(dx, dy);
            if (dist > 0.0001) {
              const move = Math.min(dist, ghostSpeed * dt);
              gx += (dx / dist) * move;
              gy += (dy / dist) * move;
            }
          }

          positionEntity(idx === 0 ? ghost0ElRef.current : ghost1ElRef.current, gx, gy);

          if (nowMs > invulnUntilRef.current && Math.hypot(p.x - gx, p.y - gy) < 0.56) {
            damageHandlerRef.current("Hayalet yakaladı! -1 Can");
          }

          return {
            ...ghost,
            x: gx,
            y: gy,
            targetX: gtx,
            targetY: gty,
            dir: gDir,
            lastBfsMs,
          };
        });

        if (nextDir0 !== null || nextDir1 !== null) {
          setGhostDirs((prev) => [nextDir0 ?? prev[0], nextDir1 ?? prev[1]]);
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => window.cancelAnimationFrame(rafId);
  }, [cfg.ghostSpeedRatio, cfg.playerSpeed]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    audio.setMuted(next);
  };

  const resetRound = (nextQuestions: MazeQuestion[]) => {
    if (advanceTimerRef.current) clearTimeout(advanceTimerRef.current);
    if (invulnTimerRef.current) clearTimeout(invulnTimerRef.current);
    if (bannerTimerRef.current) clearTimeout(bannerTimerRef.current);
    audio.sfx("click");
    roundLockedRef.current = false;
    setQuestions(nextQuestions);
    setQuestionIdx(0);
    setScore(0);
    setLives(cfg.lives);
    setCorrectCount(0);
    setWrongCount(0);
    setWrongWords([]);
    setSolvedRoomId(null);
    setWrongRoomIds({});
    setBanner(null);
    setFinishedResult(null);
    setEndReason(null);
    startTimeRef.current = Date.now();
    reportedRef.current = false;
    resetPlayerToCenter(true);
    resetGhosts();
  };

  const handleNewRound = () => {
    resetRound(buildMazeQuestions(words, distractors, TOTAL_MAZE_QUESTIONS, false));
  };

  const handleReplayWrong = () => {
    if (wrongWords.length === 0) return;
    resetRound(buildMazeQuestions(wrongWords, [...words, ...distractors], wrongWords.length, true));
  };

  const reward = finishedResult ? calcReward(finishedResult) : null;
  const entityW = `${100 / MAZE_COLS}%`;
  const entityH = `${100 / MAZE_ROWS}%`;

  return (
    <div
      key={shakeKey > 0 ? `shake-${shakeKey}` : "mc-root"}
      className={`mc-root ${shakeKey > 0 ? "mc-root--shake" : ""}`}
    >
      {flashKey > 0 && <div key={flashKey} className="mc-hit-flash" aria-hidden="true" />}

      {/* Top HUD Bar */}
      <header className="mc-topbar">
        <div className="mc-topbar-inner">
          <div className="mc-hud-left">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onBack();
              }}
              aria-label="Oyunlara dön"
              className="mc-hud-btn mc-hud-btn--square"
            >
              <ArrowLeft size={18} />
            </button>

            <div
              key={scoreBumpKey}
              className={`mc-stat mc-stat--score ${scoreBumpKey > 0 ? "mc-stat--bump" : ""}`}
              aria-label={`Skor: ${score}`}
            >
              <span className="mc-stat-label">SKOR</span>
              <span className="mc-stat-val">{score}</span>
            </div>

            <div className="mc-stat" aria-live="polite">
              <span className="mc-stat-label">SORU</span>
              <span className="mc-stat-val">
                {totalQuestions > 0 ? `${Math.min(questionIdx + 1, totalQuestions)}/${totalQuestions}` : "0/0"}
              </span>
            </div>
          </div>

          <div className="mc-hud-right">
            <div className="mc-hearts" aria-label={`Can: ${lives} / ${MAX_LIVES}`}>
              {Array.from({ length: cfg.lives }).map((_, idx) => (
                <Heart
                  key={idx}
                  size={16}
                  fill={idx < lives ? "#EF4444" : "rgba(255,255,255,0.16)"}
                  color={idx < lives ? "#FECACA" : "rgba(255,255,255,0.3)"}
                />
              ))}
            </div>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                audio.sfx("click");
                setShowHelp(true);
              }}
              aria-label="Yardım"
              className="mc-hud-btn"
            >
              <HelpCircle size={17} />
              <span className="mc-hud-btn-label">Yardım</span>
            </button>

            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                handleToggleMute();
              }}
              aria-label={muted ? "Sesi aç" : "Sesi kapat"}
              className={`mc-hud-btn mc-hud-btn--square ${muted ? "mc-hud-btn--muted" : ""}`}
            >
              {muted ? <VolumeX size={17} /> : <Volume2 size={17} />}
            </button>
          </div>
        </div>
      </header>

      {/* Prompt Banner above Maze */}
      {currentQuestion && (
        <section className="mc-prompt-wrap" aria-label="Soru alanı">
          <div className="mc-prompt-box">
            {xpToastKey > 0 && (
              <span key={xpToastKey} className="mc-xp-toast" aria-hidden="true">
                +{POINTS_PER_CORRECT} XP
              </span>
            )}
            <h1 className="mc-prompt-text">
              {currentQuestion.promptPrefix}{" "}
              <span className="mc-prompt-highlight">{currentQuestion.promptHighlight}</span>{" "}
              {currentQuestion.promptSuffix}
            </h1>
          </div>
        </section>
      )}

      {/* Main Play Stage: Neon Maze + Circular D-Pad */}
      <main className="mc-main">
        <div className="mc-board-wrap">
          <div
            ref={boardRef}
            className="mc-board"
            onTouchStart={(e) => {
              const t = e.touches[0];
              if (t) swipeStartRef.current = { x: t.clientX, y: t.clientY };
            }}
            onTouchMove={(e) => {
              if (!swipeStartRef.current) return;
              e.preventDefault();
              const t = e.touches[0];
              if (!t) return;
              const dx = t.clientX - swipeStartRef.current.x;
              const dy = t.clientY - swipeStartRef.current.y;
              if (Math.max(Math.abs(dx), Math.abs(dy)) > 18) {
                const nextDir: Dir =
                  Math.abs(dx) > Math.abs(dy)
                    ? dx > 0
                      ? "right"
                      : "left"
                    : dy > 0
                      ? "down"
                      : "up";
                setDirection(nextDir);
                swipeStartRef.current = { x: t.clientX, y: t.clientY };
              }
            }}
            onTouchEnd={() => {
              swipeStartRef.current = null;
              setActiveDir(null);
            }}
            aria-label="Neon mavi labirent oyun alanı"
          >
            {/* Glowing Neon Blue Maze Grid */}
            <div className="mc-floor-grid" aria-hidden="true">
              {NEON_MAZE_WALLS.map((row, y) =>
                row.map((cell, x) => {
                  const insideRoom = ANSWER_ROOMS.some(
                    (r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h
                  );
                  return (
                    <div key={`${x}-${y}`} className="mc-floor-cell">
                      {cell === 1 ? (
                        <div className="mc-wall" />
                      ) : !insideRoom ? (
                        <span className="mc-floor-dot" />
                      ) : null}
                    </div>
                  );
                })
              )}
            </div>

            {/* 4 Corner Dashed Answer Rooms */}
            {currentQuestion &&
              ANSWER_ROOMS.map((room) => {
                const opt = currentQuestion.options[room.id];
                const isSolved = solvedRoomId === room.id;
                const isWrong = Boolean(wrongRoomIds[room.id]);
                return (
                  <div
                    key={`${currentQuestion.id}_room_${room.id}`}
                    className={`mc-room ${
                      isSolved ? "mc-room--correct" : isWrong ? "mc-room--wrong" : ""
                    }`}
                    style={{
                      left: `${(room.x / MAZE_COLS) * 100}%`,
                      top: `${(room.y / MAZE_ROWS) * 100}%`,
                      width: `${(room.w / MAZE_COLS) * 100}%`,
                      height: `${(room.h / MAZE_ROWS) * 100}%`,
                    }}
                  >
                    <span className="mc-room-label">{opt.word.en}</span>
                  </div>
                );
              })}

            {/* Pink & Orange Chaser Ghosts */}
            <div
              ref={ghost0ElRef}
              className="mc-entity"
              style={{ width: entityW, height: entityH }}
              aria-hidden="true"
            >
              <div className="mc-ghost-wrap mc-ghost-wrap--pink">
                <GhostSvg color="pink" dir={ghostDirs[0]} />
              </div>
            </div>

            <div
              ref={ghost1ElRef}
              className="mc-entity"
              style={{ width: entityW, height: entityH }}
              aria-hidden="true"
            >
              <div className="mc-ghost-wrap mc-ghost-wrap--orange">
                <GhostSvg color="orange" dir={ghostDirs[1]} />
              </div>
            </div>

            {/* Glowing Yellow Star Player */}
            <div
              ref={playerElRef}
              className="mc-entity"
              style={{ width: entityW, height: entityH }}
              aria-hidden="true"
            >
              <div className={`mc-star-wrap ${invulnActive ? "mc-star-wrap--invuln" : ""}`}>
                <Star size={30} fill="#FDE047" color="#FEF9C3" strokeWidth={2.2} />
              </div>
            </div>

            {/* Status Toast inside Board */}
            {banner && (
              <div
                role="status"
                aria-live="polite"
                className={`mc-status-banner ${
                  banner.kind === "correct"
                    ? "mc-status-banner--correct"
                    : "mc-status-banner--wrong"
                }`}
              >
                {banner.text}
              </div>
            )}
          </div>
        </div>

        {/* Circular D-Pad (>= 52x52px touch targets, instant onPointerDown) */}
        <div className="mc-dpad-zone" aria-label="Yön tuşları">
          <div className="mc-dpad">
            <div />
            <button
              type="button"
              aria-label="Yukarı"
              onPointerDown={(e) => {
                e.preventDefault();
                setDirection("up");
              }}
              onPointerUp={() => setActiveDir(null)}
              onPointerCancel={() => setActiveDir(null)}
              className={`mc-dpad-btn ${activeDir === "up" ? "mc-dpad-btn--active" : ""}`}
            >
              <ArrowUp size={26} strokeWidth={3} />
            </button>
            <div />

            <button
              type="button"
              aria-label="Sol"
              onPointerDown={(e) => {
                e.preventDefault();
                setDirection("left");
              }}
              onPointerUp={() => setActiveDir(null)}
              onPointerCancel={() => setActiveDir(null)}
              className={`mc-dpad-btn ${activeDir === "left" ? "mc-dpad-btn--active" : ""}`}
            >
              <ArrowLeft size={26} strokeWidth={3} />
            </button>
            <div className="mc-dpad-center" aria-hidden="true" />
            <button
              type="button"
              aria-label="Sağ"
              onPointerDown={(e) => {
                e.preventDefault();
                setDirection("right");
              }}
              onPointerUp={() => setActiveDir(null)}
              onPointerCancel={() => setActiveDir(null)}
              className={`mc-dpad-btn ${activeDir === "right" ? "mc-dpad-btn--active" : ""}`}
            >
              <ArrowRight size={26} strokeWidth={3} />
            </button>

            <div />
            <button
              type="button"
              aria-label="Aşağı"
              onPointerDown={(e) => {
                e.preventDefault();
                setDirection("down");
              }}
              onPointerUp={() => setActiveDir(null)}
              onPointerCancel={() => setActiveDir(null)}
              className={`mc-dpad-btn ${activeDir === "down" ? "mc-dpad-btn--active" : ""}`}
            >
              <ArrowDown size={26} strokeWidth={3} />
            </button>
            <div />
          </div>
        </div>
      </main>

      {/* Help Modal */}
      {showHelp && (
        <div
          className="mc-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mc-help-title"
          onClick={() => setShowHelp(false)}
        >
          <div className="mc-modal" onClick={(e) => e.stopPropagation()}>
            <h2 id="mc-help-title" className="mc-modal-title">
              Nasıl Oynanır?
            </h2>
            <ol className="mc-steps">
              <li className="mc-step">
                <span className="mc-step-num">1</span>
                <span>Labirentin üstündeki soruda sorulan Türkçe kelimenin İngilizcesini bul.</span>
              </li>
              <li className="mc-step">
                <span className="mc-step-num">2</span>
                <span>Yuvarlak yön tuşları (D-Pad), labirentte kaydırma veya klavye ok / WASD tuşlarıyla sarı yıldızı doğru köşe odasına götür.</span>
              </li>
              <li className="mc-step">
                <span className="mc-step-num">3</span>
                <span>Pembe ve turuncu hayaletlerden kaç! Doğru oda yeşil parlayıp +10 XP verir; yanlış oda veya hayalet 1 kalp götürür.</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowHelp(false)}
              className="mc-action-btn mc-action-btn--green"
            >
              Anladım
            </button>
          </div>
        </div>
      )}

      {/* Result Screen */}
      {finishedResult && reward && (
        <div
          className="mc-overlay"
          role="dialog"
          aria-modal="true"
          aria-labelledby="mc-result-title"
        >
          <div className="mc-modal">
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
              className="mc-modal-mascot"
            />
            <div>
              <h2 id="mc-result-title" className="mc-modal-title">
                {endReason === "lives_out"
                  ? "Canların Bitti!"
                  : wrongWords.length === 0
                    ? "Muhteşem! Kusursuz Kaçış!"
                    : "Tebrikler! 10 Soru Tamamlandı"}
              </h2>
              <p className="mc-modal-sub">
                {endReason === "lives_out"
                  ? `${correctCount} doğru odaya ulaştın · Hayaletleri atlatıp tekrar dene!`
                  : `${totalQuestions} soruda ${correctCount} doğru · +${reward.xp} XP`}
              </p>
            </div>

            <div className="mc-stats-grid">
              <div className="mc-tile mc-tile--green">
                <span className="mc-tile-label">Doğru</span>
                <span className="mc-tile-val">{correctCount}</span>
              </div>
              <div className="mc-tile mc-tile--red">
                <span className="mc-tile-label">Yanlış</span>
                <span className="mc-tile-val">{wrongCount}</span>
              </div>
              <div className="mc-tile">
                <span className="mc-tile-label">Skor</span>
                <span className="mc-tile-val">{score}</span>
              </div>
              <div className="mc-tile mc-tile--amber">
                <span className="mc-tile-label">Yıldız</span>
                <span className="mc-tile-val">
                  <Star size={16} fill="#FDE047" color="#F59E0B" />
                  {reward.stars}
                </span>
              </div>
            </div>

            {wrongWords.length > 0 && (
              <div className="mc-wrong-list">
                <div className="mc-wrong-title">
                  Zorlandığın Kelimeler ({wrongWords.length})
                </div>
                {wrongWords.map((w) => (
                  <div key={w.id} className="mc-wrong-row">
                    <div>
                      <div className="mc-wrong-en">{w.en}</div>
                      <div className="mc-wrong-tr">{w.tr}</div>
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

            <div className="mc-actions">
              <button
                type="button"
                onClick={handleNewRound}
                className="mc-action-btn mc-action-btn--green"
              >
                <RotateCcw size={17} />
                Yeni Tur Oyna
              </button>
              <button
                type="button"
                onClick={handleReplayWrong}
                disabled={wrongWords.length === 0}
                className="mc-action-btn mc-action-btn--orange"
              >
                Yanlışlarımla Tekrar Oyna
                {wrongWords.length > 0 ? ` (${wrongWords.length})` : ""}
              </button>
              <button
                type="button"
                onClick={onOtherGame}
                className="mc-action-btn mc-action-btn--ghost"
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
