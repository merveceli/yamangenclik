"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Lightbulb, Send, Volume2 } from "lucide-react";
import GameShell from "@/components/games/GameShell";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, GameResult, Word } from "@/games/types";
import { getWordVisual } from "@/lib/games/word-visuals";

interface KisaCevapGameProps {
  words: Word[];
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

const TOTAL_QUESTIONS = 10;

function pickQuestions(words: Word[], seed: number): Word[] {
  const pool =
    words.length > 0 ? words : [{ id: "fallback", en: "library", tr: "kütüphane", category: "Okul" }];
  const list: Word[] = [];
  for (let i = 0; i < TOTAL_QUESTIONS; i++) {
    list.push(pool[(i + seed * 3) % pool.length]);
  }
  return list;
}

export default function KisaCevapGame({
  words,
  difficulty,
  onBack,
  onOtherGame,
}: KisaCevapGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const maxLives = difficulty === "hard" ? 3 : difficulty === "medium" ? 4 : 5;

  const [seed, setSeed] = useState(0);
  const [questions, setQuestions] = useState<Word[]>(() => pickQuestions(words, 0));
  const [idx, setIdx] = useState(0);
  const [inputValue, setInputValue] = useState("");
  const [hintLevel, setHintLevel] = useState(0);
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; kind: "good" | "bad" } | null>(
    null
  );
  const [advancing, setAdvancing] = useState(false);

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

  const inputRef = useRef<HTMLInputElement>(null);
  const startTimeRef = useRef<number>(0);

  useEffect(() => {
    startTimeRef.current = Date.now();
  }, [seed]);

  useEffect(() => {
    if (paused || result) return;
    const id = window.setInterval(() => setElapsedSec((prev) => prev + 1), 1000);
    return () => window.clearInterval(id);
  }, [paused, result]);

  useEffect(() => {
    if (!advancing && !paused && !result) {
      inputRef.current?.focus();
    }
  }, [idx, advancing, paused, result]);

  const currentWord = questions[idx] ?? questions[0];
  const visual = getWordVisual(currentWord.en, currentWord.tr, currentWord.category);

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

  const advanceNext = useCallback(
    (nextCorrect: number, nextWrong: number, nextWrongIds: string[], nextScore: number) => {
      if (idx + 1 >= questions.length) {
        finishGame(nextCorrect, nextWrong, nextWrongIds, nextScore);
      } else {
        setIdx((i) => i + 1);
        setInputValue("");
        setHintLevel(0);
        setFeedbackMsg(null);
        setAdvancing(false);
      }
    },
    [idx, questions.length, finishGame]
  );

  const handleCheck = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (paused || result || advancing) return;
    const normalized = inputValue.trim().replace(/\s+/g, " ").toLowerCase();
    if (!normalized) return;

    const accepted = [
      currentWord.en.trim().toLowerCase(),
      ...(currentWord.alts ?? []).map((a) => a.trim().toLowerCase()),
    ];

    if (accepted.includes(normalized)) {
      audio.sfx("correct");
      audio.speak(currentWord.en);
      const nextCombo = combo + 1;
      const gain = Math.max(5, 15 - hintLevel * 4) + (nextCombo >= 3 ? 5 : 0);
      const nextScore = score + gain;
      const nextCorrect = correct + 1;

      setScore(nextScore);
      setCorrect(nextCorrect);
      setCombo(nextCombo);
      setFeedbackAnim("correct");
      setFeedbackKey((k) => k + 1);
      setXpBurst({ key: Date.now(), label: `+${gain} XP` });
      setFeedbackMsg({ text: `Doğru! ${currentWord.en}`, kind: "good" });
      setAdvancing(true);
      window.setTimeout(() => advanceNext(nextCorrect, wrong, wrongIds, nextScore), 850);
    } else {
      audio.sfx("wrong");
      const nextLives = Math.max(0, lives - 1);
      const nextWrong = wrong + 1;
      const nextWrongIds = [...wrongIds, currentWord.id];

      setLives(nextLives);
      setWrong(nextWrong);
      setWrongIds(nextWrongIds);
      setCombo(0);
      setFeedbackAnim("wrong");
      setFeedbackKey((k) => k + 1);
      setFeedbackMsg({
        text:
          nextLives <= 0
            ? `Doğru cevap: ${currentWord.en}`
            : `Olmadı, tekrar dene! (${currentWord.en.length} harf)`,
        kind: "bad",
      });

      if (nextLives <= 0) {
        setAdvancing(true);
        window.setTimeout(() => finishGame(correct, nextWrong, nextWrongIds, score), 900);
      }
    }
  };

  const resetGame = (customWords?: Word[]) => {
    const nextSeed = seed + 1;
    const pool = customWords && customWords.length > 0 ? customWords : words;
    setSeed(nextSeed);
    setQuestions(pickQuestions(pool, nextSeed));
    setIdx(0);
    setInputValue("");
    setHintLevel(0);
    setFeedbackMsg(null);
    setAdvancing(false);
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

  const maskPattern = currentWord.en
    .split("")
    .map((ch, i) => {
      if (ch === " ") return "  ";
      if (hintLevel >= 2 && i < Math.min(2, currentWord.en.length)) return ch.toUpperCase();
      if (hintLevel >= 1 && i === 0) return ch.toUpperCase();
      return "_";
    })
    .join(" ");

  return (
    <GameShell
      title="Kısa Cevap"
      score={score}
      lives={lives}
      maxLives={maxLives}
      elapsedSec={elapsedSec}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onBack={onBack}
      howToPlaySteps={[
        "Türkçe anlama ve görsel ipucuna bakıp İngilizce kelimeyi hatırla.",
        "Cevabını yazıp Enter'a bas veya Kontrol Et butonuna dokun.",
        "Takılırsan İpucu ile ilk harfleri aç; 10 soruyu tamamla.",
      ]}
      result={result}
      onReplay={() => resetGame()}
      onReplayWrong={() => {
        const missed = words.filter((w) => wrongIds.includes(w.id));
        resetGame(missed.length > 0 ? missed : words);
      }}
      onOtherGame={onOtherGame}
      progressPct={Math.round((idx / questions.length) * 100)}
      combo={combo}
      xpBurst={xpBurst}
      feedbackAnim={feedbackAnim}
      feedbackKey={feedbackKey}
    >
      <div className="rounded-3xl bg-[#FFFDF7] text-[#202020] border-2 border-[#202020] p-5 sm:p-8 max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-2 text-xs font-black uppercase tracking-wider text-[#68665F]">
          <span>
            Soru {idx + 1} / {questions.length}
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#F6F3EA] border border-[#DDD7C8] text-[#202020]">
            {currentWord.category || "5. Sınıf"}
          </span>
        </div>

        {/* Visual + Turkish Prompt */}
        <div className="flex flex-col items-center text-center gap-3">
          <div
            className="w-24 h-24 rounded-3xl flex items-center justify-center text-5xl border-2 shadow-sm"
            style={{ backgroundColor: visual.bg, borderColor: visual.border }}
          >
            <span aria-hidden="true">{currentWord.emoji ?? visual.emoji}</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-[#202020]">
            {currentWord.tr}
          </h2>
          <p className="text-sm font-semibold text-[#68665F]">
            Bu kelimenin İngilizcesini aşağıya yaz
          </p>
        </div>

        {/* Hint mask */}
        {hintLevel > 0 && (
          <div className="rounded-2xl bg-[#F6F3EA] border border-[#DDD7C8] py-3 px-4 text-center font-mono text-lg sm:text-xl font-black tracking-widest text-[#202020]">
            {maskPattern}
          </div>
        )}

        {/* Answer form */}
        <form onSubmit={handleCheck} className="space-y-3">
          <input
            ref={inputRef}
            type="text"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            value={inputValue}
            disabled={advancing}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="İngilizce kelimeyi yaz..."
            aria-label="İngilizce cevabını yaz"
            className="w-full min-h-[54px] px-4 py-3 rounded-2xl border-2 border-[#202020] bg-white text-lg font-extrabold text-[#202020] placeholder:text-[#9A9589] focus:outline-none focus:border-[#FF7139]"
          />

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="submit"
              disabled={advancing || !inputValue.trim()}
              className="flex-1 min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#FF7139] hover:bg-[#ea6129] text-white font-black text-base transition-colors disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              Kontrol Et
            </button>
            <button
              type="button"
              onClick={() => setHintLevel((h) => Math.min(2, h + 1))}
              disabled={advancing || hintLevel >= 2}
              className="min-h-[48px] inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-[#C5EF54] text-[#202020] font-black text-sm disabled:opacity-50"
            >
              <Lightbulb className="w-4 h-4" />
              İpucu
            </button>
            <button
              type="button"
              onClick={() => audio.speak(currentWord.en)}
              className="min-h-[48px] inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-[#202020] text-white font-black text-sm"
            >
              <Volume2 className="w-4 h-4" />
              Dinle
            </button>
          </div>
        </form>

        {feedbackMsg && (
          <div
            className={`rounded-2xl px-4 py-3 font-black text-sm flex items-center gap-2 ${
              feedbackMsg.kind === "good"
                ? "bg-[#ECFCCB] text-[#166534] border border-[#84CC16]"
                : "bg-[#FEE2E2] text-[#991B1B] border border-[#F87171]"
            }`}
          >
            {feedbackMsg.kind === "good" && <Check className="w-4 h-4 shrink-0" />}
            {feedbackMsg.text}
          </div>
        )}
      </div>
    </GameShell>
  );
}
