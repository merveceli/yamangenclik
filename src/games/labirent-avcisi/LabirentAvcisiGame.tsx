"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Volume2 } from "lucide-react";
import GameShell from "@/components/games/GameShell";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, GameResult, Word } from "@/games/types";
import { makeCrossUnitOptions } from "@/games/utils";
import {
  MAZE_DIFFICULTY,
  TOTAL_MAZE_QUESTIONS,
  bfsNextStep,
  generateMaze,
  getCornerPositions,
  type MazeCell,
  type Point,
  type WordToken,
} from "./logic";
import { WordImageThumb } from "@/components/flashcards/FlashcardImage";

interface LabirentAvcisiGameProps {
  words: Word[];
  distractors?: Word[];
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
  onFinish?: (payload: {
    durationSec: number;
    answers: Array<{ wordId: string; isCorrect: boolean; responseTimeMs?: number }>;
  }) => void;
  savedXp?: number | null;
}

type Dir = "up" | "down" | "left" | "right";

const DIR_VEC: Record<Dir, { dx: number; dy: number; wall: keyof MazeCell }> = {
  up: { dx: 0, dy: -1, wall: "top" },
  down: { dx: 0, dy: 1, wall: "bottom" },
  left: { dx: -1, dy: 0, wall: "left" },
  right: { dx: 1, dy: 0, wall: "right" },
};

export default function LabirentAvcisiGame({
  words,
  distractors = [],
  difficulty,
  onBack,
  onOtherGame,
  onFinish,
  savedXp = null,
}: LabirentAvcisiGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const cfg = MAZE_DIFFICULTY[difficulty];
  const centerPos: Point = useMemo(
    () => ({ x: Math.floor(cfg.size / 2), y: Math.floor(cfg.size / 2) }),
    [cfg.size]
  );

  const [questionPool, setQuestionPool] = useState<Word[]>(() =>
    words.slice(0, TOTAL_MAZE_QUESTIONS)
  );
  const [questionIdx, setQuestionIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(cfg.lives);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);
  const [streak, setStreak] = useState(0);
  const [feedbackAnim, setFeedbackAnim] = useState<"correct" | "wrong" | null>(null);
  const [feedbackKey, setFeedbackKey] = useState(0);
  const [xpBurst, setXpBurst] = useState<{ key: number; label: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mazeRef = useRef<MazeCell[][]>([]);
  const tokensRef = useRef<WordToken[]>([]);
  const playerRef = useRef<{ x: number; y: number; targetX: number; targetY: number }>({
    x: centerPos.x,
    y: centerPos.y,
    targetX: centerPos.x,
    targetY: centerPos.y,
  });
  const queuedDirRef = useRef<Dir | null>(null);
  const enemiesRef = useRef<
    { x: number; y: number; targetX: number; targetY: number; lastBfs: number }[]
  >([]);
  const invulnUntilRef = useRef<number>(0);
  const questionStartRef = useRef<number>(0);
  const startTimeRef = useRef<number>(0);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const answerLogsRef = useRef<
    Array<{ wordId: string; isCorrect: boolean; responseTimeMs?: number }>
  >([]);
  const hasReportedRef = useRef(false);

  useEffect(() => {
    startTimeRef.current = Date.now();
    questionStartRef.current = Date.now();
  }, []);

  const currentWord = questionPool[questionIdx] ?? words[0];

  const finishGame = useCallback(
    (c: number, w: number, wIds: string[], s: number) => {
      audio.sfx("finish");
      const durationMs = Date.now() - startTimeRef.current;
      if (!hasReportedRef.current && onFinish) {
        hasReportedRef.current = true;
        onFinish({
          durationSec: Math.round(durationMs / 1000),
          answers: [...answerLogsRef.current],
        });
      }
      setResult({
        correct: c,
        wrong: w,
        wrongItemIds: Array.from(new Set(wIds)),
        score: s,
        durationMs,
      });
    },
    [audio, onFinish]
  );

  const setupQuestion = useCallback(
    (qIdx: number, pool: Word[]) => {
      const target = pool[qIdx];
      if (!target) return;
      mazeRef.current = generateMaze(cfg.size);
      const options = makeCrossUnitOptions(target, words, distractors, 4);
      const corners = getCornerPositions(cfg.size);
      tokensRef.current = options.map((w, i) => ({
        word: w,
        isCorrect:
          w.id === target.id ||
          w.en.trim().toLowerCase() === target.en.trim().toLowerCase(),
        pos: corners[i],
        collected: false,
      }));
      playerRef.current = {
        x: centerPos.x,
        y: centerPos.y,
        targetX: centerPos.x,
        targetY: centerPos.y,
      };
      queuedDirRef.current = null;
      enemiesRef.current = Array.from({ length: cfg.enemyCount }).map((_, i) => {
        const corner = corners[(i + 1) % corners.length];
        return {
          x: corner.x,
          y: corner.y,
          targetX: corner.x,
          targetY: corner.y,
          lastBfs: 0,
        };
      });
      invulnUntilRef.current = Date.now() + 1200;
      questionStartRef.current = Date.now();
    },
    [cfg.size, cfg.enemyCount, words, distractors, centerPos]
  );

  useEffect(() => {
    setupQuestion(questionIdx, questionPool);
  }, [questionIdx, questionPool, setupQuestion]);

  // Timer
  useEffect(() => {
    if (paused || result) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [paused, result]);

  // Keyboard controls (Arrows + WASD)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || result) return;
      const key = e.key.toLowerCase();
      if (key === "arrowup" || key === "w") {
        e.preventDefault();
        queuedDirRef.current = "up";
      } else if (key === "arrowdown" || key === "s") {
        e.preventDefault();
        queuedDirRef.current = "down";
      } else if (key === "arrowleft" || key === "a") {
        e.preventDefault();
        queuedDirRef.current = "left";
      } else if (key === "arrowright" || key === "d") {
        e.preventDefault();
        queuedDirRef.current = "right";
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paused, result]);

  // 60fps Game & Canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    const playerSpeed = 4.6; // cells per sec

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const maze = mazeRef.current;
      const size = maze.length;
      const w = canvas.width;
      const h = canvas.height;
      const cellSize = Math.min(w, h) / size;
      const offsetX = (w - cellSize * size) / 2;
      const offsetY = (h - cellSize * size) / 2;

      if (!paused && !result && size > 0) {
        // Move player smoothly
        const p = playerRef.current;
        const atTarget =
          Math.abs(p.x - p.targetX) < 0.02 && Math.abs(p.y - p.targetY) < 0.02;

        if (atTarget) {
          p.x = p.targetX;
          p.y = p.targetY;
          const dir = queuedDirRef.current;
          if (dir) {
            const v = DIR_VEC[dir];
            if (!maze[p.y][p.x][v.wall]) {
              p.targetX = p.x + v.dx;
              p.targetY = p.y + v.dy;
            }
          }
        } else {
          const dx = p.targetX - p.x;
          const dy = p.targetY - p.y;
          const dist = Math.hypot(dx, dy);
          const move = Math.min(dist, playerSpeed * dt);
          p.x += (dx / dist) * move;
          p.y += (dy / dist) * move;
        }

        // Check word token collection
        for (const tok of tokensRef.current) {
          if (tok.collected) continue;
          if (Math.hypot(p.x - tok.pos.x, p.y - tok.pos.y) < 0.45) {
            tok.collected = true;
            if (tok.isCorrect) {
              audio.sfx("correct");
              const responseTimeMs = Math.max(0, Date.now() - questionStartRef.current);
              answerLogsRef.current.push({
                wordId: currentWord.id,
                isCorrect: true,
                responseTimeMs,
              });
              const timeBonus = Math.max(
                0,
                50 - Math.floor(responseTimeMs / 400)
              );
              const nextScore = score + 120 + timeBonus;
              const nextCorrect = correctCount + 1;
              const nextStreak = streak + 1;
              setScore(nextScore);
              setCorrectCount(nextCorrect);
              setStreak(nextStreak);
              setFeedbackAnim("correct");
              setFeedbackKey((k) => k + 1);
              setXpBurst({
                key: Date.now(),
                label: nextStreak >= 2 ? `+10 XP · ${nextStreak}x` : "+10 XP",
              });
              if (questionIdx + 1 >= questionPool.length) {
                finishGame(nextCorrect, wrongCount, wrongIds, nextScore);
              } else {
                setQuestionIdx((i) => i + 1);
              }
            } else {
              audio.sfx("wrong");
              answerLogsRef.current.push({
                wordId: currentWord.id,
                isCorrect: false,
                responseTimeMs: Math.max(0, Date.now() - questionStartRef.current),
              });
              const nextLives = lives - 1;
              const nextWrong = wrongCount + 1;
              const nextWrongIds = [...wrongIds, currentWord.id];
              setLives(nextLives);
              setStreak(0);
              setWrongCount(nextWrong);
              setWrongIds(nextWrongIds);
              setFeedbackAnim("wrong");
              setFeedbackKey((k) => k + 1);
              if (nextLives <= 0) {
                finishGame(correctCount, nextWrong, nextWrongIds, score);
              }
            }
            break;
          }
        }

        // Move enemies (BFS every 400ms)
        const enemySpeed = playerSpeed * cfg.enemySpeedRatio;
        const nowMs = Date.now();
        for (const en of enemiesRef.current) {
          const eAtTarget =
            Math.abs(en.x - en.targetX) < 0.02 &&
            Math.abs(en.y - en.targetY) < 0.02;

          if (eAtTarget) {
            en.x = en.targetX;
            en.y = en.targetY;
            if (nowMs - en.lastBfs >= 400) {
              en.lastBfs = nowMs;
              const next = bfsNextStep(
                maze,
                { x: Math.round(en.x), y: Math.round(en.y) },
                { x: Math.round(p.x), y: Math.round(p.y) }
              );
              en.targetX = next.x;
              en.targetY = next.y;
            }
          } else {
            const dx = en.targetX - en.x;
            const dy = en.targetY - en.y;
            const dist = Math.hypot(dx, dy);
            const move = Math.min(dist, enemySpeed * dt);
            en.x += (dx / dist) * move;
            en.y += (dy / dist) * move;
          }

          // Enemy collision (with 2s invulnerability)
          if (
            nowMs > invulnUntilRef.current &&
            Math.hypot(p.x - en.x, p.y - en.y) < 0.45
          ) {
            audio.sfx("wrong");
            invulnUntilRef.current = nowMs + 2000;
            const nextLives = lives - 1;
            setLives(nextLives);
            setStreak(0);
            setFeedbackAnim("wrong");
            setFeedbackKey((k) => k + 1);
            p.x = centerPos.x;
            p.y = centerPos.y;
            p.targetX = centerPos.x;
            p.targetY = centerPos.y;
            queuedDirRef.current = null;
            if (nextLives <= 0) {
              finishGame(correctCount, wrongCount + 1, [...wrongIds, currentWord.id], score);
            }
            break;
          }
        }
      }

      // Draw Night Garden
      ctx.fillStyle = "#111536";
      ctx.fillRect(0, 0, w, h);

      // Maze walls
      ctx.strokeStyle = "#4852B8";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const cell = maze[y][x];
          const cx = offsetX + x * cellSize;
          const cy = offsetY + y * cellSize;
          ctx.beginPath();
          if (cell.top) {
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx + cellSize, cy);
          }
          if (cell.right) {
            ctx.moveTo(cx + cellSize, cy);
            ctx.lineTo(cx + cellSize, cy + cellSize);
          }
          if (cell.bottom) {
            ctx.moveTo(cx, cy + cellSize);
            ctx.lineTo(cx + cellSize, cy + cellSize);
          }
          if (cell.left) {
            ctx.moveTo(cx, cy);
            ctx.lineTo(cx, cy + cellSize);
          }
          ctx.stroke();
        }
      }

      // Word tokens
      for (const tok of tokensRef.current) {
        if (tok.collected) continue;
        const tx = offsetX + (tok.pos.x + 0.5) * cellSize;
        const ty = offsetY + (tok.pos.y + 0.5) * cellSize;
        ctx.fillStyle = "#202020";
        ctx.strokeStyle = "#C5EF54";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.roundRect(tx - cellSize * 0.44, ty - 13, cellSize * 0.88, 26, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(tok.word.en, tx, ty, cellSize * 0.8);
      }

      // Enemies (funny harmless character)
      for (const en of enemiesRef.current) {
        const ex = offsetX + (en.x + 0.5) * cellSize;
        const ey = offsetY + (en.y + 0.5) * cellSize;
        ctx.fillStyle = "#FF7139";
        ctx.beginPath();
        ctx.arc(ex, ey, cellSize * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#202020";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Funny eyes
        ctx.fillStyle = "#202020";
        ctx.beginPath();
        ctx.arc(ex - 4, ey - 2, 2.2, 0, Math.PI * 2);
        ctx.arc(ex + 4, ey - 2, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Player
      const p = playerRef.current;
      const px = offsetX + (p.x + 0.5) * cellSize;
      const py = offsetY + (p.y + 0.5) * cellSize;
      const isInvuln = Date.now() < invulnUntilRef.current;
      ctx.globalAlpha = isInvuln ? 0.55 : 1;
      ctx.fillStyle = "#FF7139";
      ctx.beginPath();
      ctx.arc(px, py, cellSize * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    paused,
    result,
    cfg.enemySpeedRatio,
    audio,
    score,
    streak,
    correctCount,
    wrongCount,
    wrongIds,
    lives,
    currentWord,
    questionIdx,
    questionPool.length,
    centerPos,
    finishGame,
  ]);

  const resetGame = (pool: Word[]) => {
    setQuestionPool(pool);
    setQuestionIdx(0);
    setScore(0);
    setLives(cfg.lives);
    setStreak(0);
    setFeedbackAnim(null);
    setXpBurst(null);
    setCorrectCount(0);
    setWrongCount(0);
    setWrongIds([]);
    setElapsedSec(0);
    setPaused(false);
    setResult(null);
    answerLogsRef.current = [];
    hasReportedRef.current = false;
    startTimeRef.current = Date.now();
  };

  return (
    <GameShell
      title="Labirent Avcısı"
      score={score}
      lives={lives}
      maxLives={cfg.lives}
      progressPct={Math.round((questionIdx / Math.max(1, questionPool.length)) * 100)}
      combo={streak}
      xpBurst={xpBurst}
      feedbackAnim={feedbackAnim}
      feedbackKey={feedbackKey}
      savedXp={savedXp}
      elapsedSec={elapsedSec}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onBack={onBack}
      howToPlaySteps={[
        "Üstteki Türkçe ipucuna göre doğru İngilizce kelimeyi bul.",
        "Ok tuşları, WASD veya ekrandaki yön düğmeleriyle labirentte ilerle.",
        "Sevimli bekçilere yakalanmadan doğru kelimeyi topla.",
      ]}
      result={result}
      onReplay={() => resetGame(words.slice(0, TOTAL_MAZE_QUESTIONS))}
      onReplayWrong={() => {
        const wrongWords = words.filter((w) => result?.wrongItemIds.includes(w.id));
        resetGame(
          wrongWords.length > 0 ? wrongWords : words.slice(0, TOTAL_MAZE_QUESTIONS)
        );
      }}
      onOtherGame={onOtherGame}
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3 bg-white/10 border border-white/15 rounded-2xl px-3.5 py-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <WordImageThumb
              english={currentWord.en}
              turkish={currentWord.tr}
              category={currentWord.category}
              wordId={currentWord.id}
              imageUrl={currentWord.imageUrl}
              size="sm"
              className="border-white/25 bg-white/10"
            />
            <div className="min-w-0">
              <div className="text-xs text-slate-300">
                Soru {questionIdx + 1} / {questionPool.length}
              </div>
              <div className="game-prompt-safe font-[family-name:var(--font-sora)] font-bold">
                {currentWord.tr}
              </div>
            </div>
          </div>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              audio.speak(currentWord.en);
            }}
            aria-label="Kelimeyi seslendir"
            className="game-touch-target px-3 rounded-xl bg-[#FF7139] text-[#18181b] flex items-center gap-2 font-bold active:scale-95 transition shrink-0 cursor-pointer"
          >
            <Volume2 className="w-5 h-5" />
          </button>
        </div>

        <canvas
          ref={canvasRef}
          width={440}
          height={440}
          style={{ touchAction: "none" }}
          onPointerDown={(e) => {
            if (paused || result) return;
            e.preventDefault();
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // ignore if browser rejects capture
            }
            swipeStartRef.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerMove={(e) => {
            if (!swipeStartRef.current || paused || result) return;
            if (e.pointerType === "mouse" && e.buttons === 0) return;
            e.preventDefault();
            const dx = e.clientX - swipeStartRef.current.x;
            const dy = e.clientY - swipeStartRef.current.y;
            if (Math.max(Math.abs(dx), Math.abs(dy)) > 16) {
              queuedDirRef.current =
                Math.abs(dx) > Math.abs(dy)
                  ? dx > 0
                    ? "right"
                    : "left"
                  : dy > 0
                  ? "down"
                  : "up";
              swipeStartRef.current = { x: e.clientX, y: e.clientY };
            }
          }}
          onPointerUp={() => {
            swipeStartRef.current = null;
          }}
          onPointerCancel={() => {
            swipeStartRef.current = null;
          }}
          className="w-full max-w-[min(420px,88vw,42dvh)] sm:max-w-[440px] mx-auto aspect-square rounded-2xl border-2 border-white/15 touch-none select-none block"
        />

        {/* Mobile D-Pad */}
        <div className="grid grid-cols-3 gap-2.5 max-w-[216px] mx-auto pt-1 sm:hidden">
          <div />
          <button
            type="button"
            aria-label="Yukarı"
            onPointerDown={(e) => {
              e.preventDefault();
              queuedDirRef.current = "up";
            }}
            className="min-h-[58px] min-w-[58px] flex items-center justify-center rounded-2xl bg-white/15 border-2 border-white/30 text-white active:bg-[#FF7139] active:text-[#18181b] transition touch-manipulation select-none"
          >
            <ArrowUp className="w-6 h-6" />
          </button>
          <div />
          <button
            type="button"
            aria-label="Sola"
            onPointerDown={(e) => {
              e.preventDefault();
              queuedDirRef.current = "left";
            }}
            className="min-h-[58px] min-w-[58px] flex items-center justify-center rounded-2xl bg-white/15 border-2 border-white/30 text-white active:bg-[#FF7139] active:text-[#18181b] transition touch-manipulation select-none"
          >
            <ArrowLeft className="w-6 h-6" />
          </button>
          <button
            type="button"
            aria-label="Aşağı"
            onPointerDown={(e) => {
              e.preventDefault();
              queuedDirRef.current = "down";
            }}
            className="min-h-[58px] min-w-[58px] flex items-center justify-center rounded-2xl bg-white/15 border-2 border-white/30 text-white active:bg-[#FF7139] active:text-[#18181b] transition touch-manipulation select-none"
          >
            <ArrowDown className="w-6 h-6" />
          </button>
          <button
            type="button"
            aria-label="Sağa"
            onPointerDown={(e) => {
              e.preventDefault();
              queuedDirRef.current = "right";
            }}
            className="min-h-[58px] min-w-[58px] flex items-center justify-center rounded-2xl bg-white/15 border-2 border-white/30 text-white active:bg-[#FF7139] active:text-[#18181b] transition touch-manipulation select-none"
          >
            <ArrowRight className="w-6 h-6" />
          </button>
        </div>
      </div>
    </GameShell>
  );
}
