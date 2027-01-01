"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  Loader2,
  Palette,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
} from "lucide-react";
import type { QuizDirection, StudyQuizQuestion, StudyWordRow } from "@/lib/unit-study";
import "./UnitWordStudyClient.css";

interface PublishedSubsection {
  id: string;
  unitId: string;
  code: string;
  title: string | null;
  orderIndex: number;
  wordCount: number;
}

interface PublishedUnit {
  id: string;
  title: string;
  description: string | null;
  orderIndex: number;
  subsections: PublishedSubsection[];
}

type ThemeId = "klasik" | "doga" | "lavanta" | "gece";

function speakEnglish(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    u.rate = 0.92;
    window.speechSynthesis.speak(u);
  } catch {
    // Ignore speech errors
  }
}

export default function UnitWordStudyClient() {
  const [loadingUnits, setLoadingUnits] = useState(true);
  const [units, setUnits] = useState<PublishedUnit[]>([]);
  const [selectedUnit, setSelectedUnit] = useState<PublishedUnit | null>(null);
  const [selectedSub, setSelectedSub] = useState<PublishedSubsection | null>(null);

  const [loadingWords, setLoadingWords] = useState(false);
  const [words, setWords] = useState<StudyWordRow[]>([]);
  const [questions, setQuestions] = useState<StudyQuizQuestion[]>([]);
  const [direction, setDirection] = useState<QuizDirection>("both");
  const [theme, setTheme] = useState<ThemeId>("klasik");

  const [quizActive, setQuizActive] = useState(false);
  const [qIndex, setQIndex] = useState(0);
  const [chosenOpt, setChosenOpt] = useState<string | null>(null);
  const [answersLog, setAnswersLog] = useState<Array<{ wordId: string; isCorrect: boolean }>>([]);
  const [finished, setFinished] = useState(false);
  const [summary, setSummary] = useState<{
    correctCount: number;
    wrongCount: number;
    successRate: number;
    pointsEarned: number;
  } | null>(null);
  const startedAtRef = useRef<number>(0);

  useEffect(() => {
    fetch("/api/student/unit-study")
      .then((res) => res.json())
      .then((data: { units?: PublishedUnit[] }) => {
        setUnits(data.units ?? []);
      })
      .catch(() => setUnits([]))
      .finally(() => setLoadingUnits(false));
  }, []);

  const openSubsection = async (sub: PublishedSubsection, dir: QuizDirection = direction) => {
    setSelectedSub(sub);
    setQuizActive(false);
    setFinished(false);
    setSummary(null);
    setLoadingWords(true);
    try {
      const res = await fetch(
        `/api/student/unit-study/${encodeURIComponent(sub.id)}?direction=${dir}`
      );
      const data = await res.json();
      if (res.ok) {
        setWords(data.words ?? []);
        setQuestions(data.quizQuestions ?? []);
      } else {
        setWords([]);
        setQuestions([]);
      }
    } catch {
      setWords([]);
      setQuestions([]);
    } finally {
      setLoadingWords(false);
    }
  };

  const startQuiz = async (dir: QuizDirection = direction) => {
    if (!selectedSub || words.length === 0) return;
    setDirection(dir);
    setLoadingWords(true);
    try {
      const res = await fetch(
        `/api/student/unit-study/${encodeURIComponent(selectedSub.id)}?direction=${dir}`
      );
      const data = await res.json();
      if (res.ok) {
        setQuestions(data.quizQuestions ?? []);
        setQIndex(0);
        setChosenOpt(null);
        setAnswersLog([]);
        setFinished(false);
        setSummary(null);
        startedAtRef.current = Date.now();
        setQuizActive(true);
      }
    } finally {
      setLoadingWords(false);
    }
  };

  const finishQuiz = async (finalLog: Array<{ wordId: string; isCorrect: boolean }>) => {
    const correctCount = finalLog.filter((a) => a.isCorrect).length;
    const wrongCount = finalLog.length - correctCount;
    const successRate =
      finalLog.length > 0 ? Math.round((correctCount / finalLog.length) * 100) : 0;
    const durationSec = Math.max(
      1,
      Math.round((Date.now() - startedAtRef.current) / 1000)
    );

    setSummary({ correctCount, wrongCount, successRate, pointsEarned: 0 });
    setFinished(true);

    if (selectedSub && finalLog.length > 0) {
      try {
        const res = await fetch(
          `/api/student/unit-study/${encodeURIComponent(selectedSub.id)}/submit`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ answers: finalLog, durationSec }),
          }
        );
        const data = await res.json();
        if (res.ok && data.ok) {
          setSummary({
            correctCount: data.correctCount,
            wrongCount: data.wrongCount,
            successRate: data.successRate,
            pointsEarned: data.pointsEarned ?? 0,
          });
        }
      } catch {
        // Keep local summary visible even if network blips
      }
    }
  };

  const handlePickOption = (opt: string) => {
    const currentQ = questions[qIndex];
    if (!currentQ || chosenOpt) return;
    setChosenOpt(opt);
    const isCorrect =
      opt.trim().toLocaleLowerCase("tr-TR") ===
      currentQ.correctAnswer.trim().toLocaleLowerCase("tr-TR");
    const nextLog = [...answersLog, { wordId: currentQ.wordId, isCorrect }];
    setAnswersLog(nextLog);

    window.setTimeout(() => {
      if (qIndex + 1 >= questions.length) {
        void finishQuiz(nextLog);
      } else {
        setQIndex((i) => i + 1);
        setChosenOpt(null);
      }
    }, 650);
  };

  const currentQuestion = questions[qIndex];

  return (
    <div className="uws-page">
      <div className="uws-hero">
        <div>
          <h1>Ünite Kelime Çalışmaları</h1>
          <p>Ünite ve alt bölüm seçerek o bölümün kelimelerini çalış ve quiz çöz.</p>
        </div>
        {(selectedUnit || selectedSub) && (
          <button
            type="button"
            className="uws-btn"
            onClick={() => {
              if (quizActive) {
                setQuizActive(false);
                setFinished(false);
              } else if (selectedSub) {
                setSelectedSub(null);
              } else {
                setSelectedUnit(null);
              }
            }}
          >
            <ArrowLeft size={16} /> Geri Dön
          </button>
        )}
      </div>

      {/* ADIM 1: ÜNİTELER */}
      {!selectedUnit && (
        loadingUnits ? (
          <div className="uws-empty">
            <Loader2 size={22} className="animate-spin" style={{ margin: "0 auto 8px" }} />
            Üniteler yükleniyor...
          </div>
        ) : units.length === 0 ? (
          <div className="uws-empty">
            Öğretmeniniz henüz yayınlanmış bir ünite alt bölümü paylaşmadı.
          </div>
        ) : (
          <div className="uws-grid">
            {units.map((u) => (
              <button
                key={u.id}
                type="button"
                className="uws-card-btn"
                onClick={() => setSelectedUnit(u)}
              >
                <BookOpen size={22} />
                <span className="uws-card-title">{u.title}</span>
                <span className="uws-card-meta">
                  {u.subsections.length} yayınlanmış bölüm ·{" "}
                  {u.subsections.reduce((s, x) => s + x.wordCount, 0)} kelime
                </span>
              </button>
            ))}
          </div>
        )
      )}

      {/* ADIM 2: ALT BÖLÜMLER */}
      {selectedUnit && !selectedSub && (
        <section className="uws-panel">
          <h2 style={{ margin: 0, fontSize: 19, fontWeight: 900 }}>
            {selectedUnit.title} — Alt Bölümler
          </h2>
          <div className="uws-grid">
            {selectedUnit.subsections.map((sub) => (
              <button
                key={sub.id}
                type="button"
                className="uws-card-btn"
                onClick={() => void openSubsection(sub)}
              >
                <span className="uws-card-title">{sub.code}</span>
                {sub.title && (
                  <span style={{ fontSize: 13.5, fontWeight: 700 }}>{sub.title}</span>
                )}
                <span className="uws-card-meta">{sub.wordCount} kelime</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* ADIM 3: KELİME LİSTESİ VEYA QUİZ */}
      {selectedUnit && selectedSub && (
        <section className="uws-panel" data-theme={theme}>
          <div className="uws-theme-bar">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <Palette size={14} /> Tema:
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {(
                [
                  { id: "klasik", label: "Mavi / Turuncu" },
                  { id: "doga", label: "Yeşil / Altın" },
                  { id: "lavanta", label: "Lila / Gül" },
                  { id: "gece", label: "Gece Modu" },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className="uws-btn uws-btn--sm"
                  style={
                    theme === t.id
                      ? { background: "#202020", color: "#c5ef54" }
                      : undefined
                  }
                  onClick={() => setTheme(t.id)}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {!quizActive ? (
            <>
              <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 20, fontWeight: 900 }}>
                    {selectedUnit.title} · {selectedSub.code}
                  </h2>
                  <p style={{ margin: "2px 0 0", fontSize: 13, fontWeight: 700, opacity: 0.75 }}>
                    {words.length} kelime
                  </p>
                </div>

                {words.length > 0 && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    <select
                      aria-label="Quiz yönü"
                      value={direction}
                      onChange={(e) => setDirection(e.target.value as QuizDirection)}
                      style={{
                        padding: "9px 12px",
                        borderRadius: 12,
                        border: "2px solid #202020",
                        fontWeight: 800,
                        background: "#fff",
                        color: "#202020",
                      }}
                    >
                      <option value="both">Karma (EN↔TR)</option>
                      <option value="en_to_tr">İngilizce → Türkçe</option>
                      <option value="tr_to_en">Türkçe → İngilizce</option>
                    </select>
                    <button
                      type="button"
                      className="uws-btn uws-btn--orange"
                      onClick={() => void startQuiz(direction)}
                    >
                      <Play size={16} /> Quiz Başlat
                    </button>
                  </div>
                )}
              </div>

              {loadingWords ? (
                <div className="uws-empty">Kelimeler yükleniyor...</div>
              ) : words.length === 0 ? (
                <div className="uws-empty">
                  Bu alt bölümde henüz yayınlanmış kelime bulunmuyor.
                </div>
              ) : (
                <div className="uws-word-list">
                  {words.map((w) => (
                    <div key={w.id} className="uws-word-chip">
                      <div>
                        <div className="uws-word-en">{w.english}</div>
                        <div className="uws-word-tr">{w.turkish}</div>
                      </div>
                      <button
                        type="button"
                        className="uws-btn uws-btn--sm"
                        aria-label={`${w.english} okunuşunu dinle`}
                        onClick={() => speakEnglish(w.english)}
                      >
                        <Volume2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : finished && summary ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 16, textAlign: "center" }}>
              <Trophy size={44} color="#ff7139" style={{ margin: "0 auto" }} />
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 900 }}>
                {selectedSub.code} Quiz Tamamlandı!
              </h2>
              <div className="uws-stats">
                <div className="uws-stat">
                  <div className="uws-stat-num">{summary.correctCount}</div>
                  <div className="uws-stat-lbl">Doğru</div>
                </div>
                <div className="uws-stat">
                  <div className="uws-stat-num">{summary.wrongCount}</div>
                  <div className="uws-stat-lbl">Yanlış</div>
                </div>
                <div className="uws-stat">
                  <div className="uws-stat-num">%{summary.successRate}</div>
                  <div className="uws-stat-lbl">Başarı Oranı</div>
                </div>
              </div>
              {summary.pointsEarned > 0 && (
                <div style={{ fontWeight: 800, color: "#0f7a3e" }}>
                  +{summary.pointsEarned} XP hesabına eklendi!
                </div>
              )}
              <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="uws-btn uws-btn--lime"
                  onClick={() => void startQuiz(direction)}
                >
                  <RotateCcw size={16} /> Tekrar Çöz
                </button>
                <button
                  type="button"
                  className="uws-btn"
                  onClick={() => {
                    setQuizActive(false);
                    setFinished(false);
                  }}
                >
                  Kelimelere Dön
                </button>
              </div>
            </div>
          ) : currentQuestion ? (
            <>
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 800 }}>
                <span>
                  {selectedSub.code} · Soru {qIndex + 1} / {questions.length}
                </span>
                <span>
                  {currentQuestion.direction === "en_to_tr"
                    ? "Türkçe anlamını bul"
                    : "İngilizce karşılığını bul"}
                </span>
              </div>

              <div className="uws-quiz-prompt">
                <span className="uws-quiz-kicker">
                  {currentQuestion.direction === "en_to_tr"
                    ? "İngilizce Kelime (Soru)"
                    : "Türkçe Anlam (Soru)"}
                </span>
                <h2 className="uws-quiz-word">{currentQuestion.prompt}</h2>
                {currentQuestion.direction === "en_to_tr" && (
                  <button
                    type="button"
                    className="uws-btn uws-btn--sm"
                    onClick={() => speakEnglish(currentQuestion.prompt)}
                  >
                    <Volume2 size={14} /> Dinle
                  </button>
                )}
              </div>

              <div className="uws-options">
                {currentQuestion.options.map((opt) => {
                  const isChosen = chosenOpt === opt;
                  const isRight =
                    opt.trim().toLocaleLowerCase("tr-TR") ===
                    currentQuestion.correctAnswer.trim().toLocaleLowerCase("tr-TR");
                  const cls = chosenOpt
                    ? isRight
                      ? "is-correct"
                      : isChosen
                        ? "is-wrong"
                        : ""
                    : "";
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={Boolean(chosenOpt)}
                      className={`uws-opt ${cls}`}
                      onClick={() => handlePickOption(opt)}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="uws-empty">Soru oluşturulamadı.</div>
          )}
        </section>
      )}
    </div>
  );
}
