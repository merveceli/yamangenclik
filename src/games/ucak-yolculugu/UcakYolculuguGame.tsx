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
  distractors?: Word[];
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

function shufflePool(list: Word[]): Word[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function UcakYolculuguGame({
  words,
  distractors = [],
  difficulty,
  onBack,
  onOtherGame,
}: UcakYolculuguGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const cfg = PLANE_DIFFICULTY[difficulty];

  const [level, setLevel] = useState(1);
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
  const propAngleRef = useRef(0);
  const reducedMotionRef = useRef(false);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    startTimeRef.current = Date.now();
  }, []);

  const currentWord = questionPool[questionIdx] ?? words[0];

  useEffect(() => {
    if (typeof window !== "undefined") {
      reducedMotionRef.current = window.matchMedia(
        "(prefers-reduced-motion: reduce)"
      ).matches;
    }
  }, []);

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

  const spawnClouds = useCallback(
    (qIdx: number, pool: Word[]) => {
      const canvas = canvasRef.current;
      const w = canvas?.width || 640;
      const h = canvas?.height || 380;
      const target = pool[qIdx];
      if (!target) return;
      cloudsRef.current = buildLaneClouds(
        target,
        words,
        cfg.lanes,
        w,
        h,
        distractors
      );
    },
    [words, distractors, cfg.lanes]
  );

  useEffect(() => {
    spawnClouds(questionIdx, questionPool);
  }, [questionIdx, questionPool, spawnClouds]);

  useEffect(() => {
    if (paused || result) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [paused, result]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || result) return;
      const h = canvasRef.current?.height || 380;
      if (e.key === "ArrowUp") {
        e.preventDefault();
        targetPlaneYRef.current = Math.max(30, targetPlaneYRef.current - 44);
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        targetPlaneYRef.current = Math.min(h - 30, targetPlaneYRef.current + 44);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paused, result]);

  // 60fps Sunny Cloud Sky Canvas Loop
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
      const speedMult = Math.min(1.4, 1 + (level - 1) * 0.08);
      const speed = (reduced ? cfg.speedPxPerSec * 0.6 : cfg.speedPxPerSec) * speedMult;

      // Sunny daytime sky gradient
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#4EB3F0");
      grad.addColorStop(0.62, "#C2E9FF");
      grad.addColorStop(1, "#FFF6DE");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Warm sun
      const sunX = w - 62;
      const sunY = 56;
      const sunHalo = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, 64);
      sunHalo.addColorStop(0, "rgba(255, 245, 184, 0.92)");
      sunHalo.addColorStop(0.55, "rgba(255, 224, 102, 0.34)");
      sunHalo.addColorStop(1, "rgba(255, 224, 102, 0)");
      ctx.fillStyle = sunHalo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 64, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFD95A";
      ctx.beginPath();
      ctx.arc(sunX, sunY, 24, 0, Math.PI * 2);
      ctx.fill();

      // Parallax fluffy background clouds
      if (!paused && !result && !reduced) {
        bgOffsetRef.current = (bgOffsetRef.current + 36 * dt) % (w + 180);
        propAngleRef.current += dt * 28;
      }
      ctx.fillStyle = "rgba(255,255,255,0.68)";
      for (let i = 0; i < 4; i++) {
        const bx = w - ((bgOffsetRef.current + i * 190) % (w + 180));
        const by = 48 + i * 82;
        ctx.beginPath();
        ctx.arc(bx, by, 22, 0, Math.PI * 2);
        ctx.arc(bx + 22, by - 7, 19, 0, Math.PI * 2);
        ctx.arc(bx + 42, by, 20, 0, Math.PI * 2);
        ctx.fill();
      }

      // Smooth plane movement
      if (!paused && !result) {
        planeYRef.current +=
          (targetPlaneYRef.current - planeYRef.current) * Math.min(1, dt * 12);
        planeYRef.current = Math.max(28, Math.min(h - 28, planeYRef.current));
      }

      const planeX = 88;
      const planeY = planeYRef.current;

      // Soft wind trail behind plane
      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(planeX - 40, planeY + 2);
      ctx.lineTo(planeX - 66, planeY + 2);
      ctx.stroke();

      // Friendly coral & gold plane
      ctx.save();
      ctx.shadowColor = "rgba(38, 60, 88, 0.22)";
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;

      // Tail fin
      ctx.fillStyle = "#F5B82E";
      ctx.strokeStyle = "#3A2512";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(planeX - 28, planeY - 4);
      ctx.lineTo(planeX - 40, planeY - 22);
      ctx.lineTo(planeX - 18, planeY - 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Fuselage
      ctx.fillStyle = "#FF7A3D";
      ctx.beginPath();
      ctx.roundRect(planeX - 34, planeY - 14, 66, 28, 13);
      ctx.fill();
      ctx.stroke();

      // Wing
      ctx.fillStyle = "#FFD95A";
      ctx.beginPath();
      ctx.roundRect(planeX - 8, planeY - 22, 20, 44, 8);
      ctx.fill();
      ctx.stroke();

      // Spinning propeller
      const propH = 12 + Math.abs(Math.sin(propAngleRef.current)) * 14;
      ctx.fillStyle = "#FFFDF5";
      ctx.beginPath();
      ctx.roundRect(planeX + 32, planeY - propH / 2, 5, propH, 3);
      ctx.fill();
      ctx.stroke();

      // Owl pilot head + goggles
      ctx.fillStyle = "#8D6E63";
      ctx.beginPath();
      ctx.arc(planeX + 6, planeY - 14, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#6BE28A";
      ctx.fillRect(planeX - 1, planeY - 18, 15, 6);
      ctx.restore();

      // Lane word clouds
      let questionResolved = false;
      let allPassed = true;

      for (const c of cloudsRef.current) {
        if (!paused && !result) {
          c.x -= speed * dt;
        }
        if (c.x + c.width / 2 > 0) allPassed = false;
        if (c.hit) continue;

        ctx.save();
        ctx.shadowColor = "rgba(44, 84, 122, 0.18)";
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 5;
        ctx.fillStyle = "#FFFDF7";
        ctx.strokeStyle = "#6CB6E6";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.roundRect(
          c.x - c.width / 2,
          c.y - c.height / 2,
          c.width,
          c.height,
          20
        );
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Crisp multi-line word label
        const label = c.word.en.trim();
        const maxW = c.width - 18;
        ctx.fillStyle = "#1D3B55";
        ctx.font = "800 13.5px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        if (label.includes(" ") && ctx.measureText(label).width > maxW) {
          const parts = label.split(/\s+/);
          const mid = Math.ceil(parts.length / 2);
          ctx.fillText(parts.slice(0, mid).join(" "), c.x, c.y - 8, maxW);
          ctx.fillText(parts.slice(mid).join(" "), c.x, c.y + 8, maxW);
        } else {
          ctx.fillText(label, c.x, c.y, maxW);
        }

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
            if (nextLives <= 0 || questionIdx + 1 >= questionPool.length) {
              finishGame(correctCount, nextWrong, nextWrongIds, score);
            } else {
              setQuestionIdx((i) => i + 1);
            }
          }
        }
      }

      if (allPassed && !questionResolved && !paused && !result) {
        const nextWrong = wrongCount + 1;
        const nextWrongIds = [...wrongIds, currentWord.id];
        setStreak(0);
        setWrongCount(nextWrong);
        setWrongIds(nextWrongIds);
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
    level,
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
      28,
      Math.min(canvasRef.current.height - 28, y)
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
    targetPlaneYRef.current = Math.max(28, Math.min(h - 28, targetPlaneYRef.current + delta));
  };

  const resetGame = (pool: Word[], nextLevel?: number) => {
    if (typeof nextLevel === "number") setLevel(nextLevel);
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
    startTimeRef.current = Date.now();
  };

  return (
    <GameShell
      title="Uçak Yolculuğu"
      variant="sky"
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
        "Üstte gösterilen Türkçe kelimenin İngilizcesini bul.",
        "Parmağını sürükleyerek veya alt düğmelerle uçağı yönlendir.",
        "Doğru kelimenin bulunduğu beyaz bulutun içinden geç!",
      ]}
      result={result}
      onReplay={() => resetGame(shufflePool(words).slice(0, TOTAL_PLANE_QUESTIONS), level + 1)}
      onReplayWrong={() => {
        const wrongWords = words.filter((w) => result?.wrongItemIds.includes(w.id));
        resetGame(
          wrongWords.length > 0
            ? shufflePool(wrongWords)
            : shufflePool(words).slice(0, TOTAL_PLANE_QUESTIONS)
        );
      }}
      onOtherGame={onOtherGame}
    >
      <div className="flex-1 min-h-0 flex flex-col gap-2">
        <div className="shrink-0 flex items-center justify-between gap-2.5 bg-[#FFFDF6]/95 border-2 border-[#8EC6EA] rounded-2xl px-3 py-2 shadow-[0_4px_0_rgba(78,163,223,0.18)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <WordImageThumb
              english={currentWord.en}
              turkish={currentWord.tr}
              wordId={currentWord.id}
              imageUrl={currentWord.imageUrl}
              size="sm"
              className="border-[#B7DCF4] bg-[#EFF8FF] shrink-0"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-bold text-[#4B7596] flex flex-wrap items-center gap-1.5">
                <span>
                  Soru {questionIdx + 1} / {questionPool.length}
                </span>
                {streak >= 3 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#FFE066] border border-[#D39E24] text-[#5B3D00] font-extrabold text-[10px]">
                    x2 Çarpan
                  </span>
                )}
              </div>
              <div className="game-prompt-safe font-[family-name:var(--font-sora)] font-extrabold text-[#1D3B55]">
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
            className="game-touch-target px-3 rounded-xl bg-[#FF7A3D] border-2 border-[#C85316] text-white flex items-center gap-1.5 font-extrabold active:scale-95 transition shrink-0 cursor-pointer shadow-[0_3px_0_#A6410F]"
          >
            <Volume2 className="w-5 h-5" />
            <span className="hidden sm:inline text-xs">Dinle</span>
          </button>
        </div>

        <div className="flex-1 min-h-[190px] relative rounded-2xl overflow-hidden border-2 border-[#8EC6EA] shadow-[0_6px_0_rgba(78,163,223,0.18)]">
          <canvas
            ref={canvasRef}
            width={640}
            height={380}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            style={{ touchAction: "none" }}
            className="w-full h-full cursor-ns-resize select-none touch-none block object-cover"
          />
        </div>

        {/* Warm Tactile Mobile Touch Controls */}
        <div className="shrink-0 grid grid-cols-2 gap-2.5 sm:hidden">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              nudgePlane(-58);
            }}
            aria-label="Uçağı yukarı çıkar"
            className="game-btn-3d min-h-[54px] rounded-2xl bg-[#FFFDF6] border-2 border-[#64B0E3] text-[#1D3B55] font-extrabold text-base shadow-[0_4px_0_#468DBE] active:bg-[#FF7A3D] active:text-white active:border-[#C85316] cursor-pointer"
          >
            Yukarı ▲
          </button>
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              nudgePlane(58);
            }}
            aria-label="Uçağı aşağı indir"
            className="game-btn-3d min-h-[54px] rounded-2xl bg-[#FFFDF6] border-2 border-[#64B0E3] text-[#1D3B55] font-extrabold text-base shadow-[0_4px_0_#468DBE] active:bg-[#FF7A3D] active:text-white active:border-[#C85316] cursor-pointer"
          >
            Aşağı ▼
          </button>
        </div>
      </div>
    </GameShell>
  );
}
