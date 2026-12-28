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
}

type Dir = "up" | "down" | "left" | "right";

const DIR_VEC: Record<Dir, { dx: number; dy: number; wall: keyof MazeCell }> = {
  up: { dx: 0, dy: -1, wall: "top" },
  down: { dx: 0, dy: 1, wall: "bottom" },
  left: { dx: -1, dy: 0, wall: "left" },
  right: { dx: 1, dy: 0, wall: "right" },
};

function shufflePool(list: Word[]): Word[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function LabirentAvcisiGame({
  words,
  distractors = [],
  difficulty,
  onBack,
  onOtherGame,
}: LabirentAvcisiGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const cfg = MAZE_DIFFICULTY[difficulty];
  const centerPos: Point = useMemo(
    () => ({ x: Math.floor(cfg.size / 2), y: Math.floor(cfg.size / 2) }),
    [cfg.size]
  );

  const [level, setLevel] = useState(1);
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

  useEffect(() => {
    const now = Date.now();
    startTimeRef.current = now;
    questionStartRef.current = now;
  }, []);

  const currentWord = questionPool[questionIdx] ?? words[0];

  const finishGame = useCallback(
    (c: number, w: number, wIds: string[], s: number) => {
      audio.sfx("finish");
      setResult({
        correct: c,
        wrong: w,
        wrongItemIds: Array.from(new Set(wIds)),
        score: s,
        durationMs: Date.now() - startTimeRef.current,
      });
    },
    [audio]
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

  useEffect(() => {
    if (paused || result) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [paused, result]);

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

  // 60fps Warm Sunny Garden Maze Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    const playerSpeed = 4.6;
    const enemySpeedBoost = Math.min(1.25, 1 + (level - 1) * 0.05);

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const maze = mazeRef.current;
      const size = maze.length;
      const w = canvas.width;
      const h = canvas.height;
      const cellSize = Math.min(w, h) / Math.max(1, size);
      const offsetX = (w - cellSize * size) / 2;
      const offsetY = (h - cellSize * size) / 2;

      if (!paused && !result && size > 0) {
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

        for (const tok of tokensRef.current) {
          if (tok.collected) continue;
          if (Math.hypot(p.x - tok.pos.x, p.y - tok.pos.y) < 0.45) {
            tok.collected = true;
            if (tok.isCorrect) {
              audio.sfx("correct");
              const timeBonus = Math.max(
                0,
                50 - Math.floor((Date.now() - questionStartRef.current) / 400)
              );
              const nextScore = score + 120 + timeBonus + (streak >= 2 ? 30 : 0);
              const nextCorrect = correctCount + 1;
              const nextStreak = streak + 1;
              setScore(nextScore);
              setCorrectCount(nextCorrect);
              setStreak(nextStreak);
              setFeedbackAnim("correct");
              setFeedbackKey((k) => k + 1);
              setXpBurst({
                key: Date.now(),
                label: nextStreak >= 2 ? `+10 · ${nextStreak}x` : "+10",
              });
              if (questionIdx + 1 >= questionPool.length) {
                finishGame(nextCorrect, wrongCount, wrongIds, nextScore);
              } else {
                setQuestionIdx((i) => i + 1);
              }
            } else {
              audio.sfx("wrong");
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

        const enemySpeed = playerSpeed * cfg.enemySpeedRatio * enemySpeedBoost;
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

      // Warm sunny garden floor checkerboard
      ctx.fillStyle = "#F4EBD3";
      ctx.fillRect(0, 0, w, h);

      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? "#F2E9CF" : "#E8DFC2";
          ctx.fillRect(offsetX + x * cellSize, offsetY + y * cellSize, cellSize, cellSize);
        }
      }

      // Lush emerald hedge walls with top highlight
      const drawWalls = (stroke: string, width: number, dy = 0) => {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.lineCap = "round";
        for (let y = 0; y < size; y++) {
          for (let x = 0; x < size; x++) {
            const cell = maze[y][x];
            const cx = offsetX + x * cellSize;
            const cy = offsetY + y * cellSize + dy;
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
      };

      drawWalls("#2E5C18", 8, 2.5);
      drawWalls("#4B8B26", 6.5, 0);
      drawWalls("#78BD42", 2.5, -1);

      // Warm cream word sign tokens
      for (const tok of tokensRef.current) {
        if (tok.collected) continue;
        const tx = offsetX + (tok.pos.x + 0.5) * cellSize;
        const ty = offsetY + (tok.pos.y + 0.5) * cellSize;
        const label = tok.word.en.trim();
        const boxW = Math.min(cellSize * 1.15, Math.max(cellSize * 0.88, label.length * 7 + 16));
        const boxH = label.length > 10 && label.includes(" ") ? 34 : 26;

        ctx.save();
        ctx.shadowColor = "rgba(44, 68, 22, 0.25)";
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 3;
        ctx.fillStyle = "#FFFDF5";
        ctx.strokeStyle = "#E06D2F";
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.roundRect(tx - boxW / 2, ty - boxH / 2, boxW, boxH, 9);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        ctx.fillStyle = "#2E2012";
        ctx.font = "800 11px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        if (label.includes(" ") && label.length > 10) {
          const parts = label.split(/\s+/);
          const mid = Math.ceil(parts.length / 2);
          ctx.fillText(parts.slice(0, mid).join(" "), tx, ty - 6, boxW - 8);
          ctx.fillText(parts.slice(mid).join(" "), tx, ty + 7, boxW - 8);
        } else {
          ctx.fillText(label, tx, ty, boxW - 8);
        }
      }

      // Friendly garden guards
      const guardColors = ["#7E5BEF", "#3B95D6"];
      for (let ei = 0; ei < enemiesRef.current.length; ei++) {
        const en = enemiesRef.current[ei];
        const ex = offsetX + (en.x + 0.5) * cellSize;
        const ey = offsetY + (en.y + 0.5) * cellSize;
        ctx.fillStyle = guardColors[ei % guardColors.length];
        ctx.beginPath();
        ctx.arc(ex, ey, cellSize * 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#FFFDF5";
        ctx.lineWidth = 2.5;
        ctx.stroke();
        // Cute eyes
        ctx.fillStyle = "#FFFFFF";
        ctx.beginPath();
        ctx.arc(ex - 4.5, ey - 2, 3.6, 0, Math.PI * 2);
        ctx.arc(ex + 4.5, ey - 2, 3.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#23192D";
        ctx.beginPath();
        ctx.arc(ex - 4.5, ey - 2, 1.8, 0, Math.PI * 2);
        ctx.arc(ex + 4.5, ey - 2, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Cheerful orange player
      const p = playerRef.current;
      const px = offsetX + (p.x + 0.5) * cellSize;
      const py = offsetY + (p.y + 0.5) * cellSize;
      const isInvuln = Date.now() < invulnUntilRef.current;
      ctx.globalAlpha = isInvuln ? 0.58 : 1;
      ctx.fillStyle = "#FF7A35";
      ctx.beginPath();
      ctx.arc(px, py, cellSize * 0.32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#FFFDF5";
      ctx.lineWidth = 3;
      ctx.stroke();
      // Smile & eyes
      ctx.fillStyle = "#3A2112";
      ctx.beginPath();
      ctx.arc(px - 4, py - 3, 2, 0, Math.PI * 2);
      ctx.arc(px + 4, py - 3, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#3A2112";
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(px, py + 1, 5, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.globalAlpha = 1;

      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [
    paused,
    result,
    level,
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

  const resetGame = (pool: Word[], nextLevel?: number) => {
    if (typeof nextLevel === "number") setLevel(nextLevel);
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
    startTimeRef.current = Date.now();
  };

  return (
    <GameShell
      title="Labirent Avcısı"
      variant="garden"
      level={level}
      score={score}
      lives={lives}
      maxLives={cfg.lives}
      progressPct={Math.round((questionIdx / Math.max(1, questionPool.length)) * 100)}
      combo={streak}
      xpBurst={xpBurst}
      feedbackAnim={feedbackAnim}
      feedbackKey={feedbackKey}
      elapsedSec={elapsedSec}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onBack={onBack}
      howToPlaySteps={[
        "Üstteki Türkçe ipucuna göre doğru İngilizce kelimeyi bul.",
        "Yön tuşları, kaydırma veya alt kısımdaki düğmelerle bahçe labirentinde ilerle.",
        "Bahçe bekçilerine yakalanmadan doğru kelime tabelasını topla!",
      ]}
      result={result}
      onReplay={() => resetGame(shufflePool(words).slice(0, TOTAL_MAZE_QUESTIONS), level + 1)}
      onReplayWrong={() => {
        const wrongWords = words.filter((w) => result?.wrongItemIds.includes(w.id));
        resetGame(
          wrongWords.length > 0
            ? shufflePool(wrongWords)
            : shufflePool(words).slice(0, TOTAL_MAZE_QUESTIONS)
        );
      }}
      onOtherGame={onOtherGame}
    >
      <div className="flex-1 min-h-0 flex flex-col gap-2">
        <div className="shrink-0 flex items-center justify-between gap-2.5 bg-[#FFFDF5]/95 border-2 border-[#A8CC7B] rounded-2xl px-3 py-2 shadow-[0_4px_0_rgba(78,125,32,0.16)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <WordImageThumb
              english={currentWord.en}
              turkish={currentWord.tr}
              wordId={currentWord.id}
              imageUrl={currentWord.imageUrl}
              size="sm"
              className="border-[#BDD69A] bg-[#F2F8E6] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#4D7028]">
                Soru {questionIdx + 1} / {questionPool.length}
              </div>
              <div className="game-prompt-safe font-[family-name:var(--font-sora)] font-extrabold text-[#223E17]">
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
            className="game-touch-target px-3 rounded-xl bg-[#E06834] border-2 border-[#AD4618] text-white flex items-center gap-1.5 font-extrabold active:scale-95 transition shrink-0 cursor-pointer shadow-[0_3px_0_#913711]"
          >
            <Volume2 className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
          <canvas
            ref={canvasRef}
            width={440}
            height={440}
            style={{ touchAction: "none" }}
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
                queuedDirRef.current =
                  Math.abs(dx) > Math.abs(dy)
                    ? dx > 0
                      ? "right"
                      : "left"
                    : dy > 0
                      ? "down"
                      : "up";
                swipeStartRef.current = { x: t.clientX, y: t.clientY };
              }
            }}
            onTouchEnd={() => {
              swipeStartRef.current = null;
            }}
            className="max-h-full max-w-full aspect-square rounded-2xl border-4 border-[#5C8F2E] shadow-[0_8px_0_rgba(46,92,24,0.28)] touch-none select-none block"
          />
        </div>

        {/* Warm Tactile Mobile D-Pad */}
        <div className="shrink-0 grid grid-cols-3 gap-1.5 max-w-[196px] mx-auto pt-0.5 sm:hidden">
          <div />
          <button
            type="button"
            aria-label="Yukarı"
            onPointerDown={(e) => {
              e.preventDefault();
              queuedDirRef.current = "up";
            }}
            className="game-btn-3d min-h-[50px] min-w-[54px] flex items-center justify-center rounded-2xl bg-[#FFFDF5] border-2 border-[#6B9F35] text-[#284B18] shadow-[0_4px_0_#4F7B22] active:bg-[#7BB83B] active:text-white cursor-pointer"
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
            className="game-btn-3d min-h-[50px] min-w-[54px] flex items-center justify-center rounded-2xl bg-[#FFFDF5] border-2 border-[#6B9F35] text-[#284B18] shadow-[0_4px_0_#4F7B22] active:bg-[#7BB83B] active:text-white cursor-pointer"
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
            className="game-btn-3d min-h-[50px] min-w-[54px] flex items-center justify-center rounded-2xl bg-[#FFFDF5] border-2 border-[#6B9F35] text-[#284B18] shadow-[0_4px_0_#4F7B22] active:bg-[#7BB83B] active:text-white cursor-pointer"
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
            className="game-btn-3d min-h-[50px] min-w-[54px] flex items-center justify-center rounded-2xl bg-[#FFFDF5] border-2 border-[#6B9F35] text-[#284B18] shadow-[0_4px_0_#4F7B22] active:bg-[#7BB83B] active:text-white cursor-pointer"
          >
            <ArrowRight className="w-6 h-6" />
          </button>
        </div>
      </div>
    </GameShell>
  );
}
