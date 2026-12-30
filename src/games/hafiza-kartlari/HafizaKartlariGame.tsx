"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import GameShell from "@/components/games/GameShell";
import { createGameAudio } from "@/games/audio";
import type { Difficulty, GameResult, Word } from "@/games/types";
import {
  MEMORY_DIFFICULTY,
  buildMemoryDeck,
  calcMemoryScore,
  type MemoryCard,
  type MemoryPairMode,
} from "./logic";
import { WordImageThumb } from "@/components/flashcards/FlashcardImage";

interface HafizaKartlariGameProps {
  words: Word[];
  difficulty: Difficulty;
  onBack: () => void;
  onOtherGame: () => void;
}

export default function HafizaKartlariGame({
  words,
  difficulty,
  onBack,
  onOtherGame,
}: HafizaKartlariGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const cfg = MEMORY_DIFFICULTY[difficulty];

  const [pairMode, setPairMode] = useState<MemoryPairMode>("en-tr");
  const [cards, setCards] = useState<MemoryCard[]>(() =>
    buildMemoryDeck(words, cfg.cardCount, "en-tr")
  );
  const [selectedUids, setSelectedUids] = useState<string[]>([]);
  const [isLocked, setIsLocked] = useState(false);
  const [moves, setMoves] = useState(0);
  const [matchedPairs, setMatchedPairs] = useState(0);
  const [mismatchMap, setMismatchMap] = useState<Record<string, number>>({});
  const [elapsedSec, setElapsedSec] = useState(0);
  const [paused, setPaused] = useState(false);
  const [result, setResult] = useState<GameResult | null>(null);
  const [focusedIdx, setFocusedIdx] = useState(0);
  const [combo, setCombo] = useState(0);
  const [xpBurst, setXpBurst] = useState<{ key: number; label: string } | null>(null);
  const [feedbackAnim, setFeedbackAnim] = useState<"correct" | "wrong" | null>(null);
  const [feedbackKey, setFeedbackKey] = useState(0);

  const cardRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const startTimeRef = useRef<number>(Date.now());
  const totalPairs = Math.floor(cards.length / 2);

  const finishGame = useCallback(
    (finalMatched: number, finalMoves: number, finalMismatch: Record<string, number>, sec: number) => {
      audio.sfx("finish");
      const wrongItemIds = Object.entries(finalMismatch)
        .filter(([, count]) => count >= 2)
        .map(([id]) => id);
      const wrongCount = Object.values(finalMismatch).reduce((a, b) => a + b, 0);

      setResult({
        correct: finalMatched,
        wrong: wrongCount,
        wrongItemIds,
        score: calcMemoryScore(finalMatched, finalMoves, sec),
        durationMs: Date.now() - startTimeRef.current,
      });
    },
    [audio]
  );

  // Timer
  useEffect(() => {
    if (paused || result) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (cfg.timeLimitSec && next >= cfg.timeLimitSec) {
          finishGame(matchedPairs, moves, mismatchMap, next);
          return cfg.timeLimitSec;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [paused, result, cfg.timeLimitSec, matchedPairs, moves, mismatchMap, finishGame]);

  const handleFlip = useCallback(
    (card: MemoryCard) => {
      if (paused || result || isLocked) return;
      if (card.flipped || card.matched) return;
      if (selectedUids.includes(card.uid)) return;

      audio.sfx("click");
      const nextSelected = [...selectedUids, card.uid];
      setCards((prev) =>
        prev.map((c) => (c.uid === card.uid ? { ...c, flipped: true } : c))
      );
      setSelectedUids(nextSelected);

      if (nextSelected.length === 2) {
        setIsLocked(true);
        const nextMoves = moves + 1;
        setMoves(nextMoves);

        const first = cards.find((c) => c.uid === nextSelected[0]);
        const second = card;

        if (
          first &&
          (first.wordId === second.wordId ||
            first.en.trim().toLowerCase() === second.en.trim().toLowerCase())
        ) {
          audio.sfx("correct");
          audio.speak(second.en);
          const nextCombo = combo + 1;
          setCombo(nextCombo);
          setFeedbackAnim("correct");
          setFeedbackKey((k) => k + 1);
          setXpBurst({
            key: Date.now(),
            label: nextCombo >= 2 ? `+10 XP · ${nextCombo}x!` : "+10 XP",
          });
          const nextMatched = matchedPairs + 1;
          setMatchedPairs(nextMatched);
          setCards((prev) =>
            prev.map((c) =>
              c.uid === first.uid || c.uid === second.uid
                ? { ...c, matched: true, flipped: true }
                : c
            )
          );
          setSelectedUids([]);
          setIsLocked(false);

          if (nextMatched >= totalPairs) {
            finishGame(nextMatched, nextMoves, mismatchMap, elapsedSec);
          }
        } else {
          audio.sfx("wrong");
          setCombo(0);
          setFeedbackAnim("wrong");
          setFeedbackKey((k) => k + 1);
          const nextMismatch = { ...mismatchMap };
          if (first) nextMismatch[first.wordId] = (nextMismatch[first.wordId] ?? 0) + 1;
          nextMismatch[second.wordId] = (nextMismatch[second.wordId] ?? 0) + 1;
          setMismatchMap(nextMismatch);

          window.setTimeout(() => {
            setCards((prev) =>
              prev.map((c) =>
                c.uid === nextSelected[0] || c.uid === nextSelected[1]
                  ? { ...c, flipped: false }
                  : c
              )
            );
            setSelectedUids([]);
            setIsLocked(false);
          }, Math.min(cfg.mismatchDelayMs, 680));
        }
      }
    },
    [
      paused,
      result,
      isLocked,
      selectedUids,
      audio,
      combo,
      moves,
      cards,
      matchedPairs,
      totalPairs,
      mismatchMap,
      elapsedSec,
      cfg.mismatchDelayMs,
      finishGame,
    ]
  );

  const cols = difficulty === "hard" ? 5 : 4;

  // Keyboard navigation
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (paused || result) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        const next = (focusedIdx + 1) % cards.length;
        setFocusedIdx(next);
        cardRefs.current[next]?.focus();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        const next = (focusedIdx - 1 + cards.length) % cards.length;
        setFocusedIdx(next);
        cardRefs.current[next]?.focus();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        const next = (focusedIdx + cols) % cards.length;
        setFocusedIdx(next);
        cardRefs.current[next]?.focus();
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        const next = (focusedIdx - cols + cards.length) % cards.length;
        setFocusedIdx(next);
        cardRefs.current[next]?.focus();
      } else if (e.key === "Enter") {
        const card = cards[focusedIdx];
        if (card) {
          e.preventDefault();
          handleFlip(card);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [paused, result, focusedIdx, cards, cols, handleFlip]);

  const resetGame = (pool: Word[], mode: MemoryPairMode = pairMode) => {
    setCards(buildMemoryDeck(pool, cfg.cardCount, mode));
    setSelectedUids([]);
    setIsLocked(false);
    setMoves(0);
    setMatchedPairs(0);
    setMismatchMap({});
    setElapsedSec(0);
    setPaused(false);
    setResult(null);
    setCombo(0);
    setXpBurst(null);
    setFeedbackAnim(null);
    startTimeRef.current = Date.now();
  };

  const progressPct = totalPairs > 0 ? Math.round((matchedPairs / totalPairs) * 100) : 0;

  return (
    <GameShell
      title="Hafıza Kartları"
      score={calcMemoryScore(matchedPairs, moves, elapsedSec)}
      lives={3}
      maxLives={3}
      progressPct={progressPct}
      combo={combo}
      xpBurst={xpBurst}
      feedbackAnim={feedbackAnim}
      feedbackKey={feedbackKey}
      elapsedSec={
        cfg.timeLimitSec ? Math.max(0, cfg.timeLimitSec - elapsedSec) : elapsedSec
      }
      paused={paused}
      onTogglePause={() => setPaused((p) => !p)}
      onBack={onBack}
      howToPlaySteps={[
        "Kapalı kartlardan iki tanesini çevir.",
        "İngilizce kelime ile Türkçe anlamını (veya görselini) eşleştir.",
        "Tüm çiftleri en az hamlede tamamlayarak yüksek puan kazan.",
      ]}
      result={result}
      onReplay={() => resetGame(words)}
      onReplayWrong={() => {
        const wrongWords = words.filter((w) => result?.wrongItemIds.includes(w.id));
        resetGame(wrongWords.length >= 3 ? wrongWords : words);
      }}
      onOtherGame={onOtherGame}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-sm text-slate-200">
            <span>
              Eşleşen: {matchedPairs} / {totalPairs} · Hamle: {moves}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-white/90">
              <span className="gt-col-chip gt-col-chip--q">EN</span>
              Soru
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-white/90">
              <span className="gt-col-chip gt-col-chip--a">TR</span>
              Cevap
            </span>
          </div>
          <div className="flex gap-1.5">
            {(
              [
                { id: "en-tr", label: "İngilizce - Türkçe" },
                { id: "en-image", label: "İngilizce - Resim" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  setPairMode(m.id);
                  resetGame(words, m.id);
                }}
                className={`px-3 py-2 min-h-[48px] rounded-xl text-xs font-bold border touch-manipulation cursor-pointer ${
                  pairMode === m.id
                    ? "bg-[#FF7139] border-[#FF7139] text-[#18181b]"
                    : "bg-white/10 border-white/20 text-slate-200"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div
          className={`grid gap-2 sm:gap-3 ${
            cols === 5 ? "grid-cols-4 sm:grid-cols-5" : "grid-cols-4"
          }`}
        >
          {cards.map((card, idx) => {
            const stateLabel = card.matched
              ? "eşleşti"
              : card.flipped
              ? "açık"
              : "kapalı";
            const isQuestionSide = card.side === "en";

            return (
              <button
                key={card.uid}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  setFocusedIdx(idx);
                  handleFlip(card);
                }}
                aria-label={`Kart ${idx + 1}, ${stateLabel}${
                  card.flipped || card.matched
                    ? ` (${isQuestionSide ? "Soru EN" : "Cevap TR"}): ${card.label}`
                    : ""
                }`}
                className={`relative min-h-[82px] sm:min-h-[96px] rounded-2xl border-2 p-1.5 sm:p-2 flex flex-col items-center justify-center gap-1 text-center font-bold transition-all duration-[200ms] motion-reduce:transition-none touch-manipulation select-none active:scale-95 overflow-visible cursor-pointer ${
                  card.matched
                    ? "bg-[#C5EF54]/20 border-[#C5EF54] text-[#C5EF54]"
                    : card.flipped
                    ? isQuestionSide
                      ? "gt-mem-q border-2"
                      : "gt-mem-a border-2"
                    : "bg-[#FF7139] border-[#ff9266] text-[#18181b] hover:bg-[#ff8555]"
                }`}
              >
                {(card.flipped || card.matched) && (
                  <span
                    className={`absolute top-1 left-1 gt-col-chip ${
                      isQuestionSide ? "gt-col-chip--q" : "gt-col-chip--a"
                    }`}
                  >
                    {isQuestionSide ? "EN" : pairMode === "en-image" ? "R" : "TR"}
                  </span>
                )}
                {card.flipped || card.matched ? (
                  pairMode === "en-image" && card.side === "match" ? (
                    <div className="w-full h-[64px] sm:h-[78px] flex items-center justify-center pt-2">
                      <WordImageThumb
                        english={card.en}
                        turkish={card.tr}
                        wordId={card.wordId}
                        imageUrl={card.imageUrl}
                        size="fill"
                        fallback={
                          <span
                            className={`px-1 leading-tight break-words [overflow-wrap:break-word] ${
                              card.tr.length > 14
                                ? "text-[10.5px] sm:text-xs"
                                : "text-xs sm:text-sm"
                            }`}
                          >
                            {card.tr}
                          </span>
                        }
                      />
                    </div>
                  ) : (
                    <>
                      {card.side === "match" && (
                        <WordImageThumb
                          english={card.en}
                          turkish={card.tr}
                          wordId={card.wordId}
                          imageUrl={card.imageUrl}
                          size="xs"
                          className="border-black/10"
                        />
                      )}
                      <span
                        className={`w-full px-0.5 pt-2 leading-tight break-words [overflow-wrap:break-word] ${
                          card.label.length > 15
                            ? "text-[10.5px] sm:text-xs"
                            : card.label.length > 10 || card.label.includes(" ")
                              ? "text-[11.5px] sm:text-[13px]"
                              : "text-xs sm:text-sm"
                        }`}
                      >
                        {card.label}
                      </span>
                    </>
                  )
                ) : (
                  <span className="text-lg font-[family-name:var(--font-sora)]">
                    ?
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
