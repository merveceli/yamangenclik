"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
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

function shufflePool(list: Word[]): Word[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export default function HafizaKartlariGame({
  words,
  difficulty,
  onBack,
  onOtherGame,
}: HafizaKartlariGameProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const cfg = MEMORY_DIFFICULTY[difficulty];

  const [level, setLevel] = useState(1);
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
  const startTimeRef = useRef<number>(0);
  const totalPairs = Math.floor(cards.length / 2);

  useEffect(() => {
    startTimeRef.current = Date.now();
  }, []);

  const finishGame = useCallback(
    (finalMatched: number, finalMoves: number, finalMismatch: Record<string, number>, sec: number) => {
      audio.sfx("finish");
      const wrongItemIds = Object.entries(finalMismatch)
        .filter(([, count]) => count >= 1)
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
            label: nextCombo >= 2 ? `+10 · ${nextCombo}x!` : "+10",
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

  const resetGame = useCallback(
    (pool: Word[], mode: MemoryPairMode = pairMode, nextLevel?: number) => {
      if (typeof nextLevel === "number") setLevel(nextLevel);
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
    },
    [cfg.cardCount, pairMode]
  );

  const progressPct = totalPairs > 0 ? Math.round((matchedPairs / totalPairs) * 100) : 0;

  return (
    <GameShell
      title="Hafıza Kartları"
      variant="wood"
      level={level}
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
        "Ahşap masadaki kapalı kartlardan iki tanesini çevir.",
        "İngilizce kelime ile Türkçe anlamını (veya görselini) eşleştir.",
        "Tüm çiftleri en az hamlede bularak yüksek puan kazan!",
      ]}
      result={result}
      onReplay={() => resetGame(shufflePool(words), pairMode, level + 1)}
      onReplayWrong={() => {
        const wrongWords = words.filter((w) => result?.wrongItemIds.includes(w.id));
        resetGame(wrongWords.length >= 2 ? shufflePool(wrongWords) : shufflePool(words), pairMode);
      }}
      onOtherGame={onOtherGame}
    >
      <div className="flex-1 min-h-0 flex flex-col gap-2.5">
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 bg-[#FFF9ED]/92 border-2 border-[#D6BA8A] rounded-2xl px-3 py-2 shadow-[0_3px_0_rgba(148,108,58,0.16)]">
          <span className="text-xs sm:text-sm font-extrabold text-[#4E3118]">
            Eşleşen: {matchedPairs} / {totalPairs} · Hamle: {moves}
          </span>
          <div className="flex gap-1.5">
            {(
              [
                { id: "en-tr", label: "İng - Tr" },
                { id: "en-image", label: "İng - Resim" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  setPairMode(m.id);
                  resetGame(shufflePool(words), m.id);
                }}
                className={`game-btn-3d px-3 py-1.5 min-h-[40px] rounded-xl text-xs font-extrabold border-2 cursor-pointer ${
                  pairMode === m.id
                    ? "bg-[#D96934] border-[#A3451A] text-white shadow-[0_2px_0_#853612]"
                    : "bg-white border-[#D6BA8A] text-[#4E3118] hover:bg-[#F7ECD6]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Warm Wood Table Grid with 3D Flip Cards */}
        <div
          className={`flex-1 min-h-0 overflow-y-auto grid gap-2 sm:gap-3 content-center p-1 ${
            cols === 5 ? "grid-cols-3 sm:grid-cols-5" : "grid-cols-3 sm:grid-cols-4"
          }`}
        >
          {cards.map((card, idx) => {
            const isFaceUp = card.flipped || card.matched;
            const stateLabel = card.matched
              ? "eşleşti"
              : card.flipped
                ? "açık"
                : "kapalı";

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
                  isFaceUp ? `: ${card.label}` : ""
                }`}
                className="game-flip-scene game-touch-target min-h-[82px] sm:min-h-[104px] w-full bg-transparent border-0 p-0 cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-[#E06D2F] rounded-[18px]"
              >
                <div className={`game-flip-inner ${isFaceUp ? "is-flipped" : ""}`}>
                  {/* Card Back — Warm Tactile Terracotta Wood */}
                  <div className="game-flip-face bg-gradient-to-br from-[#EB864B] via-[#D96934] to-[#B84C1F] border-[3px] border-[#FFF3DF] shadow-[0_5px_0_#923A15,0_8px_16px_rgba(74,40,14,0.22)] text-[#FFF9EC]">
                    <div className="w-10 h-10 rounded-full bg-white/20 border-2 border-white/40 flex items-center justify-center">
                      <Sparkles className="w-5 h-5" />
                    </div>
                  </div>

                  {/* Card Front — Warm Cream Paper */}
                  <div
                    className={`game-flip-face game-flip-face--back border-[3px] ${
                      card.matched
                        ? "bg-gradient-to-b from-[#F1FAD9] to-[#DCF0B4] border-[#7AA83B] text-[#284D11] shadow-[0_5px_0_#5F872B]"
                        : "bg-gradient-to-b from-[#FFFDF7] to-[#F7ECD6] border-[#C9A36B] text-[#352212] shadow-[0_5px_0_#AF8851]"
                    }`}
                  >
                    {pairMode === "en-image" && card.side === "match" ? (
                      <div className="w-full h-[58px] sm:h-[74px] flex items-center justify-center">
                        <WordImageThumb
                          english={card.en}
                          turkish={card.tr}
                          wordId={card.wordId}
                          imageUrl={card.imageUrl}
                          size="fill"
                          fallback={
                            <span className="game-text-safe font-extrabold px-1">
                              {card.tr}
                            </span>
                          }
                        />
                      </div>
                    ) : (
                      <div className="flex flex-col items-center justify-center gap-1 w-full">
                        {card.side === "match" && (
                          <WordImageThumb
                            english={card.en}
                            turkish={card.tr}
                            wordId={card.wordId}
                            imageUrl={card.imageUrl}
                            size="xs"
                            className="border-[#D8C19B]"
                          />
                        )}
                        <span className="game-text-safe font-extrabold leading-tight px-0.5">
                          {card.label}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </GameShell>
  );
}
