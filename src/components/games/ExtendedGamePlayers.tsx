"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Clock,
  Heart,
  HelpCircle,
  RotateCcw,
  Trophy,
  Volume2,
  X,
} from "lucide-react";
import type { Word } from "@/games/types";
import {
  DEFAULT_GAME_OPTIONS,
  type ArcadeGameOptions,
  type CrosswordItem,
  type GroupingItem,
  type OrderingItem,
  type TrueFalseItem,
} from "@/lib/games/arcade-pack-shared";
import {
  buildCrosswordLayout,
  buildWordSearchGrid,
} from "@/lib/games/crossword-layout";
import {
  playCorrectSfx,
  playFinishSfx,
  playTapSfx,
  playWrongSfx,
} from "@/games/audio";
import type { StudioGameOutcome } from "@/components/games/StudioGamePlayers";
import "./ExtendedGamePlayers.css";

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let state = (seed * 9301 + 49297) % 233280;
  for (let i = arr.length - 1; i > 0; i--) {
    state = (state * 9301 + 49297) % 233280;
    const j = Math.floor((state / 233280) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function speakEnglish(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.92;
    window.speechSynthesis.speak(u);
  } catch {
    // Ignore speech synthesis errors
  }
}

function parseCell(key: string): [number, number] {
  const [r, c] = key.split(",").map(Number);
  return [r, c];
}

function getLineCells(a: string, b: string): string[] | null {
  const [r1, c1] = parseCell(a);
  const [r2, c2] = parseCell(b);
  const dr = r2 - r1;
  const dc = c2 - c1;
  const absR = Math.abs(dr);
  const absC = Math.abs(dc);
  if (dr === 0 && dc === 0) return [a];
  if (dr !== 0 && dc !== 0 && absR !== absC) return null;
  const steps = Math.max(absR, absC);
  const stepR = dr === 0 ? 0 : dr / absR;
  const stepC = dc === 0 ? 0 : dc / absC;
  const cells: string[] = [];
  for (let i = 0; i <= steps; i++) {
    cells.push(`${r1 + stepR * i},${c1 + stepC * i}`);
  }
  return cells;
}

function SafeImage({
  src,
  alt,
  className,
}: {
  src?: string | null;
  alt: string;
  className: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return null;
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => setFailed(true)}
    />
  );
}

function FinishPanel({
  title,
  score,
  correctCount,
  wrongCount,
  elapsedSec,
  onRestart,
}: {
  title: string;
  score: number;
  correctCount: number;
  wrongCount: number;
  elapsedSec: number;
  onRestart: () => void;
}) {
  return (
    <div className="egp-finish">
      <Trophy size={40} color="#F26E35" />
      <h2 className="egp-finish-title">{title}</h2>
      <div className="egp-finish-stats">
        <div className="egp-stat-box">
          <div className="egp-stat-num">{score}</div>
          <div className="egp-stat-label">Puan</div>
        </div>
        <div className="egp-stat-box">
          <div className="egp-stat-num">
            {correctCount}/{wrongCount}
          </div>
          <div className="egp-stat-label">Doğru / Yanlış</div>
        </div>
        <div className="egp-stat-box">
          <div className="egp-stat-num">{elapsedSec}sn</div>
          <div className="egp-stat-label">Süre</div>
        </div>
      </div>
      <button type="button" className="egp-btn egp-btn--orange" onClick={onRestart}>
        <RotateCcw size={16} /> Tekrar Oyna
      </button>
    </div>
  );
}

/* ==========================================================================
   1. KELİME AVI (Word Search)
   ========================================================================== */
export function StudioWordSearchGame({
  words,
  options,
  onComplete,
}: {
  words: Word[];
  options?: ArcadeGameOptions;
  onComplete?: (outcome: StudioGameOutcome) => void;
}) {
  const opts = options ?? DEFAULT_GAME_OPTIONS;
  const showImages = opts.useImages !== false;
  const [round, setRound] = useState(1);
  const [startCell, setStartCell] = useState<string | null>(null);
  const [foundWords, setFoundWords] = useState<string[]>([]);
  const [hintCell, setHintCell] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; kind: "good" | "bad" | "neutral" } | null>(
    null
  );
  const [score, setScore] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const reportedRef = useRef(false);

  const built = useMemo(() => {
    const picked = words.slice(0, 10);
    return buildWordSearchGrid(
      picked.map((w) => w.en),
      round * 13 + picked.length
    );
  }, [words, round]);

  const wordByNorm = useMemo(() => {
    const map = new Map<string, Word>();
    for (const w of words) {
      map.set(w.en.trim().toLowerCase(), w);
    }
    return map;
  }, [words]);

  const foundCellSet = useMemo(() => {
    const s = new Set<string>();
    for (const t of built.targets) {
      if (foundWords.includes(t.word)) {
        for (const c of t.cells) s.add(c);
      }
    }
    return s;
  }, [built.targets, foundWords]);

  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (opts.timeLimitSec !== null && next >= opts.timeLimitSec) {
          setFinished(true);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [finished, opts.timeLimitSec]);

  useEffect(() => {
    if (finished && !reportedRef.current) {
      reportedRef.current = true;
      onComplete?.({
        correctCount: foundWords.length,
        wrongCount,
        score,
        durationSec: elapsedSec,
      });
    }
  }, [finished, foundWords.length, wrongCount, score, elapsedSec, onComplete]);

  const handleCellClick = (cellKey: string) => {
    if (finished) return;
    playTapSfx();
    if (!startCell) {
      setStartCell(cellKey);
      setFeedback({ text: "Şimdi kelimenin son harfine dokunun.", kind: "neutral" });
      return;
    }
    if (startCell === cellKey) {
      setStartCell(null);
      return;
    }
    const line = getLineCells(startCell, cellKey);
    if (!line) {
      setStartCell(cellKey);
      setFeedback({
        text: "Kelime yatay, dikey veya çapraz doğruda olmalı. Yeni başlangıç seçildi.",
        kind: "neutral",
      });
      return;
    }

    const forward = line.join("|");
    const reverse = [...line].reverse().join("|");
    const matched = built.targets.find((t) => {
      if (foundWords.includes(t.word)) return false;
      const targetStr = t.cells.join("|");
      return targetStr === forward || targetStr === reverse;
    });

    if (matched) {
      const nextFound = [...foundWords, matched.word];
      setFoundWords(nextFound);
      setScore((s) => s + 120);
      setStartCell(null);
      setHintCell(null);
      playCorrectSfx(nextFound.length);
      speakEnglish(matched.display);
      setFeedback({ text: `Harika! "${matched.display}" kelimesini buldun.`, kind: "good" });
      if (nextFound.length >= built.targets.length) {
        playFinishSfx();
        setFinished(true);
      }
    } else {
      setWrongCount((w) => w + 1);
      setStartCell(null);
      playWrongSfx();
      setFeedback({
        text: "Bu seçimde hedef kelime yok. İpuçlarını inceleyip tekrar dene.",
        kind: "bad",
      });
    }
  };

  const handleHint = () => {
    const remaining = built.targets.find((t) => !foundWords.includes(t.word));
    if (!remaining) return;
    setHintCell(remaining.cells[0] ?? null);
    setFeedback({
      text: `İpucu: "${wordByNorm.get(remaining.display.toLowerCase())?.tr ?? remaining.display}" kelimesinin ilk harfi işaretlendi.`,
      kind: "neutral",
    });
  };

  const handleRestart = () => {
    reportedRef.current = false;
    setRound((r) => r + 1);
    setStartCell(null);
    setFoundWords([]);
    setHintCell(null);
    setFeedback(null);
    setScore(0);
    setWrongCount(0);
    setElapsedSec(0);
    setFinished(false);
  };

  const timeLeft =
    opts.timeLimitSec === null ? null : Math.max(0, opts.timeLimitSec - elapsedSec);
  const progressPct =
    built.targets.length > 0
      ? Math.round((foundWords.length / built.targets.length) * 100)
      : 0;

  return (
    <div className="egp-card">
      <div className="egp-hud">
        <div className="egp-hud-group">
          <span className="egp-hud-score">{score} puan</span>
          <span>
            {foundWords.length}/{built.targets.length} kelime
          </span>
        </div>
        <span className={timeLeft !== null && timeLeft <= 15 ? "egp-hud-warn" : ""}>
          <Clock size={14} style={{ display: "inline", verticalAlign: "-2px" }} />{" "}
          {timeLeft !== null ? `${timeLeft} sn` : `${elapsedSec} sn`}
        </span>
      </div>

      <div className="egp-progress-track">
        <div className="egp-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      {finished ? (
        <FinishPanel
          title={
            foundWords.length >= built.targets.length
              ? "Tebrikler! Tüm Kelimeleri Buldun"
              : "Süre Doldu!"
          }
          score={score}
          correctCount={foundWords.length}
          wrongCount={wrongCount}
          elapsedSec={elapsedSec}
          onRestart={handleRestart}
        />
      ) : (
        <>
          {feedback && (
            <div className={`egp-feedback is-${feedback.kind}`}>{feedback.text}</div>
          )}

          <div className="egp-ws-layout">
            <div
              className="egp-ws-grid"
              style={{ gridTemplateColumns: `repeat(${built.size}, minmax(0, 1fr))` }}
            >
              {built.grid.map((row, r) =>
                row.map((letter, c) => {
                  const key = `${r},${c}`;
                  const isFound = foundCellSet.has(key);
                  const isStart = startCell === key;
                  const isHint = hintCell === key && !isFound;
                  return (
                    <button
                      key={key}
                      type="button"
                      className={`egp-ws-cell ${isFound ? "is-found" : ""} ${
                        isStart ? "is-start" : ""
                      } ${isHint ? "is-hint" : ""}`}
                      onClick={() => handleCellClick(key)}
                      aria-label={`${letter} harfi`}
                    >
                      {letter}
                    </button>
                  );
                })
              )}
            </div>

            <div className="egp-ws-list">
              <div className="egp-grp-label">Bulunacak Kelimeler (Türkçe İpuçları)</div>
              {built.targets.map((t) => {
                const isFound = foundWords.includes(t.word);
                const meta = wordByNorm.get(t.display.toLowerCase());
                return (
                  <div
                    key={t.word}
                    className={`egp-ws-item ${isFound ? "is-found" : ""}`}
                  >
                    <div className="egp-ws-clue">
                      {showImages && meta?.imageUrl && (
                        <SafeImage
                          src={meta.imageUrl}
                          alt={meta.en}
                          className="egp-image-sm"
                        />
                      )}
                      <span>
                        {meta?.tr ?? t.display}
                        {isFound ? ` (${t.display})` : ` · ${t.word.length} harf`}
                      </span>
                    </div>
                    {isFound && <CheckCircle2 size={16} color="#15803d" />}
                  </div>
                );
              })}

              <div className="egp-ws-actions">
                <button type="button" className="egp-btn egp-btn--ghost" onClick={handleHint}>
                  <HelpCircle size={15} /> İpucu
                </button>
                <button type="button" className="egp-btn egp-btn--ghost" onClick={handleRestart}>
                  <RotateCcw size={15} /> Karıştır
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ==========================================================================
   2. BİLGİ KARTLARI (Interactive Flip Flashcards)
   ========================================================================== */
export function StudioFlashcardDeckGame({
  words,
  options,
  onComplete,
}: {
  words: Word[];
  options?: ArcadeGameOptions;
  onComplete?: (outcome: StudioGameOutcome) => void;
}) {
  const opts = options ?? DEFAULT_GAME_OPTIONS;
  const showImages = opts.useImages !== false;
  const [round, setRound] = useState(1);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knownCount, setKnownCount] = useState(0);
  const [reviewCount, setReviewCount] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const reportedRef = useRef(false);

  const deck = useMemo(
    () => (opts.shuffleQuestions ? deterministicShuffle(words, round * 19 + 5) : words),
    [words, opts.shuffleQuestions, round]
  );

  const current = deck[index];

  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => setElapsedSec((p) => p + 1), 1000);
    return () => window.clearInterval(id);
  }, [finished]);

  useEffect(() => {
    if (finished && !reportedRef.current) {
      reportedRef.current = true;
      onComplete?.({
        correctCount: knownCount,
        wrongCount: reviewCount,
        score: knownCount * 100,
        durationSec: elapsedSec,
      });
    }
  }, [finished, knownCount, reviewCount, elapsedSec, onComplete]);

  const advance = (knewIt: boolean) => {
    if (knewIt) {
      setKnownCount((c) => c + 1);
      playCorrectSfx(knownCount + 1);
    } else {
      setReviewCount((c) => c + 1);
      playWrongSfx();
    }
    setFlipped(false);
    if (index + 1 >= deck.length) {
      playFinishSfx();
      setFinished(true);
    } else {
      setIndex((i) => i + 1);
    }
  };

  const handleRestart = () => {
    reportedRef.current = false;
    setRound((r) => r + 1);
    setIndex(0);
    setFlipped(false);
    setKnownCount(0);
    setReviewCount(0);
    setElapsedSec(0);
    setFinished(false);
  };

  const progressPct =
    deck.length > 0 ? Math.round(((finished ? deck.length : index) / deck.length) * 100) : 0;

  return (
    <div className="egp-card">
      <div className="egp-hud">
        <div className="egp-hud-group">
          <span className="egp-hud-score">{knownCount * 100} puan</span>
          <span>
            Kart {Math.min(index + 1, deck.length)}/{deck.length}
          </span>
        </div>
        <span>{elapsedSec} sn</span>
      </div>

      <div className="egp-progress-track">
        <div className="egp-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      {finished || !current ? (
        <FinishPanel
          title="Kart Tekrarı Tamamlandı!"
          score={knownCount * 100}
          correctCount={knownCount}
          wrongCount={reviewCount}
          elapsedSec={elapsedSec}
          onRestart={handleRestart}
        />
      ) : (
        <div className="egp-fc-stage">
          <button
            type="button"
            className={`egp-fc-card ${flipped ? "is-flipped" : ""}`}
            onClick={() => {
              playTapSfx();
              setFlipped((f) => !f);
            }}
          >
            <span className="egp-fc-kicker">
              {flipped ? "Türkçe Anlam" : "İngilizce (Çevirmek için dokun)"}
            </span>
            {showImages && current.imageUrl && (
              <SafeImage src={current.imageUrl} alt={current.en} className="egp-image" />
            )}
            <p className="egp-fc-word">{flipped ? current.tr : current.en}</p>
            {!flipped && current.category && (
              <p className="egp-fc-sub">{current.category}</p>
            )}
            {flipped && current.en && <p className="egp-fc-sub">{current.en}</p>}
          </button>

          <div className="egp-fc-actions">
            <button
              type="button"
              className="egp-btn egp-btn--ghost"
              onClick={() => speakEnglish(current.en)}
            >
              <Volume2 size={16} /> Dinle
            </button>
            <button
              type="button"
              className="egp-btn egp-btn--red"
              onClick={() => advance(false)}
            >
              <X size={16} /> Tekrar Et
            </button>
            <button
              type="button"
              className="egp-btn egp-btn--green"
              onClick={() => advance(true)}
            >
              <Check size={16} /> Biliyorum
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ==========================================================================
   3. DOĞRU / YANLIŞ (True / False)
   ========================================================================== */
export function StudioTrueFalseGame({
  items,
  options,
  onComplete,
}: {
  items: TrueFalseItem[];
  options?: ArcadeGameOptions;
  onComplete?: (outcome: StudioGameOutcome) => void;
}) {
  const opts = options ?? DEFAULT_GAME_OPTIONS;
  const showImages = opts.useImages !== false;
  const [round, setRound] = useState(1);
  const [index, setIndex] = useState(0);
  const [chosen, setChosen] = useState<boolean | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [score, setScore] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const reportedRef = useRef(false);

  const deck = useMemo(
    () => (opts.shuffleQuestions ? deterministicShuffle(items, round * 29 + 1) : items),
    [items, opts.shuffleQuestions, round]
  );

  const current = deck[index];
  const livesLeft = opts.lives === null ? null : Math.max(0, opts.lives - wrongCount);
  const timeLeft =
    opts.timeLimitSec === null ? null : Math.max(0, opts.timeLimitSec - elapsedSec);

  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (opts.timeLimitSec !== null && next >= opts.timeLimitSec) {
          setFinished(true);
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [finished, opts.timeLimitSec]);

  useEffect(() => {
    if (finished && !reportedRef.current) {
      reportedRef.current = true;
      onComplete?.({
        correctCount,
        wrongCount,
        score,
        durationSec: elapsedSec,
      });
    }
  }, [finished, correctCount, wrongCount, score, elapsedSec, onComplete]);

  const handleAnswer = (answer: boolean) => {
    if (finished || !current || chosen !== null) return;
    setChosen(answer);
    const isRight = answer === current.isTrue;
    let nextWrong = wrongCount;
    if (isRight) {
      setCorrectCount((c) => c + 1);
      setScore((s) => s + 100);
      playCorrectSfx(correctCount + 1);
    } else {
      nextWrong = wrongCount + 1;
      setWrongCount(nextWrong);
      playWrongSfx();
    }

    window.setTimeout(() => {
      const outOfLives = opts.lives !== null && nextWrong >= opts.lives;
      if (outOfLives || index + 1 >= deck.length) {
        playFinishSfx();
        setFinished(true);
      } else {
        setIndex((i) => i + 1);
        setChosen(null);
      }
    }, current.explanation ? 1350 : 750);
  };

  const handleRestart = () => {
    reportedRef.current = false;
    setRound((r) => r + 1);
    setIndex(0);
    setChosen(null);
    setCorrectCount(0);
    setWrongCount(0);
    setScore(0);
    setElapsedSec(0);
    setFinished(false);
  };

  const progressPct =
    deck.length > 0 ? Math.round(((index + (chosen !== null ? 1 : 0)) / deck.length) * 100) : 0;

  return (
    <div className="egp-card">
      <div className="egp-hud">
        <div className="egp-hud-group">
          <span className="egp-hud-score">{score} puan</span>
          <span>
            Soru {Math.min(index + 1, deck.length)}/{deck.length}
          </span>
        </div>
        <div className="egp-hud-group">
          {livesLeft !== null && (
            <span className={livesLeft <= 1 ? "egp-hud-warn" : ""}>
              <Heart size={14} fill="currentColor" style={{ display: "inline", verticalAlign: "-2px" }} />{" "}
              {livesLeft}
            </span>
          )}
          <span className={timeLeft !== null && timeLeft <= 15 ? "egp-hud-warn" : ""}>
            <Clock size={14} style={{ display: "inline", verticalAlign: "-2px" }} />{" "}
            {timeLeft !== null ? `${timeLeft} sn` : `${elapsedSec} sn`}
          </span>
        </div>
      </div>

      <div className="egp-progress-track">
        <div className="egp-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      {finished || !current ? (
        <FinishPanel
          title="Doğru / Yanlış Tamamlandı!"
          score={score}
          correctCount={correctCount}
          wrongCount={wrongCount}
          elapsedSec={elapsedSec}
          onRestart={handleRestart}
        />
      ) : (
        <>
          <div className="egp-tf-box">
            <span className="egp-fc-kicker">Bu ifade doğru mu, yanlış mı?</span>
            {showImages && current.imageUrl && (
              <SafeImage src={current.imageUrl} alt="Soru görseli" className="egp-image" />
            )}
            <p className="egp-tf-statement">{current.statement}</p>
          </div>

          <div className="egp-tf-buttons">
            <button
              type="button"
              disabled={chosen !== null}
              className={`egp-tf-choice ${
                chosen !== null
                  ? current.isTrue
                    ? "is-correct"
                    : chosen === true
                      ? "is-wrong"
                      : ""
                  : ""
              }`}
              onClick={() => handleAnswer(true)}
            >
              <Check size={20} /> Doğru
            </button>
            <button
              type="button"
              disabled={chosen !== null}
              className={`egp-tf-choice ${
                chosen !== null
                  ? !current.isTrue
                    ? "is-correct"
                    : chosen === false
                      ? "is-wrong"
                      : ""
                  : ""
              }`}
              onClick={() => handleAnswer(false)}
            >
              <X size={20} /> Yanlış
            </button>
          </div>

          {chosen !== null && (
            <div className={`egp-feedback ${chosen === current.isTrue ? "is-good" : "is-bad"}`}>
              <strong>{chosen === current.isTrue ? "Doğru cevap! " : "Yanlış! "}</strong>
              {current.explanation ||
                `Doğru yanıt: ${current.isTrue ? "Doğru" : "Yanlış"}.`}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/* ==========================================================================
   4. SIRALAMA OYUNU (Ordering)
   ========================================================================== */
export function StudioOrderingGame({
  items,
  options,
  onComplete,
}: {
  items: OrderingItem[];
  options?: ArcadeGameOptions;
  onComplete?: (outcome: StudioGameOutcome) => void;
}) {
  const opts = options ?? DEFAULT_GAME_OPTIONS;
  const showImages = opts.useImages !== false;
  const [round, setRound] = useState(1);
  const [index, setIndex] = useState(0);
  const [checked, setChecked] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [score, setScore] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const reportedRef = useRef(false);

  const current = items[index];
  const initialOrder = useMemo(() => {
    if (!current) return [];
    const shuffled = deterministicShuffle(
      current.items.map((text, origIdx) => ({ text, origIdx })),
      round * 37 + index * 11
    );
    // Avoid accidentally starting already solved
    if (
      shuffled.length >= 2 &&
      shuffled.every((x, i) => x.origIdx === i)
    ) {
      return [shuffled[1], shuffled[0], ...shuffled.slice(2)];
    }
    return shuffled;
  }, [current, round, index]);

  const orderKey = `${round}-${index}`;
  const [orderOverrides, setOrderOverrides] = useState<
    Record<string, Array<{ text: string; origIdx: number }>>
  >({});
  const order = orderOverrides[orderKey] ?? initialOrder;

  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => setElapsedSec((p) => p + 1), 1000);
    return () => window.clearInterval(id);
  }, [finished]);

  useEffect(() => {
    if (finished && !reportedRef.current) {
      reportedRef.current = true;
      onComplete?.({
        correctCount,
        wrongCount,
        score,
        durationSec: elapsedSec,
      });
    }
  }, [finished, correctCount, wrongCount, score, elapsedSec, onComplete]);

  const move = (idx: number, delta: -1 | 1) => {
    if (checked) return;
    const target = idx + delta;
    if (target < 0 || target >= order.length) return;
    playTapSfx();
    setOrderOverrides((prev) => {
      const copy = [...(prev[orderKey] ?? initialOrder)];
      [copy[idx], copy[target]] = [copy[target], copy[idx]];
      return { ...prev, [orderKey]: copy };
    });
  };

  const handleCheck = () => {
    if (checked || !current) return;
    setChecked(true);
    const allRight = order.every((entry, idx) => entry.origIdx === idx);
    if (allRight) {
      setCorrectCount((c) => c + 1);
      setScore((s) => s + 150);
      playCorrectSfx(correctCount + 1);
    } else {
      setWrongCount((w) => w + 1);
      playWrongSfx();
    }
  };

  const handleNext = () => {
    setChecked(false);
    setShowHint(false);
    if (index + 1 >= items.length) {
      playFinishSfx();
      setFinished(true);
    } else {
      setIndex((i) => i + 1);
    }
  };

  const handleRestart = () => {
    reportedRef.current = false;
    setRound((r) => r + 1);
    setIndex(0);
    setOrderOverrides({});
    setChecked(false);
    setShowHint(false);
    setCorrectCount(0);
    setWrongCount(0);
    setScore(0);
    setElapsedSec(0);
    setFinished(false);
  };

  const allRightNow = order.every((entry, idx) => entry.origIdx === idx);

  return (
    <div className="egp-card">
      <div className="egp-hud">
        <div className="egp-hud-group">
          <span className="egp-hud-score">{score} puan</span>
          <span>
            Soru {Math.min(index + 1, items.length)}/{items.length}
          </span>
        </div>
        <span>{elapsedSec} sn</span>
      </div>

      <div className="egp-progress-track">
        <div
          className="egp-progress-fill"
          style={{
            width: `${items.length > 0 ? Math.round(((index + (checked ? 1 : 0)) / items.length) * 100) : 0}%`,
          }}
        />
      </div>

      {finished || !current ? (
        <FinishPanel
          title="Sıralama Oyunu Tamamlandı!"
          score={score}
          correctCount={correctCount}
          wrongCount={wrongCount}
          elapsedSec={elapsedSec}
          onRestart={handleRestart}
        />
      ) : (
        <>
          {showImages && current.imageUrl && (
            <SafeImage src={current.imageUrl} alt="Soru görseli" className="egp-image" />
          )}
          <h3 className="egp-ord-prompt">{current.prompt}</h3>

          {showHint && current.hint && (
            <div className="egp-ord-hint">İpucu: {current.hint}</div>
          )}

          <div className="egp-ord-list">
            {order.map((entry, idx) => {
              const isPosRight = checked && entry.origIdx === idx;
              const isPosWrong = checked && entry.origIdx !== idx;
              return (
                <div
                  key={`${entry.origIdx}-${entry.text}`}
                  className={`egp-ord-row ${isPosRight ? "is-correct" : ""} ${
                    isPosWrong ? "is-wrong" : ""
                  }`}
                >
                  <span className="egp-ord-num">{idx + 1}</span>
                  <span className="egp-ord-text">{entry.text}</span>
                  {!checked && (
                    <div className="egp-ord-controls">
                      <button
                        type="button"
                        className="egp-icon-btn"
                        disabled={idx === 0}
                        onClick={() => move(idx, -1)}
                        aria-label="Yukarı taşı"
                      >
                        <ArrowUp size={16} />
                      </button>
                      <button
                        type="button"
                        className="egp-icon-btn"
                        disabled={idx === order.length - 1}
                        onClick={() => move(idx, 1)}
                        aria-label="Aşağı taşı"
                      >
                        <ArrowDown size={16} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {checked && (
            <div className={`egp-feedback ${allRightNow ? "is-good" : "is-bad"}`}>
              {allRightNow
                ? "Mükemmel! Doğru sıralamayı buldun."
                : `Doğru sıra: ${current.items.join(" → ")}`}
            </div>
          )}

          <div className="egp-ws-actions">
            {!checked ? (
              <>
                <button
                  type="button"
                  className="egp-btn egp-btn--orange"
                  onClick={handleCheck}
                >
                  <Check size={16} /> Kontrol Et
                </button>
                {current.hint && (
                  <button
                    type="button"
                    className="egp-btn egp-btn--ghost"
                    onClick={() => setShowHint((h) => !h)}
                  >
                    <HelpCircle size={15} /> İpucu
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                className="egp-btn egp-btn--lime"
                onClick={handleNext}
              >
                {index + 1 >= items.length ? "Sonucu Gör" : "Sonraki Soru"}
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/* ==========================================================================
   5. KELİME GRUPLANDIRMA (Grouping)
   ========================================================================== */
export function StudioGroupingGame({
  groups,
  onComplete,
}: {
  groups: GroupingItem[];
  onComplete?: (outcome: StudioGameOutcome) => void;
}) {
  const [round, setRound] = useState(1);
  const [selectedChip, setSelectedChip] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const reportedRef = useRef(false);

  const tokens = useMemo(() => {
    const all: Array<{ id: string; word: string; groupId: string }> = [];
    groups.forEach((g) => {
      g.items.forEach((w, idx) => {
        all.push({ id: `${g.id}__${idx}`, word: w, groupId: g.id });
      });
    });
    return deterministicShuffle(all, round * 41 + 9);
  }, [groups, round]);

  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => setElapsedSec((p) => p + 1), 1000);
    return () => window.clearInterval(id);
  }, [finished]);

  const correctCount = tokens.filter(
    (t) => assignments[t.id] === t.groupId
  ).length;
  const wrongCount = tokens.length - correctCount;
  const placedCount = Object.keys(assignments).length;

  useEffect(() => {
    if (finished && !reportedRef.current) {
      reportedRef.current = true;
      onComplete?.({
        correctCount,
        wrongCount,
        score: correctCount * 100,
        durationSec: elapsedSec,
      });
    }
  }, [finished, correctCount, wrongCount, elapsedSec, onComplete]);

  const handleAssignToBucket = (groupId: string) => {
    if (checked || !selectedChip) return;
    playTapSfx();
    setAssignments((prev) => ({ ...prev, [selectedChip]: groupId }));
    setSelectedChip(null);
  };

  const handleRemoveFromBucket = (tokenId: string) => {
    if (checked) return;
    playTapSfx();
    setAssignments((prev) => {
      const copy = { ...prev };
      delete copy[tokenId];
      return copy;
    });
  };

  const handleCheck = () => {
    setChecked(true);
    if (wrongCount === 0) {
      playFinishSfx();
    } else {
      playCorrectSfx(1);
    }
  };

  const handleFinish = () => {
    setFinished(true);
  };

  const handleRestart = () => {
    reportedRef.current = false;
    setRound((r) => r + 1);
    setSelectedChip(null);
    setAssignments({});
    setChecked(false);
    setElapsedSec(0);
    setFinished(false);
  };

  const bankTokens = tokens.filter((t) => !assignments[t.id]);

  return (
    <div className="egp-card">
      <div className="egp-hud">
        <div className="egp-hud-group">
          <span className="egp-hud-score">
            {placedCount}/{tokens.length} yerleştirildi
          </span>
        </div>
        <span>{elapsedSec} sn</span>
      </div>

      {finished ? (
        <FinishPanel
          title="Gruplandırma Tamamlandı!"
          score={correctCount * 100}
          correctCount={correctCount}
          wrongCount={wrongCount}
          elapsedSec={elapsedSec}
          onRestart={handleRestart}
        />
      ) : (
        <>
          <div className="egp-grp-bank">
            <div className="egp-grp-label">
              {selectedChip
                ? "Şimdi aşağıdaki kategori kutusuna dokunun"
                : "Önce bir kelime seçin, sonra doğru kategoriye dokunun"}
            </div>
            <div className="egp-grp-chips">
              {bankTokens.length === 0 ? (
                <span style={{ fontSize: 13, fontWeight: 600, color: "#6b6355" }}>
                  Tüm kelimeler yerleştirildi.
                </span>
              ) : (
                bankTokens.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`egp-chip ${selectedChip === t.id ? "is-selected" : ""}`}
                    onClick={() => {
                      playTapSfx();
                      setSelectedChip((prev) => (prev === t.id ? null : t.id));
                    }}
                  >
                    {t.word}
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="egp-grp-buckets">
            {groups.map((g) => {
              const placed = tokens.filter((t) => assignments[t.id] === g.id);
              return (
                <div
                  key={g.id}
                  role="button"
                  tabIndex={0}
                  className={`egp-grp-bucket ${selectedChip && !checked ? "is-ready" : ""}`}
                  onClick={() => handleAssignToBucket(g.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      handleAssignToBucket(g.id);
                    }
                  }}
                >
                  <div className="egp-grp-bucket-title">{g.groupName}</div>
                  <div className="egp-grp-chips">
                    {placed.map((t) => {
                      const isOk = checked && t.groupId === g.id;
                      const isBad = checked && t.groupId !== g.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          className={`egp-chip ${isOk ? "is-correct" : ""} ${
                            isBad ? "is-wrong" : ""
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRemoveFromBucket(t.id);
                          }}
                        >
                          {t.word} {!checked ? "×" : ""}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>

          {checked && (
            <div className={`egp-feedback ${wrongCount === 0 ? "is-good" : "is-neutral"}`}>
              {correctCount}/{tokens.length} kelime doğru grupta.
              {wrongCount > 0 ? " Kırmızı kelimelerin ait olduğu grupları kontrol edin." : ""}
            </div>
          )}

          <div className="egp-ws-actions">
            {!checked ? (
              <button
                type="button"
                className="egp-btn egp-btn--orange"
                disabled={placedCount === 0}
                onClick={handleCheck}
              >
                <Check size={16} /> Kontrol Et
              </button>
            ) : (
              <>
                <button
                  type="button"
                  className="egp-btn egp-btn--lime"
                  onClick={handleFinish}
                >
                  Sonucu Kaydet
                </button>
                <button
                  type="button"
                  className="egp-btn egp-btn--ghost"
                  onClick={() => setChecked(false)}
                >
                  Düzenlemeye Devam Et
                </button>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/* ==========================================================================
   6. BULMACA (Crossword)
   ========================================================================== */
export function StudioCrosswordGame({
  items,
  onComplete,
}: {
  items: CrosswordItem[];
  onComplete?: (outcome: StudioGameOutcome) => void;
}) {
  const layout = useMemo(() => buildCrosswordLayout(items), [items]);
  const [values, setValues] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const reportedRef = useRef(false);

  const solutionEntries = useMemo(() => Object.entries(layout.solution), [layout.solution]);

  useEffect(() => {
    if (finished) return;
    const id = window.setInterval(() => setElapsedSec((p) => p + 1), 1000);
    return () => window.clearInterval(id);
  }, [finished]);

  const solvedWordCount = layout.placed.filter((w) => {
    const dr = w.direction === "down" ? 1 : 0;
    const dc = w.direction === "across" ? 1 : 0;
    for (let i = 0; i < w.answer.length; i++) {
      const k = `${w.row + dr * i},${w.col + dc * i}`;
      if ((values[k] ?? "").toUpperCase() !== w.answer[i]) return false;
    }
    return true;
  }).length;

  useEffect(() => {
    if (finished && !reportedRef.current) {
      reportedRef.current = true;
      onComplete?.({
        correctCount: solvedWordCount,
        wrongCount: Math.max(0, layout.placed.length - solvedWordCount),
        score: Math.max(0, solvedWordCount * 120 - hintsUsed * 20),
        durationSec: elapsedSec,
      });
    }
  }, [finished, solvedWordCount, layout.placed.length, hintsUsed, elapsedSec, onComplete]);

  const handleChange = (key: string, raw: string) => {
    const ch = raw
      .replace(/[^a-zA-Z0-9]/g, "")
      .slice(-1)
      .toUpperCase();
    setChecked(false);
    setValues((prev) => ({ ...prev, [key]: ch }));
  };

  const handleHint = () => {
    const missing = solutionEntries.find(
      ([k, ch]) => (values[k] ?? "").toUpperCase() !== ch
    );
    if (!missing) return;
    playTapSfx();
    setValues((prev) => ({ ...prev, [missing[0]]: missing[1] }));
    setHintsUsed((h) => h + 1);
    setActiveKey(missing[0]);
  };

  const handleCheck = () => {
    setChecked(true);
    if (solvedWordCount === layout.placed.length && layout.placed.length > 0) {
      playFinishSfx();
    } else {
      playTapSfx();
    }
  };

  const handleRestart = () => {
    reportedRef.current = false;
    setValues({});
    setChecked(false);
    setHintsUsed(0);
    setElapsedSec(0);
    setFinished(false);
  };

  const acrossClues = layout.placed.filter((w) => w.direction === "across");
  const downClues = layout.placed.filter((w) => w.direction === "down");

  return (
    <div className="egp-card">
      <div className="egp-hud">
        <div className="egp-hud-group">
          <span className="egp-hud-score">
            {solvedWordCount}/{layout.placed.length} kelime doğru
          </span>
          {hintsUsed > 0 && <span>{hintsUsed} ipucu</span>}
        </div>
        <span>{elapsedSec} sn</span>
      </div>

      {finished ? (
        <FinishPanel
          title="Bulmaca Tamamlandı!"
          score={Math.max(0, solvedWordCount * 120 - hintsUsed * 20)}
          correctCount={solvedWordCount}
          wrongCount={Math.max(0, layout.placed.length - solvedWordCount)}
          elapsedSec={elapsedSec}
          onRestart={handleRestart}
        />
      ) : (
        <>
          <div className="egp-cw-layout">
            <div className="egp-cw-scroll">
              <div
                className="egp-cw-grid"
                style={{
                  gridTemplateColumns: `repeat(${layout.cols}, auto)`,
                }}
              >
                {Array.from({ length: layout.rows }).map((_, r) =>
                  Array.from({ length: layout.cols }).map((__, c) => {
                    const key = `${r},${c}`;
                    const expected = layout.solution[key];
                    if (!expected) {
                      return <div key={key} className="egp-cw-block" />;
                    }
                    const val = (values[key] ?? "").toUpperCase();
                    const isRight = checked && val === expected;
                    const isWrong = checked && val !== expected;
                    const num = layout.cellNumbers[key];
                    return (
                      <div
                        key={key}
                        className={`egp-cw-cell ${isRight ? "is-correct" : ""} ${
                          isWrong ? "is-wrong" : ""
                        } ${activeKey === key ? "is-active" : ""}`}
                      >
                        {num ? <span className="egp-cw-num">{num}</span> : null}
                        <input
                          type="text"
                          inputMode="text"
                          maxLength={1}
                          value={val}
                          onFocus={() => setActiveKey(key)}
                          onChange={(e) => handleChange(key, e.target.value)}
                          className="egp-cw-input"
                          aria-label={`Satır ${r + 1} Sütun ${c + 1}`}
                        />
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="egp-cw-clues">
              {acrossClues.length > 0 && (
                <div className="egp-cw-clue-group">
                  <div className="egp-cw-clue-head">Soldan Sağa</div>
                  {acrossClues.map((w) => (
                    <div key={w.id} className="egp-cw-clue-item">
                      <strong>{w.number}.</strong> {w.clue} ({w.answer.length})
                    </div>
                  ))}
                </div>
              )}
              {downClues.length > 0 && (
                <div className="egp-cw-clue-group">
                  <div className="egp-cw-clue-head">Yukarıdan Aşağı</div>
                  {downClues.map((w) => (
                    <div key={w.id} className="egp-cw-clue-item">
                      <strong>{w.number}.</strong> {w.clue} ({w.answer.length})
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {checked && (
            <div
              className={`egp-feedback ${
                solvedWordCount === layout.placed.length ? "is-good" : "is-neutral"
              }`}
            >
              {solvedWordCount === layout.placed.length
                ? "Harika! Bulmacadaki tüm kelimeleri doğru tamamladın."
                : `${solvedWordCount}/${layout.placed.length} kelime tamam. Kırmızı kutuları kontrol edebilir veya ipucu alabilirsin.`}
            </div>
          )}

          <div className="egp-ws-actions">
            <button
              type="button"
              className="egp-btn egp-btn--orange"
              onClick={handleCheck}
            >
              <Check size={16} /> Kontrol Et
            </button>
            <button
              type="button"
              className="egp-btn egp-btn--ghost"
              onClick={handleHint}
            >
              <HelpCircle size={15} /> Harf İpucu
            </button>
            <button
              type="button"
              className="egp-btn egp-btn--lime"
              onClick={() => setFinished(true)}
            >
              Bitir ve Kaydet
            </button>
          </div>
        </>
      )}
    </div>
  );
}
