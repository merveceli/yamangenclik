"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import GameShell from "@/components/games/GameShell";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, GameResult, Word } from "@/games/types";
import { splitTargetAndDistractors } from "@/games/utils";
import {
  CATEGORY_SWITCH_SEC,
  GAME_DURATION_SEC,
  MOLE_DIFFICULTY,
  getCategoryPrompt,
  pickNextHole,
  pickNextMoleCandidate,
  type ActiveMole,
} from "./logic";
import { WordImageThumb } from "@/components/flashcards/FlashcardImage";

interface KostebekYakalaGameProps {
  words: Word[];
  distractors?: Word[];
  targetLabel?: string;
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

export default function KostebekYakalaGame({
  words,
  distractors = [],
  targetLabel,
  difficulty,
  onBack,
  onOtherGame,
}: KostebekYakalaGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const cfg = MOLE_DIFFICULTY[difficulty];
  const totalHoles = cfg.cols * cfg.rows;

  const [activeWords, setActiveWords] = useState<Word[]>(words);

  const categories = useMemo(() => {
    const labels = new Map<string, { label: string; count: number }>();
    for (const w of activeWords) {
      const raw = (w.category ?? "").trim();
      const key = raw.toLowerCase();
      if (!key) continue;
      const prev = labels.get(key);
      labels.set(key, { label: prev?.label ?? raw, count: (prev?.count ?? 0) + 1 });
    }
    return Array.from(labels.values())
      .filter((entry) => entry.count >= 2)
      .map((entry) => entry.label);
  }, [activeWords]);

  const isLockedUnitMode = Boolean(targetLabel) || categories.length <= 1;

  const [catIdx, setCatIdx] = useState(0);
  const [ruleAlert, setRuleAlert] = useState(false);
  const [wrongAlert, setWrongAlert] = useState<{ key: number; text: string } | null>(null);
  const [shakingHole, setShakingHole] = useState<{ idx: number; key: number } | null>(null);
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

  const targetCategory = isLockedUnitMode
    ? targetLabel || categories[0] || activeWords[0]?.category || "Genel"
    : categories[catIdx % Math.max(1, categories.length)] ?? "Genel";

  // Split pool cleanly into Target (selected unit) vs Distractor (other units, or distinct-meaning fallback)
  const {
    targets: targetPool,
    distractors: distractorPool,
    usedFallbackMeaning,
  } = useMemo(
    () =>
      splitTargetAndDistractors(
        activeWords,
        distractors,
        isLockedUnitMode ? targetLabel ?? null : targetCategory
      ),
    [activeWords, distractors, isLockedUnitMode, targetLabel, targetCategory]
  );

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

  // 1-second timer + 20-second category switch (only when multiple units are rotating)
  useEffect(() => {
    if (paused || result) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= GAME_DURATION_SEC) {
          finishGame(correctCount, wrongCount, wrongIds, score);
          return GAME_DURATION_SEC;
        }
        if (
          !isLockedUnitMode &&
          next > 0 &&
          next % CATEGORY_SWITCH_SEC === 0 &&
          categories.length > 1
        ) {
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
    isLockedUnitMode,
    categories.length,
    correctCount,
    wrongCount,
    wrongIds,
    score,
    finishGame,
  ]);

  // Mole spawner & expiry loop (~50% target, ~50% distractor)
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

        const candidate = pickNextMoleCandidate(
          targetPool,
          distractorPool,
          lastWordRef.current,
          0.5
        );
        if (!candidate) return active;

        lastHoleRef.current = hole;
        lastWordRef.current = candidate.word.id;

        return [
          ...active,
          {
            holeIndex: hole,
            word: candidate.word,
            isTarget: candidate.isTarget,
            expiresAt: now + cfg.stayMs,
            caught: false,
          },
        ];
      });
    }, 320);

    return () => window.clearInterval(id);
  }, [paused, result, cfg.maxActive, cfg.stayMs, totalHoles, targetPool, distractorPool]);

  const handleTapHole = useCallback(
    (holeIndex: number) => {
      if (paused || result) return;
      const mole = moles.find((m) => m.holeIndex === holeIndex && !m.caught);
      if (!mole) return;

      const isHitCorrect = mole.isTarget;
      const now = Date.now();

      setMoles((prev) =>
        prev.map((m) =>
          m.holeIndex === holeIndex
            ? {
                ...m,
                caught: true,
                tapResult: isHitCorrect ? "correct" : "wrong",
                expiresAt: now + (isHitCorrect ? 280 : 420),
              }
            : m
        )
      );

      if (isHitCorrect) {
        audio.sfx("correct");
        const nextStreak = streak + 1;
        const mult = nextStreak >= 3 ? 2 : 1;
        setStreak(nextStreak);
        setScore((s) => s + 100 * mult);
        setCorrectCount((c) => c + 1);
        setFeedbackAnim("correct");
        setFeedbackKey((k) => k + 1);
        setWrongAlert(null);
        setXpBurst({
          key: now,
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
        setShakingHole({ idx: holeIndex, key: now });
        setWrongAlert({
          key: now,
          text: usedFallbackMeaning
            ? `Yanlış! "${mole.word.en}" hedef grupta değil.`
            : `Yanlış! "${mole.word.en}" başka üniteden.`,
        });
      }
    },
    [paused, result, moles, audio, streak, usedFallbackMeaning]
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
    setActiveWords(customWords.length >= 2 ? customWords : words);
    setCatIdx(0);
    setRuleAlert(false);
    setWrongAlert(null);
    setShakingHole(null);
    setMoles([]);
    setScore(0);
    setStreak(0);
    setCorrectCount(0);
    setWrongCount(0);
    setWrongIds([]);
    setElapsedSec(0);
    setPaused(false);
    setResult(null);
    setFeedbackAnim(null);
    setXpBurst(null);
    lastHoleRef.current = null;
    lastWordRef.current = null;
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
        "Üstte yazan hedef ünite/kategoriyi oku.",
        "Deliklerden karışık gelen kelimelerden sadece hedef üniteye ait olanlara dokun (veya 1-9 tuşlarını kullan).",
        "Diğer ünitelerden gelen çeldirici kelimelere dokunursan puan kaybedersin!",
      ]}
      result={result}
      onReplay={() => resetGame(words)}
      onReplayWrong={() => {
        const wrongWords = [...words, ...distractors].filter((w) =>
          result?.wrongItemIds.includes(w.id)
        );
        resetGame(wrongWords.length >= 2 ? wrongWords : words);
      }}
      onOtherGame={onOtherGame}
    >
      <div className="space-y-4">
        {/* Target Category Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white/10 border border-white/15 rounded-2xl px-4 py-3">
          <div>
            <div className="text-xs text-slate-300">
              {usedFallbackMeaning ? "Hedef kelimeler (karışık mod)" : "Hedef ünite / kategori"}
            </div>
            <div className="game-prompt-safe font-[family-name:var(--font-sora)] font-bold text-[#FF7139]">
              {getCategoryPrompt(targetCategory)}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {ruleAlert && (
              <span className="px-3 py-1 rounded-full bg-[#C5EF54] text-[#18181b] font-bold text-sm">
                Kural değişti!
              </span>
            )}
            {wrongAlert && (
              <span
                key={wrongAlert.key}
                role="status"
                className="game-shake px-3 py-1 rounded-xl bg-[#FF7139] text-[#18181b] font-black text-xs sm:text-sm"
              >
                {wrongAlert.text}
              </span>
            )}
          </div>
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
            const isShaking = shakingHole?.idx === idx && mole?.tapResult === "wrong";
            return (
              <button
                key={isShaking ? `${idx}-${shakingHole.key}` : idx}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  handleTapHole(idx);
                }}
                aria-label={`Delik ${idx + 1}`}
                className={`relative min-h-[118px] sm:min-h-[136px] rounded-2xl border-2 flex flex-col items-center justify-end p-1.5 sm:p-2 overflow-visible active:scale-95 transition-transform touch-manipulation select-none ${
                  isShaking
                    ? "game-shake bg-[#FF7139]/30 border-[#FF7139]"
                    : mole?.tapResult === "correct"
                      ? "bg-[#C5EF54]/25 border-[#C5EF54]"
                      : "bg-[#18181b]/80 border-white/15"
                }`}
              >
                {/* Hole rim */}
                <div className="w-[82%] h-4 sm:h-5 rounded-full bg-[#202020] mb-1 shrink-0" />

                {/* Mole */}
                {mole && (
                  <div
                    className={`w-full flex flex-col items-center -mt-20 sm:-mt-24 mb-1 transition-all duration-150 ${
                      mole.caught
                        ? mole.tapResult === "wrong"
                          ? "opacity-90 scale-95"
                          : "opacity-0 scale-75"
                        : "opacity-100 scale-100"
                    }`}
                  >
                    {mole.caught && mole.tapResult === "correct" && (
                      <Sparkles className="w-5 h-5 text-[#C5EF54] mb-0.5" />
                    )}
                    {mole.caught && mole.tapResult === "wrong" && (
                      <span className="px-1.5 py-0.5 mb-0.5 rounded-md bg-[#FF7139] text-[#18181b] text-[10px] font-black">
                        Yanlış!
                      </span>
                    )}
                    <div
                      className={`w-full px-1.5 py-1 rounded-xl border-2 font-bold shadow mb-1 flex flex-col items-center justify-center gap-0.5 ${
                        mole.caught && mole.tapResult === "wrong"
                          ? "bg-[#FFE4D9] text-[#202020] border-[#FF7139]"
                          : "bg-white text-[#202020] border-[#202020]"
                      }`}
                    >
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
