"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
} from "lucide-react";
import FlashcardImage from "@/components/flashcards/FlashcardImage";
import "@/components/flashcards/FlashcardsHub.css";
import "./WordNotebookClient.css";

export interface NotebookWord {
  id: string;
  student_id: string;
  word: string;
  meaning: string;
  unit: string | null;
  example: string | null;
  created_at: string;
}

function speakWord(text: string) {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.rate = 0.92;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "long",
  }).format(date);
}

export default function WordNotebookClient({
  initialItems,
  loadError,
}: {
  initialItems: NotebookWord[];
  loadError?: string | null;
}) {
  const [items, setItems] = useState<NotebookWord[]>(initialItems);
  const [query, setQuery] = useState("");
  const [unitFilter, setUnitFilter] = useState<string>("ALL");
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Short review / practice mode state
  const [reviewActive, setReviewActive] = useState(false);
  const [reviewQueue, setReviewQueue] = useState<NotebookWord[]>([]);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [reviewDone, setReviewDone] = useState(false);
  const [learnedInSession, setLearnedInSession] = useState(0);

  const units = useMemo(() => {
    const set = new Set<string>();
    for (const item of items) {
      if (item.unit && item.unit.trim()) set.add(item.unit.trim());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "tr"));
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr-TR");
    return items.filter((item) => {
      if (unitFilter !== "ALL" && (item.unit ?? "").trim() !== unitFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.word.toLocaleLowerCase("tr-TR").includes(q) ||
        item.meaning.toLocaleLowerCase("tr-TR").includes(q) ||
        (item.unit ?? "").toLocaleLowerCase("tr-TR").includes(q)
      );
    });
  }, [items, query, unitFilter]);

  async function markAsLearned(id: string): Promise<boolean> {
    setRemovingId(id);
    setActionError(null);
    try {
      const response = await fetch(
        `/api/student/notebook?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setActionError(data.error ?? "Kelime silinemedi. Lütfen tekrar dene.");
        return false;
      }
      setItems((prev) => prev.filter((item) => item.id !== id));
      return true;
    } catch {
      setActionError("Bağlantı hatası. Lütfen tekrar dene.");
      return false;
    } finally {
      setRemovingId(null);
    }
  }

  function startReviewMode() {
    const source = filteredItems.length > 0 ? filteredItems : items;
    if (source.length === 0) return;
    setReviewQueue([...source]);
    setReviewIndex(0);
    setRevealed(false);
    setReviewDone(false);
    setLearnedInSession(0);
    setReviewActive(true);
  }

  function exitReviewMode() {
    setReviewActive(false);
    setReviewDone(false);
    setRevealed(false);
  }

  function advanceReview() {
    setRevealed(false);
    if (reviewIndex + 1 >= reviewQueue.length) {
      setReviewDone(true);
    } else {
      setReviewIndex((i) => i + 1);
    }
  }

  async function handleReviewLearned() {
    const current = reviewQueue[reviewIndex];
    if (!current) return;
    const ok = await markAsLearned(current.id);
    if (ok) {
      setLearnedInSession((n) => n + 1);
      advanceReview();
    }
  }

  // Review Mode View
  if (reviewActive) {
    const current = reviewQueue[reviewIndex];
    const progressPct =
      reviewQueue.length > 0
        ? Math.round(
            ((reviewDone ? reviewQueue.length : reviewIndex) /
              reviewQueue.length) *
              100
          )
        : 0;

    return (
      <div className="wn-root">
        <div className="wn-review-shell">
          <div className="wn-review-topbar">
            <button
              type="button"
              className="wn-secondary-btn"
              onClick={exitReviewMode}
            >
              <ArrowLeft size={15} />
              Deftere Dön
            </button>
            <span className="wn-progress-label">
              {reviewDone
                ? `Tamamlandı (${reviewQueue.length} / ${reviewQueue.length})`
                : `${reviewIndex + 1} / ${reviewQueue.length}`}
            </span>
          </div>

          <div className="wn-progress-track">
            <div
              className="wn-progress-fill"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {actionError && (
            <div className="wn-notice" role="alert">
              {actionError}
            </div>
          )}

          {reviewDone || !current ? (
            <div className="wn-review-done">
              <div className="wn-empty-icon">
                <Sparkles size={28} />
              </div>
              <h2 className="wn-done-title">Harika Çalışma!</h2>
              <p className="wn-done-stats">
                {reviewQueue.length} kelimeyi tekrar ettin ·{" "}
                {learnedInSession} kelimeyi &ldquo;Öğrendim&rdquo; olarak
                defterinden çıkardın.
              </p>
              <div className="wn-header-actions">
                <button
                  type="button"
                  className="wn-secondary-btn"
                  onClick={exitReviewMode}
                >
                  <ArrowLeft size={15} />
                  Defterime Dön
                </button>
                {items.length > 0 && (
                  <button
                    type="button"
                    className="wn-primary-btn"
                    onClick={startReviewMode}
                  >
                    <RotateCcw size={15} />
                    Kalanlarla Tekrar Başlat
                  </button>
                )}
              </div>
            </div>
          ) : (
            <>
              <div
                role="button"
                tabIndex={0}
                className="wn-flip-scene"
                aria-label={
                  revealed
                    ? "Kartın ön yüzüne dönmek için dokun"
                    : "Türkçe anlamını görmek için dokun"
                }
                onClick={() => setRevealed((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setRevealed((prev) => !prev);
                  }
                }}
              >
                <div
                  className={`wn-flip-inner ${
                    revealed ? "is-flipped" : ""
                  }`}
                >
                  {/* FRONT FACE: English word + AI-fetched image */}
                  <div className="wn-flip-face wn-flip-face--front">
                    <div className="wn-flip-top">
                      <span className="wn-unit-tag">
                        {current.unit || "Kelime Defterim"}
                      </span>
                      <button
                        type="button"
                        className="wn-secondary-btn wn-flip-audio"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakWord(current.word);
                        }}
                      >
                        <Volume2 size={15} />
                        Dinle
                      </button>
                    </div>

                    <div className="wn-flip-body">
                      <FlashcardImage
                        english={current.word}
                        turkish={current.meaning}
                        exampleSentence={current.example}
                      />
                      <h2 className="wn-flashcard-word">{current.word}</h2>
                    </div>

                    <div className="wn-flashcard-hint">
                      Türkçe anlamını görmek için karta dokun
                    </div>
                  </div>

                  {/* BACK FACE: Turkish translation + example */}
                  <div className="wn-flip-face wn-flip-face--back">
                    <div className="wn-flip-top">
                      <span className="wn-unit-tag">Türkçe Anlamı</span>
                      <button
                        type="button"
                        className="wn-secondary-btn wn-flip-audio"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakWord(current.word);
                        }}
                      >
                        <Volume2 size={15} />
                        Tekrar Dinle
                      </button>
                    </div>

                    <div className="wn-flip-body">
                      <div className="wn-flashcard-meaning">
                        {current.meaning || "Anlam eklenmemiş"}
                      </div>
                      <span className="wn-flip-word-ref">{current.word}</span>
                      {current.example && (
                        <p className="wn-example">{current.example}</p>
                      )}
                    </div>

                    <div className="wn-flashcard-hint">
                      Ön yüze dönmek için karta dokun
                    </div>
                  </div>
                </div>
              </div>

              <div className="wn-review-actions">
                <button
                  type="button"
                  className="wn-keep-btn"
                  onClick={advanceReview}
                >
                  <RotateCcw size={16} />
                  Sonra Tekrar Et
                </button>
                <button
                  type="button"
                  className="wn-master-btn"
                  disabled={removingId === current.id}
                  onClick={handleReviewLearned}
                >
                  <CheckCircle2 size={16} />
                  {removingId === current.id
                    ? "Çıkarılıyor..."
                    : "Öğrendim (Listeden Çıkar)"}
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // Main Notebook View
  return (
    <div className="wn-root">
      <header className="wn-header">
        <div className="wn-header-text">
          <span className="wn-badge">
            <BookmarkCheck size={13} />
            Sana Özel • Supabase Kayıtlı
          </span>
          <h1 className="wn-title">Kişisel Kelime Defterim</h1>
          <p className="wn-subtitle">
            Oyunlarda ve testlerde &ldquo;Bu kelimeyi bilmiyorum / Defterime
            Ekle&rdquo; diyerek kaydettiğin kelimeler yalnızca senin hesabında
            listelenir.
          </p>
        </div>

        <div className="wn-header-actions">
          <button
            type="button"
            className="wn-primary-btn"
            disabled={items.length === 0}
            onClick={startReviewMode}
          >
            <Play size={16} fill="currentColor" />
            Defterimle Tekrar Başlat
          </button>
        </div>
      </header>

      {loadError && (
        <div className="wn-notice" role="alert">
          Kelime defteri tablosu okunamadı: {loadError}. Lütfen{" "}
          <code>
            supabase/migrations/20261223_student_vocabulary_notebook.sql
          </code>{" "}
          migration dosyasının Supabase üzerinde çalıştırıldığından emin olun.
        </div>
      )}

      {actionError && (
        <div className="wn-notice" role="alert">
          {actionError}
        </div>
      )}

      {items.length > 0 && (
        <div className="wn-toolbar">
          <div className="wn-search-wrap">
            <Search size={16} className="wn-search-icon" />
            <input
              type="text"
              className="wn-search-input"
              placeholder="Kelime veya anlam ara..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <div className="wn-unit-filters">
            <button
              type="button"
              className={`wn-chip ${
                unitFilter === "ALL" ? "wn-chip--active" : ""
              }`}
              onClick={() => setUnitFilter("ALL")}
            >
              Tümü ({items.length})
            </button>
            {units.map((u) => (
              <button
                key={u}
                type="button"
                className={`wn-chip ${
                  unitFilter === u ? "wn-chip--active" : ""
                }`}
                onClick={() => setUnitFilter(u)}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
      )}

      {items.length === 0 ? (
        <div className="wn-empty">
          <div className="wn-empty-icon">
            <BookOpen size={26} />
          </div>
          <h2 className="wn-empty-title">Kelime defterin henüz boş</h2>
          <p className="wn-empty-text">
            Oyunlarda veya kelime testlerinde bilemediğin kelimelerin yanındaki{" "}
            <strong>&ldquo;Bu kelimeyi bilmiyorum / Defterime Ekle&rdquo;</strong>{" "}
            butonuna basarak buraya ekleyebilirsin.
          </p>
          <Link href="/oyunlar" className="wn-primary-btn">
            <Play size={15} fill="currentColor" />
            Oyunlara Git
          </Link>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="wn-empty">
          <h2 className="wn-empty-title">Aramana uygun kelime bulunamadı</h2>
          <p className="wn-empty-text">
            Arama kelimesini veya ünite filtresini değiştirerek tekrar dene.
          </p>
        </div>
      ) : (
        <div className="wn-grid">
          {filteredItems.map((item) => (
            <article key={item.id} className="wn-card">
              <div className="wn-card-top">
                <div className="wn-card-word-group">
                  <button
                    type="button"
                    className="wn-audio-btn"
                    title="Telaffuzu dinle"
                    aria-label={`${item.word} kelimesini dinle`}
                    onClick={() => speakWord(item.word)}
                  >
                    <Volume2 size={18} />
                  </button>
                  <div>
                    <h3 className="wn-word">{item.word}</h3>
                    {item.unit && (
                      <span className="wn-unit-tag">{item.unit}</span>
                    )}
                  </div>
                </div>
              </div>

              <div className="wn-meaning">
                {item.meaning || "Anlam belirtilmemiş"}
              </div>

              {item.example && <p className="wn-example">{item.example}</p>}

              <div className="wn-card-footer">
                <span className="wn-date">{formatDate(item.created_at)}</span>
                <button
                  type="button"
                  className="wn-learned-btn"
                  disabled={removingId === item.id}
                  onClick={() => markAsLearned(item.id)}
                >
                  <CheckCircle2 size={14} />
                  {removingId === item.id ? "Çıkarılıyor..." : "Öğrendim"}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
