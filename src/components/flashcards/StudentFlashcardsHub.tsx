"use client";

import { useCallback, useEffect, useState } from "react";
import {
  BookMarked,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  GraduationCap,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  UserCheck,
} from "lucide-react";
import type {
  FlashcardItem,
  FlashcardSourceType,
  StudentAssignedDeckSummary,
  StudentFlashcardSessionSummary,
  StudentFlashcardStats,
} from "@/lib/flashcards/types";
import FlashcardPlayer from "@/components/flashcards/FlashcardPlayer";
import "./FlashcardsHub.css";

interface OverviewData {
  assignedDecks: StudentAssignedDeckSummary[];
  poolSummary: {
    totalWords: number;
    units: Array<{ id: string; title: string; count: number }>;
  };
  notebookSummary: {
    totalWords: number;
  };
  inProgressSessions: StudentFlashcardSessionSummary[];
  completedSessions: StudentFlashcardSessionSummary[];
  stats: StudentFlashcardStats;
}

interface PlayerLaunchState {
  session: {
    id: string;
    sourceType: FlashcardSourceType;
    deckId: string | null;
    deckTitle: string;
    totalCards: number;
    knownKeys: string[];
    reviewKeys: string[];
    currentIndex: number;
    roundNumber: number;
  };
  cards: FlashcardItem[];
}

function formatDateTr(iso: string | null): string {
  if (!iso) return "";
  try {
    return new Date(iso).toLocaleDateString("tr-TR", {
      day: "numeric",
      month: "short",
    });
  } catch {
    return "";
  }
}

export default function StudentFlashcardsHub() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [activePlayer, setActivePlayer] = useState<PlayerLaunchState | null>(
    null
  );

  const loadOverview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/student/flashcards/overview", {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Flash kart verileri yüklenemedi.");
      }
      setData(json);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Flash kart verileri yüklenemedi."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  async function startStudy(params: {
    launchKey: string;
    sourceType: FlashcardSourceType;
    deckId?: string | null;
    assignmentId?: string | null;
    unitId?: string | null;
    forceNew?: boolean;
  }) {
    setLaunchingId(params.launchKey);
    setError(null);
    try {
      const res = await fetch("/api/student/flashcards/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceType: params.sourceType,
          deckId: params.deckId ?? null,
          assignmentId: params.assignmentId ?? null,
          unitId: params.unitId ?? null,
          forceNew: params.forceNew ?? false,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Çalışma başlatılamadı.");
      }
      setActivePlayer({
        session: json.session,
        cards: json.cards,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Çalışma başlatılamadı.");
    } finally {
      setLaunchingId(null);
    }
  }

  async function resumeSessionById(sessionId: string) {
    setLaunchingId(sessionId);
    setError(null);
    try {
      const res = await fetch(`/api/student/flashcards/sessions/${sessionId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json.error || "Oturum yüklenemedi.");
      }
      setActivePlayer({
        session: json.session,
        cards: json.cards,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Oturum yüklenemedi.");
    } finally {
      setLaunchingId(null);
    }
  }

  if (activePlayer) {
    return (
      <FlashcardPlayer
        initialSession={activePlayer.session}
        initialCards={activePlayer.cards}
        onExit={() => {
          setActivePlayer(null);
          loadOverview();
        }}
      />
    );
  }

  if (loading && !data) {
    return (
      <div className="fc-page">
        <div className="fc-empty-card">Flash kartlar yükleniyor...</div>
      </div>
    );
  }

  const assignedDecks = data?.assignedDecks ?? [];
  const inProgressSessions = data?.inProgressSessions ?? [];
  const completedSessions = data?.completedSessions ?? [];
  const stats = data?.stats;

  return (
    <div className="fc-page">
      {/* Header */}
      <header className="fc-header">
        <div>
          <span className="fc-eyebrow">
            <Sparkles size={13} />
            Bilgi Kartları
          </span>
          <h1 className="fc-title">Flash Kartlar</h1>
          <p className="fc-subtitle">
            Kartları çevir, telaffuzunu dinle, bildiklerini ayır ve
            bilmediklerini tekrar et.
          </p>
        </div>
      </header>

      {error && <div className="fc-alert fc-alert--error">{error}</div>}

      {/* Daily stats */}
      {stats && (
        <section
          className="fc-stats-grid"
          aria-label="Günlük çalışma istatistikleri"
        >
          <div className="fc-stat-card">
            <div className="fc-stat-icon fc-stat-icon--peach">
              <Flame size={20} />
            </div>
            <div>
              <div className="fc-stat-value">{stats.todayStudied}</div>
              <div className="fc-stat-label">
                Bugün Çalışılan (Hedef: {stats.dailyGoal})
              </div>
            </div>
          </div>

          <div className="fc-stat-card">
            <div className="fc-stat-icon fc-stat-icon--sage">
              <CheckCircle2 size={20} />
            </div>
            <div>
              <div className="fc-stat-value">{stats.totalKnownWords}</div>
              <div className="fc-stat-label">Öğrenilen Kelime</div>
            </div>
          </div>

          <div className="fc-stat-card">
            <div className="fc-stat-icon fc-stat-icon--yellow">
              <RotateCcw size={20} />
            </div>
            <div>
              <div className="fc-stat-value">{stats.totalReviewWords}</div>
              <div className="fc-stat-label">Tekrar Edilecek</div>
            </div>
          </div>

          <div className="fc-stat-card">
            <div className="fc-stat-icon fc-stat-icon--ink">
              <Trophy size={20} />
            </div>
            <div>
              <div className="fc-stat-value">{stats.completedDecksCount}</div>
              <div className="fc-stat-label">Tamamlanan Deste</div>
            </div>
          </div>
        </section>
      )}

      {/* In progress sessions */}
      {inProgressSessions.length > 0 && (
        <section className="fc-section">
          <div className="fc-section-head">
            <h2 className="fc-section-title">
              <Clock size={18} />
              Devam Eden Çalışmalar
              <span className="fc-count-pill">{inProgressSessions.length}</span>
            </h2>
          </div>

          <div className="fc-session-list">
            {inProgressSessions.map((sess) => {
              const pct =
                sess.totalCards > 0
                  ? Math.round(
                      ((sess.currentIndex + 1) / sess.totalCards) * 100
                    )
                  : 0;
              return (
                <div key={sess.id} className="fc-session-row">
                  <div className="fc-session-info">
                    <h3 className="fc-session-title">{sess.deckTitle}</h3>
                    <div className="fc-session-meta">
                      Kart {Math.min(sess.currentIndex + 1, sess.totalCards)} /{" "}
                      {sess.totalCards} · Bildim: {sess.knownCount} · Tekrar:{" "}
                      {sess.reviewCount} · %{pct}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="fc-btn fc-btn--primary"
                    disabled={launchingId === sess.id}
                    onClick={() => resumeSessionById(sess.id)}
                  >
                    <Play size={15} fill="currentColor" />
                    {launchingId === sess.id ? "Açılıyor..." : "Devam Et"}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Teacher-assigned decks */}
      <section className="fc-section">
        <div className="fc-section-head">
          <h2 className="fc-section-title">
            <GraduationCap size={19} />
            Öğretmenin Gönderdiği Desteler
            <span className="fc-count-pill">{assignedDecks.length}</span>
          </h2>
        </div>

        {assignedDecks.length === 0 ? (
          <div className="fc-empty-card">
            Şu an sınıfına veya sana atanmış aktif bir flash kart destesi
            bulunmuyor. Aşağıdaki Ortak Kelime Havuzu veya Kişisel Kelime
            Defterim bölümlerinden hemen çalışabilirsin.
          </div>
        ) : (
          <div className="fc-deck-grid">
            {assignedDecks.map((deck) => {
              const statusLabel =
                deck.status === "completed"
                  ? "Tamamlandı"
                  : deck.status === "in_progress"
                  ? "Devam Ediyor"
                  : "Başlanmadı";
              return (
                <article key={deck.assignmentId} className="fc-deck-card">
                  <div className="fc-deck-top">
                    <span className="fc-deck-unit">
                      {deck.unitTitle || "Genel Tekrar"}
                    </span>
                    <span
                      className={`fc-status-badge fc-status-badge--${deck.status}`}
                    >
                      {statusLabel}
                    </span>
                  </div>

                  <div>
                    <h3 className="fc-deck-title">{deck.title}</h3>
                    {deck.description && (
                      <p className="fc-deck-desc">{deck.description}</p>
                    )}
                  </div>

                  <div className="fc-deck-meta">
                    <span>
                      <Layers size={13} />
                      {deck.cardCount} kelime
                    </span>
                    <span>
                      <UserCheck size={13} />
                      {deck.teacherName}
                    </span>
                    {deck.dueDate && (
                      <span>
                        <Calendar size={13} />
                        Son: {formatDateTr(deck.dueDate)}
                      </span>
                    )}
                  </div>

                  {deck.instructions && (
                    <div className="fc-deck-note">{deck.instructions}</div>
                  )}

                  {deck.status !== "not_started" && (
                    <div className="fc-deck-progress">
                      <div className="fc-progress-text">
                        <span>Başarı: %{deck.accuracyPct}</span>
                        <span>
                          {deck.knownCount} bildim / {deck.reviewCount} tekrar
                        </span>
                      </div>
                      <div className="fc-progress-track">
                        <div
                          className={`fc-progress-fill ${
                            deck.status === "completed"
                              ? "fc-progress-fill--done"
                              : ""
                          }`}
                          style={{ width: `${deck.accuracyPct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    className={`fc-btn fc-btn--block ${
                      deck.status === "completed"
                        ? "fc-btn--soft"
                        : "fc-btn--primary"
                    }`}
                    disabled={
                      deck.cardCount === 0 || launchingId === deck.deckId
                    }
                    onClick={() =>
                      startStudy({
                        launchKey: deck.deckId,
                        sourceType: "deck",
                        deckId: deck.deckId,
                        assignmentId: deck.assignmentId,
                        forceNew: deck.status === "completed",
                      })
                    }
                  >
                    {launchingId === deck.deckId ? (
                      "Hazırlanıyor..."
                    ) : deck.status === "in_progress" ? (
                      <>
                        <Play size={15} fill="currentColor" />
                        Kaldığın Yerden Devam Et
                      </>
                    ) : deck.status === "completed" ? (
                      <>
                        <RotateCcw size={15} />
                        Tekrar Çalış
                      </>
                    ) : (
                      <>
                        <Play size={15} fill="currentColor" />
                        Çalışmaya Başla
                      </>
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Shared Vocabulary Pool & Personal Notebook */}
      <section className="fc-section">
        <div className="fc-section-head">
          <h2 className="fc-section-title">
            <Layers size={19} />
            Serbest Çalışma Kaynakları
          </h2>
        </div>

        <div className="fc-sources-grid">
          <article className="fc-deck-card fc-deck-card--peach">
            <div className="fc-deck-top">
              <span className="fc-deck-unit">
                <BookMarked size={12} />
                Ortak Kelime Havuzu
              </span>
              <span className="fc-status-badge fc-status-badge--not_started">
                {data?.poolSummary.totalWords ?? 0} kelime
              </span>
            </div>

            <div>
              <h3 className="fc-deck-title">Havuzdan Kelime Çalış</h3>
              <p className="fc-deck-desc">
                Öğretmenlerinin onayladığı ortak kelime havuzundaki tüm
                kelimeleri veya belirli bir üniteyi flash kart olarak çalış.
              </p>
            </div>

            {(data?.poolSummary.units.length ?? 0) > 0 && (
              <div className="fc-unit-chips">
                {data?.poolSummary.units.slice(0, 6).map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    className="fc-unit-chip"
                    disabled={launchingId === `pool:${u.id}`}
                    onClick={() =>
                      startStudy({
                        launchKey: `pool:${u.id}`,
                        sourceType: "pool",
                        unitId: u.id,
                      })
                    }
                  >
                    {u.title} ({u.count})
                  </button>
                ))}
              </div>
            )}

            <button
              type="button"
              className="fc-btn fc-btn--ink fc-btn--block"
              disabled={
                (data?.poolSummary.totalWords ?? 0) === 0 ||
                launchingId === "pool:all"
              }
              onClick={() =>
                startStudy({
                  launchKey: "pool:all",
                  sourceType: "pool",
                })
              }
            >
              <Play size={15} fill="currentColor" />
              {launchingId === "pool:all"
                ? "Hazırlanıyor..."
                : "Tüm Havuzu Çalış"}
            </button>
          </article>

          <article className="fc-deck-card fc-deck-card--sage">
            <div className="fc-deck-top">
              <span className="fc-deck-unit">
                <BookOpen size={12} />
                Kişisel Defterim
              </span>
              <span className="fc-status-badge fc-status-badge--not_started">
                {data?.notebookSummary.totalWords ?? 0} kelime
              </span>
            </div>

            <div>
              <h3 className="fc-deck-title">Kelime Defterimdeki Kartlar</h3>
              <p className="fc-deck-desc">
                Zorlandığın için kendi defterine eklediğin kelimeleri tekrar et
                ve kalıcı olarak öğren.
              </p>
            </div>

            <button
              type="button"
              className="fc-btn fc-btn--ink fc-btn--block"
              disabled={
                (data?.notebookSummary.totalWords ?? 0) === 0 ||
                launchingId === "notebook"
              }
              onClick={() =>
                startStudy({
                  launchKey: "notebook",
                  sourceType: "notebook",
                })
              }
            >
              <Play size={15} fill="currentColor" />
              {launchingId === "notebook"
                ? "Hazırlanıyor..."
                : "Defterimi Çalış"}
            </button>
          </article>
        </div>
      </section>

      {/* Completed sessions */}
      {completedSessions.length > 0 && (
        <section className="fc-section">
          <div className="fc-section-head">
            <h2 className="fc-section-title">
              <CheckCircle2 size={18} />
              Tamamlanan Kart Desteleri
              <span className="fc-count-pill">{completedSessions.length}</span>
            </h2>
          </div>

          <div className="fc-session-list">
            {completedSessions.map((sess) => (
              <div key={sess.id} className="fc-session-row">
                <div className="fc-session-info">
                  <h3 className="fc-session-title">{sess.deckTitle}</h3>
                  <div className="fc-session-meta">
                    %{sess.accuracyPct} başarı · {sess.knownCount}/
                    {sess.totalCards} bildim ·{" "}
                    {formatDateTr(sess.completedAt || sess.lastStudiedAt)}
                  </div>
                </div>
                <span className="fc-status-badge fc-status-badge--completed">
                  Tamamlandı
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
