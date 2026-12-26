"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import GameShell from "@/components/games/GameShell";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, GameResult, Word } from "@/games/types";
import {
  CATEGORY_SWITCH_SEC,
  GAME_DURATION_SEC,
  MOLE_DIFFICULTY,
  getCategoryPrompt,
  pickNextHole,
  pickNextWord,
  type ActiveMole,
} from "./logic";
import { WordImageThumb } from "@/components/flashcards/FlashcardImage";

interface KostebekYakalaGameProps {
  words: Word[];
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

export default function KostebekYakalaGame({
  words,
  difficulty,
  onBack,
  onOtherGame,
}: KostebekYakalaGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const cfg = MOLE_DIFFICULTY[difficulty];
  const totalHoles = cfg.cols * cfg.rows;

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of words) {
      const key = (w.category ?? "").trim().toLowerCase();
      if (!key) continue;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .filter(([, count]) => count >= 2)
      .map(([cat]) => cat);
  }, [words]);

  const [catIdx, setCatIdx] = useState(0);
  const [ruleAlert, setRuleAlert] = useState(false);
  const [moles, setMoles] = useState<ActiveMole[]>([]);
  const [score, setScore] = useState(0);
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

  const lastHoleRef = useRef<number | null>(null);
  const lastWordRef = useRef<string | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  const targetCategory = categories[catIdx % Math.max(1, categories.length)] ?? "animals";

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

  // 1-second timer + 20-second category switch
  useEffect(() => {
    if (paused || result) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= GAME_DURATION_SEC) {
          finishGame(correctCount, wrongCount, wrongIds, score);
          return GAME_DURATION_SEC;
        }
        if (next > 0 && next % CATEGORY_SWITCH_SEC === 0 && categories.length > 1) {
          setCatIdx((c) => c + 1);
          setRuleAlert(true);
          window.setTimeout(() => setRuleAlert(false), 2200);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    paused,
    result,
    categories.length,
    correctCount,
    wrongCount,
    wrongIds,
    score,
    finishGame,
  ]);

  // Mole spawner & expiry loop
  useEffect(() => {
    if (paused || result) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setMoles((prev) => {
        const active = prev.filter((m) => m.expiresAt > now);
        if (active.length >= cfg.maxActive) return active;

        const occupied = new Set(active.map((m) => m.holeIndex));
        const hole = pickNextHole(totalHoles, occupied, lastHoleRef.current);
        if (hole === null) return active;

        const word = pickNextWord(words, targetCategory, lastWordRef.current);
        if (!word) return active;

        lastHoleRef.current = hole;
        lastWordRef.current = word.id;

        return [
          ...active,
          {
            holeIndex: hole,
            word,
            expiresAt: now + cfg.stayMs,
            caught: false,
          },
        ];
      });
    }, 320);

    return () => window.clearInterval(id);
  }, [paused, result, cfg.maxActive, cfg.stayMs, totalHoles, words, targetCategory]);

  const handleTapHole = useCallback(
    (holeIndex: number) => {
      if (paused || result) return;
      const mole = moles.find((m) => m.holeIndex === holeIndex && !m.caught);
      if (!mole) return;

      setMoles((prev) =>
        prev.map((m) =>
          m.holeIndex === holeIndex
            ? { ...m, caught: true, expiresAt: Date.now() + 260 }
            : m
        )
      );

      if (
        (mole.word.category ?? "").trim().toLowerCase() ===
        targetCategory.trim().toLowerCase()
      ) {
        audio.sfx("correct");
        const nextStreak = streak + 1;
        const mult = nextStreak >= 3 ? 2 : 1;
        setStreak(nextStreak);
        setScore((s) => s + 100 * mult);
        setCorrectCount((c) => c + 1);
        setFeedbackAnim("correct");
        setFeedbackKey((k) => k + 1);
        setXpBurst({
          key: Date.now(),
          label: nextStreak >= 2 ? `+10 XP · ${nextStreak}x` : "+10 XP",
        });
      } else {
        audio.sfx("wrong");
        setStreak(0);
        setScore((s) => Math.max(0, s - 50));
        setWrongCount((w) => w + 1);
        setWrongIds((ids) => [...ids, mole.word.id]);
        setFeedbackAnim("wrong");
        setFeedbackKey((k) => k + 1);
      }
    },
    [paused, result, moles, targetCategory, audio, streak]
  );

  // Keyboard 1-9 support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || result) return;
      const num = Number(e.key);
      if (num >= 1 && num <= 9 && num <= totalHoles) {
        e.preventDefault();
        handleTapHole(num - 1);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paused, result, totalHoles, handleTapHole]);

  const resetGame = (customWords: Word[]) => {
    void customWords;
    setCatIdx(0);
    setRuleAlert(false);
    setMoles([]);
    setScore(0);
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
      title="Köstebek Yakala"
      score={score}
      lives={3}
      maxLives={3}
      progressPct={Math.round(((GAME_DURATION_SEC - elapsedSec) / Math.max(1, GAME_DURATION_SEC)) * 100)}
      combo={streak}
      xpBurst={xpBurst}
      feedbackAnim={feedbackAnim}
      feedbackKey={feedbackKey}
      elapsedSec={Math.max(0, GAME_DURATION_SEC - elapsedSec)}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onBack={onBack}
      howToPlaySteps={[
        "Üstte yazan hedef kategoriyi oku.",
        "Deliklerden çıkan köstebeklerin elindeki kelimelerden sadece hedef kategoriye ait olanlara dokun (veya 1-9 tuşlarını kullan).",
        "Her 20 saniyede kural değişir, dikkatli ol!",
      ]}
      result={result}
      onReplay={() => resetGame(words)}
      onReplayWrong={() => {
        const wrongWords = words.filter((w) => result?.wrongItemIds.includes(w.id));
        resetGame(wrongWords.length > 0 ? wrongWords : words);
      }}
      onOtherGame={onOtherGame}
    >
      <div className="space-y-4">
        {/* Target Category Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white/10 border border-white/15 rounded-2xl px-4 py-3">
          <div>
            <div className="text-xs text-slate-300">Hedef kategori</div>
            <div className="game-prompt-safe font-[family-name:var(--font-sora)] font-bold text-[#FF7139]">
              {getCategoryPrompt(targetCategory)}
            </div>
          </div>

          {ruleAlert && (
            <span className="px-3 py-1 rounded-full bg-[#C5EF54] text-[#18181b] font-bold text-sm">
              Kural değişti!
            </span>
          )}
        </div>

        {/* Grassy Garden Grid */}
        <div
          className="rounded-3xl bg-gradient-to-b from-[#C5EF54]/25 to-[#18181b]/50 border-2 border-white/15 p-2 sm:p-5 grid gap-2 sm:gap-3.5"
          style={{
            gridTemplateColumns: `repeat(${cfg.cols}, minmax(0, 1fr))`,
          }}
        >
          {Array.from({ length: totalHoles }).map((_, idx) => {
            const mole = moles.find((m) => m.holeIndex === idx);
            return (
              <button
                key={idx}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleTapHole(idx);
                }}
                aria-label={`Delik ${idx + 1}`}
                className="relative min-h-[118px] sm:min-h-[136px] rounded-2xl bg-[#18181b]/80 border-2 border-white/15 flex flex-col items-center justify-end p-1.5 sm:p-2 overflow-visible active:scale-95 transition-transform touch-manipulation select-none"
              >
                {/* Hole rim */}
                <div className="w-[82%] h-4 sm:h-5 rounded-full bg-[#202020] mb-1 shrink-0" />

                {/* Mole */}
                {mole && (
                  <div
                    className={`w-full flex flex-col items-center -mt-20 sm:-mt-24 mb-1 transition-all duration-150 ${
                      mole.caught ? "opacity-0 scale-75" : "opacity-100 scale-100"
                    }`}
                  >
                    {mole.caught && (
                      <Sparkles className="w-5 h-5 text-[#FF7139] mb-0.5" />
                    )}
                    <div className="w-full px-1.5 py-1 rounded-xl bg-white text-[#202020] border-2 border-[#202020] font-bold shadow mb-1 flex flex-col items-center justify-center gap-0.5">
                      <WordImageThumb
                        english={mole.word.en}
                        turkish={mole.word.tr}
                        wordId={mole.word.id}
                        imageUrl={mole.word.imageUrl}
                        size="xs"
                        className="w-6 h-6 sm:w-7 sm:h-7 rounded-md border-black/10 shrink-0"
                      />
                      <span className="game-text-safe w-full text-center font-extrabold text-[#202020]">
                        {mole.word.en}
                      </span>
                    </div>
                    <div className="w-12 h-8 sm:w-14 sm:h-10 rounded-t-full bg-[#8D6E63] border-2 border-[#202020] flex items-center justify-center gap-2 shrink-0">
                      <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#202020]" />
                      <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-[#202020]" />
                    </div>
                  </div>
                )}

                {idx < 9 && (
                  <span className="absolute top-1 left-1.5 text-[10px] font-mono text-slate-300/70">
                    {idx + 1}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </GameShell>
  );
}
