"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Flag, Volume2, Zap } from "lucide-react";
import GameShell from "@/components/games/GameShell";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, GameResult, Word } from "@/games/types";
import { makeCrossUnitOptions } from "@/games/utils";

interface KartYarisiGameProps {
  words: Word[];
  distractors?: Word[];
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

const TOTAL_GATES = 9; // 3 laps x 3 gates
const LANES = ["A", "B", "C"] as const;

interface RaceGate {
  word: Word;
  options: string[];
  correctLane: number;
}

function buildGates(words: Word[], distractors: Word[], seed: number): RaceGate[] {
  const pool =
    words.length > 0 ? words : [{ id: "fallback", en: "fast", tr: "hızlı", category: "Genel" }];
  const gates: RaceGate[] = [];
  for (let i = 0; i < TOTAL_GATES; i++) {
    const word = pool[(i + seed * 3) % pool.length];
    const opts = makeCrossUnitOptions(word, pool, distractors, 3).map((w) => w.en);
    const correctLane = opts.findIndex((o) => o.toLowerCase() === word.en.toLowerCase());
    gates.push({
      word,
      options: opts,
      correctLane: correctLane >= 0 ? correctLane : 0,
    });
  }
  return gates;
}

export default function KartYarisiGame({
  words,
  distractors = [],
  difficulty,
  onBack,
  onOtherGame,
}: KartYarisiGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const maxLives = difficulty === "hard" ? 3 : 4;

  const [seed, setSeed] = useState(0);
  const [gates, setGates] = useState<RaceGate[]>(() => buildGates(words, distractors, 0));
  const [gateIdx, setGateIdx] = useState(0);
  const [lane, setLane] = useState(1); // 0=A, 1=B, 2=C
  const [turbo, setTurbo] = useState(0); // 0-100
  const [turboActive, setTurboActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusText, setStatusText] = useState<string | null>(null);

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

  const currentGate = gates[gateIdx] ?? gates[0];
  const currentLap = Math.min(3, Math.floor(gateIdx / 3) + 1);

  const fireTurbo = useCallback(() => {
    if (turbo < 100 || paused || result) return;
    audio.sfx("correct");
    setTurbo(0);
    setTurboActive(true);
    setScore((s) => s + 25);
    setXpBurst({ key: Date.now(), label: "TURBO! +25" });
    window.setTimeout(() => setTurboActive(false), 1200);
  }, [turbo, paused, result, audio]);

  const handlePassGate = useCallback(
    (targetLane: number) => {
      if (paused || result || busy) return;
      setLane(targetLane);
      setBusy(true);

      const isOk = targetLane === currentGate.correctLane;
      if (isOk) {
        audio.sfx("correct");
        audio.speak(currentGate.word.en);
        const nextCombo = combo + 1;
        const gain = (turboActive ? 25 : 15) + (nextCombo >= 3 ? 5 : 0);
        const nextScore = score + gain;
        const nextCorrect = correct + 1;

        setScore(nextScore);
        setCorrect(nextCorrect);
        setCombo(nextCombo);
        setTurbo((t) => Math.min(100, t + 50));
        setFeedbackAnim("correct");
        setFeedbackKey((k) => k + 1);
        setStatusText(`Harika! ${currentGate.word.en}`);
        setXpBurst({ key: Date.now(), label: `+${gain} XP` });

        window.setTimeout(() => {
          setStatusText(null);
          setBusy(false);
          if (gateIdx + 1 >= gates.length) {
            finishGame(nextCorrect, wrong, wrongIds, nextScore);
          } else {
            setGateIdx((i) => i + 1);
          }
        }, 600);
      } else {
        audio.sfx("wrong");
        const nextLives = Math.max(0, lives - 1);
        const nextWrong = wrong + 1;
        const nextWrongIds = [...wrongIds, currentGate.word.id];

        setLives(nextLives);
        setWrong(nextWrong);
        setWrongIds(nextWrongIds);
        setCombo(0);
        setFeedbackAnim("wrong");
        setFeedbackKey((k) => k + 1);
        setStatusText(`Doğru şerit: ${LANES[currentGate.correctLane]} (${currentGate.word.en})`);

        window.setTimeout(() => {
          setStatusText(null);
          setBusy(false);
          if (nextLives <= 0) {
            finishGame(correct, nextWrong, nextWrongIds, score);
          } else if (gateIdx + 1 >= gates.length) {
            finishGame(correct, nextWrong, nextWrongIds, score);
          } else {
            setGateIdx((i) => i + 1);
          }
        }, 750);
      }
    },
    [
      paused,
      result,
      busy,
      currentGate,
      combo,
      turboActive,
      score,
      correct,
      gateIdx,
      gates.length,
      wrong,
      wrongIds,
      lives,
      audio,
      finishGame,
    ]
  );

  // Keyboard steering
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (paused || result) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        setLane((l) => Math.max(0, l - 1));
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        setLane((l) => Math.min(2, l + 1));
      } else if (e.key === "ArrowUp" || e.key === "Enter") {
        handlePassGate(lane);
      } else if (e.key === " ") {
        e.preventDefault();
        if (turbo >= 100) fireTurbo();
        else handlePassGate(lane);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [paused, result, lane, turbo, fireTurbo, handlePassGate]);

  const resetGame = (customWords?: Word[]) => {
    const nextSeed = seed + 1;
    const pool = customWords && customWords.length > 0 ? customWords : words;
    setSeed(nextSeed);
    setGates(buildGates(pool, distractors, nextSeed));
    setGateIdx(0);
    setLane(1);
    setTurbo(0);
    setTurboActive(false);
    setBusy(false);
    setStatusText(null);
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
      title="Kart Yarışı"
      score={score}
      lives={lives}
      maxLives={maxLives}
      elapsedSec={elapsedSec}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onBack={onBack}
      howToPlaySteps={[
        "Üstteki Türkçe kelimenin doğru İngilizce şeridine (A, B, C) sür.",
        "Ok tuşları, A/D, yön butonları veya doğrudan tabelaya dokun.",
        "Doğru cevaplar Turbo enerjisini doldurur; dolunca Turbo ile hızlan!",
      ]}
      result={result}
      onReplay={() => resetGame()}
      onReplayWrong={() => {
        const missed = words.filter((w) => wrongIds.includes(w.id));
        resetGame(missed.length >= 2 ? missed : words);
      }}
      onOtherGame={onOtherGame}
      progressPct={Math.round((gateIdx / gates.length) * 100)}
      combo={combo}
      xpBurst={xpBurst}
      feedbackAnim={feedbackAnim}
      feedbackKey={feedbackKey}
    >
      <div className="rounded-3xl bg-[#202020] text-[#F6F3EA] border-2 border-[#202020] overflow-hidden">
        {/* HUD Header */}
        <div className="p-4 sm:px-6 bg-[#171717] flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#FF7139] text-[#202020] text-xs font-black">
              <Flag className="w-3.5 h-3.5" />
              Tur {currentLap}/3
            </span>
            <h2 className="text-lg sm:text-2xl font-black text-white">
              &ldquo;{currentGate.word.tr}&rdquo;
            </h2>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => audio.speak(currentGate.word.en)}
              className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white"
              aria-label="Kelimeyi dinle"
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={turbo < 100}
              onClick={fireTurbo}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black transition-all ${
                turbo >= 100
                  ? "bg-[#C5EF54] text-[#202020] animate-pulse"
                  : "bg-white/10 text-white/60"
              }`}
            >
              <Zap className="w-4 h-4" />
              Turbo %{turbo}
            </button>
          </div>
        </div>

        {/* 3-Lane Track */}
        <div
          className={`relative p-4 sm:p-6 bg-gradient-to-b from-[#334155] via-[#2b3440] to-[#1f2937] space-y-6 ${
            turboActive ? "ring-4 ring-inset ring-[#C5EF54]" : ""
          }`}
        >
          {/* Lane answer signs */}
          <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
            {currentGate.options.map((opt, idx) => {
              const active = lane === idx;
              return (
                <button
                  key={`${gateIdx}-${idx}-${opt}`}
                  type="button"
                  disabled={busy}
                  onClick={() => handlePassGate(idx)}
                  className={`min-h-[82px] sm:min-h-[96px] rounded-2xl border-2 p-2 sm:p-3 flex flex-col items-center justify-center text-center gap-1 transition-all ${
                    active
                      ? "bg-[#FF7139] border-[#FFFDF7] text-[#202020] scale-[1.03] shadow-lg"
                      : "bg-[#FFFDF7] border-[#202020] text-[#202020] hover:border-[#FF7139]"
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full text-xs font-black flex items-center justify-center ${
                      active ? "bg-[#202020] text-white" : "bg-[#202020]/10 text-[#202020]"
                    }`}
                  >
                    {LANES[idx]}
                  </span>
                  <span className="font-black text-sm sm:text-base leading-tight break-words">
                    {opt}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Road surface & Kart */}
          <div className="relative h-32 grid grid-cols-3 gap-2.5 sm:gap-4 rounded-2xl bg-black/25 border border-dashed border-white/25 p-3">
            {[0, 1, 2].map((col) => (
              <div
                key={col}
                onClick={() => handlePassGate(col)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") handlePassGate(col);
                }}
                aria-label={`${LANES[col]} şeridine geç`}
                className={`relative rounded-xl flex items-end justify-center pb-2 cursor-pointer transition-colors ${
                  col === 1 ? "border-x border-dashed border-white/20" : ""
                } ${lane === col ? "bg-white/10" : "hover:bg-white/5"}`}
              >
                {lane === col && (
                  <div className="flex flex-col items-center gap-1 transition-transform">
                    <span className="text-4xl sm:text-5xl leading-none" role="img" aria-label="Yarış arabası">
                      🏎️
                    </span>
                    {turboActive && (
                      <span className="text-xs font-black text-[#C5EF54]">🔥 TURBO!</span>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Mobile steering controls */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setLane((l) => Math.max(0, l - 1))}
              className="flex-1 min-h-[48px] rounded-xl bg-white/10 hover:bg-white/20 font-black text-sm inline-flex items-center justify-center gap-1"
            >
              <ChevronLeft className="w-5 h-5" />
              Sol
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handlePassGate(lane)}
              className="flex-[1.5] min-h-[48px] rounded-xl bg-[#C5EF54] text-[#202020] font-black text-sm inline-flex items-center justify-center gap-1.5"
            >
              {statusText ?? `Seçili Şeride Gir (${LANES[lane]})`}
            </button>
            <button
              type="button"
              onClick={() => setLane((l) => Math.min(2, l + 1))}
              className="flex-1 min-h-[48px] rounded-xl bg-white/10 hover:bg-white/20 font-black text-sm inline-flex items-center justify-center gap-1"
            >
              Sağ
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>
    </GameShell>
  );
}
