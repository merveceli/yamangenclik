"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Clock, Heart, Palette, RotateCcw, Trophy, Volume2 } from "lucide-react";
import type { Word } from "@/games/types";
import {
  DEFAULT_GAME_OPTIONS,
  type ArcadeGameOptions,
} from "@/lib/games/arcade-pack-shared";
import {
  playCorrectSfx,
  playFinishSfx,
  playTapSfx,
  playWrongSfx,
} from "@/games/audio";
import type { LeaderboardEntry } from "@/app/api/student/games/leaderboard/route";
import "./StudioGamePlayers.css";

export interface StudioGameOutcome {
  correctCount: number;
  wrongCount: number;
  score: number;
  durationSec: number;
}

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

function speakWord(text: string) {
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

export type StudioGameThemeId = "klasik" | "doga" | "lavanta" | "gece";

const STUDIO_GAME_THEMES: Array<{
  id: StudioGameThemeId;
  label: string;
  questionColor: string;
  answerColor: string;
}> = [
  { id: "klasik", label: "Mavi / Turuncu", questionColor: "#3B82F6", answerColor: "#F97316" },
  { id: "doga", label: "Yeşil / Altın", questionColor: "#10B981", answerColor: "#D97706" },
  { id: "lavanta", label: "Lila / Gül", questionColor: "#8B5CF6", answerColor: "#F43F5E" },
  { id: "gece", label: "Gece Modu", questionColor: "#38BDF8", answerColor: "#FBBF24" },
];

function StudioThemeSelector({
  theme,
  onChange,
}: {
  theme: StudioGameThemeId;
  onChange: (next: StudioGameThemeId) => void;
}) {
  return (
    <div className="sgp-theme-bar" role="group" aria-label="Oyun teması seçimi">
      <span className="sgp-theme-label">
        <Palette size={14} /> Tema:
      </span>
      <div className="sgp-theme-options">
        {STUDIO_GAME_THEMES.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`sgp-theme-btn ${theme === item.id ? "is-active" : ""}`}
            aria-pressed={theme === item.id}
            onClick={() => onChange(item.id)}
          >
            <span className="sgp-theme-swatches" aria-hidden="true">
              <span
                className="sgp-theme-dot"
                style={{ backgroundColor: item.questionColor }}
              />
              <span
                className="sgp-theme-dot"
                style={{ backgroundColor: item.answerColor }}
              />
            </span>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ==========================================================================
   1. EŞLEŞTİRME (Matching)
   ========================================================================== */
export function StudioMatchingGame({
  words,
  options,
  onComplete,
}: {
  words: Word[];
  options?: ArcadeGameOptions;
  onComplete?: (outcome: StudioGameOutcome) => void;
}) {
  const opts = options ?? DEFAULT_GAME_OPTIONS;
  const [round, setRound] = useState(1);
  const [theme, setTheme] = useState<StudioGameThemeId>("klasik");
  const [selectedEnId, setSelectedEnId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPair, setWrongPair] = useState<{ enId: string; trId: string } | null>(null);
  const [feedbackText, setFeedbackText] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [score, setScore] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const reportedRef = useRef(false);

  const deck = useMemo(() => {
    const base = opts.shuffleQuestions
      ? deterministicShuffle(words, round * 17)
      : words;
    return base.slice(0, 12);
  }, [words, opts.shuffleQuestions, round]);

  const trOrder = useMemo(
    () => deterministicShuffle(deck, round * 31 + 7),
    [deck, round]
  );

  const livesLeft =
    opts.lives === null ? null : Math.max(0, opts.lives - wrongCount);
  const timeLeft =
    opts.timeLimitSec === null
      ? null
      : Math.max(0, opts.timeLimitSec - elapsedSec);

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

  const handleSelectEn = (word: Word) => {
    if (finished || matchedIds.includes(word.id)) return;
    playTapSfx();
    setSelectedEnId(word.id);
    setWrongPair(null);
    setFeedbackText(null);
    speakWord(word.en);
  };

  const handleSelectTr = (word: Word) => {
    if (finished || !selectedEnId || matchedIds.includes(word.id)) return;
    if (selectedEnId === word.id) {
      const nextMatched = [...matchedIds, word.id];
      const nextCorrect = correctCount + 1;
      const nextScore = score + 100;
      setMatchedIds(nextMatched);
      setSelectedEnId(null);
      setCorrectCount(nextCorrect);
      setScore(nextScore);
      setFeedbackText(`Harika! ${word.en} = ${word.tr}`);
      playCorrectSfx(1);
      if (nextMatched.length >= deck.length) {
        playFinishSfx();
        setFinished(true);
      }
    } else {
      const nextWrong = wrongCount + 1;
      setWrongCount(nextWrong);
      setWrongPair({ enId: selectedEnId, trId: word.id });
      const targetWord = deck.find((w) => w.id === selectedEnId);
      setFeedbackText(
        opts.showCorrectOnWrong && targetWord
          ? `Yanlış eşleşme! "${targetWord.en}" kelimesinin anlamı: "${targetWord.tr}".`
          : "Yanlış eşleşme! Tekrar dene."
      );
      playWrongSfx();
      window.setTimeout(() => {
        setWrongPair(null);
        setSelectedEnId(null);
      }, 650);
      if (opts.lives !== null && nextWrong >= opts.lives) {
        setFinished(true);
      }
    }
  };

  const handleRestart = () => {
    reportedRef.current = false;
    setRound((r) => r + 1);
    setSelectedEnId(null);
    setMatchedIds([]);
    setWrongPair(null);
    setFeedbackText(null);
    setCorrectCount(0);
    setWrongCount(0);
    setScore(0);
    setElapsedSec(0);
    setFinished(false);
  };

  const progressPct =
    deck.length > 0 ? Math.round((matchedIds.length / deck.length) * 100) : 0;

  return (
    <div className="sgp-card" data-theme={theme}>
      <div className="sgp-hud">
        <div className="sgp-hud-group">
          <span className="sgp-hud-pill is-lime">⭐ {score} Puan</span>
          <span className="sgp-hud-pill">
            {matchedIds.length}/{deck.length} Eşleşti
          </span>
        </div>
        <div className="sgp-hud-group">
          {livesLeft !== null && (
            <span className={`sgp-hud-pill ${livesLeft <= 1 ? "is-warn" : ""}`}>
              <Heart size={14} fill="currentColor" /> {livesLeft}
            </span>
          )}
          <span className={`sgp-hud-pill ${timeLeft !== null && timeLeft <= 15 ? "is-warn" : ""}`}>
            <Clock size={14} />{" "}
            {timeLeft !== null ? `${timeLeft} sn` : `${elapsedSec} sn`}
          </span>
        </div>
      </div>

      <StudioThemeSelector theme={theme} onChange={setTheme} />

      <div className="sgp-progress-track">
        <div className="sgp-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      {finished ? (
        <div className="sgp-finish">
          <Trophy size={42} color="#C5EF54" />
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>
            {matchedIds.length >= deck.length
              ? "Tebrikler! Tüm Eşleştirmeler Tamamlandı"
              : "Oyun Bitti!"}
          </h2>
          <div className="sgp-finish-stats">
            <div className="sgp-stat-box">
              <div className="sgp-stat-num">{score}</div>
              <div className="sgp-stat-label">Puan</div>
            </div>
            <div className="sgp-stat-box">
              <div className="sgp-stat-num">
                {correctCount}/{wrongCount}
              </div>
              <div className="sgp-stat-label">Doğru / Yanlış</div>
            </div>
            <div className="sgp-stat-box">
              <div className="sgp-stat-num">{elapsedSec}sn</div>
              <div className="sgp-stat-label">Süre</div>
            </div>
          </div>
          <button type="button" className="sgp-action-btn" onClick={handleRestart}>
            <RotateCcw size={16} /> Tekrar Oyna
          </button>
        </div>
      ) : (
        <>
          {feedbackText && (
            <div className={`sgp-feedback ${wrongPair ? "is-bad" : "is-good"}`}>
              {feedbackText}
            </div>
          )}

          <div className="sgp-match-grid">
            <div className="sgp-match-col">
              <div className="sgp-match-col-label is-question">İngilizce Kelime (Soru)</div>
              {deck.map((word) => {
                const isMatched = matchedIds.includes(word.id);
                const isSelected = selectedEnId === word.id;
                const isWrong = wrongPair?.enId === word.id;
                return (
                  <button
                    key={`en-${word.id}`}
                    type="button"
                    disabled={isMatched}
                    className={`sgp-match-item is-question ${isSelected ? "is-selected" : ""} ${
                      isMatched ? "is-matched" : ""
                    } ${isWrong ? "is-wrong" : ""}`}
                    onClick={() => handleSelectEn(word)}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                      {opts.useImages !== false && word.imageUrl ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={word.imageUrl}
                          alt={word.en}
                          referrerPolicy="no-referrer"
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 7,
                            objectFit: "cover",
                            border: "1px solid #e2dac9",
                            flexShrink: 0,
                          }}
                        />
                      ) : word.emoji ? (
                        `${word.emoji} `
                      ) : null}
                      {word.en}
                    </span>
                    <Volume2 size={15} opacity={0.55} />
                  </button>
                );
              })}
            </div>

            <div className="sgp-match-col">
              <div className="sgp-match-col-label is-answer">Türkçe Anlam (Cevap)</div>
              {trOrder.map((word) => {
                const isMatched = matchedIds.includes(word.id);
                const isWrong = wrongPair?.trId === word.id;
                return (
                  <button
                    key={`tr-${word.id}`}
                    type="button"
                    disabled={isMatched}
                    className={`sgp-match-item is-answer ${isMatched ? "is-matched" : ""} ${
                      isWrong ? "is-wrong" : ""
                    }`}
                    onClick={() => handleSelectTr(word)}
                  >
                    <span>{word.tr}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/* ==========================================================================
   2. QUİZ MARATONU (Quiz Marathon)
   ========================================================================== */
export function StudioQuizMarathonGame({
  words,
  distractors = [],
  options,
  onComplete,
}: {
  words: Word[];
  distractors?: Word[];
  options?: ArcadeGameOptions;
  onComplete?: (outcome: StudioGameOutcome) => void;
}) {
  const opts = options ?? DEFAULT_GAME_OPTIONS;
  const [round, setRound] = useState(1);
  const [theme, setTheme] = useState<StudioGameThemeId>("klasik");
  const [index, setIndex] = useState(0);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [finished, setFinished] = useState(false);
  const reportedRef = useRef(false);

  const questions = useMemo(() => {
    const base = opts.shuffleQuestions
      ? deterministicShuffle(words, round * 23 + 3)
      : words;
    const pool = [...words, ...distractors];
    return base.map((target, qIdx) => {
      const seen = new Set<string>([target.tr.trim().toLowerCase()]);
      const wrongPool = pool.filter((cand) => {
        const key = cand.tr.trim().toLowerCase();
        if (cand.id === target.id || !key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      const pickedWrong = deterministicShuffle(
        wrongPool,
        round * 53 + qIdx * 11
      ).slice(0, 3);
      return {
        target,
        choices: deterministicShuffle(
          [target, ...pickedWrong],
          round * 71 + qIdx * 13
        ),
      };
    });
  }, [words, distractors, opts.shuffleQuestions, round]);

  const current = questions[index];
  const livesLeft =
    opts.lives === null ? null : Math.max(0, opts.lives - wrongCount);
  const timeLeft =
    opts.timeLimitSec === null
      ? null
      : Math.max(0, opts.timeLimitSec - elapsedSec);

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

  const handlePick = (choice: Word) => {
    if (finished || !current || chosenId) return;
    setChosenId(choice.id);
    const isCorrect = choice.id === current.target.id;

    let nextWrong = wrongCount;
    if (isCorrect) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      setCorrectCount((c) => c + 1);
      setScore((s) => s + 100 + Math.min(50, (nextStreak - 1) * 10));
      playCorrectSfx(nextStreak);
    } else {
      nextWrong = wrongCount + 1;
      setStreak(0);
      setWrongCount(nextWrong);
      playWrongSfx();
    }

    window.setTimeout(() => {
      const outOfLives = opts.lives !== null && nextWrong >= opts.lives;
      if (outOfLives || index + 1 >= questions.length) {
        playFinishSfx();
        setFinished(true);
      } else {
        setIndex((i) => i + 1);
        setChosenId(null);
      }
    }, opts.showCorrectOnWrong && !isCorrect ? 1050 : 650);
  };

  const handleRestart = () => {
    reportedRef.current = false;
    setRound((r) => r + 1);
    setIndex(0);
    setChosenId(null);
    setCorrectCount(0);
    setWrongCount(0);
    setScore(0);
    setStreak(0);
    setElapsedSec(0);
    setFinished(false);
  };

  const progressPct =
    questions.length > 0
      ? Math.round(((index + (chosenId ? 1 : 0)) / questions.length) * 100)
      : 0;

  return (
    <div className="sgp-card" data-theme={theme}>
      <div className="sgp-hud">
        <div className="sgp-hud-group">
          <span className="sgp-hud-pill is-lime">⭐ {score} Puan</span>
          <span className="sgp-hud-pill">
            Soru {Math.min(index + 1, questions.length)}/{questions.length}
          </span>
        </div>
        <div className="sgp-hud-group">
          {livesLeft !== null && (
            <span className={`sgp-hud-pill ${livesLeft <= 1 ? "is-warn" : ""}`}>
              <Heart size={14} fill="currentColor" /> {livesLeft}
            </span>
          )}
          <span className={`sgp-hud-pill ${timeLeft !== null && timeLeft <= 15 ? "is-warn" : ""}`}>
            <Clock size={14} />{" "}
            {timeLeft !== null ? `${timeLeft} sn` : `${elapsedSec} sn`}
          </span>
        </div>
      </div>

      <StudioThemeSelector theme={theme} onChange={setTheme} />

      <div className="sgp-progress-track">
        <div className="sgp-progress-fill" style={{ width: `${progressPct}%` }} />
      </div>

      {finished || !current ? (
        <div className="sgp-finish">
          <Trophy size={42} color="#C5EF54" />
          <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>
            Quiz Maratonu Tamamlandı!
          </h2>
          <div className="sgp-finish-stats">
            <div className="sgp-stat-box">
              <div className="sgp-stat-num">{score}</div>
              <div className="sgp-stat-label">Puan</div>
            </div>
            <div className="sgp-stat-box">
              <div className="sgp-stat-num">
                {correctCount}/{wrongCount}
              </div>
              <div className="sgp-stat-label">Doğru / Yanlış</div>
            </div>
            <div className="sgp-stat-box">
              <div className="sgp-stat-num">{elapsedSec}sn</div>
              <div className="sgp-stat-label">Süre</div>
            </div>
          </div>
          <button type="button" className="sgp-action-btn" onClick={handleRestart}>
            <RotateCcw size={16} /> Tekrar Oyna
          </button>
        </div>
      ) : (
        <>
          <div className="sgp-quiz-prompt">
            <span className="sgp-quiz-kicker">Doğru Türkçe Anlamı Seç</span>
            {opts.useImages !== false && current.target.imageUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={current.target.imageUrl}
                alt={current.target.en}
                referrerPolicy="no-referrer"
                style={{
                  width: 120,
                  height: 92,
                  borderRadius: 12,
                  objectFit: "cover",
                  border: "1px solid #e2dac9",
                  margin: "8px auto",
                  display: "block",
                }}
              />
            ) : current.target.emoji ? (
              <div className="sgp-quiz-emoji" aria-hidden="true">
                {current.target.emoji}
              </div>
            ) : null}
            <h2 className="sgp-quiz-word">{current.target.en}</h2>
            <button
              type="button"
              className="sgp-speak-btn"
              onClick={() => speakWord(current.target.en)}
            >
              <Volume2 size={15} /> Okunuşu Dinle
            </button>
          </div>

          <div className="sgp-quiz-options">
            {current.choices.map((choice) => {
              const isChosen = chosenId === choice.id;
              const isRight = choice.id === current.target.id;
              const cls = chosenId
                ? isRight && (isChosen || opts.showCorrectOnWrong)
                  ? "is-correct"
                  : isChosen && !isRight
                    ? "is-wrong"
                    : ""
                : "";
              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={Boolean(chosenId)}
                  className={`sgp-quiz-opt ${cls}`}
                  onClick={() => handlePick(choice)}
                >
                  {choice.tr}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ==========================================================================
   3. LİDERLİK TABLOSU (Leaderboard)
   ========================================================================== */
export function StudioLeaderboard({
  activityId,
  refreshKey = 0,
}: {
  activityId: string;
  refreshKey?: number;
}) {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(
      `/api/student/games/leaderboard?activityId=${encodeURIComponent(
        activityId
      )}`
    )
      .then((res) => res.json())
      .then((data: { entries?: LeaderboardEntry[] }) => {
        if (!active) return;
        setEntries(data.entries ?? []);
        setLoaded(true);
      })
      .catch(() => {
        if (!active) return;
        setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [activityId, refreshKey]);

  if (!loaded || entries.length === 0) return null;

  return (
    <section className="sgp-leaderboard" aria-label="Liderlik tablosu">
      <div className="sgp-lb-head">
        <h3 className="sgp-lb-title">
          <Trophy size={18} color="#FF7139" /> Liderlik Tablosu
        </h3>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#6b655a" }}>
          İlk {entries.length}
        </span>
      </div>
      <div className="sgp-lb-list">
        {entries.map((item) => (
          <div key={`${item.rank}-${item.displayName}`} className="sgp-lb-row">
            <span className={`sgp-lb-rank ${item.rank <= 3 ? "is-top" : ""}`}>
              {item.rank}
            </span>
            <span>
              {item.displayName}
              {item.className ? ` · ${item.className}` : ""}
            </span>
            <span className="sgp-lb-score">
              {item.bestScore} puan
              {item.durationSec > 0 ? ` · ${item.durationSec}sn` : ""}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
