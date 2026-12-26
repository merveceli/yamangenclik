"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import GameShell from "@/components/games/GameShell";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, GameResult, Word } from "@/games/types";
import {
  PLANE_DIFFICULTY,
  TOTAL_PLANE_QUESTIONS,
  buildLaneClouds,
  calcPlaneScore,
  type CloudOption,
} from "./logic";
import { WordImageThumb } from "@/components/flashcards/FlashcardImage";

interface UcakYolculuguGameProps {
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

export default function UcakYolculuguGame({
  words,
  difficulty,
  onBack,
  onOtherGame,
  onFinish,
  savedXp = null,
}: UcakYolculuguGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const cfg = PLANE_DIFFICULTY[difficulty];

  const [questionPool, setQuestionPool] = useState<Word[]>(() =>
    words.slice(0, TOTAL_PLANE_QUESTIONS)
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
  const [feedbackAnim, setFeedbackAnim] = useState<"correct" | "wrong" | null>(null);
  const [feedbackKey, setFeedbackKey] = useState(0);
  const [xpBurst, setXpBurst] = useState<{ key: number; label: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const planeYRef = useRef(190);
  const targetPlaneYRef = useRef(190);
  const cloudsRef = useRef<CloudOption[]>([]);
  const bgOffsetRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const startTimeRef = useRef<number>(0);
  const questionStartRef = useRef<number>(0);
  const answerLogsRef = useRef<
    Array<{ wordId: string; isCorrect: boolean; responseTimeMs?: number }>
  >([]);
  const hasReportedRef = useRef(false);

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

  const spawnClouds = useCallback(
    (qIdx: number, pool: Word[]) => {
      const canvas = canvasRef.current;
      const w = canvas?.width || 640;
      const h = canvas?.height || 380;
      const target = pool[qIdx];
      if (!target) return;
      questionStartRef.current = Date.now();
      cloudsRef.current = buildLaneClouds(target, words, cfg.lanes, w, h);
    },
    [words, cfg.lanes]
  );

  useEffect(() => {
    spawnClouds(questionIdx, questionPool);
  }, [questionIdx, questionPool, spawnClouds]);

  // Timer
  useEffect(() => {
    if (paused || result) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [paused, result]);

  // Keyboard Up/Down
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || result) return;
      const h = canvasRef.current?.height || 380;
      if (e.key === "ArrowUp") {
        e.preventDefault();
        targetPlaneYRef.current = Math.max(28, targetPlaneYRef.current - 44);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        targetPlaneYRef.current = Math.min(h - 28, targetPlaneYRef.current + 44);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paused, result]);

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
      const reduced = reducedMotionRef.current;
      const speed = reduced ? cfg.speedPxPerSec * 0.6 : cfg.speedPxPerSec;

      // Sky gradient
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#1B2258");
      grad.addColorStop(1, "#2A3685");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Parallax background clouds (disabled in reduced-motion)
      if (!paused && !result && !reduced) {
        bgOffsetRef.current = (bgOffsetRef.current + 35 * dt) % (w + 180);
      }
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      for (let i = 0; i < 4; i++) {
        const bx = w - ((bgOffsetRef.current + i * 190) % (w + 180));
        const by = 45 + i * 85;
        ctx.beginPath();
        ctx.arc(bx, by, 24, 0, Math.PI * 2);
        ctx.arc(bx + 24, by - 6, 20, 0, Math.PI * 2);
        ctx.arc(bx + 44, by, 22, 0, Math.PI * 2);
        ctx.fill();
      }

      // Smooth plane movement clamped inside screen
      if (!paused && !result) {
        planeYRef.current += (targetPlaneYRef.current - planeYRef.current) * Math.min(1, dt * 12);
        planeYRef.current = Math.max(26, Math.min(h - 26, planeYRef.current));
      }

      const planeX = 84;
      const planeY = planeYRef.current;

      // Draw plane with mascot owl (simple pilot goggles)
      ctx.fillStyle = "#FF7139";
      ctx.strokeStyle = "#202020";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.roundRect(planeX - 32, planeY - 14, 60, 28, 12);
      ctx.fill();
      ctx.stroke();

      // Wing
      ctx.fillStyle = "#FF7139";
      ctx.beginPath();
      ctx.roundRect(planeX - 10, planeY - 22, 22, 44, 8);
      ctx.fill();
      ctx.stroke();

      // Owl pilot head + goggles
      ctx.fillStyle = "#8D6E63";
      ctx.beginPath();
      ctx.arc(planeX + 4, planeY - 14, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#C5EF54";
      ctx.fillRect(planeX - 4, planeY - 18, 16, 6);

      // Update & draw lane clouds
      let questionResolved = false;
      let allPassed = true;

      for (const c of cloudsRef.current) {
        if (!paused && !result) {
          c.x -= speed * dt;
        }
        if (c.x + c.width / 2 > 0) allPassed = false;
        if (c.hit) continue;

        // Draw cloud
        ctx.fillStyle = "#202020";
        ctx.strokeStyle = "#202020";
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.roundRect(
          c.x - c.width / 2,
          c.y - c.height / 2,
          c.width,
          c.height,
          18
        );
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 14px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(c.word.en, c.x, c.y, c.width - 16);

        // Collision with plane
        if (
          !paused &&
          !result &&
          !questionResolved &&
          Math.abs(planeX - c.x) < c.width / 2 + 22 &&
          Math.abs(planeY - c.y) < c.height / 2 + 12
        ) {
          c.hit = true;
          questionResolved = true;
          if (c.isCorrect) {
            audio.sfx("correct");
            answerLogsRef.current.push({
              wordId: currentWord.id,
              isCorrect: true,
              responseTimeMs: Math.max(0, Date.now() - questionStartRef.current),
            });
            const { points, nextStreak } = calcPlaneScore(
              planeY,
              c.y,
              c.height,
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
            if (nextLives <= 0 || questionIdx + 1 >= questionPool.length) {
              finishGame(correctCount, nextWrong, nextWrongIds, score);
            } else {
              setQuestionIdx((i) => i + 1);
            }
          }
        }
      }

      if (allPassed && !questionResolved && !paused && !result) {
        audio.sfx("wrong");
        answerLogsRef.current.push({
          wordId: currentWord.id,
          isCorrect: false,
          responseTimeMs: Math.max(0, Date.now() - questionStartRef.current),
        });
        const nextWrong = wrongCount + 1;
        const nextWrongIds = [...wrongIds, currentWord.id];
        setStreak(0);
        setWrongCount(nextWrong);
        setWrongIds(nextWrongIds);
        setFeedbackAnim("wrong");
        setFeedbackKey((k) => k + 1);
        if (questionIdx + 1 >= questionPool.length) {
          finishGame(correctCount, nextWrong, nextWrongIds, score);
        } else {
          setQuestionIdx((i) => i + 1);
        }
      }

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [
    paused,
    result,
    cfg.speedPxPerSec,
    audio,
    streak,
    score,
    correctCount,
    wrongCount,
    wrongIds,
    lives,
    currentWord,
    questionIdx,
    questionPool.length,
    finishGame,
  ]);

  const updatePlaneFromPointer = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused || result || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const scaleY = canvasRef.current.height / Math.max(1, rect.height);
    const y = (e.clientY - rect.top) * scaleY;
    targetPlaneYRef.current = Math.max(
      26,
      Math.min(canvasRef.current.height - 26, y)
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused || result) return;
    e.preventDefault();
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if browser rejects capture
    }
    updatePlaneFromPointer(e);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (paused || result || !canvasRef.current) return;
    if (e.pointerType === "mouse" && e.buttons === 0) return;
    e.preventDefault();
    updatePlaneFromPointer(e);
  };

  const nudgePlane = (delta: number) => {
    const h = canvasRef.current?.height || 380;
    targetPlaneYRef.current = Math.max(26, Math.min(h - 26, targetPlaneYRef.current + delta));
  };

  const resetGame = (pool: Word[]) => {
    setQuestionPool(pool);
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
    startTimeRef.current = Date.now();
    questionStartRef.current = Date.now();
  };

  return (
    <GameShell
      title="Uçak Yolculuğu"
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
        "Parmağını sürükleyerek veya yukarı/aşağı ok tuşlarıyla uçağı yönlendir.",
        "Doğru kelimenin bulunduğu bulutun içinden geç!",
      ]}
      result={result}
      onReplay={() => resetGame(words.slice(0, TOTAL_PLANE_QUESTIONS))}
      onReplayWrong={() => {
        const wrongWords = words.filter((w) => result?.wrongItemIds.includes(w.id));
        resetGame(
          wrongWords.length > 0 ? wrongWords : words.slice(0, TOTAL_PLANE_QUESTIONS)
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
              size="md"
              className="border-white/25 bg-white/10"
            />
            <div className="min-w-0">
              <div className="text-xs text-slate-300">
                Soru {questionIdx + 1} / {questionPool.length}
                {streak >= 3 && (
                  <span className="ml-2 px-2 py-0.5 rounded-full bg-[#FF7139] text-[#18181b] font-bold">
                    Combo x2
                  </span>
                )}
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
            <span className="hidden sm:inline">Dinle</span>
          </button>
        </div>

        <canvas
          ref={canvasRef}
          width={640}
          height={380}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          style={{ touchAction: "none" }}
          className="w-full h-[clamp(220px,40dvh,380px)] rounded-2xl border-2 border-white/15 cursor-ns-resize select-none touch-none block"
        />

        {/* Mobile Touch Up/Down Controls */}
        <div className="grid grid-cols-2 gap-3 sm:hidden">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              nudgePlane(-56);
            }}
            aria-label="Uçağı yukarı çıkar"
            className="min-h-[54px] rounded-2xl bg-white/15 border-2 border-white/25 text-white font-extrabold text-base active:bg-[#FF7139] active:text-[#18181b] transition touch-manipulation select-none"
          >
            Yukarı ▲
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              nudgePlane(56);
            }}
            aria-label="Uçağı aşağı indir"
            className="min-h-[54px] rounded-2xl bg-white/15 border-2 border-white/25 text-white font-extrabold text-base active:bg-[#FF7139] active:text-[#18181b] transition touch-manipulation select-none"
          >
            Aşağı ▼
          </button>
        </div>
      </div>
    </GameShell>
  );
}
