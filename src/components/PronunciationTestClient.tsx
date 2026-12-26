"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  CheckCircle2,
  Mic,
  MicOff,
  RotateCcw,
  Star,
  Volume2,
  XCircle,
} from "lucide-react";
import { WordImageThumb } from "@/components/flashcards/FlashcardImage";
import { getTtsRateFromPreferences } from "@/lib/preferences";
import {
  evaluatePronunciation,
  type PronunciationMatchStatus,
} from "@/lib/pronunciation";
import { playCorrectSfx, playWrongSfx } from "@/games/audio";
import "./PronunciationTestClient.css";

export type PronunciationSourceMode = "all" | "unit" | "teacher";

export interface PronunciationWord {
  id: string;
  english: string;
  turkish: string;
  phonetic?: string | null;
  exampleSentence?: string | null;
  imageUrl?: string | null;
  source?: "teacher" | "unit";
  sourceTag?: string | null;
}

export interface PronunciationUnitGroup {
  slug: string;
  number: number;
  titleTr: string;
  titleEn: string;
  words: PronunciationWord[];
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: {
    readonly length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

interface SpeechWindow extends Window {
  SpeechRecognition?: SpeechRecognitionCtor;
  webkitSpeechRecognition?: SpeechRecognitionCtor;
}

interface FeedbackState {
  status: PronunciationMatchStatus;
  spokenText: string;
  feedback: string;
  xpEarned: number;
  stamp: number;
}

interface WordAttemptRecord {
  word: PronunciationWord;
  passed: boolean;
  xpEarned: number;
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as SpeechWindow;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

function buildWordDeck(
  mode: PronunciationSourceMode,
  teacherWords: PronunciationWord[],
  activeUnit: PronunciationUnitGroup | undefined
): PronunciationWord[] {
  const unitWords = activeUnit?.words ?? [];

  if (mode === "teacher") {
    return teacherWords;
  }
  if (mode === "unit") {
    return unitWords;
  }

  // Default "all": teacher words first, then selected unit words (deduplicated)
  const seen = new Set<string>();
  const combined: PronunciationWord[] = [];

  for (const w of teacherWords) {
    const key = w.english.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    combined.push(w);
  }
  for (const w of unitWords) {
    const key = w.english.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    combined.push(w);
  }

  return combined;
}

export default function PronunciationTestClient({
  teacherWords,
  unitGroups,
}: {
  teacherWords: PronunciationWord[];
  unitGroups: PronunciationUnitGroup[];
}) {
  const router = useRouter();
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [sourceMode, setSourceMode] = useState<PronunciationSourceMode>("all");
  const [selectedUnitSlug, setSelectedUnitSlug] = useState<string>(
    unitGroups[0]?.slug ?? ""
  );
  const [deckOrder, setDeckOrder] = useState<PronunciationWord[] | null>(null);
  const [index, setIndex] = useState(0);
  const [listening, setListening] = useState(false);
  const [checking, setChecking] = useState(false);
  const [speechSupported] = useState<boolean>(() =>
    typeof window === "undefined" ? true : Boolean(getSpeechRecognitionCtor())
  );
  const [micError, setMicError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackState | null>(null);
  const [sessionXp, setSessionXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [passedWordIds, setPassedWordIds] = useState<Set<string>>(() => new Set());
  const [records, setRecords] = useState<Record<string, WordAttemptRecord>>({});
  const [completed, setCompleted] = useState(false);

  const activeUnit = useMemo(
    () =>
      unitGroups.find((u) => u.slug === selectedUnitSlug) ?? unitGroups[0],
    [selectedUnitSlug, unitGroups]
  );

  const baseDeck = useMemo(
    () => buildWordDeck(sourceMode, teacherWords, activeUnit),
    [sourceMode, teacherWords, activeUnit]
  );

  const words = deckOrder ?? baseDeck;
  const currentWord = words[index] ?? null;
  const progressPct =
    words.length > 0
      ? Math.round(((index + (completed ? 1 : 0)) / words.length) * 100)
      : 0;

  const activeSourceLabel = useMemo(() => {
    if (sourceMode === "teacher") {
      return "Öğretmenin Belirledikleri";
    }
    if (sourceMode === "unit" && activeUnit) {
      return `${activeUnit.number}. ${activeUnit.titleTr}`;
    }
    if (teacherWords.length > 0 && activeUnit) {
      return `Öğretmen + ${activeUnit.number}. Ünite`;
    }
    return activeUnit ? `${activeUnit.number}. ${activeUnit.titleTr}` : "Tüm Kelimeler";
  }, [activeUnit, sourceMode, teacherWords.length]);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
        recognitionRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const stopMicIfActive = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListening(false);
  }, []);

  const resetProgressForSelection = useCallback(() => {
    stopMicIfActive();
    setDeckOrder(null);
    setIndex(0);
    setFeedback(null);
    setMicError(null);
    setCompleted(false);
  }, [stopMicIfActive]);

  const handleSelectSource = (mode: PronunciationSourceMode) => {
    if (mode === sourceMode) return;
    setSourceMode(mode);
    resetProgressForSelection();
  };

  const handleSelectUnit = (slug: string) => {
    setSelectedUnitSlug(slug);
    if (sourceMode === "teacher") {
      setSourceMode("unit");
    }
    resetProgressForSelection();
  };

  const speakWord = useCallback((text: string, slow = false) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "en-US";
      utterance.rate = slow ? 0.68 : getTtsRateFromPreferences();
      utterance.pitch = 1;
      window.speechSynthesis.speak(utterance);
    } catch {
      // Speech synthesis is optional enhancement
    }
  }, []);

  const submitPronunciation = useCallback(
    async (target: PronunciationWord, alternatives: string[]) => {
      setChecking(true);
      const localEval = evaluatePronunciation(target.english, alternatives);
      const alreadyAwarded = passedWordIds.has(target.id);

      let finalStatus: PronunciationMatchStatus = localEval.status;
      let finalFeedback = localEval.feedback;
      let finalSpoken = localEval.normalizedSpoken || localEval.spokenText;
      let awardedXp = 0;

      if (localEval.isCorrect && !alreadyAwarded) {
        try {
          const res = await fetch("/api/student/pronunciation", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              word: target.english,
              spokenText: alternatives[0] ?? "",
              alternatives: alternatives.slice(0, 5),
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as {
              status: PronunciationMatchStatus;
              spokenText?: string;
              feedback?: string;
              xpEarned?: number;
            };
            finalStatus = data.status;
            finalSpoken = data.spokenText ?? finalSpoken;
            finalFeedback = data.feedback ?? finalFeedback;
            awardedXp = Number(data.xpEarned ?? 0);
            if (awardedXp > 0) {
              router.refresh();
            }
          } else {
            awardedXp = 0;
            finalFeedback = "Harika! Doğru söyledin (XP kaydedilemedi)";
          }
        } catch {
          awardedXp = 0;
          finalFeedback = "Harika! Doğru söyledin (bağlantı hatası)";
        }
      } else if (localEval.isCorrect && alreadyAwarded) {
        finalFeedback = "Harika! Bu kelimeden XP'ni zaten aldın";
      }

      if (finalStatus === "exact") {
        const nextStreak = streak + 1;
        setStreak(nextStreak);
        playCorrectSfx(nextStreak);
        if (awardedXp > 0) {
          setSessionXp((prev) => prev + awardedXp);
        }
        setPassedWordIds((prev) => {
          const next = new Set(prev);
          next.add(target.id);
          return next;
        });
        setRecords((prev) => ({
          ...prev,
          [target.id]: {
            word: target,
            passed: true,
            xpEarned: (prev[target.id]?.xpEarned ?? 0) + awardedXp,
          },
        }));
      } else {
        setStreak(0);
        playWrongSfx();
        setRecords((prev) => ({
          ...prev,
          [target.id]: {
            word: target,
            passed: prev[target.id]?.passed ?? false,
            xpEarned: prev[target.id]?.xpEarned ?? 0,
          },
        }));
      }

      setFeedback({
        status: finalStatus,
        spokenText: finalSpoken,
        feedback: finalFeedback,
        xpEarned: awardedXp,
        stamp: Date.now(),
      });
      setChecking(false);
    },
    [passedWordIds, router, streak]
  );

  const handleToggleListening = useCallback(() => {
    if (!currentWord || checking) return;
    setMicError(null);

    if (listening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicError(
        "Tarayıcın ses tanımayı desteklemiyor. Google Chrome veya Edge ile açabilirsin."
      );
      return;
    }

    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore
    }

    const recognition = new Ctor();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.maxAlternatives = 5;
    recognition.continuous = false;

    recognition.onstart = () => {
      setListening(true);
      setMicError(null);
      setFeedback(null);
    };

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      const alternatives: string[] = [];
      const firstResult = event.results?.[0];
      if (firstResult) {
        const count = Math.min(firstResult.length, 5);
        for (let i = 0; i < count; i += 1) {
          const text = firstResult[i]?.transcript?.trim();
          if (text) alternatives.push(text);
        }
      }
      void submitPronunciation(currentWord, alternatives);
    };

    recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
      setListening(false);
      if (
        event.error === "not-allowed" ||
        event.error === "service-not-allowed"
      ) {
        setMicError(
          "Mikrofon izni verilmedi. Tarayıcı adres çubuğundan mikrofon iznini açıp tekrar dene."
        );
      } else if (event.error === "no-speech") {
        setMicError(
          "Ses algılanamadı. Mikrofona basıp kelimeyi yüksek sesle söyle."
        );
      } else if (event.error === "audio-capture") {
        setMicError(
          "Mikrofon bulunamadı. Cihazında çalışan bir mikrofon olduğundan emin ol."
        );
      } else {
        setMicError(
          "Mikrofon dinlenirken bir sorun oluştu. Tekrar deneyebilirsin."
        );
      }
    };

    recognition.onend = () => {
      setListening(false);
      recognitionRef.current = null;
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      setListening(false);
      setMicError("Mikrofon başlatılamadı. Bir saniye bekleyip tekrar dene.");
    }
  }, [checking, currentWord, listening, submitPronunciation]);

  const handleNext = () => {
    stopMicIfActive();
    setMicError(null);
    setFeedback(null);
    if (index + 1 >= words.length) {
      setCompleted(true);
    } else {
      setIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    stopMicIfActive();
    setMicError(null);
    setFeedback(null);
    setIndex((prev) => Math.max(0, prev - 1));
  };

  const handleRestart = () => {
    stopMicIfActive();
    setDeckOrder([...baseDeck].sort(() => Math.random() - 0.5));
    setIndex(0);
    setFeedback(null);
    setMicError(null);
    setStreak(0);
    setCompleted(false);
  };

  const recordList = Object.values(records);
  const currentPassedCount = words.filter((w) => passedWordIds.has(w.id)).length;
  const accuracy =
    words.length > 0 ? Math.round((currentPassedCount / words.length) * 100) : 0;

  return (
    <div className="pt-page">
      {/* Top Bar */}
      <div className="pt-top-bar">
        <Link href="/panel" className="pt-back-link">
          <ArrowLeft size={16} />
          Panele Dön
        </Link>

        <div className="pt-stats-row">
          <span className="pt-stat-chip">
            {currentPassedCount}/{words.length} Doğru
          </span>
          {streak >= 2 && <span className="pt-stat-chip">{streak} Seri</span>}
          <span className="pt-stat-chip pt-stat-chip--xp">
            <Star size={14} fill="currentColor" />
            +{sessionXp} XP
          </span>
        </div>
      </div>

      {/* Header */}
      <div className="pt-header-card">
        <div>
          <h1 className="pt-header-title">Telaffuz Testi</h1>
          <p className="pt-header-sub">
            Kelimeyi dinle, mikrofona bas ve İngilizce olarak yüksek sesle söyle.
          </p>
        </div>
        <span className="pt-source-tag">{activeSourceLabel}</span>
      </div>

      {/* Source Switcher: Tümü / Ünite Kelimeleri / Öğretmenin Belirledikleri */}
      <section className="pt-source-panel" aria-label="Kelime kaynağı seçimi">
        <div className="pt-source-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={sourceMode === "all"}
            className={`pt-source-tab${
              sourceMode === "all" ? " pt-source-tab--active" : ""
            }`}
            onClick={() => handleSelectSource("all")}
          >
            Tümü
            <span className="pt-source-count">
              {buildWordDeck("all", teacherWords, activeUnit).length}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sourceMode === "unit"}
            className={`pt-source-tab${
              sourceMode === "unit" ? " pt-source-tab--active" : ""
            }`}
            onClick={() => handleSelectSource("unit")}
          >
            Ünite Kelimeleri
            <span className="pt-source-count">
              {activeUnit?.words.length ?? 0}
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={sourceMode === "teacher"}
            className={`pt-source-tab${
              sourceMode === "teacher" ? " pt-source-tab--active" : ""
            }`}
            onClick={() => handleSelectSource("teacher")}
          >
            Öğretmenin Belirledikleri
            <span className="pt-source-count">{teacherWords.length}</span>
          </button>
        </div>

        {(sourceMode === "unit" || sourceMode === "all") && (
          <div className="pt-unit-row" aria-label="Aktif 5 ünite">
            {unitGroups.map((unit) => (
              <button
                key={unit.slug}
                type="button"
                className={`pt-unit-chip${
                  unit.slug === activeUnit?.slug ? " pt-unit-chip--active" : ""
                }`}
                onClick={() => handleSelectUnit(unit.slug)}
              >
                {unit.number}. {unit.titleTr}
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Progress */}
      {words.length > 0 && (
        <div className="pt-progress-wrap">
          <div className="pt-progress-meta">
            <span>
              {completed
                ? "Oturum tamamlandı"
                : `Kelime ${index + 1} / ${words.length}`}
            </span>
            <span>%{progressPct}</span>
          </div>
          <div
            className="pt-progress-track"
            role="progressbar"
            aria-valuenow={progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="pt-progress-fill"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {!speechSupported && (
        <div className="pt-warning" role="alert">
          <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>
            Tarayıcın yerleşik ses tanımayı (Web Speech API) desteklemiyor.
            Telaffuz testi için <strong>Google Chrome</strong> veya{" "}
            <strong>Microsoft Edge</strong> kullanabilirsin. Dinleme butonları
            yine çalışır.
          </span>
        </div>
      )}

      {words.length === 0 ? (
        <div className="pt-summary">
          <AlertCircle size={38} />
          <h2 className="pt-header-title">
            {sourceMode === "teacher"
              ? "Öğretmenin henüz özel kelime eklemedi"
              : "Henüz kelime bulunamadı"}
          </h2>
          <p className="pt-header-sub">
            {sourceMode === "teacher"
              ? "Şimdilik ünite kelimeleriyle telaffuz çalışmaya devam edebilirsin."
              : "Başka bir ünite seçerek devam edebilirsin."}
          </p>
          <button
            type="button"
            className="pt-btn pt-btn--primary"
            onClick={() => handleSelectSource("unit")}
          >
            Ünite Kelimelerine Geç
          </button>
        </div>
      ) : completed ? (
        <section className="pt-summary" aria-label="Telaffuz testi özeti">
          <div className="pt-summary-icon" aria-hidden="true">
            <Award size={32} />
          </div>
          <div>
            <h2 className="pt-header-title">Harika Çalışma!</h2>
            <p className="pt-header-sub">
              {currentPassedCount} kelimeyi net şekilde telaffuz ettin.
            </p>
          </div>

          <div className="pt-summary-grid">
            <div className="pt-summary-box">
              <span className="pt-summary-val">+{sessionXp}</span>
              <span className="pt-summary-lbl">Kazanılan XP</span>
            </div>
            <div className="pt-summary-box">
              <span className="pt-summary-val">
                {currentPassedCount}/{words.length}
              </span>
              <span className="pt-summary-lbl">Doğru Kelime</span>
            </div>
            <div className="pt-summary-box">
              <span className="pt-summary-val">%{accuracy}</span>
              <span className="pt-summary-lbl">Başarı</span>
            </div>
          </div>

          {recordList.length > 0 && (
            <div className="pt-summary-list">
              {recordList.map((rec) => (
                <div key={rec.word.id} className="pt-summary-item">
                  <span>
                    {rec.word.english}{" "}
                    <span style={{ color: "#6b6159", fontWeight: 600 }}>
                      — {rec.word.turkish}
                    </span>
                  </span>
                  <span
                    style={{
                      color: rec.passed ? "#15803d" : "#b91c1c",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {rec.passed ? `Doğru (+${rec.xpEarned} XP)` : "Tekrar dene"}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div className="pt-actions-row">
            <Link href="/panel" className="pt-btn pt-btn--secondary">
              Panele Dön
            </Link>
            <button
              type="button"
              onClick={handleRestart}
              className="pt-btn pt-btn--orange"
            >
              <RotateCcw size={17} />
              Tekrar Oyna
            </button>
          </div>
        </section>
      ) : (
        currentWord && (
          <section
            key={`${currentWord.id}-${feedback?.stamp ?? 0}`}
            className={`pt-card${
              feedback?.status === "exact"
                ? " pt-card--exact"
                : feedback
                  ? " pt-card--wrong"
                  : ""
            }`}
          >
            {feedback?.status === "exact" && feedback.xpEarned > 0 && (
              <span className="pt-xp-float" aria-hidden="true">
                +{feedback.xpEarned} XP
              </span>
            )}

            {currentWord.sourceTag && (
              <span
                className={`pt-word-source-badge${
                  currentWord.source === "unit"
                    ? " pt-word-source-badge--unit"
                    : ""
                }`}
              >
                {currentWord.sourceTag}
              </span>
            )}

            <WordImageThumb
              english={currentWord.english}
              turkish={currentWord.turkish}
              imageUrl={currentWord.imageUrl}
              size="lg"
            />

            <div className="pt-word-block">
              <h2 className="pt-word-en">{currentWord.english}</h2>
              {currentWord.phonetic && (
                <span className="pt-word-phonetic">{currentWord.phonetic}</span>
              )}
              <p className="pt-word-tr">{currentWord.turkish}</p>
              {currentWord.exampleSentence && (
                <p className="pt-example">
                  &ldquo;{currentWord.exampleSentence}&rdquo;
                </p>
              )}
            </div>

            <div className="pt-listen-row">
              <button
                type="button"
                className="pt-listen-btn"
                onClick={() => speakWord(currentWord.english, false)}
              >
                <Volume2 size={18} />
                Dinle
              </button>
              <button
                type="button"
                className="pt-listen-btn"
                onClick={() => speakWord(currentWord.english, true)}
              >
                <Volume2 size={18} />
                Yavaş Dinle
              </button>
            </div>

            <div className="pt-mic-zone">
              <button
                type="button"
                className={`pt-mic-btn${
                  listening ? " pt-mic-btn--listening" : ""
                }`}
                onClick={handleToggleListening}
                disabled={checking}
                aria-label={
                  listening
                    ? "Dinlemeyi durdur"
                    : "Mikrofonu başlat ve söyle"
                }
              >
                {listening ? <MicOff size={34} /> : <Mic size={34} />}
              </button>
              <span className="pt-mic-status" role="status" aria-live="polite">
                {checking
                  ? "Kontrol ediliyor..."
                  : listening
                    ? "Dinliyorum... Şimdi söyle!"
                    : "Konuşmak için mikrofona dokun"}
              </span>
              <span className="pt-mic-hint">
                Dil: English (US) · 5 alternatif kontrol · Doğru = +10 XP
              </span>
            </div>

            {micError && (
              <div
                className="pt-warning"
                role="alert"
                style={{ width: "100%", textAlign: "left" }}
              >
                <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{micError}</span>
              </div>
            )}

            {feedback && (
              <div
                className={`pt-feedback pt-feedback--${feedback.status}`}
                role="status"
                aria-live="polite"
              >
                <div className="pt-feedback-head">
                  <span
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    {feedback.status === "exact" ? (
                      <CheckCircle2 size={19} />
                    ) : (
                      <XCircle size={19} />
                    )}
                    {feedback.status === "exact"
                      ? "Harika! Doğru söyledin"
                      : "Tekrar Deneyelim"}
                  </span>
                  {feedback.xpEarned > 0 && <span>+{feedback.xpEarned} XP</span>}
                </div>
                <p className="pt-feedback-msg">{feedback.feedback}</p>
                {feedback.spokenText && (
                  <div className="pt-heard-row">
                    <span className="pt-heard-chip">
                      Sen: &ldquo;{feedback.spokenText}&rdquo;
                    </span>
                    <span className="pt-heard-chip">
                      Doğrusu: &ldquo;
                      {currentWord.english.trim().toLowerCase()}&rdquo;
                    </span>
                  </div>
                )}
              </div>
            )}

            <div className="pt-actions-row">
              <button
                type="button"
                className="pt-btn pt-btn--secondary"
                onClick={handlePrev}
                disabled={index === 0}
              >
                <ArrowLeft size={16} />
                Önceki
              </button>
              <button
                type="button"
                className="pt-btn pt-btn--primary"
                onClick={handleNext}
              >
                {index + 1 >= words.length ? "Sonucu Gör" : "Sonraki Kelime"}
                <ArrowRight size={16} />
              </button>
            </div>
          </section>
        )
      )}
    </div>
  );
}
