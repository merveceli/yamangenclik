"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import GameShell from "@/components/games/GameShell";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, GameResult, Word } from "@/games/types";
import {
  DIFFICULTY_CONFIG,
  TOTAL_QUESTIONS,
  buildQuestionBalloons,
  calcBalloonScore,
  type BalloonEntity,
} from "./logic";
import { WordImageThumb } from "@/components/flashcards/FlashcardImage";

interface BalonPatlatGameProps {
  words: Word[];
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
  onFinish?: (payload: {
    durationSec: number;
    answers: Array<{ wordId: string; isCorrect: boolean; responseTimeMs?: number }>;
  }) => void;
  savedXp?: number | null;
}

export default function BalonPatlatGame({
  words,
  difficulty,
  onBack,
  onOtherGame,
  onFinish,
  savedXp = null,
}: BalonPatlatGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const cfg = DIFFICULTY_CONFIG[difficulty];

  const [questionPool, setQuestionPool] = useState<Word[]>(() =>
    words.slice(0, TOTAL_QUESTIONS)
  );
  const [questionIdx, setQuestionIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(cfg.lives);
  const [streak, setStreak] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [mobileBalloons, setMobileBalloons] = useState<
    Array<{ id: string; label: string; popped: boolean }>
  >([]);
  const [feedbackAnim, setFeedbackAnim] = useState<"correct" | "wrong" | null>(null);
  const [feedbackKey, setFeedbackKey] = useState(0);
  const [xpBurst, setXpBurst] = useState<{ key: number; label: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const balloonsRef = useRef<BalloonEntity[]>([]);
  const cloudOffsetRef = useRef(0);
  const startTimeRef = useRef<number>(0);
  const questionStartRef = useRef<number>(0);
  const answerLogsRef = useRef<
    Array<{ wordId: string; isCorrect: boolean; responseTimeMs?: number }>
  >([]);
  const hasReportedRef = useRef(false);
  const missedLockRef = useRef(false);
  const reducedMotionRef = useRef(false);

  const currentWord = questionPool[questionIdx] ?? words[0];

  useEffect(() => {
    startTimeRef.current = Date.now();
    questionStartRef.current = Date.now();
    if (typeof window !== "undefined") {
      reducedMotionRef.current = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
    }
  }, []);

  const finishGame = useCallback(
    (finalCorrect: number, finalWrong: number, finalWrongIds: string[], finalScore: number) => {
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
        correct: finalCorrect,
        wrong: finalWrong,
        wrongItemIds: Array.from(new Set(finalWrongIds)),
        score: finalScore,
        durationMs,
      });
    },
    [audio, onFinish]
  );

  const spawnQuestion = useCallback(
    (qIdx: number, pool: Word[]) => {
      const canvas = canvasRef.current;
      const w = canvas?.width || 360;
      const h = canvas?.height || 380;
      const target = pool[qIdx];
      if (!target) return;
      missedLockRef.current = false;
      questionStartRef.current = Date.now();
      const spawned = buildQuestionBalloons(
        target,
        words,
        difficulty,
        w,
        h,
        reducedMotionRef.current
      );
      balloonsRef.current = spawned;
      setMobileBalloons(
        spawned.map((b) => ({
          id: b.id,
          label: b.word.en,
          popped: b.popped,
        }))
      );
      setSelectedIdx(0);
    },
    [words, difficulty]
  );

  useEffect(() => {
    spawnQuestion(questionIdx, questionPool);
  }, [questionIdx, questionPool, spawnQuestion]);

  // Timer
  useEffect(() => {
    if (paused || result) return;
    const id = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, result]);

  const advanceOrFinish = useCallback(
    (
      nextCorrect: number,
      nextWrong: number,
      nextWrongIds: string[],
      nextScore: number,
      nextLives: number
    ) => {
      if (nextLives <= 0 || questionIdx + 1 >= questionPool.length) {
        finishGame(nextCorrect, nextWrong, nextWrongIds, nextScore);
      } else {
        setQuestionIdx((i) => i + 1);
      }
    },
    [questionIdx, questionPool.length, finishGame]
  );

  const handlePopBalloon = useCallback(
    (balloon: BalloonEntity) => {
      if (paused || result || balloon.popped) return;
      balloon.popped = true;
      setMobileBalloons((prev) =>
        prev.map((item) =>
          item.id === balloon.id ? { ...item, popped: true } : item
        )
      );

      const canvasHeight = canvasRef.current?.height || 380;

      if (balloon.isCorrect) {
        audio.sfx("correct");
        answerLogsRef.current.push({
          wordId: currentWord.id,
          isCorrect: true,
          responseTimeMs: Math.max(0, Date.now() - questionStartRef.current),
        });
        const { points, nextStreak } = calcBalloonScore(
          balloon.y,
          canvasHeight,
          streak
        );
        const nextScore = score + points;
        const nextCorrect = correctCount + 1;
        setScore(nextScore);
        setStreak(nextStreak);
        setCorrectCount(nextCorrect);
        setFeedbackAnim("correct");
        setFeedbackKey((k) => k + 1);
        setXpBurst({
          key: Date.now(),
          label: nextStreak >= 2 ? `+10 XP · ${nextStreak}x` : "+10 XP",
        });
        advanceOrFinish(nextCorrect, wrongCount, wrongIds, nextScore, lives);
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
    },
    [
      paused,
      result,
      audio,
      streak,
      score,
      correctCount,
      wrongCount,
      wrongIds,
      lives,
      currentWord,
      advanceOrFinish,
      finishGame,
    ]
  );

  // Keyboard controls: Left/Right select, Enter pops
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || result) return;
      const active = balloonsRef.current.filter((b) => !b.popped);
      if (active.length === 0) return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setSelectedIdx((i) => (i - 1 + active.length) % active.length);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setSelectedIdx((i) => (i + 1) % active.length);
      } else if (e.key === "Enter") {
        e.preventDefault();
        const chosen = active[selectedIdx % active.length];
        if (chosen) handlePopBalloon(chosen);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paused, result, selectedIdx, handlePopBalloon]);

  // 60fps Canvas loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();

    const render = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const w = canvas.width;
      const h = canvas.height;

      // Sky background
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#1D245A");
      grad.addColorStop(1, "#2A337A");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Parallax clouds
      if (!paused && !result) {
        cloudOffsetRef.current =
          (cloudOffsetRef.current + (reducedMotionRef.current ? 4 : 14) * dt) %
          (w + 160);
      }
      ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
      for (let i = 0; i < 3; i++) {
        const cx = ((cloudOffsetRef.current + i * 180) % (w + 160)) - 80;
        const cy = 50 + i * 75;
        ctx.beginPath();
        ctx.arc(cx, cy, 26, 0, Math.PI * 2);
        ctx.arc(cx + 22, cy - 8, 22, 0, Math.PI * 2);
        ctx.arc(cx + 44, cy, 24, 0, Math.PI * 2);
        ctx.fill();
      }

      // Update & draw balloons
      let missedCorrect = false;
      const activeList = balloonsRef.current.filter((b) => !b.popped);

      for (let i = 0; i < balloonsRef.current.length; i++) {
        const b = balloonsRef.current[i];
        if (b.popped) continue;

        if (!paused && !result) {
          b.y -= b.speed * dt;
          b.swayPhase += dt * 2.2;
        }

        const drawX = b.x + Math.sin(b.swayPhase) * b.swayAmp;
        const drawY = b.y;

        if (drawY < -b.radius && b.isCorrect) {
          missedCorrect = true;
        }

        // String
        ctx.strokeStyle = "#202020";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(drawX, drawY + b.radius);
        ctx.lineTo(drawX, drawY + b.radius + 24);
        ctx.stroke();

        // Balloon body (thick navy frame)
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(drawX, drawY, b.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 4;
        ctx.strokeStyle =
          activeList[selectedIdx % Math.max(1, activeList.length)]?.id === b.id
            ? "#FF7139"
            : "#202020";
        ctx.stroke();

        // Word label (supports multi-word phrases cleanly inside circle)
        const label = b.word.en.trim();
        const maxLineWidth = b.radius * 1.66;
        const hasSpaces = label.includes(" ");
        const fontPx =
          label.length > 15
            ? 10.5
            : label.length > 11 || hasSpaces
              ? 12
              : label.length > 8
                ? 13
                : 14.5;
        ctx.fillStyle = "#FFFFFF";
        ctx.font = `bold ${fontPx}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        const rawWords = label.split(/\s+/);
        const lines: string[] = [];
        if (hasSpaces && ctx.measureText(label).width > maxLineWidth) {
          let currentLine = "";
          for (const wPart of rawWords) {
            const candidate = currentLine ? `${currentLine} ${wPart}` : wPart;
            if (currentLine && ctx.measureText(candidate).width > maxLineWidth) {
              lines.push(currentLine);
              currentLine = wPart;
            } else {
              currentLine = candidate;
            }
          }
          if (currentLine) lines.push(currentLine);
        } else {
          lines.push(label);
        }

        const lineHeight = fontPx * 1.18;
        const startY = drawY - ((lines.length - 1) * lineHeight) / 2;
        for (let li = 0; li < lines.length; li++) {
          ctx.fillText(lines[li], drawX, startY + li * lineHeight, maxLineWidth);
        }
      }

      if (missedCorrect && !missedLockRef.current && !paused && !result) {
        missedLockRef.current = true;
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
        advanceOrFinish(correctCount, nextWrong, nextWrongIds, score, nextLives);
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [
    paused,
    result,
    selectedIdx,
    audio,
    lives,
    wrongCount,
    wrongIds,
    currentWord,
    correctCount,
    score,
    advanceOrFinish,
  ]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused || result || !canvasRef.current) return;
    e.preventDefault();
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleX = canvasRef.current.width / Math.max(1, rect.width);
    const scaleY = canvasRef.current.height / Math.max(1, rect.height);
    const px = (e.clientX - rect.left) * scaleX;
    const py = (e.clientY - rect.top) * scaleY;
    const hitPad = e.pointerType === "touch" ? 24 : 10;

    // Iterate backwards so topmost balloon wins if overlapping
    for (let i = balloonsRef.current.length - 1; i >= 0; i--) {
      const b = balloonsRef.current[i];
      if (b.popped) continue;
      const drawX = b.x + Math.sin(b.swayPhase) * b.swayAmp;
      const dist = Math.hypot(px - drawX, py - b.y);
      if (dist <= b.radius + hitPad) {
        handlePopBalloon(b);
        break;
      }
    }
  };

  const resetGame = (customPool: Word[]) => {
    setQuestionPool(customPool);
    setQuestionIdx(0);
    setScore(0);
    setLives(cfg.lives);
    setStreak(0);
    setCorrectCount(0);
    setWrongCount(0);
    setWrongIds([]);
    setElapsedSec(0);
    setPaused(false);
    setResult(null);
    setFeedbackAnim(null);
    setXpBurst(null);
    answerLogsRef.current = [];
    hasReportedRef.current = false;
    missedLockRef.current = false;
    startTimeRef.current = Date.now();
    questionStartRef.current = Date.now();
  };

  return (
    <GameShell
      title="Balon Patlat"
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
        "Üstte gösterilen Türkçe kelimenin İngilizcesini bul.",
        "Yukarı süzülen balonlardan doğru olanı dokunarak veya Enter ile patlat.",
        "Art arda 3 doğru yaparsan x2 puan çarpanı kazanırsın.",
      ]}
      result={result}
      onReplay={() => resetGame(words.slice(0, TOTAL_QUESTIONS))}
      onReplayWrong={() => {
        const wrongWords = words.filter((w) => result?.wrongItemIds.includes(w.id));
        resetGame(wrongWords.length > 0 ? wrongWords : words.slice(0, TOTAL_QUESTIONS));
      }}
      onOtherGame={onOtherGame}
    >
      <div className="space-y-3">
        {/* Question Prompt */}
        <div className="flex items-center justify-between gap-3 bg-white/10 border border-white/15 rounded-2xl px-3.5 py-2.5">
          <div className="flex items-center gap-3 min-w-0">
            <WordImageThumb
              english={currentWord.en}
              turkish={currentWord.tr}
              category={currentWord.category}
              wordId={currentWord.id}
              imageUrl={currentWord.imageUrl}
              size="md"
              className="border-white/25 bg-white/10"
            />
            <div className="min-w-0">
              <div className="text-xs text-slate-300">
                Soru {questionIdx + 1} / {questionPool.length}
                {streak >= 3 && (
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-[#FF7139] text-[#18181b] font-bold">
                    x2 Çarpan
                  </span>
                )}
              </div>
              <div className="game-prompt-safe font-[family-name:var(--font-sora)] font-bold text-white">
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
            <span className="hidden sm:inline">Dinle</span>
          </button>
        </div>

        {/* Canvas */}
        <canvas
          ref={canvasRef}
          width={640}
          height={380}
          onPointerDown={handleCanvasPointerDown}
          style={{ touchAction: "none" }}
          className="w-full h-[clamp(220px,38dvh,380px)] rounded-2xl border-2 border-white/15 touch-none select-none cursor-pointer block"
        />

        {/* Mobile Quick-Tap Balloon Buttons */}
        <div className="grid grid-cols-2 gap-2 sm:hidden">
          {mobileBalloons.map((mb) => (
            <button
              key={mb.id}
              type="button"
              disabled={mb.popped || paused || Boolean(result)}
              onPointerDown={(e) => {
                e.preventDefault();
                const entity = balloonsRef.current.find((b) => b.id === mb.id);
                if (entity) handlePopBalloon(entity);
              }}
              className={`game-text-safe min-h-[48px] px-2.5 py-2 rounded-xl border-2 font-bold active:scale-95 transition touch-manipulation ${
                mb.popped
                  ? "bg-white/5 border-white/10 text-white/30 line-through"
                  : "bg-white/10 border-white/25 text-white hover:bg-[#FF7139] hover:text-[#18181b]"
              }`}
            >
              {mb.label}
            </button>
          ))}
        </div>
      </div>
    </GameShell>
  );
}
