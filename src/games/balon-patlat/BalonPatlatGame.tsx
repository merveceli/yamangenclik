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
  distractors?: Word[];
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

interface PopParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingScore {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

function shufflePool(list: Word[]): Word[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const BRIGHT_BALLOON_PALETTE = [
  { fill: "#FF6B57", shade: "#D4412E" },
  { fill: "#4BA3F2", shade: "#2671B8" },
  { fill: "#F7B529", shade: "#C98508" },
  { fill: "#69C24B", shade: "#3E8C26" },
  { fill: "#A578F0", shade: "#6E43BA" },
  { fill: "#FF78AC", shade: "#C9477B" },
];

export default function BalonPatlatGame({
  words,
  distractors = [],
  difficulty,
  onBack,
  onOtherGame,
}: BalonPatlatGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const cfg = DIFFICULTY_CONFIG[difficulty];

  const [level, setLevel] = useState(1);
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
    Array<{ id: string; label: string; popped: boolean; color: string }>
  >([]);
  const [feedbackAnim, setFeedbackAnim] = useState<"correct" | "wrong" | null>(null);
  const [feedbackKey, setFeedbackKey] = useState(0);
  const [xpBurst, setXpBurst] = useState<{ key: number; label: string } | null>(null);
  const [wrongAlert, setWrongAlert] = useState<{ key: number; text: string } | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const balloonsRef = useRef<BalloonEntity[]>([]);
  const particlesRef = useRef<PopParticle[]>([]);
  const floatsRef = useRef<FloatingScore[]>([]);
  const cloudOffsetRef = useRef(0);
  const startTimeRef = useRef<number>(0);
  const reducedMotionRef = useRef(false);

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

  const spawnBurst = useCallback(
    (x: number, y: number, color: string, label?: string, labelColor?: string) => {
      if (!reducedMotionRef.current) {
        for (let i = 0; i < 14; i++) {
          const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.25;
          const spd = 75 + Math.random() * 140;
          particlesRef.current.push({
            x,
            y,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd - 35,
            r: 4 + Math.random() * 5,
            color: i % 3 === 0 ? "#FFFDF5" : color,
            life: 0,
            maxLife: 0.48 + Math.random() * 0.22,
          });
        }
      }
      if (label) {
        floatsRef.current.push({
          x,
          y: y - 10,
          text: label,
          color: labelColor ?? "#2B5B0F",
          life: 0,
          maxLife: 0.95,
        });
      }
    },
    []
  );

  const finishGame = useCallback(
    (finalCorrect: number, finalWrong: number, finalWrongIds: string[], finalScore: number) => {
      audio.sfx("finish");
      setResult({
        correct: finalCorrect,
        wrong: finalWrong,
        wrongItemIds: Array.from(new Set(finalWrongIds)),
        score: finalScore,
        durationMs: Date.now() - startTimeRef.current,
      });
    },
    [audio]
  );

  const spawnQuestion = useCallback(
    (qIdx: number, pool: Word[]) => {
      const canvas = canvasRef.current;
      const w = canvas?.width || 640;
      const h = canvas?.height || 380;
      const target = pool[qIdx];
      if (!target) return;
      const speedMult = Math.min(1.45, 1 + (level - 1) * 0.08);
      const spawned = buildQuestionBalloons(
        target,
        words,
        difficulty,
        w,
        h,
        reducedMotionRef.current,
        distractors
      ).map((b, idx) => ({
        ...b,
        speed: b.speed * speedMult,
        color: BRIGHT_BALLOON_PALETTE[idx % BRIGHT_BALLOON_PALETTE.length].fill,
      }));
      balloonsRef.current = spawned;
      setMobileBalloons(
        spawned.map((b) => ({
          id: b.id,
          label: b.word.en,
          popped: b.popped,
          color: b.color,
        }))
      );
      setSelectedIdx(0);
      setWrongAlert(null);
    },
    [words, distractors, difficulty, level]
  );

  useEffect(() => {
    spawnQuestion(questionIdx, questionPool);
  }, [questionIdx, questionPool, spawnQuestion]);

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
      const drawX = balloon.x + Math.sin(balloon.swayPhase) * balloon.swayAmp;

      if (balloon.isCorrect) {
        audio.sfx("correct");
        const { points, nextStreak } = calcBalloonScore(
          balloon.y,
          canvasHeight,
          streak
        );
        const gainedLabel = nextStreak >= 3 ? `+${Math.max(20, points)}!` : "+10";
        spawnBurst(drawX, balloon.y, balloon.color, gainedLabel, "#2F6F16");
        const nextScore = score + points;
        const nextCorrect = correctCount + 1;
        setScore(nextScore);
        setStreak(nextStreak);
        setCorrectCount(nextCorrect);
        setFeedbackAnim("correct");
        setFeedbackKey((k) => k + 1);
        setWrongAlert(null);
        setXpBurst({
          key: Date.now(),
          label: nextStreak >= 2 ? `+10 · ${nextStreak}x` : "+10",
        });
        advanceOrFinish(nextCorrect, wrongCount, wrongIds, nextScore, lives);
      } else {
        audio.sfx("wrong");
        spawnBurst(drawX, balloon.y, "#E25735", "Yanlış!", "#B82914");
        const nextLives = lives - 1;
        const nextWrong = wrongCount + 1;
        const nextWrongIds = [...wrongIds, currentWord.id];
        const sameCategory =
          (balloon.word.category ?? "").trim().toLowerCase() ===
          (currentWord.category ?? "").trim().toLowerCase();
        setLives(nextLives);
        setStreak(0);
        setWrongCount(nextWrong);
        setWrongIds(nextWrongIds);
        setFeedbackAnim("wrong");
        setFeedbackKey((k) => k + 1);
        setWrongAlert({
          key: Date.now(),
          text: sameCategory
            ? `"${balloon.word.en}" ≠ "${currentWord.tr}"`
            : `"${balloon.word.en}" farklı bir konudan.`,
        });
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
      spawnBurst,
    ]
  );

  // Keyboard controls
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

  // 60fps sunny sky canvas loop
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

      // Sunny blue-cream sky gradient
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, "#5BBDF5");
      grad.addColorStop(0.58, "#BFE8FF");
      grad.addColorStop(1, "#FFF6DE");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Warm glowing sun
      const sunX = w - 66;
      const sunY = 58;
      const sunHalo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 68);
      sunHalo.addColorStop(0, "rgba(255, 244, 179, 0.92)");
      sunHalo.addColorStop(0.5, "rgba(255, 224, 102, 0.36)");
      sunHalo.addColorStop(1, "rgba(255, 224, 102, 0)");
      ctx.fillStyle = sunHalo;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 68, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFD95A";
      ctx.beginPath();
      ctx.arc(sunX, sunY, 26, 0, Math.PI * 2);
      ctx.fill();

      // Fluffy drifting clouds
      if (!paused && !result) {
        cloudOffsetRef.current =
          (cloudOffsetRef.current + (reducedMotionRef.current ? 4 : 15) * dt) %
          (w + 200);
      }
      ctx.fillStyle = "rgba(255, 255, 255, 0.86)";
      for (let i = 0; i < 4; i++) {
        const cx = ((cloudOffsetRef.current + i * 195) % (w + 200)) - 100;
        const cy = 62 + (i % 3) * 86;
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.arc(cx + 22, cy - 10, 22, 0, Math.PI * 2);
        ctx.arc(cx + 46, cy - 2, 20, 0, Math.PI * 2);
        ctx.arc(cx + 22, cy + 8, 22, 0, Math.PI * 2);
        ctx.fill();
      }

      // Soft grassy bottom rim
      ctx.fillStyle = "#9ED16A";
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.quadraticCurveTo(w * 0.25, h - 28, w * 0.55, h - 14);
      ctx.quadraticCurveTo(w * 0.8, h - 2, w, h - 24);
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();

      // Balloons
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
        const pal =
          BRIGHT_BALLOON_PALETTE[i % BRIGHT_BALLOON_PALETTE.length];

        if (drawY < -b.radius && b.isCorrect) {
          missedCorrect = true;
        }

        // Gentle wavy string
        ctx.strokeStyle = "rgba(86, 62, 42, 0.55)";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(drawX, drawY + b.radius + 5);
        ctx.quadraticCurveTo(
          drawX + Math.sin(b.swayPhase * 1.4) * 6,
          drawY + b.radius + 18,
          drawX - Math.sin(b.swayPhase) * 4,
          drawY + b.radius + 32
        );
        ctx.stroke();

        // Balloon knot
        ctx.fillStyle = pal.shade;
        ctx.beginPath();
        ctx.moveTo(drawX - 5, drawY + b.radius + 6);
        ctx.lineTo(drawX + 5, drawY + b.radius + 6);
        ctx.lineTo(drawX, drawY + b.radius - 1);
        ctx.closePath();
        ctx.fill();

        // Glossy balloon body
        const bGrad = ctx.createRadialGradient(
          drawX - b.radius * 0.3,
          drawY - b.radius * 0.32,
          b.radius * 0.14,
          drawX,
          drawY,
          b.radius * 1.08
        );
        bGrad.addColorStop(0, "#FFFFFF");
        bGrad.addColorStop(0.24, b.color);
        bGrad.addColorStop(1, pal.shade);

        ctx.save();
        ctx.shadowColor = "rgba(38, 60, 88, 0.22)";
        ctx.shadowBlur = 10;
        ctx.shadowOffsetY = 5;
        ctx.fillStyle = bGrad;
        ctx.beginPath();
        ctx.ellipse(drawX, drawY, b.radius, b.radius * 1.06, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Focus ring
        const isSelected =
          activeList[selectedIdx % Math.max(1, activeList.length)]?.id === b.id;
        ctx.lineWidth = isSelected ? 4 : 2.5;
        ctx.strokeStyle = isSelected ? "#FFFDF5" : "rgba(255,255,255,0.65)";
        ctx.beginPath();
        ctx.ellipse(drawX, drawY, b.radius, b.radius * 1.06, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Specular shine spot
        ctx.fillStyle = "rgba(255, 255, 255, 0.42)";
        ctx.beginPath();
        ctx.ellipse(
          drawX - b.radius * 0.36,
          drawY - b.radius * 0.38,
          b.radius * 0.18,
          b.radius * 0.1,
          -0.65,
          0,
          Math.PI * 2
        );
        ctx.fill();

        // Crisp multi-line word text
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
        ctx.font = `800 ${fontPx}px sans-serif`;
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
        ctx.lineWidth = 3.5;
        ctx.strokeStyle = "rgba(32, 24, 18, 0.5)";
        ctx.fillStyle = "#FFFFFF";
        for (let li = 0; li < lines.length; li++) {
          ctx.strokeText(lines[li], drawX, startY + li * lineHeight, maxLineWidth);
          ctx.fillText(lines[li], drawX, startY + li * lineHeight, maxLineWidth);
        }
      }

      // Pop particles
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particlesRef.current.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 260 * dt;
        const alpha = 1 - p.life / p.maxLife;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating "+10" texts
      for (let i = floatsRef.current.length - 1; i >= 0; i--) {
        const f = floatsRef.current[i];
        f.life += dt;
        if (f.life >= f.maxLife) {
          floatsRef.current.splice(i, 1);
          continue;
        }
        f.y -= 52 * dt;
        const alpha = 1 - f.life / f.maxLife;
        ctx.globalAlpha = alpha;
        ctx.font = "900 22px sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 4;
        ctx.strokeStyle = "#FFFFFF";
        ctx.strokeText(f.text, f.x, f.y);
        ctx.fillStyle = f.color;
        ctx.fillText(f.text, f.x, f.y);
      }
      ctx.globalAlpha = 1;

      if (missedCorrect && !paused && !result) {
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
    const hitPad = e.pointerType === "touch" ? 26 : 12;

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

  const resetGame = (customPool: Word[], nextLevel?: number) => {
    if (typeof nextLevel === "number") setLevel(nextLevel);
    particlesRef.current = [];
    floatsRef.current = [];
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
    setWrongAlert(null);
    setFeedbackAnim(null);
    startTimeRef.current = Date.now();
  };

  return (
    <GameShell
      title="Balon Patlat"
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
        "Gökyüzünde süzülen parlak balonlardan doğru olanı dokunarak patlat.",
        "Art arda 3 doğru yaparsan x2 puan çarpanı kazanırsın.",
      ]}
      result={result}
      onReplay={() => resetGame(shufflePool(words).slice(0, TOTAL_QUESTIONS), level + 1)}
      onReplayWrong={() => {
        const wrongWords = words.filter((w) => result?.wrongItemIds.includes(w.id));
        resetGame(
          wrongWords.length > 0
            ? shufflePool(wrongWords)
            : shufflePool(words).slice(0, TOTAL_QUESTIONS)
        );
      }}
      onOtherGame={onOtherGame}
    >
      <div className="flex-1 min-h-0 flex flex-col gap-2">
        {/* Warm Cream Question Prompt */}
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

          <div className="flex items-center gap-2 shrink-0">
            {wrongAlert && (
              <span
                key={wrongAlert.key}
                role="status"
                className="game-shake hidden sm:inline-flex px-2.5 py-1 rounded-xl bg-[#FFE7DF] border border-[#E78B6A] text-[#A23012] text-xs font-extrabold"
              >
                {wrongAlert.text}
              </span>
            )}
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
        </div>

        {wrongAlert && (
          <div
            key={`m-${wrongAlert.key}`}
            role="status"
            className="shrink-0 game-shake sm:hidden px-3 py-1 rounded-xl bg-[#FFE7DF] border border-[#E78B6A] text-[#A23012] text-xs font-extrabold text-center"
          >
            {wrongAlert.text}
          </div>
        )}

        {/* Sunny Sky Canvas */}
        <div className="flex-1 min-h-[180px] relative rounded-2xl overflow-hidden border-2 border-[#8EC6EA] shadow-[0_6px_0_rgba(78,163,223,0.18)]">
          <canvas
            ref={canvasRef}
            width={640}
            height={380}
            onPointerDown={handleCanvasPointerDown}
            style={{ touchAction: "none" }}
            className="w-full h-full touch-none select-none cursor-pointer block object-cover"
          />
        </div>

        {/* Mobile Quick-Tap Balloon Buttons */}
        <div className="shrink-0 grid grid-cols-2 gap-2 sm:hidden">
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
              className={`game-btn-3d game-text-safe px-2.5 py-2 rounded-2xl border-2 font-extrabold cursor-pointer ${
                mb.popped
                  ? "bg-white/40 border-[#B8D7EC] text-[#6B8CA6] line-through opacity-55"
                  : "bg-[#FFFDF6] border-[#78BAE5] text-[#1D3B55] shadow-[0_3px_0_#599AC6] hover:bg-[#EAF6FF]"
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
