"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Shield, Sword, Volume2 } from "lucide-react";
import GameShell from "@/components/games/GameShell";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, GameResult, Word } from "@/games/types";
import { makeCrossUnitOptions } from "@/games/utils";

interface PatronSavasiGameProps {
  words: Word[];
  distractors?: Word[];
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

const BOSS_MAX_HP = 10;
const KNIGHT_MAX_HP = 4;

interface BattleQuestion {
  word: Word;
  options: string[];
}

function buildQuestion(words: Word[], distractors: Word[], index: number, seed: number): BattleQuestion {
  const pool =
    words.length > 0 ? words : [{ id: "fallback", en: "shield", tr: "kalkan", category: "Macera" }];
  const word = pool[(index + seed * 3) % pool.length];
  const options = makeCrossUnitOptions(word, pool, distractors, 4).map((w) => w.en);
  return { word, options };
}

export default function PatronSavasiGame({
  words,
  distractors = [],
  difficulty,
  onBack,
  onOtherGame,
}: PatronSavasiGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const maxLives = difficulty === "hard" ? 3 : KNIGHT_MAX_HP;

  const [seed, setSeed] = useState(0);
  const [bossHp, setBossHp] = useState(BOSS_MAX_HP);
  const [lives, setLives] = useState(maxLives);
  const [qIdx, setQIdx] = useState(0);
  const [currentQ, setCurrentQ] = useState<BattleQuestion>(() =>
    buildQuestion(words, distractors, 0, 0)
  );
  const [actionState, setActionState] = useState<"idle" | "attack" | "hurt">("idle");
  const [battleLog, setBattleLog] = useState<string>("Grammar Goblin karşında! Doğru cevapla kılıç savur.");
  const [busy, setBusy] = useState(false);

  const [score, setScore] = useState(0);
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

  const handleStrike = (choice: string) => {
    if (paused || result || busy) return;
    setBusy(true);
    const isOk = choice.trim().toLowerCase() === currentQ.word.en.trim().toLowerCase();

    if (isOk) {
      audio.sfx("correct");
      audio.speak(currentQ.word.en);
      const nextCombo = combo + 1;
      const dmg = nextCombo >= 4 ? 2 : 1;
      const nextBossHp = Math.max(0, bossHp - dmg);
      const nextCorrect = correct + 1;
      const gain = dmg * 15 + (nextCombo >= 3 ? 10 : 0);
      const nextScore = score + gain;

      setBossHp(nextBossHp);
      setCorrect(nextCorrect);
      setCombo(nextCombo);
      setScore(nextScore);
      setActionState("attack");
      setBattleLog(
        dmg > 1
          ? `Kritik vuruş! Goblin -${dmg} can kaybetti!`
          : `Harika! Şövalye saldırdı ve Goblin -1 can kaybetti!`
      );
      const nextFeedbackKey = feedbackKey + 1;
      setFeedbackAnim("correct");
      setFeedbackKey(nextFeedbackKey);
      setXpBurst({ key: nextFeedbackKey, label: dmg > 1 ? `KRİTİK! -${dmg} HP` : `-${dmg} HP` });

      window.setTimeout(() => {
        setActionState("idle");
        if (nextBossHp <= 0) {
          const bonus = lives * 50;
          finishGame(nextCorrect, wrong, wrongIds, nextScore + bonus);
        } else {
          const nextIdx = qIdx + 1;
          setQIdx(nextIdx);
          setCurrentQ(buildQuestion(words, distractors, nextIdx, seed));
          setBusy(false);
        }
      }, 650);
    } else {
      audio.sfx("wrong");
      const nextLives = Math.max(0, lives - 1);
      const nextWrong = wrong + 1;
      const nextWrongIds = [...wrongIds, currentQ.word.id];

      setLives(nextLives);
      setWrong(nextWrong);
      setWrongIds(nextWrongIds);
      setCombo(0);
      setActionState("hurt");
      setBattleLog(`Goblin karşı saldırı yaptı! Doğru cevap: ${currentQ.word.en}`);
      setFeedbackAnim("wrong");
      setFeedbackKey((k) => k + 1);

      window.setTimeout(() => {
        setActionState("idle");
        if (nextLives <= 0) {
          finishGame(correct, nextWrong, nextWrongIds, score);
        } else {
          const nextIdx = qIdx + 1;
          setQIdx(nextIdx);
          setCurrentQ(buildQuestion(words, distractors, nextIdx, seed));
          setBusy(false);
        }
      }, 750);
    }
  };

  const resetGame = (customWords?: Word[]) => {
    const nextSeed = seed + 1;
    const pool = customWords && customWords.length > 0 ? customWords : words;
    setSeed(nextSeed);
    setBossHp(BOSS_MAX_HP);
    setLives(maxLives);
    setQIdx(0);
    setCurrentQ(buildQuestion(pool, distractors, 0, nextSeed));
    setActionState("idle");
    setBattleLog("Grammar Goblin karşında! Doğru cevapla kılıç savur.");
    setBusy(false);
    setScore(0);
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
      title="Patron Savaşı"
      score={score}
      lives={lives}
      maxLives={maxLives}
      elapsedSec={elapsedSec}
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onBack={onBack}
      howToPlaySteps={[
        "Grammar Goblin canavarının 10 canı, senin ise 4 kalbin var.",
        "Doğru İngilizce kelimeyi seçip kılıç saldırısıyla canavara hasar ver.",
        "Goblin'i yenince kalan her kalp için +50 bonus puan kazan!",
      ]}
      result={result}
      onReplay={() => resetGame()}
      onReplayWrong={() => {
        const missed = words.filter((w) => wrongIds.includes(w.id));
        resetGame(missed.length >= 2 ? missed : words);
      }}
      onOtherGame={onOtherGame}
      progressPct={Math.round(((BOSS_MAX_HP - bossHp) / BOSS_MAX_HP) * 100)}
      combo={combo}
      xpBurst={xpBurst}
      feedbackAnim={feedbackAnim}
      feedbackKey={feedbackKey}
    >
      <div className="rounded-3xl bg-gradient-to-b from-[#2c3f2e] via-[#1f2c21] to-[#172018] text-[#F6F3EA] border-2 border-[#202020] p-4 sm:p-6 space-y-5">
        {/* Arena */}
        <div className="rounded-2xl bg-black/30 border border-white/15 p-4 sm:p-6 grid grid-cols-2 gap-4 items-center">
          {/* Knight */}
          <div
            className={`flex flex-col items-center gap-2 transition-transform duration-200 ${
              actionState === "attack" ? "translate-x-4 scale-110" : actionState === "hurt" ? "-translate-x-2 opacity-75" : ""
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-black text-[#C5EF54]">
              <Shield className="w-4 h-4" />
              Şövalye ({lives}/{maxLives})
            </div>
            <div className="text-6xl sm:text-7xl select-none" role="img" aria-label="Şövalye">
              🦉
            </div>
            <div className="w-full max-w-[140px] h-3 rounded-full bg-black/50 border border-white/20 overflow-hidden">
              <div
                className="h-full bg-[#C5EF54] transition-all duration-300"
                style={{ width: `${Math.round((lives / maxLives) * 100)}%` }}
              />
            </div>
          </div>

          {/* Grammar Goblin Boss */}
          <div
            className={`flex flex-col items-center gap-2 transition-transform duration-200 ${
              actionState === "attack" ? "translate-x-2 scale-90 opacity-75" : actionState === "hurt" ? "-translate-x-4 scale-110" : ""
            }`}
          >
            <div className="flex items-center gap-1.5 text-xs font-black text-[#FF7139]">
              <Sword className="w-4 h-4" />
              Grammar Goblin ({bossHp}/{BOSS_MAX_HP})
            </div>
            <div className="text-6xl sm:text-7xl select-none" role="img" aria-label="Grammar Goblin">
              {bossHp <= 0 ? "💫" : "👺"}
            </div>
            <div className="w-full max-w-[160px] h-3 rounded-full bg-black/50 border border-white/20 overflow-hidden">
              <div
                className="h-full bg-[#FF7139] transition-all duration-300"
                style={{ width: `${Math.round((bossHp / BOSS_MAX_HP) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Battle log */}
        <div className="rounded-xl bg-black/40 border border-white/15 px-4 py-2.5 text-center text-xs sm:text-sm font-bold text-[#F6F3EA]">
          {battleLog}
        </div>

        {/* Question + Attack Options */}
        <div className="rounded-2xl bg-[#FFFDF7] text-[#202020] border-2 border-[#202020] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-xs font-black uppercase tracking-wider text-[#FF7139]">
                Saldırı Sorusu
              </div>
              <h3 className="text-xl sm:text-2xl font-black">
                &ldquo;{currentQ.word.tr}&rdquo; ne demek?
              </h3>
            </div>
            <button
              type="button"
              onClick={() => audio.speak(currentQ.word.en)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#202020] text-white text-xs font-black"
            >
              <Volume2 className="w-4 h-4" />
              Dinle
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {currentQ.options.map((opt) => (
              <button
                key={`${qIdx}-${opt}`}
                type="button"
                disabled={busy}
                onClick={() => handleStrike(opt)}
                className="min-h-[54px] px-4 py-3 rounded-xl border-2 border-[#DDD7C8] bg-white hover:border-[#FF7139] hover:bg-[#FFF4EC] font-black text-base text-[#202020] flex items-center justify-between transition-colors disabled:opacity-50"
              >
                <span>{opt}</span>
                <Sword className="w-4 h-4 text-[#FF7139] shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </GameShell>
  );
}
