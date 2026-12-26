"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookmarkPlus,
  CheckCircle2,
  Flame,
  RotateCcw,
  RefreshCw,
  Volume2,
  Trophy,
  Repeat2,
} from "lucide-react";
import type { FlashcardItem } from "@/lib/flashcards/types";
import { calculateAccuracyPct } from "@/lib/flashcards/types";
import {
  playWordPronunciation,
  speakTurkishText,
  stopAllPronunciation,
  warmUpSpeechSynthesis,
} from "@/lib/audio/client";
import {
  playCorrectSfx,
  playFinishSfx,
  playTapSfx,
  playWrongSfx,
} from "@/games/audio";
import FlashcardImage from "@/components/flashcards/FlashcardImage";
import "./FlashcardsHub.css";

interface ActiveSessionState {
  id: string;
  sourceType: "deck" | "pool" | "notebook";
  deckId: string | null;
  deckTitle: string;
  totalCards: number;
  knownKeys: string[];
  reviewKeys: string[];
  currentIndex: number;
  roundNumber: number;
}

export default function FlashcardPlayer({
  initialSession,
  initialCards,
  onExit,
  onSessionCompleted,
}: {
  initialSession: ActiveSessionState;
  initialCards: FlashcardItem[];
  onExit: () => void;
  onSessionCompleted?: () => void;
}) {
  const [sessionId] = useState(initialSession.id);
  const [deckTitle] = useState(initialSession.deckTitle);
  const [roundCards, setRoundCards] = useState<FlashcardItem[]>(initialCards);
  const [allCardsMap] = useState<Map<string, FlashcardItem>>(
    () => new Map(initialCards.map((c) => [c.key, c]))
  );
  const [currentIndex, setCurrentIndex] = useState(
    Math.min(initialSession.currentIndex, Math.max(initialCards.length - 1, 0))
  );
  const [roundNumber, setRoundNumber] = useState(initialSession.roundNumber);
  const [knownKeys, setKnownKeys] = useState<string[]>(initialSession.knownKeys);
  const [reviewKeys, setReviewKeys] = useState<string[]>(
    initialSession.reviewKeys
  );
  const [isFlipped, setIsFlipped] = useState(false);
  const [mode, setMode] = useState<"studying" | "round_end" | "completed">(
    "studying"
  );
  const [speakingTarget, setSpeakingTarget] = useState<
    "word" | "sentence" | "turkish" | null
  >(null);
  const [ttsWarning, setTtsWarning] = useState<string | null>(null);
  const [notebookStatus, setNotebookStatus] = useState<Record<string, "saved" | "exists" | "saving">>({});
  const [toast, setToast] = useState<string | null>(null);
  const [combo, setCombo] = useState(0);
  const [feedbackAnim, setFeedbackAnim] = useState<"correct" | "wrong" | null>(null);
  const [feedbackKey, setFeedbackKey] = useState(0);
  const [xpBurst, setXpBurst] = useState<{ key: number; label: string } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingAnswersRef = useRef<
    Array<{
      result: "known" | "review";
      flashcardId: string | null;
      wordId: string | null;
      english: string;
      turkish: string;
    }>
  >([]);
  const latestProgressRef = useRef({
    currentIndex: Math.min(
      initialSession.currentIndex,
      Math.max(initialCards.length - 1, 0)
    ),
    knownKeys: initialSession.knownKeys,
    reviewKeys: initialSession.reviewKeys,
  });

  const currentCard = roundCards[currentIndex] ?? null;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 1800);
  }, []);

  useEffect(() => {
    warmUpSpeechSynthesis();
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      stopAllPronunciation();
    };
  }, []);

  const speakText = useCallback(
    (
      text: string,
      target: "word" | "sentence" | "turkish",
      audioUrl?: string | null
    ) => {
      if (typeof window === "undefined") return;
      const clean = text.trim();
      if (!clean) return;

      setTtsWarning(null);
      const callbacks = {
        onStart: () => setSpeakingTarget(target),
        onEnd: () => setSpeakingTarget(null),
        onError: () => {
          setSpeakingTarget(null);
          setTtsWarning("Seslendirme şu an başlatılamadı. Lütfen tekrar deneyin.");
        },
      };

      if (target === "turkish") {
        speakTurkishText(clean, callbacks);
        return;
      }

      playWordPronunciation(
        clean,
        target === "word" ? audioUrl : null,
        callbacks
      );
    },
    []
  );

  const persistPatch = useCallback(
    async (payload: Record<string, unknown>, includePending = false) => {
      const merged: Record<string, unknown> = { ...payload };
      if (includePending && pendingAnswersRef.current.length > 0) {
        merged.pendingAnswers = pendingAnswersRef.current.splice(0);
      }
      try {
        await fetch(`/api/student/flashcards/sessions/${sessionId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(merged),
          keepalive: true,
        });
      } catch {
        // Keep studying smooth even if offline momentarily
      }
    },
    [sessionId]
  );

  useEffect(() => {
    const queue = pendingAnswersRef.current;
    const flushIfNeeded = () => {
      if (queue.length > 0) {
        const snap = latestProgressRef.current;
        const snapshotItems = queue.splice(0);
        void fetch(`/api/student/flashcards/sessions/${sessionId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "save_position",
            currentIndex: snap.currentIndex,
            knownKeys: snap.knownKeys,
            reviewKeys: snap.reviewKeys,
            pendingAnswers: snapshotItems,
          }),
          keepalive: true,
        }).catch(() => {});
      }
    };
    window.addEventListener("pagehide", flushIfNeeded);
    return () => {
      window.removeEventListener("pagehide", flushIfNeeded);
      flushIfNeeded();
    };
  }, [sessionId]);

  function handleAnswer(result: "known" | "review") {
    if (!currentCard) return;

    stopAllPronunciation();
    setSpeakingTarget(null);

    const cardKey = currentCard.key;
    let nextKnown = knownKeys.filter((k) => k !== cardKey);
    let nextReview = reviewKeys.filter((k) => k !== cardKey);

    if (result === "known") {
      nextKnown = [...nextKnown, cardKey];
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      playCorrectSfx(nextCombo);
      setFeedbackAnim("correct");
      setFeedbackKey((k) => k + 1);
      setXpBurst({
        key: Date.now(),
        label: nextCombo >= 2 ? `+10 XP · ${nextCombo}x` : "+10 XP",
      });
      showToast(`"${currentCard.english}" bilinenlere eklendi.`);
    } else {
      nextReview = [...nextReview, cardKey];
      setCombo(0);
      setXpBurst(null);
      playWrongSfx();
      setFeedbackAnim("wrong");
      setFeedbackKey((k) => k + 1);
      showToast(`"${currentCard.english}" tekrar turuna eklendi.`);
    }

    const isLastInRound = currentIndex + 1 >= roundCards.length;
    const nextIdx = isLastInRound ? currentIndex : currentIndex + 1;

    // Keep state & answers purely local during play — flush once at round end / completion / exit
    pendingAnswersRef.current.push({
      result,
      flashcardId: currentCard.id ?? null,
      wordId: currentCard.wordId ?? null,
      english: currentCard.english,
      turkish: currentCard.turkish,
    });
    latestProgressRef.current = {
      currentIndex: nextIdx,
      knownKeys: nextKnown,
      reviewKeys: nextReview,
    };
    setKnownKeys(nextKnown);
    setReviewKeys(nextReview);
    setIsFlipped(false);

    if (isLastInRound) {
      if (nextReview.length > 0) {
        setMode("round_end");
        void persistPatch(
          {
            action: "save_position",
            currentIndex: nextIdx,
            knownKeys: nextKnown,
            reviewKeys: nextReview,
          },
          true
        );
      } else {
        playFinishSfx();
        setMode("completed");
        onSessionCompleted?.();
        void persistPatch(
          {
            action: "complete",
            knownKeys: nextKnown,
            reviewKeys: nextReview,
            currentIndex: nextIdx,
          },
          true
        );
      }
    } else {
      setCurrentIndex(nextIdx);
    }
  }

  async function handleStartReviewRound() {
    const cardsToReview = reviewKeys
      .map((k) => allCardsMap.get(k))
      .filter((c): c is FlashcardItem => Boolean(c));

    if (cardsToReview.length === 0) {
      await handleFinishWithCurrentResults();
      return;
    }

    const nextRound = roundNumber + 1;
    setRoundNumber(nextRound);
    setRoundCards(cardsToReview);
    setCurrentIndex(0);
    setIsFlipped(false);
    setCombo(0);
    setXpBurst(null);
    setFeedbackAnim(null);
    setMode("studying");

    await persistPatch({
      action: "start_review_round",
      roundNumber: nextRound,
      cardKeys: cardsToReview.map((c) => c.key),
      knownKeys,
      reviewKeys,
      currentIndex: 0,
    });
  }

  async function handleFinishWithCurrentResults() {
    await persistPatch({
      action: "complete",
      knownKeys,
      reviewKeys,
      currentIndex,
    });
    setMode("completed");
    onSessionCompleted?.();
  }

  async function handleRestartFullDeck() {
    const allCards = Array.from(allCardsMap.values());
    setRoundCards(allCards);
    setCurrentIndex(0);
    setRoundNumber(1);
    setKnownKeys([]);
    setReviewKeys([]);
    setIsFlipped(false);
    setCombo(0);
    setXpBurst(null);
    setFeedbackAnim(null);
    setMode("studying");

    await persistPatch({
      action: "start_review_round",
      roundNumber: 1,
      cardKeys: allCards.map((c) => c.key),
      knownKeys: [],
      reviewKeys: [],
      currentIndex: 0,
    });
  }

  async function handleAddToNotebook(card: FlashcardItem) {
    const status = notebookStatus[card.key];
    if (status === "saved" || status === "exists" || status === "saving") return;

    setNotebookStatus((prev) => ({ ...prev, [card.key]: "saving" }));
    try {
      const res = await fetch("/api/student/notebook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          word: card.english,
          meaning: card.turkish,
          unit: card.unitTitle ?? deckTitle,
          example: card.exampleSentence ?? null,
        }),
      });
      if (res.status === 409) {
        setNotebookStatus((prev) => ({ ...prev, [card.key]: "exists" }));
        showToast("Bu kelime zaten Kelime Defterim'de kayıtlı.");
        return;
      }
      if (!res.ok) {
        throw new Error("Kaydedilemedi");
      }
      setNotebookStatus((prev) => ({ ...prev, [card.key]: "saved" }));
      showToast(`"${card.english}" Kişisel Kelime Defterine eklendi!`);
    } catch {
      setNotebookStatus((prev) => {
        const next = { ...prev };
        delete next[card.key];
        return next;
      });
      showToast("Kelime defterine eklenemedi, tekrar deneyin.");
    }
  }

  const totalUnique = allCardsMap.size;
  const accuracyPct = useMemo(
    () => calculateAccuracyPct(knownKeys.length, Math.max(totalUnique, 1)),
    [knownKeys.length, totalUnique]
  );

  const progressPct =
    roundCards.length > 0
      ? Math.round(((currentIndex + 1) / roundCards.length) * 100)
      : 0;

  const cardAnimClass =
    feedbackAnim === "correct"
      ? feedbackKey % 2 === 0
        ? "game-pop-glow-a"
        : "game-pop-glow-b"
      : feedbackAnim === "wrong"
        ? feedbackKey % 2 === 0
          ? "game-shake-a"
          : "game-shake-b"
        : "";

  if (mode === "round_end") {
    return (
      <div className="fcp-wrap">
        <div className="fcp-topbar">
          <button type="button" onClick={onExit} className="fc-btn fc-btn--soft">
            <ArrowLeft size={16} />
            Çıkış
          </button>
          <div className="fcp-title-group">
            <h2 className="fcp-deck-title">{deckTitle}</h2>
            <span className="fcp-round-label">{roundNumber}. Tur Tamamlandı</span>
          </div>
        </div>

        <div className="fcp-summary-card">
          <div className="fcp-summary-badge fcp-summary-badge--review">
            <Repeat2 size={30} />
          </div>
          <div>
            <h3 className="fc-title">Tekrar Edilecek Kelimeler Var!</h3>
            <p className="fc-subtitle">
              Bu turda <strong>{reviewKeys.length}</strong> kelimeyi tekrar etmek
              için işaretledin. Hemen tekrar turuna başlayarak hepsini
              pekiştirebilirsin.
            </p>
          </div>

          <div className="fcp-summary-stats">
            <div className="fcp-summary-stat">
              <strong>{totalUnique}</strong>
              <span>Toplam Kart</span>
            </div>
            <div className="fcp-summary-stat">
              <strong>{knownKeys.length}</strong>
              <span>Bildim</span>
            </div>
            <div className="fcp-summary-stat">
              <strong>{reviewKeys.length}</strong>
              <span>Tekrar Et</span>
            </div>
            <div className="fcp-summary-stat">
              <strong>%{accuracyPct}</strong>
              <span>Başarı</span>
            </div>
          </div>

          <div className="fcp-summary-actions">
            <button
              type="button"
              onClick={handleStartReviewRound}
              className="fc-btn fc-btn--primary"
            >
              <RotateCcw size={16} />
              Tekrar Turunu Başlat ({reviewKeys.length} Kart)
            </button>
            <button
              type="button"
              onClick={handleFinishWithCurrentResults}
              className="fc-btn fc-btn--soft"
            >
              Şimdilik Bitir
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (mode === "completed") {
    return (
      <div className="fcp-wrap">
        <div className="fcp-topbar">
          <button type="button" onClick={onExit} className="fc-btn fc-btn--soft">
            <ArrowLeft size={16} />
            Destelere Dön
          </button>
          <div className="fcp-title-group">
            <h2 className="fcp-deck-title">{deckTitle}</h2>
            <span className="fcp-round-label">Çalışma Tamamlandı</span>
          </div>
        </div>

        <div className="fcp-summary-card">
          <div className="fcp-summary-badge">
            <Trophy size={30} />
          </div>
          <div>
            <h3 className="fc-title">Harika Çalışma!</h3>
            <p className="fc-subtitle">
              {reviewKeys.length === 0
                ? "Destede bulunan tüm kelimeleri başarıyla tamamladın."
                : `Bu oturumda ${knownKeys.length} kelimeyi bildin. Kalan kelimeleri istediğin zaman tekrar çalışabilirsin.`}
            </p>
          </div>

          <div className="fcp-summary-stats">
            <div className="fcp-summary-stat">
              <strong>{totalUnique}</strong>
              <span>Toplam Kart</span>
            </div>
            <div className="fcp-summary-stat">
              <strong>{knownKeys.length}</strong>
              <span>Bildim</span>
            </div>
            <div className="fcp-summary-stat">
              <strong>{reviewKeys.length}</strong>
              <span>Tekrar Gerekli</span>
            </div>
            <div className="fcp-summary-stat">
              <strong>%{accuracyPct}</strong>
              <span>Başarı Yüzdesi</span>
            </div>
          </div>

          <div className="fcp-summary-actions">
            {reviewKeys.length > 0 && (
              <button
                type="button"
                onClick={handleStartReviewRound}
                className="fc-btn fc-btn--primary"
              >
                <RotateCcw size={16} />
                Bilinmeyenleri Tekrar Et ({reviewKeys.length})
              </button>
            )}
            <button
              type="button"
              onClick={handleRestartFullDeck}
              className="fc-btn fc-btn--ink"
            >
              <RefreshCw size={16} />
              Tekrar Çalış
            </button>
            <button
              type="button"
              onClick={onExit}
              className="fc-btn fc-btn--soft"
            >
              Flash Kartlara Dön
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!currentCard) {
    return (
      <div className="fcp-wrap">
        <div className="fc-empty-card">
          Bu çalışmada görüntülenecek kart bulunamadı.
        </div>
        <button type="button" onClick={onExit} className="fc-btn fc-btn--soft">
          <ArrowLeft size={16} />
          Geri Dön
        </button>
      </div>
    );
  }

  const nbState = notebookStatus[currentCard.key];

  return (
    <div className="fcp-wrap game-touch-stage relative">
      {xpBurst && (
        <div
          key={xpBurst.key}
          aria-hidden="true"
          className="game-float-xp pointer-events-none absolute top-14 left-1/2 z-30 -translate-x-1/2 rounded-full bg-[#C5EF54] px-3.5 py-1 text-sm font-black text-[#202020] shadow-md"
        >
          {xpBurst.label}
        </div>
      )}

      {/* Header */}
      <div className="fcp-topbar">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            playTapSfx();
            persistPatch(
              {
                action: "save_position",
                currentIndex,
                knownKeys,
                reviewKeys,
              },
              true
            );
            onExit();
          }}
          className="fc-btn fc-btn--soft min-h-[48px] touch-manipulation"
        >
          <ArrowLeft size={16} />
          Kaydet & Çık
        </button>
        <div className="fcp-title-group">
          <h2 className="fcp-deck-title">{deckTitle}</h2>
          <span className="fcp-round-label">
            {roundNumber > 1 ? `Tekrar Turu ${roundNumber}` : "1. Tur"}
          </span>
        </div>
      </div>

      {/* Progress bar */}
      <div className="fcp-progress-box">
        <div className="fcp-progress-meta">
          <span>
            Kart {currentIndex + 1} / {roundCards.length}
          </span>
          <span className="inline-flex items-center gap-2">
            {combo >= 2 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#FF7139] px-2 py-0.5 text-[11px] font-black text-[#18181b]">
                <Flame size={12} />
                {combo}x
              </span>
            )}
            Bildim: {knownKeys.length} · Tekrar: {reviewKeys.length}
          </span>
        </div>
        <div
          className="fc-progress-track"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="fc-progress-fill"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {ttsWarning && <div className="fc-alert">{ttsWarning}</div>}

      {/* 3D Flip Card */}
      <div
        className={`fcp-scene touch-manipulation select-none ${cardAnimClass}`}
        role="button"
        tabIndex={0}
        aria-label={
          isFlipped
            ? "Kartın ön yüzünü görmek için tıklayın"
            : "Kartın arka yüzünü ve anlamını görmek için tıklayın"
        }
        onPointerDown={(e) => {
          e.preventDefault();
          playTapSfx();
          setIsFlipped((prev) => !prev);
        }}
        onKeyDown={(e) => {
          if (e.key === " " || e.key === "Enter") {
            e.preventDefault();
            playTapSfx();
            setIsFlipped((prev) => !prev);
          }
        }}
      >
        <div className={`fcp-card-inner ${isFlipped ? "is-flipped" : ""}`}>
          {/* FRONT FACE */}
          <div className="fcp-face fcp-face--front">
            <div className="fcp-face-top">
              <span className="fcp-unit-tag">
                {currentCard.unitTitle || "Ön Yüz"}
              </span>
              <button
                type="button"
                className={`fcp-audio-btn min-h-[48px] touch-manipulation ${
                  speakingTarget === "word" ? "is-speaking" : ""
                }`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  speakText(currentCard.english, "word", currentCard.audioUrl);
                }}
                aria-label={`${currentCard.english} kelimesini dinle`}
              >
                <Volume2 size={17} />
                {speakingTarget === "word" ? "Okunuyor..." : "Dinle"}
              </button>
            </div>

            <div className="fcp-face-body">
              <FlashcardImage
                english={currentCard.english}
                turkish={currentCard.turkish}
                category={currentCard.unitTitle}
                exampleSentence={currentCard.exampleSentence}
                flashcardId={currentCard.id}
                wordId={currentCard.wordId}
                imageUrl={currentCard.imageUrl}
              />
              <h3
                className={`fcp-word ${
                  currentCard.english.trim().length > 13 ? "is-long" : ""
                }`}
              >
                {currentCard.english}
              </h3>
              {currentCard.phonetic && (
                <span className="fcp-phonetic">{currentCard.phonetic}</span>
              )}
            </div>

            <div className="fcp-flip-hint">
              <RefreshCw size={13} />
              Türkçe anlamını görmek için karta dokun
            </div>
          </div>

          {/* BACK FACE */}
          <div className="fcp-face fcp-face--back">
            <div className="fcp-face-top">
              <span className="fcp-unit-tag">Türkçe Anlamı</span>
              <button
                type="button"
                className={`fcp-audio-btn min-h-[48px] touch-manipulation ${
                  speakingTarget === "word" ? "is-speaking" : ""
                }`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  speakText(currentCard.english, "word", currentCard.audioUrl);
                }}
                aria-label="İngilizce telaffuzu dinle"
              >
                <Volume2 size={17} />
                {speakingTarget === "word" ? "Okunuyor..." : "EN Dinle"}
              </button>
            </div>

            <div className="fcp-face-body">
              <h3
                className={`fcp-meaning ${
                  currentCard.turkish.trim().length > 18 ? "is-long" : ""
                }`}
              >
                {currentCard.turkish}
              </h3>
              <button
                type="button"
                className={`fcp-audio-btn fcp-audio-btn--sm min-h-[48px] touch-manipulation ${
                  speakingTarget === "turkish" ? "is-speaking" : ""
                }`}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  speakText(currentCard.turkish, "turkish");
                }}
                aria-label="Türkçe anlamını dinle"
              >
                <Volume2 size={14} />
                {speakingTarget === "turkish" ? "Okunuyor..." : "TR Dinle"}
              </button>
              <span className="fcp-back-word-ref">{currentCard.english}</span>

              {currentCard.exampleSentence && (
                <div className="fcp-example-box">
                  <div className="fcp-example-row">
                    <p className="fcp-example-en">
                      {currentCard.exampleSentence}
                    </p>
                    <button
                      type="button"
                      className={`fcp-audio-btn fcp-audio-btn--sm min-h-[48px] touch-manipulation ${
                        speakingTarget === "sentence" ? "is-speaking" : ""
                      }`}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        speakText(currentCard.exampleSentence || "", "sentence");
                      }}
                      aria-label="Örnek cümleyi dinle"
                    >
                      <Volume2 size={14} />
                      Cümleyi Dinle
                    </button>
                  </div>
                  {currentCard.exampleSentenceTr && (
                    <p className="fcp-example-tr">
                      {currentCard.exampleSentenceTr}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="fcp-flip-hint">
              <RefreshCw size={13} />
              Ön yüze dönmek için dokun
            </div>
          </div>
        </div>
      </div>

      {/* Main Action Buttons */}
      <div className="fcp-actions">
        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            handleAnswer("review");
          }}
          className="fc-btn fc-btn--review min-h-[52px] touch-manipulation"
        >
          <RotateCcw size={18} />
          Tekrar Et
        </button>

        <button
          type="button"
          onPointerDown={(e) => {
            e.preventDefault();
            handleAnswer("known");
          }}
          className="fc-btn fc-btn--know min-h-[52px] touch-manipulation"
        >
          <CheckCircle2 size={18} />
          Biliyorum
        </button>
      </div>

      {/* Secondary Action: Add to Personal Notebook */}
      <div className="fcp-secondary-actions">
        <button
          type="button"
          onClick={() => handleAddToNotebook(currentCard)}
          disabled={nbState === "saved" || nbState === "exists" || nbState === "saving"}
          className="fcp-notebook-btn min-h-[48px] touch-manipulation"
        >
          <BookmarkPlus size={15} />
          {nbState === "saving"
            ? "Ekleniyor..."
            : nbState === "saved"
            ? "Defterime Eklendi"
            : nbState === "exists"
            ? "Defterimde Kayıtlı"
            : "Kelime Defterime Ekle"}
        </button>

        {toast && <span className="fcp-round-label">{toast}</span>}
      </div>
    </div>
  );
}
