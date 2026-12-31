"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import GameShell from "@/components/games/GameShell";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, GameResult, Word } from "@/games/types";

interface BlokCekGameProps {
  words: Word[];
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

const TOTAL_ROUNDS = 10;
const MAX_WRONGS = 3;

function makeSpellingVariants(word: string, seed: number): string[] {
  const clean = word.trim();
  const variants = new Set<string>([clean]);

  const chars = clean.split("");
  // Variant 1: swap two adjacent letters
  if (chars.length >= 4) {
    const pos = 1 + (seed % Math.max(1, chars.length - 2));
    const swapped = [...chars];
    if (swapped[pos] !== swapped[pos + 1]) {
      [swapped[pos], swapped[pos + 1]] = [swapped[pos + 1], swapped[pos]];
      variants.add(swapped.join(""));
    }
  }
  // Variant 2: replace a vowel
  const vowelMap: Record<string, string> = { a: "e", e: "i", i: "a", o: "u", u: "o" };
  for (let i = 0; i < chars.length; i++) {
    const lower = chars[i].toLowerCase();
    if (vowelMap[lower]) {
      const next = [...chars];
      next[i] = vowelMap[lower];
      variants.add(next.join(""));
      if (variants.size >= 3) break;
    }
  }
  // Variant 3: duplicate or drop a letter
  if (variants.size < 3 && chars.length >= 3) {
    const mid = Math.floor(chars.length / 2);
    variants.add(clean.slice(0, mid) + clean[mid] + clean.slice(mid));
  }
  if (variants.size < 3 && chars.length >= 4) {
    variants.add(clean.slice(0, -2) + clean.slice(-1));
  }
  while (variants.size < 3) {
    variants.add(`${clean}${variants.size === 1 ? "e" : "s"}`);
  }

  const arr = Array.from(variants).slice(0, 3);
  // Deterministic shuffle based on seed
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (seed * 7 + i * 3) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

interface TowerRound {
  word: Word;
  choices: string[];
}

function buildRounds(words: Word[], seed: number): TowerRound[] {
  const pool =
    words.length > 0 ? words : [{ id: "fallback", en: "pencil", tr: "kurşun kalem", category: "Okul" }];
  const out: TowerRound[] = [];
  for (let i = 0; i < TOTAL_ROUNDS; i++) {
    const word = pool[(i + seed * 2) % pool.length];
    out.push({
      word,
      choices: makeSpellingVariants(word.en, seed * 11 + i + 1),
    });
  }
  return out;
}

export default function BlokCekGame({
  words,
  difficulty,
  onBack,
  onOtherGame,
}: BlokCekGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const maxLives = difficulty === "hard" ? 2 : MAX_WRONGS;

  const [seed, setSeed] = useState(0);
  const [rounds, setRounds] = useState<TowerRound[]>(() => buildRounds(words, 0));
  const [roundIdx, setRoundIdx] = useState(0);
  const [stackedBlocks, setStackedBlocks] = useState<string[]>([]);
  const [wobble, setWobble] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lastPicked, setLastPicked] = useState<{ text: string; ok: boolean } | null>(null);

  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(maxLives);
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [wrongIds, setWrongIds] = useState<string[]>([]);
  const [combo, setCombo] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);
  const [xpBurst, setXpBurst] = useState<{ key: number; label: string } | null>(null);
  const [feedbackAnim, setFeedbackAnim] = useState<"correct" | "wrong" | null>(null);
  const [feedbackKey, setFeedbackKey] = useState(0);

  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    startTimeRef.current = Date.now();
  }, [seed]);

  useEffect(() => {
    if (paused || result) return;
    const id = window.setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
    return () => window.clearInterval(id);
  }, [paused, result]);

  const currentRound = rounds[roundIdx] ?? rounds[0];

  const finishGame = useCallback(
    (finalCorrect: number, finalWrong: number, finalWrongIds: string[], finalScore: number) => {
      audio.sfx("finish");
      setResult({
        correct: finalCorrect,
        wrong: finalWrong,
        wrongItemIds: Array.from(new Set(finalWrongIds)),
        score: finalScore,
        durationMs: Math.max(0, Date.now() - startTimeRef.current),
      });
    },
    [audio]
  );

  const handlePull = (choice: string) => {
    if (paused || result || busy || collapsed) return;
    setBusy(true);
    const isOk = choice === currentRound.word.en;
    setLastPicked({ text: choice, ok: isOk });

    if (isOk) {
      audio.sfx("correct");
      audio.speak(currentWordEn(currentRound));
      const nextCombo = combo + 1;
      const gain = 10 + (nextCombo >= 3 ? 5 : 0);
      const nextScore = score + gain;
      const nextCorrect = correct + 1;

      setScore(nextScore);
      setCorrect(nextCorrect);
      setCombo(nextCombo);
      setStackedBlocks((prev) => [currentRound.word.en, ...prev].slice(0, 6));
      const nextFeedbackKey = feedbackKey + 1;
      setFeedbackAnim("correct");
      setFeedbackKey(nextFeedbackKey);
      setXpBurst({ key: nextFeedbackKey, label: `+${gain} Puan` });

      window.setTimeout(() => {
        setLastPicked(null);
        setBusy(false);
        if (roundIdx + 1 >= rounds.length) {
          finishGame(nextCorrect, wrong, wrongIds, nextScore);
        } else {
          setRoundIdx((i) => i + 1);
        }
      }, 650);
    } else {
      audio.sfx("wrong");
      const nextLives = Math.max(0, lives - 1);
      const nextWrong = wrong + 1;
      const nextWrongIds = [...wrongIds, currentRound.word.id];

      setLives(nextLives);
      setWrong(nextWrong);
      setWrongIds(nextWrongIds);
      setCombo(0);
      setWobble(true);
      setFeedbackAnim("wrong");
      setFeedbackKey((k) => k + 1);

      window.setTimeout(() => {
        setWobble(false);
        setLastPicked(null);
        if (nextLives <= 0) {
          setCollapsed(true);
          window.setTimeout(() => finishGame(correct, nextWrong, nextWrongIds, score), 600);
        } else {
          setBusy(false);
        }
      }, 550);
    }
  };

  const resetGame = (customWords?: Word[]) => {
    const nextSeed = seed + 1;
    const pool = customWords && customWords.length > 0 ? customWords : words;
    setSeed(nextSeed);
    setRounds(buildRounds(pool, nextSeed));
    setRoundIdx(0);
    setStackedBlocks([]);
    setWobble(false);
    setCollapsed(false);
    setBusy(false);
    setLastPicked(null);
    setScore(0);
    setLives(maxLives);
    setCorrect(0);
    setWrong(0);
    setWrongIds([]);
    setCombo(0);
    setElapsedSec(0);
    setPaused(false);
    setResult(null);
    setXpBurst(null);
    setFeedbackAnim(null);
  };

  return (
    <GameShell
      title="Blok Çek"
      score={score}
      lives={lives}
      maxLives={maxLives}
      elapsedSec={elapsedSec}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onBack={onBack}
      howToPlaySteps={[
        "Üstteki krem kartta verilen Türkçe anlamı dikkatlice oku.",
        "Kulede parlayan 3 ahşap bloktan doğru İngilizce yazılışı olanı çek.",
        "Doğru blok tepeye eklenir (+10 puan); yanlış çekişler kuleyi sallar!",
      ]}
      result={result}
      onReplay={() => resetGame()}
      onReplayWrong={() => {
        const missed = words.filter((w) => wrongIds.includes(w.id));
        resetGame(missed.length > 0 ? missed : words);
      }}
      onOtherGame={onOtherGame}
      progressPct={Math.round((roundIdx / rounds.length) * 100)}
      combo={combo}
      xpBurst={xpBurst}
      feedbackAnim={feedbackAnim}
      feedbackKey={feedbackKey}
    >
      <div className="rounded-3xl bg-gradient-to-b from-[#F4E6CE] to-[#E5CEAB] text-[#202020] border-2 border-[#6B4423] p-5 sm:p-6 space-y-6">
        {/* Top cream clue card */}
        <div className="rounded-2xl bg-[#FFFDF7] border-2 border-[#6B4423] p-4 flex flex-wrap items-center justify-between gap-3 shadow-sm">
          <div>
            <div className="text-xs font-black uppercase tracking-wider text-[#9A5B25]">
              Kule Katı {roundIdx + 1} / {rounds.length}
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-[#202020]">
              {currentRound.word.tr}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => audio.speak(currentRound.word.en)}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#202020] text-[#F6F3EA] text-xs font-black"
          >
            <Volume2 className="w-4 h-4" />
            Telaffuz
          </button>
        </div>

        {/* Tower Visualization */}
        <div
          className={`max-w-md mx-auto flex flex-col items-center gap-2 transition-transform duration-300 ${
            collapsed
              ? "rotate-12 translate-y-4 opacity-70"
              : wobble
              ? "-rotate-2"
              : "rotate-0"
          }`}
        >
          {/* Stacked successful blocks on top */}
          {stackedBlocks.map((b, i) => (
            <div
              key={`${b}-${i}`}
              className="w-3/4 h-7 rounded-lg bg-[#D89B5B] border-2 border-[#7C4D23] shadow-inner flex items-center justify-center text-xs font-black text-[#3B210B] tracking-wide"
            >
              {b}
            </div>
          ))}

          {/* Static wooden divider layer */}
          <div className="w-4/5 h-5 rounded-md bg-[#C88846] border-2 border-[#6B4423]" />

          {/* 3 Interactive Pullable Blocks */}
          <div className="w-full space-y-2.5 py-2">
            {currentRound.choices.map((choice, i) => {
              const pickedThis = lastPicked?.text === choice;
              const tone =
                pickedThis && lastPicked?.ok
                  ? "bg-[#C5EF54] border-[#2E7D32] text-[#14532D] translate-x-4"
                  : pickedThis && !lastPicked?.ok
                  ? "bg-[#FCA5A5] border-[#991B1B] text-[#7F1D1D] -translate-x-3"
                  : "bg-[#F5C581] hover:bg-[#FFD394] border-[#7C4D23] text-[#2B1606] hover:translate-x-2";
              return (
                <button
                  key={`${roundIdx}-${choice}-${i}`}
                  type="button"
                  disabled={busy || collapsed}
                  onClick={() => handlePull(choice)}
                  className={`w-full min-h-[56px] px-5 py-3 rounded-xl border-2 shadow-[0_4px_0_#6B4423] font-black text-lg transition-all flex items-center justify-between ${tone}`}
                >
                  <span className="text-xs font-black opacity-60">#{i + 1}</span>
                  <span>{choice}</span>
                  <span className="text-xs font-black uppercase">Çek →</span>
                </button>
              );
            })}
          </div>

          {/* Base wooden pedestal */}
          <div className="w-5/6 h-6 rounded-md bg-[#B9783B] border-2 border-[#6B4423]" />
          <div className="w-full h-5 rounded-lg bg-[#6B4423]" />
        </div>
      </div>
    </GameShell>
  );
}

function currentWordEn(round: TowerRound): string {
  return round.word.en;
}
