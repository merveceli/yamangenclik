"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowLeftRight,
  BedDouble,
  BookMarked,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Compass,
  Croissant,
  Cross,
  Eraser,
  Flame,
  FlaskConical,
  Hand,
  HandHelping,
  Home,
  Lightbulb,
  Navigation,
  Palette,
  PencilRuler,
  RotateCcw,
  ShieldCheck,
  Shirt,
  Smile,
  Sparkles,
  Trophy,
  Undo2,
  Users,
  Utensils,
  UtensilsCrossed,
  Volume2,
  type LucideIcon,
} from "lucide-react";
import { curriculumData, type CurriculumWord } from "@/data/curriculum";
import { useLearningEngine } from "@/hooks/useLearningEngine";
import AddToNotebookButton from "@/components/AddToNotebookButton";
import { WordImageThumb } from "@/components/flashcards/FlashcardImage";
import {
  playCorrectSfx,
  playFinishSfx,
  playTapSfx,
  playWrongSfx,
} from "@/games/audio";
import "./CurriculumGameEngine.css";

interface AnswerLog {
  wordId: string;
  isCorrect: boolean;
  responseTimeMs: number;
}

interface LetterTile {
  letter: string;
  index: number;
}

interface GridCell {
  letter: string;
  row: number;
  column: number;
}

interface WordHuntGrid {
  rows: number;
  cols: number;
  cells: GridCell[];
  firstCellId: string;
}

const IMAGE_ICON_MAP: Record<string, LucideIcon> = {
  "icon-library": BookOpen,
  "icon-science": FlaskConical,
  "icon-canteen": Utensils,
  "icon-timetable": Calendar,
  "icon-rules": ShieldCheck,
  "icon-borrow": HandHelping,
  "icon-dictionary": BookMarked,
  "icon-pencilcase": PencilRuler,
  "icon-raisehand": Hand,
  "icon-board": Eraser,
  "icon-curly": Sparkles,
  "icon-friendly": Smile,
  "icon-punctual": Clock,
  "icon-brushteeth": Sparkles,
  "icon-getdressed": Shirt,
  "icon-cousin": Users,
  "icon-architect": Compass,
  "icon-housework": Home,
  "icon-settable": UtensilsCrossed,
  "icon-tidy": BedDouble,
  "icon-bakery": Croissant,
  "icon-pharmacy": Cross,
  "icon-opposite": ArrowLeftRight,
  "icon-between": Navigation,
  "icon-turnleft": ArrowLeft,
};

function getWordIcon(word: string, allWords: CurriculumWord[]): LucideIcon | null {
  const key = word.trim().toLowerCase();
  const matched = allWords.find((item) => item.word.trim().toLowerCase() === key);
  if (!matched) return null;
  return IMAGE_ICON_MAP[matched.imageKey] ?? Sparkles;
}

function shuffle<T>(items: T[]): T[] {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [
      shuffled[swapIndex],
      shuffled[index],
    ];
  }
  return shuffled;
}

function fullSentence(question: CurriculumWord): string {
  return question.contextSentence.replace(/_{3,}/g, question.word);
}

function createLetterGrid(word: string, id: string): WordHuntGrid {
  const answer = word.toUpperCase().replace(/[^A-Z]/g, "");
  const rows = 7;
  const cols = Math.max(10, answer.length);

  let seed = [...id].reduce((value, char) => value * 31 + char.charCodeAt(0), 7);
  const nextRandom = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const cells: GridCell[] = Array.from({ length: rows * cols }, (_, index) => ({
    letter: String.fromCharCode(65 + Math.floor(nextRandom() * 26)),
    row: Math.floor(index / cols),
    column: index % cols,
  }));

  const targetRow = Math.floor(nextRandom() * rows);
  const startCol = Math.floor(nextRandom() * (cols - answer.length + 1));
  answer.split("").forEach((letter, offset) => {
    cells[targetRow * cols + (startCol + offset)].letter = letter;
  });

  return {
    rows,
    cols,
    cells,
    firstCellId: `${targetRow}-${startCol}`,
  };
}

function displaySpelling(word: string, letters: LetterTile[]): string {
  let letterIndex = 0;
  return [...word]
    .map((character) => {
      if (character === " ") return " ";
      const displayed = letters[letterIndex]?.letter ?? "·";
      letterIndex += 1;
      return displayed;
    })
    .join("");
}

function SentenceWithBlank({ sentence }: { sentence: string }) {
  const parts = sentence.split(/(_{3,})/);
  return (
    <p className="text-lg sm:text-2xl font-extrabold leading-relaxed text-[#322214]">
      {parts.map((part, idx) =>
        /^_{3,}$/.test(part) ? (
          <span
            key={idx}
            className="mx-1 inline-block min-w-20 rounded-xl border-2 border-dashed border-[#D39E32] bg-[#FFF4D6] px-2.5 py-0.5 text-center text-[#6B4600]"
          >
            _____
          </span>
        ) : (
          <span key={idx}>{part}</span>
        )
      )}
    </p>
  );
}

export default function CurriculumGameEngineClient({ mode }: { mode: string }) {
  const router = useRouter();
  const {
    weakWords,
    ready,
    selectQuestions,
    recordAnswer,
    speak: speakText,
  } = useLearningEngine();
  const [words, setWords] = useState<CurriculumWord[]>([]);
  const [choiceOptions, setChoiceOptions] = useState<Record<string, string[]>>(
    {}
  );
  const [scrambledLetters, setScrambledLetters] = useState<
    Record<string, LetterTile[]>
  >({});
  const [matchingRightIds, setMatchingRightIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<AnswerLog[]>([]);
  const [feedback, setFeedback] = useState<"wrong" | "correct" | null>(null);
  const [feedbackWordId, setFeedbackWordId] = useState<string | null>(null);
  const [gameTheme, setGameTheme] = useState<"klasik" | "doga" | "lavanta" | "gece">("klasik");
  const [showHint, setShowHint] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [combo, setCombo] = useState(0);
  const [xpBurst, setXpBurst] = useState<{ key: number; label: string } | null>(null);
  const [finished, setFinished] = useState(false);
  const [result, setResult] = useState<{
    score: number;
    starsEarned: number;
  } | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [speechUnavailable, setSpeechUnavailable] = useState(false);
  const [selectedLetters, setSelectedLetters] = useState<number[]>([]);
  const [selectedCells, setSelectedCells] = useState<string[]>([]);
  const [isDraggingGrid, setIsDraggingGrid] = useState(false);
  const [matchLeft, setMatchLeft] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [weakWordIds, setWeakWordIds] = useState<string[]>([]);
  const [level, setLevel] = useState(1);
  const [roundWrongIds, setRoundWrongIds] = useState<string[]>([]);
  const startedAt = useRef(0);
  const questionStartedAt = useRef(0);
  const weakAtStart = useRef(new Set<string>());
  const hasSubmitted = useRef(false);
  const initializedMode = useRef<string | null>(null);

  const setupRound = useCallback(
    (selected: CurriculumWord[], nextLevel?: number) => {
      if (typeof nextLevel === "number") setLevel(nextLevel);
      const optionMap: Record<string, string[]> = {};
      const letterMap: Record<string, LetterTile[]> = {};

      selected.forEach((question) => {
        optionMap[question.id] = shuffle([
          question.word,
          ...question.distractors,
        ]);
        letterMap[question.id] = shuffle(
          [...question.word.replace(/\s+/g, "")].map((letter, idx) => ({
            letter,
            index: idx,
          }))
        );
      });

      const weakIds = selected
        .filter((question) => weakWords.includes(question.id))
        .map((question) => question.id);
      weakAtStart.current = new Set(weakIds);
      setWeakWordIds(weakIds);
      startedAt.current = Date.now();
      questionStartedAt.current = startedAt.current;
      hasSubmitted.current = false;
      setWords(selected);
      setChoiceOptions(optionMap);
      setScrambledLetters(letterMap);
      setMatchingRightIds(shuffle(selected.map((question) => question.id)));
      setIndex(0);
      setAnswers([]);
      setRoundWrongIds([]);
      setFeedback(null);
      setFeedbackWordId(null);
      setShowHint(false);
      setCombo(0);
      setXpBurst(null);
      setFinished(false);
      setResult(null);
      setSubmitError(null);
      setSelectedLetters([]);
      setSelectedCells([]);
      setIsDraggingGrid(false);
      setMatchLeft(null);
      setMatchedIds([]);
      setLoading(false);
    },
    [weakWords]
  );

  const startGame = useCallback(
    (nextLevel?: number) => {
      const questionCount = mode === "matching" ? 4 : 8;
      const eligiblePool =
        mode === "word_hunt" || mode === "letter_order"
          ? curriculumData.filter(
              (item) => item.word.replace(/[^A-Z]/gi, "").length <= 10
            )
          : curriculumData;

      const selected = selectQuestions(eligiblePool, questionCount);
      setupRound(selected, nextLevel);
    },
    [mode, selectQuestions, setupRound]
  );

  const startWrongReplay = useCallback(() => {
    const wrongWords = curriculumData.filter((item) =>
      roundWrongIds.includes(item.id)
    );
    if (wrongWords.length > 0) {
      setupRound(shuffle(wrongWords));
    } else {
      startGame(level + 1);
    }
  }, [roundWrongIds, setupRound, startGame, level]);

  useEffect(() => {
    if (!ready || initializedMode.current === mode) return;
    initializedMode.current = mode;
    const timer = window.setTimeout(() => startGame(1), 0);
    return () => window.clearTimeout(timer);
  }, [mode, ready, startGame]);

  const currentWord = words[index];
  const feedbackWord = words.find((word) => word.id === feedbackWordId);

  const speak = useCallback(
    (text: string, rate = 1) => {
      if (!speakText(text, rate)) {
        setSpeechUnavailable(true);
      } else {
        setSpeechUnavailable(false);
      }
    },
    [speakText]
  );

  const finishGame = useCallback(
    async (finalAnswers: AnswerLog[]) => {
      if (hasSubmitted.current) return;
      hasSubmitted.current = true;
      playFinishSfx();
      setFinished(true);

      try {
        const response = await fetch("/api/student/games/submit", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            gameMode: mode,
            durationSec: Math.max(
              0,
              Math.round((Date.now() - startedAt.current) / 1000)
            ),
            answers: finalAnswers,
          }),
        });
        const data = await response.json();
        if (response.status === 401) {
          const correctCount = finalAnswers.filter((a) => a.isCorrect).length;
          setResult({
            score: correctCount * 10,
            starsEarned: Math.max(1, Math.floor(correctCount / 2)),
          });
          return;
        }
        if (!response.ok) {
          throw new Error(data.error ?? "Oyun sonucu kaydedilemedi.");
        }
        setResult({ score: data.score, starsEarned: data.starsEarned });
        router.refresh();
      } catch (error) {
        console.error("Oyun sonucu kaydedilemedi.", error);
        setSubmitError(
          "Oyun tamamlandı ancak puanın kaydedilemedi. Lütfen tekrar dene."
        );
      }
    },
    [mode, router]
  );

  const markIncorrect = useCallback(
    (question: CurriculumWord) => {
      recordAnswer(question.id, false, weakAtStart.current.has(question.id));
      playWrongSfx();
      setRoundWrongIds((prev) =>
        prev.includes(question.id) ? prev : [...prev, question.id]
      );
      setCombo(0);
      setXpBurst(null);
      setFeedback("wrong");
      setFeedbackWordId(question.id);
      setShakeKey((key) => key + 1);
    },
    [recordAnswer]
  );

  const moveToNextQuestion = useCallback(
    (nextAnswers: AnswerLog[]) => {
      setFeedback("correct");
      window.setTimeout(() => {
        setFeedback(null);
        setFeedbackWordId(null);
        setShowHint(false);
        setSelectedLetters([]);
        setSelectedCells([]);
        setIsDraggingGrid(false);
        setMatchLeft(null);
        if (index + 1 >= words.length) {
          void finishGame(nextAnswers);
        } else {
          setIndex((current) => current + 1);
          questionStartedAt.current = Date.now();
        }
      }, 380);
    },
    [finishGame, index, words.length]
  );

  const markCorrect = useCallback(
    (question: CurriculumWord, speakOnComplete = false) => {
      if (feedback === "correct") return;
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      playCorrectSfx(nextCombo);
      setXpBurst({
        key: Date.now(),
        label: nextCombo >= 2 ? `+10 XP · ${nextCombo}x` : "+10 XP",
      });
      setShakeKey((key) => key + 1);
      recordAnswer(question.id, true, weakAtStart.current.has(question.id));
      const nextAnswers = [
        ...answers,
        {
          wordId: question.id,
          isCorrect: true,
          responseTimeMs: Math.max(
            0,
            Date.now() - questionStartedAt.current
          ),
        },
      ];
      setAnswers(nextAnswers);
      setFeedbackWordId(question.id);
      if (speakOnComplete) {
        speak(question.word, 0.95);
      }
      moveToNextQuestion(nextAnswers);
    },
    [answers, combo, feedback, moveToNextQuestion, recordAnswer, speak]
  );

  const selectMatchingWord = useCallback(
    (wordId: string) => {
      if (!matchLeft || matchedIds.includes(matchLeft)) return;
      const question = words.find((word) => word.id === matchLeft);
      if (!question) return;

      if (wordId !== matchLeft) {
        markIncorrect(question);
        return;
      }

      const nextCombo = combo + 1;
      setCombo(nextCombo);
      playCorrectSfx(nextCombo);
      setXpBurst({
        key: Date.now(),
        label: nextCombo >= 2 ? `+10 XP · ${nextCombo}x` : "+10 XP",
      });
      setShakeKey((key) => key + 1);
      recordAnswer(question.id, true, weakAtStart.current.has(question.id));
      const nextAnswers = [
        ...answers,
        {
          wordId: question.id,
          isCorrect: true,
          responseTimeMs: Math.max(
            0,
            Date.now() - questionStartedAt.current
          ),
        },
      ];
      const nextMatched = [...matchedIds, question.id];
      setAnswers(nextAnswers);
      setMatchedIds(nextMatched);
      setMatchLeft(null);
      setShowHint(false);
      setFeedback("correct");
      setFeedbackWordId(question.id);
      questionStartedAt.current = Date.now();

      if (nextMatched.length === words.length) {
        window.setTimeout(() => void finishGame(nextAnswers), 380);
      } else {
        window.setTimeout(() => setFeedback(null), 380);
      }
    },
    [
      answers,
      combo,
      finishGame,
      markIncorrect,
      matchedIds,
      matchLeft,
      recordAnswer,
      words,
    ]
  );

  const wordHuntGrid: WordHuntGrid | null =
    mode === "word_hunt" && currentWord
      ? createLetterGrid(currentWord.word, currentWord.id)
      : null;

  const evaluateWordHuntSelection = useCallback(
    (nextCells: string[]) => {
      if (!currentWord || !wordHuntGrid) return;
      const targetWord = currentWord.word.replace(/[^A-Z]/gi, "");
      if (nextCells.length !== targetWord.length) return;

      const found = nextCells
        .map((key) => {
          const [row, column] = key.split("-").map(Number);
          return wordHuntGrid.cells[row * wordHuntGrid.cols + column]?.letter;
        })
        .join("");

      if (found.trim().toLowerCase() === targetWord.trim().toLowerCase()) {
        markCorrect(currentWord);
      } else {
        markIncorrect(currentWord);
        setSelectedCells([]);
        setIsDraggingGrid(false);
      }
    },
    [currentWord, markCorrect, markIncorrect, wordHuntGrid]
  );

  const handleCellPick = useCallback(
    (cellId: string) => {
      if (!currentWord || feedback === "correct") return;
      if (selectedCells.includes(cellId)) return;
      const next = [...selectedCells, cellId];
      setSelectedCells(next);
      evaluateWordHuntSelection(next);
    },
    [currentWord, evaluateWordHuntSelection, feedback, selectedCells]
  );

  const letterTiles = currentWord
    ? scrambledLetters[currentWord.id] ?? []
    : [];
  const selectedSpelling = currentWord
    ? displaySpelling(
        currentWord.word,
        selectedLetters
          .map((tileIndex) => letterTiles[tileIndex])
          .filter((tile): tile is LetterTile => Boolean(tile))
      )
    : "";

  const isReviewWord = currentWord
    ? weakWordIds.includes(currentWord.id)
    : false;

  const hintWord =
    mode === "matching"
      ? words.find((w) => w.id === matchLeft) ??
        words.find((w) => !matchedIds.includes(w.id))
      : currentWord;

  const handleRevealNextLetter = () => {
    if (!currentWord || mode !== "letter_order") return;
    const cleanTarget = currentWord.word.replace(/\s+/g, "").trim().toLowerCase();
    const nextPos = selectedLetters.length;
    if (nextPos >= cleanTarget.length) return;
    const neededChar = cleanTarget[nextPos];
    const matchIndex = letterTiles.findIndex(
      (tile, idx) =>
        !selectedLetters.includes(idx) &&
        tile.letter.trim().toLowerCase() === neededChar
    );
    if (matchIndex !== -1) {
      const next = [...selectedLetters, matchIndex];
      setSelectedLetters(next);
      speak(letterTiles[matchIndex].letter, 1);
      if (next.length === letterTiles.length) {
        markCorrect(currentWord, true);
      }
    }
  };

  if (loading) {
    return (
      <div className="cge-shell items-center justify-center text-center">
        <p className="font-extrabold text-[#5B4126]">Sorular hazırlanıyor...</p>
      </div>
    );
  }

  if (words.length === 0) {
    return (
      <div className="cge-shell items-center justify-center text-center gap-4">
        <p className="text-lg font-extrabold text-[#3A2413]">
          Bu oyun için henüz soru bulunmuyor.
        </p>
        <Link
          href="/oyunlar"
          className="cge-action-cream inline-flex items-center gap-2 px-5 py-2.5 text-sm"
        >
          <ArrowLeft className="h-4 w-4" />
          Farklı Oyun Seç
        </Link>
      </div>
    );
  }

  if (finished) {
    const correctCount = answers.filter((answer) => answer.isCorrect).length;
    const wrongWordsList = curriculumData.filter((item) =>
      roundWrongIds.includes(item.id)
    );
    return (
      <div className="cge-shell items-center justify-center">
        <div className="cge-result-card">
          <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-[#FFE9A6] border-2 border-[#D99E28] text-[#7A4D00] shadow-[0_4px_0_rgba(180,126,20,0.2)]">
              <Trophy className="h-9 w-9" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold text-[#342213]">
                Harika İş! Tur Tamamlandı
              </h2>
              <p className="text-xs font-bold text-[#7A5D3B] mt-1">
                Seviye {level} tamamlandı · {correctCount} kelimeyi başarıyla geçtin
              </p>
            </div>
            {result && (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[#EEF8D6] border-2 border-[#A6CA5B] p-3">
                  <div className="text-[11px] font-bold text-[#496A16]">Puan</div>
                  <div className="text-xl font-extrabold text-[#2F520E]">
                    +{result.score}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#FFF6DC] border-2 border-[#E5C163] p-3">
                  <div className="text-[11px] font-bold text-[#7A5400]">Yıldız</div>
                  <div className="text-xl font-extrabold text-[#613F00]">
                    +{result.starsEarned}
                  </div>
                </div>
              </div>
            )}
            {wrongWordsList.length > 0 && (
              <div className="rounded-2xl bg-[#FFF9ED] border-2 border-[#E2C899] p-3 text-left space-y-2">
                <div className="text-xs font-extrabold text-[#8A4F19]">
                  Zorlandığın Kelimeler ({wrongWordsList.length})
                </div>
                {wrongWordsList.map((w) => (
                  <div
                    key={w.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-[#E6D3B0] px-2.5 py-2"
                  >
                    <div className="min-w-0">
                      <div className="game-text-safe font-extrabold text-[#312113]">
                        {w.word}
                      </div>
                      <div className="game-text-safe text-[#6D553B]">
                        {w.turkishMeaning}
                      </div>
                    </div>
                    <AddToNotebookButton
                      word={w.word}
                      meaning={w.turkishMeaning}
                      unit={w.theme}
                      example={fullSentence(w)}
                      compact
                    />
                  </div>
                ))}
              </div>
            )}
            {submitError && (
              <p
                role="alert"
                className="rounded-2xl bg-[#FFEAE0] border border-[#E79572] p-3 text-sm font-bold text-[#943B16]"
              >
                {submitError}
              </p>
            )}
          </div>
          <div className="shrink-0 border-t-2 border-[#E2CFA9] bg-[#F5EBD8] p-4 flex flex-col gap-2">
            <button
              type="button"
              onPointerDown={() => startGame(level + 1)}
              className="cge-action-primary w-full inline-flex cursor-pointer items-center justify-center gap-2 px-5 py-2.5 text-sm"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              Sonraki Seviye / Yeni Tur
            </button>
            {roundWrongIds.length > 0 && (
              <button
                type="button"
                onPointerDown={startWrongReplay}
                className="cge-action-warm w-full cursor-pointer px-5 py-2.5 text-sm"
              >
                Yanlışlarımla Tekrar Oyna
              </button>
            )}
            <Link
              href="/oyunlar"
              className="cge-action-cream w-full inline-flex items-center justify-center px-5 py-2.5 text-sm"
            >
              Farklı Oyun Seç
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const progressPct =
    words.length > 0
      ? Math.round(
          ((mode === "matching" ? matchedIds.length : index + (feedback === "correct" ? 1 : 0)) /
            words.length) *
            100
        )
      : 0;

  return (
    <div
      className="cge-shell game-touch-stage"
      data-theme={gameTheme}
      onPointerUp={() => setIsDraggingGrid(false)}
      onPointerCancel={() => setIsDraggingGrid(false)}
    >
      {xpBurst && (
        <div
          key={xpBurst.key}
          aria-hidden="true"
          className="game-float-xp pointer-events-none absolute top-14 left-1/2 z-30 -translate-x-1/2 rounded-full bg-[#FFE066] border-2 border-[#C48E15] px-3.5 py-1 text-sm font-black text-[#4E3100] shadow-md"
        >
          {xpBurst.label}
        </div>
      )}

      <div className="cge-topbar">
        <div className="cge-topbar-row">
          <div className="flex items-center gap-2">
            <Link
              href="/oyunlar"
              className="game-touch-target inline-flex items-center gap-1.5 rounded-xl bg-[#FFFDF7] border-2 border-[#D4BF99] px-3 text-sm font-extrabold text-[#47301C] hover:bg-[#F5EBD6] shadow-[0_2px_0_rgba(148,118,74,0.16)]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden xs:inline">Oyunlar</span>
            </Link>
            <span className="cge-pill-level">Seviye {level}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {combo >= 2 && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-[#FFE5D6] border-2 border-[#D76F3E] px-2.5 py-1 text-xs font-black text-[#9A3A18]">
                <Flame className="h-3.5 w-3.5 fill-current text-[#E85D2F]" />
                {combo}x
              </span>
            )}
            {hintWord && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  playTapSfx();
                  setShowHint((prev) => !prev);
                }}
                className={`game-touch-target inline-flex cursor-pointer items-center gap-1 rounded-xl border-2 px-2.5 py-1 text-xs font-extrabold transition ${
                  showHint
                    ? "border-[#D4982F] bg-[#FFE8A8] text-[#5C3A00]"
                    : "border-[#E1C98D] bg-[#FFF8E4] text-[#6B4A10] hover:bg-[#FFEFCA]"
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {showHint ? "Gizle" : "İpucu"}
              </button>
            )}
            {isReviewWord && mode !== "matching" && (
              <span className="rounded-xl border border-[#E5B85B] bg-[#FFF4D6] px-2.5 py-1 text-[11px] font-extrabold text-[#754B00]">
                Tekrar
              </span>
            )}
            <span className="rounded-xl border-2 border-[#D8C7A8] bg-[#FFFDF7] px-2.5 py-1 text-xs font-extrabold text-[#47301C]">
              {mode === "matching"
                ? `${Math.min(matchedIds.length + 1, words.length)}/${words.length}`
                : `${index + 1}/${words.length}`}
            </span>
          </div>
        </div>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-[#E3D5BC]"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#FF823F] via-[#F4B942] to-[#74B43A] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <div className="cge-theme-bar" role="group" aria-label="Oyun teması seçimi">
          <span className="inline-flex items-center gap-1.5">
            <Palette className="h-3.5 w-3.5" />
            Tema:
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: "klasik", label: "Mavi / Turuncu", q: "#3B82F6", a: "#F97316" },
                { id: "doga", label: "Yeşil / Altın", q: "#10B981", a: "#D97706" },
                { id: "lavanta", label: "Lila / Gül", q: "#8B5CF6", a: "#F43F5E" },
                { id: "gece", label: "Gece Modu", q: "#38BDF8", a: "#FBBF24" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={gameTheme === t.id}
                onClick={() => setGameTheme(t.id)}
                className={`cge-theme-btn ${gameTheme === t.id ? "is-active" : ""}`}
              >
                <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full border border-black/20"
                    style={{ backgroundColor: t.q }}
                  />
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full border border-black/20"
                    style={{ backgroundColor: t.a }}
                  />
                </span>
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="cge-body">

      {/* İpucu Kutusu */}
      {showHint && hintWord && (
        <div className="rounded-2xl border-2 border-amber-200 bg-amber-50/90 p-4 text-left shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-black text-amber-950">
              <Lightbulb className="h-4 w-4 text-amber-600" />
              <span>İpucu:</span>
              <span className="rounded-lg bg-white px-2.5 py-0.5 text-emerald-800">
                Türkçesi: {hintWord.turkishMeaning}
              </span>
              <span className="rounded-lg bg-white px-2.5 py-0.5 text-[#202020]">
                Okunuşu: {hintWord.turkishPronunciation}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => speak(hintWord.word, 0.9)}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-extrabold text-[#202020] shadow-sm hover:bg-[#FFFDF7]"
              >
                <Volume2 className="h-3.5 w-3.5" />
                Kelimeyi Dinle
              </button>
              {mode === "letter_order" && (
                <button
                  type="button"
                  onClick={handleRevealNextLetter}
                  className="cursor-pointer rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-extrabold text-white hover:bg-amber-600"
                >
                  +1 Harf Aç
                </button>
              )}
            </div>
          </div>
          <p className="mt-1.5 text-xs font-semibold text-amber-900">
            {hintWord.grammarNote}
          </p>
          <div className="mt-3">
            <AddToNotebookButton
              word={hintWord.word}
              meaning={hintWord.turkishMeaning}
              unit={hintWord.theme}
              example={fullSentence(hintWord)}
              compact
            />
          </div>
        </div>
      )}

      {currentWord && mode === "listen_find" && (
        <section
          key={shakeKey}
          className={`cge-card space-y-4 text-center ${
            feedback === "wrong"
              ? "game-shake"
              : feedback === "correct"
                ? "game-pop-glow"
                : ""
          }`}
        >
          <div className="space-y-2.5">
            <span className="cge-pill-theme">{currentWord.theme}</span>
            <p className="text-xs sm:text-sm font-bold text-[#6E5940]">
              Cümleyi dinle, duyduğun kelimeyi seç.
            </p>
            <SentenceWithBlank sentence={currentWord.contextSentence} />
          </div>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                speak(fullSentence(currentWord), 1);
              }}
              className="cge-action-primary inline-flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm"
            >
              <Volume2 className="h-5 w-5" />
              Normal Dinle
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                speak(fullSentence(currentWord), 0.75);
              }}
              className="cge-action-cream inline-flex cursor-pointer items-center gap-2 px-4 py-2.5 text-sm"
            >
              <Volume2 className="h-5 w-5" />
              Yavaş Dinle
            </button>
          </div>
          <WordChoices
            options={choiceOptions[currentWord.id] ?? [currentWord.word]}
            disabled={feedback === "correct"}
            showIcons
            showImages
            onSpeak={(option) => speak(option, 0.95)}
            onChoose={(choice) =>
              choice.trim().toLowerCase() === currentWord.word.trim().toLowerCase()
                ? markCorrect(currentWord)
                : markIncorrect(currentWord)
            }
          />
        </section>
      )}

      {currentWord && (mode === "quick_fill" || mode === "quiz_marathon") && (
        <section
          key={shakeKey}
          className={`cge-card space-y-4 text-center ${
            feedback === "wrong"
              ? "game-shake"
              : feedback === "correct"
                ? "game-pop-glow"
                : ""
          }`}
        >
          <div className="space-y-2.5">
            <span className="cge-pill-theme">{currentWord.theme}</span>
            <p className="text-xs sm:text-sm font-bold text-[#6E5940]">
              {mode === "quiz_marathon"
                ? "Cümleyi oku ve boşluğa gelen doğru kelimeyi seç."
                : "Cümleyi tamamlayan doğru kelimeyi seç."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <SentenceWithBlank sentence={currentWord.contextSentence} />
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  speak(currentWord.contextSentence.replace(/_{3,}/g, "blank"), 0.95);
                }}
                title="Cümleyi dinle"
                className="game-touch-target inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#FFF3D8] border-2 border-[#DEC083] px-3 py-1.5 text-xs font-extrabold text-[#5B3D00] hover:bg-[#FFE9B8]"
              >
                <Volume2 className="h-4 w-4" />
                Dinle
              </button>
            </div>
          </div>
          <WordChoices
            options={choiceOptions[currentWord.id] ?? [currentWord.word]}
            disabled={feedback === "correct"}
            showImages
            onSpeak={(option) => speak(option, 0.95)}
            onChoose={(choice) =>
              choice.trim().toLowerCase() === currentWord.word.trim().toLowerCase()
                ? markCorrect(currentWord)
                : markIncorrect(currentWord)
            }
          />
        </section>
      )}

      {currentWord && mode === "word_hunt" && wordHuntGrid && (
        <section
          key={shakeKey}
          className={`cge-card space-y-3 text-center ${
            feedback === "wrong"
              ? "game-shake"
              : feedback === "correct"
                ? "game-pop-glow"
                : ""
          }`}
        >
          <div className="space-y-1.5">
            <span className="cge-pill-theme">{currentWord.theme}</span>
            <p className="text-xs sm:text-sm font-bold text-[#6E5940]">
              Kelimeyi harf tablosunda sürükleyerek veya dokunarak bul.
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <WordImageThumb
                english={currentWord.word}
                turkish={currentWord.turkishMeaning}
                exampleSentence={fullSentence(currentWord)}
                size="md"
                className="border-[#D8C7A8] shadow-sm shrink-0"
              />
              <div className="text-left min-w-0">
                <p className="game-text-safe text-base sm:text-lg font-extrabold text-[#322214]">
                  {currentWord.englishDefinition}
                </p>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    speak(currentWord.word, 0.9);
                  }}
                  className="mt-1 inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#E9F4D4] border border-[#9DC065] px-2.5 py-1 text-xs font-extrabold text-[#2F5511]"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Dinle
                </button>
              </div>
            </div>
          </div>

          <div className="mx-auto inline-flex min-h-9 items-center justify-center rounded-xl border-2 border-[#A7CB67] bg-[#EEF8D6] px-4 py-1 font-mono text-sm sm:text-base font-black tracking-widest text-[#2D520E]">
            {selectedCells.length > 0
              ? selectedCells
                  .map((key) => {
                    const [row, column] = key.split("-").map(Number);
                    return (
                      wordHuntGrid.cells[row * wordHuntGrid.cols + column]
                        ?.letter ?? ""
                    );
                  })
                  .join(" ")
              : `${currentWord.word.replace(/[^A-Z]/gi, "").length} harfli kelime`}
          </div>

          <div className="w-full overflow-x-auto pb-1">
            <div
              role="group"
              aria-label="Kelime harf tablosu"
              className="mx-auto grid w-full min-w-[270px] max-w-[520px] select-none touch-none gap-1"
              style={{
                gridTemplateColumns: `repeat(${wordHuntGrid.cols}, minmax(0, 1fr))`,
              }}
              onPointerMove={(event) => {
                if (!isDraggingGrid) return;
                const target = document.elementFromPoint(
                  event.clientX,
                  event.clientY
                ) as HTMLElement | null;
                const cid = target?.getAttribute("data-cell-id");
                if (cid) handleCellPick(cid);
              }}
            >
              {wordHuntGrid.cells.map((cell) => {
                const cellId = `${cell.row}-${cell.column}`;
                const selected = selectedCells.includes(cellId);
                const isHintFirst =
                  showHint && cellId === wordHuntGrid.firstCellId && !selected;
                return (
                  <button
                    type="button"
                    key={cellId}
                    data-cell-id={cellId}
                    disabled={feedback === "correct"}
                    aria-label={`Satır ${cell.row + 1}, sütun ${cell.column + 1}, ${cell.letter} harfi`}
                    aria-pressed={selected}
                    onPointerDown={(event) => {
                      event.preventDefault();
                      setIsDraggingGrid(true);
                      handleCellPick(cellId);
                    }}
                    onPointerEnter={() => {
                      if (isDraggingGrid) {
                        handleCellPick(cellId);
                      }
                    }}
                    className={`cge-hunt-cell text-xs sm:text-base cursor-pointer ${
                      selected
                        ? "is-selected"
                        : isHintFirst
                          ? "is-hint"
                          : ""
                    }`}
                  >
                    {cell.letter}
                  </button>
                );
              })}
            </div>
          </div>
          {selectedCells.length > 0 && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                setSelectedCells([]);
              }}
              className="cge-action-cream px-4 py-1.5 text-xs"
            >
              Seçimi Temizle
            </button>
          )}
        </section>
      )}

      {mode === "matching" && (
        <section
          key={shakeKey}
          className={`cge-card space-y-4 ${
            feedback === "wrong"
              ? "game-shake"
              : feedback === "correct"
                ? "game-pop-glow"
                : ""
          }`}
        >
          <div className="space-y-1.5 text-center">
            <span className="cge-pill-theme">5. Sınıf Kelime Eşleştirme</span>
            <h2 className="text-base sm:text-lg font-extrabold text-[#322214]">
              Açıklamayı doğru İngilizce kelimeyle eşleştir
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <div className="space-y-2">
              <div className="cge-match-label-q">Soru / Açıklama</div>
              {words.map((word) => {
                const done = matchedIds.includes(word.id);
                const active = matchLeft === word.id;
                return (
                  <button
                    type="button"
                    key={word.id}
                    disabled={done || feedback === "correct"}
                    onPointerDown={(e) => {
                      if (done || feedback === "correct") return;
                      e.preventDefault();
                      playTapSfx();
                      setMatchLeft(word.id);
                      setFeedback(null);
                      setFeedbackWordId(null);
                    }}
                    className={`game-btn-3d game-text-safe min-h-[64px] w-full cursor-pointer rounded-2xl border-2 p-2.5 text-left font-bold ${
                      done
                        ? "border-[#84B643] bg-[#EAF6D2] text-[#2B520E]"
                        : active
                          ? "border-[#C85316] bg-[#FF823F] text-white shadow-[0_3px_0_#A3400D]"
                          : "cge-match-q hover:brightness-95"
                    }`}
                  >
                    {word.englishDefinition}
                  </button>
                );
              })}
            </div>
            <div className="space-y-2">
              <div className="cge-match-label-a">Cevap / Kelime</div>
              {matchingRightIds.map((id) => {
                const word = words.find((item) => item.id === id);
                if (!word) return null;
                const done = matchedIds.includes(word.id);
                return (
                  <div key={word.id} className="flex items-stretch gap-1.5">
                    <button
                      type="button"
                      disabled={done || !matchLeft || feedback === "correct"}
                      onPointerDown={(e) => {
                        if (done || !matchLeft || feedback === "correct") return;
                        e.preventDefault();
                        selectMatchingWord(word.id);
                      }}
                      className={`game-btn-3d game-text-safe flex min-h-[64px] flex-1 min-w-0 cursor-pointer flex-col sm:flex-row items-center justify-center gap-1.5 rounded-2xl border-2 p-2 text-center font-extrabold disabled:cursor-not-allowed disabled:opacity-75 ${
                        done
                          ? "border-[#84B643] bg-[#EAF6D2] text-[#2B520E]"
                          : "cge-match-a hover:brightness-95"
                      }`}
                    >
                      <WordImageThumb
                        english={word.word}
                        turkish={word.turkishMeaning}
                        exampleSentence={fullSentence(word)}
                        size="xs"
                      />
                      <span className="game-text-safe">{word.word}</span>
                    </button>
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        speak(word.word, 0.95);
                      }}
                      title={`${word.word} kelimesini dinle`}
                      aria-label={`${word.word} kelimesini dinle`}
                      className="game-touch-target flex w-12 shrink-0 cursor-pointer items-center justify-center rounded-2xl border-2 border-[#D4BF99] bg-[#FFFDF7] text-[#47301C] shadow-[0_3px_0_#C2A97D]"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {currentWord && mode === "letter_order" && (
        <section
          key={shakeKey}
          className={`cge-card space-y-4 text-center ${
            feedback === "wrong"
              ? "game-shake"
              : feedback === "correct"
                ? "game-pop-glow"
                : ""
          }`}
        >
          <div className="space-y-2">
            <span className="cge-pill-theme">{currentWord.theme}</span>
            <p className="text-xs sm:text-sm font-bold text-[#6E5940]">
              Harflere sırayla dokunarak doğru kelimeyi oluştur.
            </p>
            <div className="flex items-center justify-center gap-3 pt-1">
              <WordImageThumb
                english={currentWord.word}
                turkish={currentWord.turkishMeaning}
                exampleSentence={fullSentence(currentWord)}
                size="md"
                className="border-[#D8C7A8] shadow-sm shrink-0"
              />
              <div className="text-left min-w-0">
                <p className="game-text-safe text-base font-extrabold text-[#322214]">
                  {currentWord.englishDefinition}
                </p>
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    speak(currentWord.word, 0.9);
                  }}
                  className="mt-1 inline-flex cursor-pointer items-center gap-1 rounded-xl bg-[#FFF3D8] border border-[#DEC083] px-2.5 py-1 text-xs font-extrabold text-[#5B3D00]"
                >
                  <Volume2 className="h-3.5 w-3.5" />
                  Dinle
                </button>
              </div>
            </div>
          </div>
          <div className="flex min-h-14 flex-wrap items-center justify-center gap-x-2 gap-y-1.5 rounded-2xl border-2 border-[#D8C094] bg-[#FFF8E6] px-3 py-2.5 font-mono text-xl font-black tracking-wider text-[#3C240C] break-words sm:text-2xl">
            {selectedSpelling
              ? selectedSpelling.split(" ").map((wordChunk, wIdx) => (
                  <span
                    key={wIdx}
                    className="inline-block whitespace-nowrap rounded-lg bg-white/90 px-2 py-0.5 shadow-sm"
                  >
                    {wordChunk}
                  </span>
                ))
              : "..."}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            {letterTiles.map((tile, tileIndex) => {
              const used = selectedLetters.includes(tileIndex);
              return (
                <button
                  type="button"
                  key={tile.index}
                  disabled={used || feedback === "correct"}
                  onPointerDown={(e) => {
                    if (used || feedback === "correct") return;
                    e.preventDefault();
                    playTapSfx();
                    speak(tile.letter, 1);
                    const next = [...selectedLetters, tileIndex];
                    setSelectedLetters(next);
                    if (next.length === letterTiles.length) {
                      const formed = next
                        .map(
                          (selectedIndex) => letterTiles[selectedIndex]?.letter
                        )
                        .join("");
                      if (
                        formed.trim().toLowerCase() ===
                        currentWord.word.replace(/\s+/g, "").trim().toLowerCase()
                      ) {
                        markCorrect(currentWord, true);
                      } else {
                        markIncorrect(currentWord);
                        setSelectedLetters([]);
                      }
                    }
                  }}
                  className="cge-letter-tile h-12 w-12 cursor-pointer text-lg"
                >
                  {tile.letter.toUpperCase()}
                </button>
              );
            })}
          </div>
          {selectedLetters.length > 0 && feedback !== "correct" && (
            <div className="flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  playTapSfx();
                  setSelectedLetters((prev) => prev.slice(0, -1));
                }}
                className="cge-action-cream inline-flex items-center gap-1.5 px-4 py-2 text-xs"
              >
                <Undo2 className="h-4 w-4" />
                Geri Al
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  playTapSfx();
                  setSelectedLetters([]);
                }}
                className="cge-action-cream px-4 py-2 text-xs"
              >
                Temizle
              </button>
            </div>
          )}
        </section>
      )}

      {feedback && feedbackWord && (
        <div
          key={`feedback-${shakeKey}`}
          role="status"
          className={`rounded-2xl p-4 text-sm font-extrabold ${
            feedback === "wrong"
              ? "game-shake border border-amber-200 bg-amber-50 text-amber-950"
              : "game-pop-glow flex flex-col items-center justify-center gap-1.5 bg-emerald-100 text-emerald-900"
          }`}
        >
          {feedback === "wrong" ? (
            <div className="flex flex-col items-center gap-3 text-center sm:flex-row sm:justify-center sm:text-left">
              <WordImageThumb
                english={feedbackWord.word}
                turkish={feedbackWord.turkishMeaning}
                exampleSentence={fullSentence(feedbackWord)}
                size="md"
                className="border-amber-200 bg-white"
              />
              <div className="space-y-1.5">
                <p>Neredeyse oluyordu! İpucuna bakalım:</p>
                <p className="font-semibold">{feedbackWord.grammarNote}</p>
                <p className="text-xs font-bold">
                  Bir kez daha deneyebilirsin.
                </p>
                <div className="pt-1">
                  <AddToNotebookButton
                    word={feedbackWord.word}
                    meaning={feedbackWord.turkishMeaning}
                    unit={feedbackWord.theme}
                    example={fullSentence(feedbackWord)}
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <WordImageThumb
                english={feedbackWord.word}
                turkish={feedbackWord.turkishMeaning}
                exampleSentence={fullSentence(feedbackWord)}
                size="md"
                className="border-emerald-200 bg-white"
              />
              <div className="flex flex-col items-center gap-1 sm:items-start">
                <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
                  <CheckCircle2 className="h-5 w-5" />
                  <span>
                    Harika! <strong>{feedbackWord.word}</strong> (
                    {feedbackWord.turkishMeaning})
                  </span>
                  <button
                    type="button"
                    onClick={() => speak(feedbackWord.word, 0.95)}
                    className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-xs font-extrabold text-emerald-800 shadow-sm hover:bg-emerald-50"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    Dinle
                  </button>
                </div>
                <span className="text-xs font-bold text-emerald-800">
                  Okunuş: {feedbackWord.turkishPronunciation} ({feedbackWord.phonetic})
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {speechUnavailable && (
        <p
          role="status"
          className="text-center text-xs font-semibold text-[#7A6144]"
        >
          Bu tarayıcıda sesli okuma desteklenmiyor. Oyuna devam edebilirsin.
        </p>
      )}
      </div>
    </div>
  );
}

function WordChoices({
  options,
  disabled,
  showIcons = false,
  showImages = false,
  onSpeak,
  onChoose,
}: {
  options: string[];
  disabled: boolean;
  showIcons?: boolean;
  showImages?: boolean;
  onSpeak: (choice: string) => void;
  onChoose: (choice: string) => void;
}) {
  return (
    <div className="grid gap-2.5 sm:grid-cols-2">
      {options.map((option, index) => {
        const Icon = showIcons ? getWordIcon(option, curriculumData) : null;
        const matched = showImages
          ? curriculumData.find(
              (item) => item.word.trim().toLowerCase() === option.trim().toLowerCase()
            )
          : undefined;
        return (
          <div key={`${option}-${index}`} className="flex items-stretch gap-2">
            <button
              type="button"
              disabled={disabled}
              onPointerDown={(e) => {
                if (disabled) return;
                e.preventDefault();
                onChoose(option);
              }}
              className="cge-choice-btn game-text-safe flex flex-1 min-w-0 cursor-pointer items-center justify-center gap-2.5 p-2.5 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {showImages ? (
                <WordImageThumb
                  english={option}
                  turkish={matched?.turkishMeaning ?? null}
                  exampleSentence={matched ? fullSentence(matched) : null}
                  size="sm"
                  fallback={
                    Icon ? <Icon className="h-5 w-5 text-[#47301C]" /> : null
                  }
                />
              ) : (
                Icon && <Icon className="h-5 w-5 text-[#47301C]" />
              )}
              <span className="game-text-safe">{option}</span>
            </button>
            <button
              type="button"
              onPointerDown={(e) => {
                e.preventDefault();
                onSpeak(option);
              }}
              title={`${option} kelimesini dinle`}
              aria-label={`${option} kelimesini dinle`}
              className="game-touch-target flex w-12 shrink-0 cursor-pointer items-center justify-center rounded-2xl border-2 border-[#D4BF99] bg-[#FFFDF7] text-[#47301C] shadow-[0_3px_0_#C2A97D] hover:bg-[#FFF4DC]"
            >
              <Volume2 className="h-5 w-5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
