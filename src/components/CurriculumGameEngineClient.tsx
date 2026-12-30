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
import { useGameTheme } from "@/lib/games/game-themes";
import GameThemePicker from "@/components/games/GameThemePicker";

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
    <p
      className="text-xl font-black leading-relaxed sm:text-2xl"
      style={{ color: "var(--gt-text)" }}
    >
      {parts.map((part, idx) =>
        /^_{3,}$/.test(part) ? (
          <span
            key={idx}
            className="mx-1 inline-block min-w-24 rounded-xl border-2 border-dashed border-[#DDD7C8] bg-[#FFFDF7] px-3 py-0.5 text-center text-[#202020]"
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
  const { themeId, setTheme } = useGameTheme();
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
  const startedAt = useRef(0);
  const questionStartedAt = useRef(0);
  const weakAtStart = useRef(new Set<string>());
  const hasSubmitted = useRef(false);
  const initializedMode = useRef<string | null>(null);

  const startGame = useCallback(() => {
    const questionCount = mode === "matching" ? 4 : 8;
    // 10-year-old friendly pool: keep word_hunt and letter_order to <= 10-letter words
    const eligiblePool =
      mode === "word_hunt" || mode === "letter_order"
        ? curriculumData.filter(
            (item) => item.word.replace(/[^A-Z]/gi, "").length <= 10
          )
        : curriculumData;

    const selected = selectQuestions(eligiblePool, questionCount);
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
  }, [mode, selectQuestions, weakWords]);

  useEffect(() => {
    if (!ready || initializedMode.current === mode) return;
    initializedMode.current = mode;
    const timer = window.setTimeout(startGame, 0);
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
      <div
        data-game-theme={themeId}
        className="gt-stage p-10 text-center font-bold gt-muted-text"
      >
        Müfredat soruları hazırlanıyor...
      </div>
    );
  }

  if (words.length === 0) {
    return (
      <div
        data-game-theme={themeId}
        className="gt-stage space-y-4 p-10 text-center"
      >
        <p className="text-lg font-black" style={{ color: "var(--gt-text)" }}>
          Bu oyun için henüz soru bulunmuyor.
        </p>
        <Link
          href="/oyunlar"
          className="inline-flex items-center gap-2 rounded-2xl bg-[#202020] px-5 py-2.5 text-sm font-bold text-[#F6F3EA] hover:bg-[#333333] transition"
        >
          <ArrowLeft className="h-4 w-4" />
          Oyunlara Dön
        </Link>
      </div>
    );
  }

  if (finished) {
    const correctCount = answers.filter((answer) => answer.isCorrect).length;
    return (
      <div
        data-game-theme={themeId}
        className="gt-stage mx-auto max-w-lg w-full max-h-[90dvh] flex flex-col overflow-hidden text-center !p-0"
      >
        <div className="flex-1 overflow-y-auto p-6 sm:p-8 space-y-4">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-amber-100 text-amber-600">
            <Trophy className="h-9 w-9" />
          </div>
          <h2 className="text-2xl font-black" style={{ color: "var(--gt-text)" }}>
            Harika İş!
          </h2>
          <p className="text-sm font-bold gt-muted-text">
            {correctCount} kelimeyi başarıyla tamamladın.
          </p>
          {result && (
            <div className="rounded-2xl bg-[#FFFDF7] border border-[#DDD7C8] p-4 font-extrabold text-[#202020]">
              +{result.score} Puan ve +{result.starsEarned} Yıldız kazandın!
            </div>
          )}
          {submitError && (
            <p
              role="alert"
              className="rounded-2xl bg-amber-50 p-3 text-sm font-bold text-amber-900"
            >
              {submitError}
            </p>
          )}
        </div>
        <div className="sticky bottom-0 shrink-0 border-t border-[#DDD7C8] bg-[#FAF7F0] p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={startGame}
            className="min-h-[48px] inline-flex cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#202020] px-5 py-3 text-sm font-extrabold text-[#F6F3EA] hover:bg-[#333333] transition touch-manipulation"
          >
            <RotateCcw className="h-4 w-4" />
            Tekrar Oyna
          </button>
          <Link
            href="/oyunlar"
            className="min-h-[48px] inline-flex items-center justify-center rounded-2xl bg-white border border-[#DDD7C8] px-5 py-3 text-sm font-extrabold text-slate-800 hover:bg-slate-100 touch-manipulation"
          >
            Oyunlara Dön
          </Link>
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
      data-game-theme={themeId}
      className="gt-stage game-touch-stage relative mx-auto w-full max-w-[min(48rem,100vw)] overflow-x-clip space-y-4 pb-10 sm:pb-6"
      onPointerUp={() => setIsDraggingGrid(false)}
      onPointerCancel={() => setIsDraggingGrid(false)}
    >
      {xpBurst && (
        <div
          key={xpBurst.key}
          aria-hidden="true"
          className="game-float-xp pointer-events-none absolute top-14 left-1/2 z-30 -translate-x-1/2 rounded-full bg-[#C5EF54] px-3.5 py-1 text-sm font-black text-[#202020] shadow-md"
        >
          {xpBurst.label}
        </div>
      )}

      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            href="/oyunlar"
            style={{ color: "var(--gt-text)" }}
            className="inline-flex min-h-[44px] items-center gap-1.5 px-2 text-sm font-extrabold hover:opacity-80 touch-manipulation"
          >
            <ArrowLeft className="h-4 w-4" />
            Çıkış
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <GameThemePicker themeId={themeId} onSelect={setTheme} compact />
            {combo >= 2 && (
              <span className="inline-flex items-center gap-1 rounded-xl bg-[#FF7139] px-3 py-1.5 text-xs font-black text-[#18181b]">
                <Flame className="h-3.5 w-3.5 fill-current" />
                {combo}x Seri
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
                className={`inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition touch-manipulation ${
                  showHint
                    ? "border-amber-400 bg-amber-100 text-amber-900"
                    : "border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100"
                }`}
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {showHint ? "İpucunu Gizle" : "İpucu Al"}
              </button>
            )}
            {isReviewWord && mode !== "matching" && (
              <span className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-extrabold text-amber-800">
                Tekrar Kelimesi
              </span>
            )}
            <span className="gt-card rounded-xl px-3.5 py-1.5 text-xs font-extrabold">
              {mode === "matching"
                ? `${Math.min(matchedIds.length + 1, words.length)} / ${words.length} eşleştirme`
                : `Soru ${index + 1} / ${words.length}`}
            </span>
          </div>
        </div>
        <div
          className="gt-progress-track h-1.5 w-full overflow-hidden rounded-full"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#FF7139] to-[#C5EF54] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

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
          className={`gt-card space-y-5 rounded-3xl p-6 text-center sm:p-8 ${
            feedback === "wrong"
              ? "game-shake"
              : feedback === "correct"
                ? "game-pop-glow"
                : ""
          }`}
        >
          <div className="space-y-3">
            <span className="inline-flex rounded-full bg-[#FFFDF7] px-3 py-1 text-xs font-black text-[#202020]">
              {currentWord.theme}
            </span>
            <p className="gt-muted-text text-sm font-bold">
              Cümleyi dinle, duyduğun kelimeyi ve görseli seç. İstediğin kelimenin
              yanındaki ses butonuna basarak tek tek de dinleyebilirsin!
            </p>
            <SentenceWithBlank sentence={currentWord.contextSentence} />
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => speak(fullSentence(currentWord), 1)}
              className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl bg-[#202020] px-5 py-3 font-extrabold text-[#F6F3EA] hover:bg-[#333] touch-manipulation"
            >
              <Volume2 className="h-5 w-5" />
              Normal Hız (1.0x)
            </button>
            <button
              type="button"
              onClick={() => speak(fullSentence(currentWord), 0.75)}
              className="inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border-2 border-[#DDD7C8] bg-[#FFFDF7] px-5 py-3 font-extrabold text-[#202020] hover:bg-[#F2EDE2] touch-manipulation"
            >
              <Volume2 className="h-5 w-5" />
              Yavaş Dinle (0.75x)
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
          className={`gt-card space-y-5 rounded-3xl p-6 text-center sm:p-8 ${
            feedback === "wrong"
              ? "game-shake"
              : feedback === "correct"
                ? "game-pop-glow"
                : ""
          }`}
        >
          <div className="space-y-3">
            <span className="inline-flex rounded-full bg-amber-50 px-3 py-1 text-xs font-black text-amber-800">
              {currentWord.theme}
            </span>
            <p className="gt-muted-text text-sm font-bold">
              {mode === "quiz_marathon"
                ? "Karma quiz: Cümleyi oku ve doğru kelimeyi seç."
                : "Cümleyi oku ve anlamına uygun kelimeyi seç."}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <SentenceWithBlank sentence={currentWord.contextSentence} />
              <button
                type="button"
                onClick={() => speak(currentWord.contextSentence.replace(/_{3,}/g, "blank"), 0.95)}
                title="Cümleyi dinle"
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-extrabold text-slate-700 hover:bg-[#FFFDF7] hover:text-[#202020]"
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
          className={`gt-card space-y-5 rounded-3xl p-5 text-center sm:p-7 ${
            feedback === "wrong"
              ? "game-shake"
              : feedback === "correct"
                ? "game-pop-glow"
                : ""
          }`}
        >
          <div className="space-y-2">
            <span className="inline-flex rounded-full bg-emerald-50 px-3 py-1 text-xs font-black text-emerald-800">
              {currentWord.theme}
            </span>
            <p className="gt-muted-text text-sm font-bold">
              İpucunu oku, kelimeyi harf tablosunda sürükleyerek veya harflere
              dokunarak bul.
            </p>
            <div className="flex justify-center pt-1">
              <WordImageThumb
                english={currentWord.word}
                turkish={currentWord.turkishMeaning}
                exampleSentence={fullSentence(currentWord)}
                size="lg"
                className="border-[#DDD7C8] shadow-sm"
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <p
                className="text-lg font-black sm:text-xl"
                style={{ color: "var(--gt-text)" }}
              >
                {currentWord.englishDefinition}
              </p>
              <button
                type="button"
                onClick={() => speak(currentWord.word, 0.9)}
                title="Aranan kelimeyi dinle"
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-extrabold text-emerald-800 hover:bg-emerald-100"
              >
                <Volume2 className="h-4 w-4" />
                Kelimeyi Dinle
              </button>
            </div>
          </div>

          <div className="mx-auto inline-flex min-h-10 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-1.5 font-mono text-base font-black tracking-widest text-emerald-800">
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
            className="mx-auto grid w-full min-w-[290px] max-w-[540px] select-none touch-none gap-1 sm:gap-1.5"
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
                  className={`aspect-square min-w-0 cursor-pointer rounded-md sm:rounded-lg text-xs font-black transition-colors sm:text-base touch-none ${
                    selected
                      ? "bg-emerald-500 text-white shadow-sm"
                      : isHintFirst
                        ? "border-2 border-amber-400 bg-amber-100 text-amber-900"
                        : "bg-slate-100 text-slate-800 hover:bg-emerald-100"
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
              onClick={() => setSelectedCells([])}
              className="rounded-xl px-4 py-2 text-sm font-extrabold text-slate-500 hover:bg-slate-100"
            >
              Seçimi Temizle
            </button>
          )}
        </section>
      )}

      {mode === "matching" && (
        <section
          key={shakeKey}
          className={`gt-card space-y-5 rounded-3xl p-5 sm:p-7 ${
            feedback === "wrong"
              ? "game-shake"
              : feedback === "correct"
                ? "game-pop-glow"
                : ""
          }`}
        >
          <div className="space-y-2 text-center">
            <span className="inline-flex rounded-full bg-[#FFFDF7] px-3 py-1 text-xs font-black text-[#202020]">
              MEB 5. Sınıf Temaları
            </span>
            <h2 className="text-lg font-black" style={{ color: "var(--gt-text)" }}>
              İngilizce açıklamayı doğru İngilizce kelimeyle eşleştir.
            </h2>
            <p className="gt-muted-text text-sm font-semibold">
              Önce soldan bir <strong style={{ color: "var(--gt-q-badge-bg)" }}>Soru (S)</strong>, sonra sağdan ona uyan{" "}
              <strong style={{ color: "var(--gt-a-badge-bg)" }}>Cevap (C)</strong> kartına dokun.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            <div className="space-y-2.5">
              <div className="gt-col-head gt-col-head--q">
                <span className="gt-col-chip gt-col-chip--q">S</span>
                <span>Soru · Açıklama</span>
              </div>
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
                    className={`game-text-safe min-h-[64px] w-full cursor-pointer rounded-2xl border-2 p-2.5 sm:p-3 text-left font-bold transition-all touch-manipulation select-none ${
                      done
                        ? "border-emerald-500 bg-emerald-50 text-emerald-900 opacity-80"
                        : active
                          ? "gt-match-q is-selected"
                          : "gt-match-q"
                    }`}
                  >
                    {word.englishDefinition}
                  </button>
                );
              })}
            </div>
            <div className="space-y-2.5">
              <div className="gt-col-head gt-col-head--a">
                <span className="gt-col-chip gt-col-chip--a">C</span>
                <span>Cevap · Kelime</span>
              </div>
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
                      className={`game-text-safe flex min-h-[64px] flex-1 min-w-0 cursor-pointer flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2.5 rounded-2xl border-2 p-2 text-center font-black transition-all touch-manipulation select-none ${
                        done
                          ? "border-emerald-500 bg-emerald-50 text-emerald-900 opacity-80"
                          : "gt-match-a disabled:cursor-not-allowed disabled:opacity-65"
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
                      className="gt-choice-btn flex min-h-[48px] w-12 shrink-0 cursor-pointer items-center justify-center rounded-2xl border-2 touch-manipulation"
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
          className={`gt-card space-y-5 rounded-3xl p-6 text-center sm:p-8 ${
            feedback === "wrong"
              ? "game-shake"
              : feedback === "correct"
                ? "game-pop-glow"
                : ""
          }`}
        >
          <div className="space-y-2">
            <span className="inline-flex rounded-full bg-pink-50 px-3 py-1 text-xs font-black text-pink-800">
              {currentWord.theme}
            </span>
            <p className="gt-muted-text text-sm font-bold">
              İpucuna göre harfleri sıraya koyarak kelimeyi oluştur.
            </p>
            <div className="flex justify-center pt-1">
              <WordImageThumb
                english={currentWord.word}
                turkish={currentWord.turkishMeaning}
                exampleSentence={fullSentence(currentWord)}
                size="lg"
                className="border-[#DDD7C8] shadow-sm"
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <p
                className="text-base font-bold"
                style={{ color: "var(--gt-text)" }}
              >
                {currentWord.englishDefinition}
              </p>
              <button
                type="button"
                onClick={() => speak(currentWord.word, 0.9)}
                title="Kelimeyi dinle"
                className="inline-flex cursor-pointer items-center gap-1 rounded-xl bg-pink-50 px-3 py-1.5 text-xs font-extrabold text-pink-800 hover:bg-pink-100"
              >
                <Volume2 className="h-4 w-4" />
                Dinle
              </button>
            </div>
          </div>
          <div className="flex min-h-16 flex-wrap items-center justify-center gap-x-2 gap-y-1.5 rounded-2xl border-2 border-[#DDD7C8] bg-[#FFFDF7] px-3 py-3 font-mono text-xl font-black tracking-wider text-[#202020] break-words sm:px-4 sm:text-2xl">
            {selectedSpelling
              ? selectedSpelling.split(" ").map((wordChunk, wIdx) => (
                  <span
                    key={wIdx}
                    className="inline-block whitespace-nowrap rounded-lg bg-white/80 px-2 py-0.5"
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
                  className={`min-h-[48px] min-w-[48px] h-12 w-12 cursor-pointer rounded-xl border-2 text-lg font-black shadow-sm transition touch-manipulation select-none ${
                    used
                      ? "border-slate-200 bg-slate-100 text-slate-300"
                      : "border-pink-300 bg-white text-slate-800 hover:bg-pink-50 active:scale-95"
                  }`}
                >
                  {tile.letter.toUpperCase()}
                </button>
              );
            })}
          </div>
          {selectedLetters.length > 0 && feedback !== "correct" && (
            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  playTapSfx();
                  setSelectedLetters((prev) => prev.slice(0, -1));
                }}
                className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl px-4 py-2 text-sm font-extrabold text-slate-600 hover:bg-slate-100 touch-manipulation"
              >
                <Undo2 className="h-4 w-4" />
                Son Harfi Geri Al
              </button>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  playTapSfx();
                  setSelectedLetters([]);
                }}
                className="min-h-[48px] rounded-xl px-4 py-2 text-sm font-extrabold text-slate-500 hover:bg-slate-100 touch-manipulation"
              >
                Harfleri Temizle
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
          className="text-center text-xs font-semibold text-slate-500"
        >
          Bu tarayıcıda sesli okuma desteklenmiyor. Oyuna devam edebilirsin.
        </p>
      )}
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
    <div className="grid gap-3 sm:grid-cols-2">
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
              className="gt-choice-btn game-text-safe flex min-h-[56px] flex-1 min-w-0 cursor-pointer items-center justify-center gap-2.5 rounded-2xl border-2 p-3 font-extrabold transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-70 touch-manipulation select-none"
            >
              {showImages ? (
                <WordImageThumb
                  english={option}
                  turkish={matched?.turkishMeaning ?? null}
                  exampleSentence={matched ? fullSentence(matched) : null}
                  size="sm"
                  fallback={
                    Icon ? <Icon className="h-5 w-5" /> : null
                  }
                />
              ) : (
                Icon && <Icon className="h-5 w-5" />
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
              className="gt-choice-btn flex min-h-[48px] min-w-[48px] w-13 shrink-0 cursor-pointer items-center justify-center rounded-2xl border-2 transition touch-manipulation"
            >
              <Volume2 className="h-5 w-5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
