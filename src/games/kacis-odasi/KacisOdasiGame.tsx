"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DoorOpen, KeyRound, Lightbulb, Lock, Unlock, Volume2 } from "lucide-react";
import GameShell from "@/components/games/GameShell";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, GameResult, Word } from "@/games/types";
import { makeCrossUnitOptions } from "@/games/utils";

interface KacisOdasiGameProps {
  words: Word[];
  distractors?: Word[];
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

const ROOM_THEMES = [
  { name: "Oda 1 · Kütüphane", bg: "from-[#3a2618] to-[#1e150e]", accent: "#FFB347" },
  { name: "Oda 2 · Laboratuvar", bg: "from-[#16342a] to-[#0e1f19]", accent: "#C5EF54" },
  { name: "Oda 3 · Kule Kapısı", bg: "from-[#2d2438] to-[#17121e]", accent: "#FF7139" },
] as const;

const TOTAL_ROOMS = 3;
const CLUES_PER_ROOM = 6;

interface ClueCard {
  index: number;
  word: Word;
  digit: number;
  options: string[];
  solved: boolean;
}

function buildRoomClues(
  words: Word[],
  distractors: Word[],
  roomIdx: number,
  seedOffset: number
): ClueCard[] {
  const pool = words.length > 0 ? words : [{ id: "fallback", en: "school", tr: "okul", category: "Okul" }];
  const start = (roomIdx * CLUES_PER_ROOM + seedOffset) % pool.length;
  const picked: Word[] = [];
  for (let i = 0; i < CLUES_PER_ROOM; i++) {
    picked.push(pool[(start + i) % pool.length]);
  }
  return picked.map((word, idx) => {
    const opts = makeCrossUnitOptions(word, pool, distractors, 4).map((w) => w.en);
    const digit = ((word.en.length * 3 + idx * 7 + roomIdx * 5 + seedOffset) % 9) + 1;
    return {
      index: idx,
      word,
      digit,
      options: opts,
      solved: false,
    };
  });
}

export default function KacisOdasiGame({
  words,
  distractors = [],
  difficulty,
  onBack,
  onOtherGame,
}: KacisOdasiGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const maxLives = difficulty === "hard" ? 3 : difficulty === "medium" ? 4 : 5;

  const [seed, setSeed] = useState(0);
  const [roomIdx, setRoomIdx] = useState(0);
  const [clues, setClues] = useState<ClueCard[]>(() =>
    buildRoomClues(words, distractors, 0, 0)
  );
  const [activeIdx, setActiveIdx] = useState<number | null>(null);
  const [hintShown, setHintShown] = useState(false);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);
  const [doorOpen, setDoorOpen] = useState(false);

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

  const solvedCount = clues.filter((c) => c.solved).length;
  const totalSolvedProgress = roomIdx * CLUES_PER_ROOM + solvedCount;
  const progressPct = Math.round((totalSolvedProgress / (TOTAL_ROOMS * CLUES_PER_ROOM)) * 100);
  const roomTheme = ROOM_THEMES[roomIdx] ?? ROOM_THEMES[0];
  const activeClue = activeIdx !== null ? clues[activeIdx] : null;

  const handleOpenClue = (idx: number) => {
    if (paused || result || doorOpen) return;
    if (clues[idx]?.solved) return;
    audio.sfx("click");
    setActiveIdx(idx);
    setHintShown(false);
    setLockedMessage(null);
  };

  const handleAnswer = (choice: string) => {
    if (!activeClue || paused || result) return;
    const isCorrect = choice.trim().toLowerCase() === activeClue.word.en.trim().toLowerCase();

    if (isCorrect) {
      audio.sfx("correct");
      audio.speak(activeClue.word.en);
      const nextCombo = combo + 1;
      const gain = (hintShown ? 10 : 15) + (nextCombo >= 3 ? 5 : 0);
      const nextScore = score + gain;
      const nextCorrect = correct + 1;
      const nextClues = clues.map((c) =>
        c.index === activeClue.index ? { ...c, solved: true } : c
      );

      setClues(nextClues);
      setScore(nextScore);
      setCorrect(nextCorrect);
      setCombo(nextCombo);
      setActiveIdx(null);
      setHintShown(false);
      const nextFeedbackKey = feedbackKey + 1;
      setFeedbackAnim("correct");
      setFeedbackKey(nextFeedbackKey);
      setXpBurst({ key: nextFeedbackKey, label: `+${gain} XP · Şifre: ${activeClue.digit}` });

      if (nextClues.every((c) => c.solved)) {
        setDoorOpen(true);
        window.setTimeout(() => {
          if (roomIdx + 1 >= TOTAL_ROOMS) {
            finishGame(nextCorrect, wrong, wrongIds, nextScore + 40);
          } else {
            const nextRoom = roomIdx + 1;
            setRoomIdx(nextRoom);
            setClues(buildRoomClues(words, distractors, nextRoom, seed));
            setDoorOpen(false);
            setLockedMessage(null);
          }
        }, 900);
      }
    } else {
      audio.sfx("wrong");
      const nextLives = Math.max(0, lives - 1);
      const nextWrong = wrong + 1;
      const nextWrongIds = [...wrongIds, activeClue.word.id];
      setLives(nextLives);
      setWrong(nextWrong);
      setWrongIds(nextWrongIds);
      setCombo(0);
      setFeedbackAnim("wrong");
      setFeedbackKey((k) => k + 1);
      setLockedMessage("Yanlış cevap! Tekrar dene veya İpucu aç.");

      if (nextLives <= 0) {
        finishGame(correct, nextWrong, nextWrongIds, score);
      }
    }
  };

  const resetGame = (customWords?: Word[]) => {
    const nextSeed = seed + 1;
    const pool = customWords && customWords.length > 0 ? customWords : words;
    setSeed(nextSeed);
    setRoomIdx(0);
    setClues(buildRoomClues(pool, distractors, 0, nextSeed));
    setActiveIdx(null);
    setHintShown(false);
    setLockedMessage(null);
    setDoorOpen(false);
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
      title="Kaçış Odası"
      score={score}
      lives={lives}
      maxLives={maxLives}
      elapsedSec={elapsedSec}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onBack={onBack}
      howToPlaySteps={[
        "Odadaki 6 kilitli ipucu kartına dokunup soruyu aç.",
        "Doğru İngilizce kelimeyi bularak şifre rakamını kazan.",
        "6 haneli şifreyi tamamla ve 3 odanın çıkış kapısını aç!",
      ]}
      result={result}
      onReplay={() => resetGame()}
      onReplayWrong={() => {
        const missed = words.filter((w) => wrongIds.includes(w.id));
        resetGame(missed.length >= 2 ? missed : words);
      }}
      onOtherGame={onOtherGame}
      progressPct={progressPct}
      combo={combo}
      xpBurst={xpBurst}
      feedbackAnim={feedbackAnim}
      feedbackKey={feedbackKey}
    >
      <div className={`rounded-3xl bg-gradient-to-br ${roomTheme.bg} text-[#F6F3EA] p-4 sm:p-6 border border-white/15 space-y-5`}>
        {/* Room header + 6-digit combination lock */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-black uppercase tracking-wider" style={{ color: roomTheme.accent }}>
              {roomTheme.name} · {roomIdx + 1}/{TOTAL_ROOMS}
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white mt-0.5 flex items-center gap-2">
              {doorOpen ? (
                <DoorOpen className="w-6 h-6 text-[#C5EF54]" />
              ) : (
                <KeyRound className="w-6 h-6" style={{ color: roomTheme.accent }} />
              )}
              {doorOpen ? "Kapı Açıldı! Sonraki Odaya Geçiliyor..." : "6 Haneli Şifreyi Çöz"}
            </h2>
          </div>

          <div className="flex items-center gap-1.5" aria-label="6 haneli şifre kilidi">
            {clues.map((c) => (
              <div
                key={c.index}
                className={`w-10 h-12 sm:w-11 sm:h-14 rounded-xl border-2 flex items-center justify-center text-lg sm:text-xl font-black transition-all ${
                  c.solved
                    ? "bg-[#C5EF54] border-[#C5EF54] text-[#202020] scale-105"
                    : "bg-black/40 border-white/25 text-white/40"
                }`}
              >
                {c.solved ? c.digit : "?"}
              </div>
            ))}
          </div>
        </div>

        {/* 6 locked clue cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {clues.map((clue) => {
            const isActive = activeIdx === clue.index;
            return (
              <button
                key={clue.index}
                type="button"
                disabled={clue.solved || doorOpen}
                onClick={() => handleOpenClue(clue.index)}
                className={`min-h-[96px] rounded-2xl p-4 border-2 text-left transition-all flex flex-col justify-between ${
                  clue.solved
                    ? "bg-[#C5EF54]/20 border-[#C5EF54] text-white"
                    : isActive
                    ? "bg-[#FF7139]/25 border-[#FF7139] text-white scale-[1.02]"
                    : "bg-white/10 hover:bg-white/15 border-white/20 text-white"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase opacity-80">
                    İpucu #{clue.index + 1}
                  </span>
                  {clue.solved ? (
                    <Unlock className="w-4 h-4 text-[#C5EF54]" />
                  ) : (
                    <Lock className="w-4 h-4 text-white/70" />
                  )}
                </div>
                <div className="mt-2 font-black text-base truncate">
                  {clue.solved ? `${clue.word.en} → ${clue.digit}` : clue.word.tr}
                </div>
              </button>
            );
          })}
        </div>

        {/* Active Clue Panel */}
        {activeClue ? (
          <div className="rounded-2xl bg-[#FFFDF7] text-[#202020] p-4 sm:p-5 border-2 border-[#202020] space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="text-xs font-black uppercase tracking-wider text-[#FF7139]">
                  İpucu #{activeClue.index + 1} · Kategori: {activeClue.word.category || "Genel"}
                </div>
                <h3 className="text-lg sm:text-xl font-black mt-1">
                  &ldquo;{activeClue.word.tr}&rdquo; kelimesinin İngilizcesi hangisi?
                </h3>
                {hintShown && (
                  <p className="mt-1.5 text-sm font-bold text-[#0F7A3E]">
                    İpucu: &ldquo;{activeClue.word.en[0]?.toUpperCase()}&rdquo; harfiyle başlar ({activeClue.word.en.length} harf).
                  </p>
                )}
                {lockedMessage && (
                  <p className="mt-1.5 text-sm font-bold text-[#B91C1C]">
                    {lockedMessage}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => audio.speak(activeClue.word.en)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#202020] text-white text-xs font-bold"
                >
                  <Volume2 className="w-4 h-4" />
                  Dinle
                </button>
                <button
                  type="button"
                  onClick={() => setHintShown(true)}
                  disabled={hintShown}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#C5EF54] text-[#202020] text-xs font-black disabled:opacity-50"
                >
                  <Lightbulb className="w-4 h-4" />
                  İpucu
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeClue.options.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleAnswer(opt)}
                  className="min-h-[52px] px-4 py-3 rounded-xl border-2 border-[#DDD7C8] bg-white hover:border-[#FF7139] hover:bg-[#FFF4EC] font-black text-base text-[#202020] transition-colors text-left"
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl bg-black/25 border border-white/15 p-4 text-center text-sm font-bold text-white/85">
            {doorOpen
              ? "Harika! Tüm şifre rakamlarını çözdün!"
              : "Şifre rakamını açmak için yukarıdan kilitli bir ipucu kartına dokun."}
          </div>
        )}
      </div>
    </GameShell>
  );
}
