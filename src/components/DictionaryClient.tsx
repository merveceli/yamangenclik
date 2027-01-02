"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Search, Volume2, Sparkles, Layers } from "lucide-react";
import {
  curriculumData,
  MEB_THEMES,
  THEME_LABELS_TR,
} from "@/data/curriculum";
import { useLearningEngine } from "@/hooks/useLearningEngine";
import AddToNotebookButton from "@/components/AddToNotebookButton";
import "./SharedVocabularyPool.css";

export interface SharedPoolSubsection {
  id: string;
  unit_id: string;
  unit_title: string | null;
  code: string;
  title: string | null;
  order_index: number;
}

export interface SharedPoolWord {
  id: string;
  unit_id: string | null;
  unit_title: string | null;
  subsection_id?: string | null;
  subsection_code?: string | null;
  english: string;
  turkish: string;
  phonetic: string | null;
  example_sentence: string | null;
  example_sentence_tr: string | null;
  memory_tip: string | null;
  audio_url: string | null;
  difficulty: number;
  created_at: string;
}

function getIstanbulDateKey(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function formatDateTr(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "long",
  }).format(date);
}

export default function DictionaryClient({
  initialPoolWords = [],
  initialSubsections = [],
  poolLoadError = null,
  initialTab = "pool",
  initialNewOnly = false,
  initialFocusIds = [],
}: {
  initialPoolWords?: SharedPoolWord[];
  initialSubsections?: SharedPoolSubsection[];
  poolLoadError?: string | null;
  initialTab?: "pool" | "curriculum";
  initialNewOnly?: boolean;
  initialFocusIds?: string[];
}) {
  const { speak } = useLearningEngine();
  const [activeTab, setActiveTab] = useState<"pool" | "curriculum">(initialTab);
  const [selectedTheme, setSelectedTheme] = useState<string>("all");
  const [selectedUnit, setSelectedUnit] = useState<string>("all");
  const [selectedSubId, setSelectedSubId] = useState<string>("all");
  const [showNewOnly, setShowNewOnly] = useState<boolean>(initialNewOnly);
  const [focusIds, setFocusIds] = useState<string[]>(initialFocusIds);
  const [query, setQuery] = useState("");

  const todayKey = useMemo(() => getIstanbulDateKey(new Date()), []);
  const focusIdSet = useMemo(() => new Set(focusIds), [focusIds]);

  const todayPoolCount = useMemo(
    () =>
      initialPoolWords.filter(
        (w) => getIstanbulDateKey(w.created_at) === todayKey
      ).length,
    [initialPoolWords, todayKey]
  );

  const poolUnits = useMemo(() => {
    const set = new Set<string>();
    for (const w of initialPoolWords) {
      const label = (w.unit_title ?? "").trim();
      if (label) set.add(label);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "tr"));
  }, [initialPoolWords]);

  function isNewWord(w: SharedPoolWord): boolean {
    if (focusIdSet.size > 0 && focusIdSet.has(w.id)) return true;
    return getIstanbulDateKey(w.created_at) === todayKey;
  }

  function playPoolWord(word: SharedPoolWord, rate: number) {
    if (word.audio_url && rate === 1) {
      const audio = new Audio(word.audio_url);
      audio.play().catch(() => {
        speak(word.english, rate);
      });
      return;
    }
    speak(word.english, rate);
  }

  const visibleSubsections = useMemo(() => {
    const countMap = new Map<string, number>();
    for (const w of initialPoolWords) {
      if (w.subsection_id) {
        countMap.set(w.subsection_id, (countMap.get(w.subsection_id) ?? 0) + 1);
      }
    }
    return initialSubsections
      .filter((s) => {
        if (selectedUnit === "all") return true;
        return (s.unit_title ?? "").trim() === selectedUnit;
      })
      .map((s) => ({
        ...s,
        wordCount: countMap.get(s.id) ?? 0,
      }));
  }, [initialPoolWords, initialSubsections, selectedUnit]);

  const filteredPool = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("tr-TR");
    return initialPoolWords.filter((item) => {
      if (showNewOnly) {
        const matchesFocus =
          focusIdSet.size > 0
            ? focusIdSet.has(item.id)
            : getIstanbulDateKey(item.created_at) === todayKey;
        if (!matchesFocus) return false;
      }
      if (
        selectedUnit !== "all" &&
        (item.unit_title ?? "").trim() !== selectedUnit
      ) {
        return false;
      }
      if (selectedSubId !== "all" && item.subsection_id !== selectedSubId) {
        return false;
      }
      if (!q) return true;
      return (
        item.english.toLocaleLowerCase("tr-TR").includes(q) ||
        item.turkish.toLocaleLowerCase("tr-TR").includes(q) ||
        (item.phonetic ?? "").toLocaleLowerCase("tr-TR").includes(q) ||
        (item.unit_title ?? "").toLocaleLowerCase("tr-TR").includes(q) ||
        (item.subsection_code ?? "").toLocaleLowerCase("tr-TR").includes(q)
      );
    });
  }, [initialPoolWords, query, selectedUnit, selectedSubId, showNewOnly, focusIdSet, todayKey]);

  const filteredCurriculum = useMemo(() => {
    const q = query.trim().toLowerCase();
    return curriculumData.filter((item) => {
      if (selectedTheme !== "all" && item.theme !== selectedTheme) {
        return false;
      }
      if (!q) return true;
      return (
        item.word.toLowerCase().includes(q) ||
        item.turkishMeaning.toLowerCase().includes(q) ||
        item.turkishPronunciation.toLowerCase().includes(q) ||
        item.englishDefinition.toLowerCase().includes(q)
      );
    });
  }, [query, selectedTheme]);

  return (
    <div className="svp-page">
      <header className="svp-header">
        <div className="svp-header-text">
          <span className="svp-eyebrow">
            <Sparkles size={12} />
            5A &amp; 5B Ortak Öğrenme Havuzu
          </span>
          <h1 className="svp-title">
            <BookOpen size={26} />
            Ortak Kelime Havuzu &amp; Sözlük
          </h1>
          <p className="svp-subtitle">
            Hasan Hoca&apos;nın eklediği tüm yeni kelimeler anında burada yayınlanır.
            Dinle, tekrar et ve zorlandığın kelimeleri kişisel defterine ekle.
          </p>
        </div>

        <span className="svp-counter-pill">
          <Sparkles size={14} />
          {activeTab === "pool"
            ? `${filteredPool.length} / ${initialPoolWords.length} Havuz Kelimesi`
            : `${filteredCurriculum.length} / ${curriculumData.length} Müfredat`}
        </span>
      </header>

      {/* Tabs */}
      <div className="svp-tabs" role="tablist" aria-label="Kelime kaynağı">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "pool"}
          className={`svp-tab ${activeTab === "pool" ? "svp-tab--active" : ""}`}
          onClick={() => setActiveTab("pool")}
        >
          <Sparkles size={15} />
          Ortak Kelime Havuzu
          <span className="svp-tab-badge">{initialPoolWords.length}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "curriculum"}
          className={`svp-tab ${
            activeTab === "curriculum" ? "svp-tab--active" : ""
          }`}
          onClick={() => setActiveTab("curriculum")}
        >
          <Layers size={15} />
          Sabit Müfredat Sözlüğü ({curriculumData.length})
        </button>

        <Link
          href="/unite-kelime"
          className="svp-tab"
          style={{ textDecoration: "none" }}
        >
          <BookOpen size={15} />
          Ünite Bölümleri
        </Link>
      </div>

      {poolLoadError && activeTab === "pool" && (
        <div className="svp-notice" role="alert">
          Ortak kelime havuzu yüklenemedi: {poolLoadError}
        </div>
      )}

      {activeTab === "pool" && showNewOnly && (
        <div className="svp-highlight-bar">
          <span className="svp-highlight-text">
            <Sparkles size={15} />
            {focusIdSet.size > 0
              ? `Bildirimden gelen yeni eklenen ${filteredPool.length} kelime gösteriliyor.`
              : `Bugün eklenen ${filteredPool.length} yeni kelime gösteriliyor.`}
          </span>
          <button
            type="button"
            className="svp-clear-btn"
            onClick={() => {
              setShowNewOnly(false);
              setFocusIds([]);
            }}
          >
            Tüm havuzu göster ({initialPoolWords.length})
          </button>
        </div>
      )}

      {/* Search & Filter Toolbar */}
      <div className="svp-toolbar">
        <div className="svp-search-row">
          <div className="svp-search-wrap">
            <Search size={16} className="svp-search-icon" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="İngilizce veya Türkçe kelime ara... (ör. library, kütüphane)"
              className="svp-search-input"
            />
          </div>
          {activeTab === "pool" && todayPoolCount > 0 && !showNewOnly && (
            <button
              type="button"
              className="svp-chip"
              onClick={() => setShowNewOnly(true)}
            >
              Bugün eklenenler ({todayPoolCount})
            </button>
          )}
        </div>

        {activeTab === "pool" ? (
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div className="svp-chips">
              <button
                type="button"
                onClick={() => {
                  setSelectedUnit("all");
                  setSelectedSubId("all");
                }}
                className={`svp-chip ${
                  selectedUnit === "all" && selectedSubId === "all" ? "svp-chip--active" : ""
                }`}
              >
                Tüm Üniteler
              </button>
              {poolUnits.map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => {
                    setSelectedUnit(unit);
                    setSelectedSubId("all");
                  }}
                  className={`svp-chip ${
                    selectedUnit === unit ? "svp-chip--active" : ""
                  }`}
                >
                  {unit}
                </button>
              ))}
            </div>

            {visibleSubsections.length > 0 && (
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "8px",
                  padding: "10px 12px",
                  borderRadius: "14px",
                  background: "#FAF7EE",
                  border: "1.5px solid #DDD7C8",
                }}
                role="group"
                aria-label="Ünite alt bölümleri"
              >
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 800,
                    color: "#5f584c",
                    marginRight: "2px",
                  }}
                >
                  Bölümler:
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedSubId("all")}
                  className={`svp-chip ${
                    selectedSubId === "all" ? "svp-chip--active" : ""
                  }`}
                >
                  Tümü
                </button>
                {visibleSubsections.map((sub) => (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setSelectedSubId(sub.id)}
                    className={`svp-chip ${
                      selectedSubId === sub.id ? "svp-chip--active" : ""
                    }`}
                  >
                    {sub.code}
                    <span style={{ opacity: 0.72, marginLeft: "4px" }}>
                      ({sub.wordCount})
                    </span>
                  </button>
                ))}
                {selectedSubId !== "all" && (
                  <Link
                    href="/unite-kelime"
                    style={{
                      marginLeft: "auto",
                      display: "inline-flex",
                      alignItems: "center",
                      padding: "6px 12px",
                      borderRadius: "999px",
                      background: "#C5EF54",
                      border: "1.5px solid #202020",
                      color: "#202020",
                      fontSize: "12px",
                      fontWeight: 800,
                      textDecoration: "none",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Quizini Çöz →
                  </Link>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="svp-chips">
            <button
              type="button"
              onClick={() => setSelectedTheme("all")}
              className={`svp-chip ${
                selectedTheme === "all" ? "svp-chip--active" : ""
              }`}
            >
              Tüm Üniteler
            </button>
            {MEB_THEMES.map((theme) => (
              <button
                key={theme}
                type="button"
                onClick={() => setSelectedTheme(theme)}
                className={`svp-chip ${
                  selectedTheme === theme ? "svp-chip--active" : ""
                }`}
              >
                {THEME_LABELS_TR[theme]}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* POOL CONTENT */}
      {activeTab === "pool" &&
        (filteredPool.length === 0 ? (
          <div className="svp-empty">
            <h2 className="svp-empty-title">
              {showNewOnly
                ? "Bu filtrede yeni kelime bulunamadı"
                : initialPoolWords.length === 0
                ? "Ortak kelime havuzuna henüz kelime eklenmedi"
                : "Aramana uygun kelime bulunamadı"}
            </h2>
            <p className="svp-empty-text">
              {showNewOnly
                ? "Tüm ortak havuz kelimelerini görüntüleyerek çalışmaya devam edebilirsin."
                : initialPoolWords.length === 0
                ? "Hasan Hoca ortak kelime havuzuna yeni kelimeler eklediğinde burada anında görünecektir."
                : "Farklı bir arama kelimesi veya ünite seçmeyi dene."}
            </p>
            {showNewOnly && (
              <button
                type="button"
                className="svp-clear-btn"
                onClick={() => {
                  setShowNewOnly(false);
                  setFocusIds([]);
                }}
              >
                Tüm Havuzu Göster
              </button>
            )}
          </div>
        ) : (
          <div className="svp-grid">
            {filteredPool.map((item) => {
              const highlighted = isNewWord(item);
              return (
                <article
                  key={item.id}
                  className={`svp-card ${highlighted ? "svp-card--new" : ""}`}
                >
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div className="svp-card-top">
                      <div>
                        <div className="svp-card-meta">
                          <span className="svp-unit-tag">
                            {item.unit_title || "Genel Havuz"}
                          </span>
                          {item.subsection_code && (
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                padding: "2px 8px",
                                borderRadius: "999px",
                                background: "#202020",
                                color: "#C5EF54",
                                fontSize: "11px",
                                fontWeight: 800,
                              }}
                            >
                              {item.subsection_code}
                            </span>
                          )}
                          {highlighted && (
                            <span className="svp-new-tag">
                              <Sparkles size={10} />
                              Yeni
                            </span>
                          )}
                        </div>
                        <h2 className="svp-word">{item.english}</h2>
                        {item.phonetic && (
                          <div className="svp-phonetic-row">
                            <span className="svp-phonetic">
                              Okunuş: {item.phonetic}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="svp-audio-actions">
                        <button
                          type="button"
                          onClick={() => playPoolWord(item, 1)}
                          title="Normal hızda dinle"
                          className="svp-listen-btn"
                        >
                          <Volume2 size={15} />
                          Dinle
                        </button>
                        <button
                          type="button"
                          onClick={() => playPoolWord(item, 0.72)}
                          title="Yavaş dinle"
                          className="svp-slow-btn"
                        >
                          0.75x
                        </button>
                      </div>
                    </div>

                    <div className="svp-meaning-box">
                      <div className="svp-meaning-label">Türkçe Anlamı</div>
                      <div className="svp-meaning-value">{item.turkish}</div>
                    </div>

                    {item.example_sentence && (
                      <div className="svp-example-box">
                        <div>
                          <p className="svp-example-text">
                            &ldquo;{item.example_sentence}&rdquo;
                          </p>
                          {item.example_sentence_tr && (
                            <p className="svp-example-tr">
                              {item.example_sentence_tr}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => speak(item.example_sentence || "", 0.95)}
                          title="Örnek cümleyi dinle"
                          className="svp-mini-audio"
                        >
                          <Volume2 size={15} />
                        </button>
                      </div>
                    )}

                    {item.memory_tip && (
                      <p className="svp-tip">💡 {item.memory_tip}</p>
                    )}
                  </div>

                  <div className="svp-card-footer">
                    <span className="svp-date">
                      {formatDateTr(item.created_at)}
                    </span>
                    <AddToNotebookButton
                      word={item.english}
                      meaning={item.turkish}
                      unit={item.unit_title || "Ortak Havuz"}
                      example={item.example_sentence}
                      compact
                      label="Defterime Ekle"
                    />
                  </div>
                </article>
              );
            })}
          </div>
        ))}

      {/* CURRICULUM CONTENT */}
      {activeTab === "curriculum" &&
        (filteredCurriculum.length === 0 ? (
          <div className="svp-empty">
            <h2 className="svp-empty-title">Aradığın kelime bulunamadı</h2>
            <p className="svp-empty-text">
              Farklı bir kelime veya ünite deneyebilirsin.
            </p>
          </div>
        ) : (
          <div className="svp-grid">
            {filteredCurriculum.map((item) => {
              const fullSentence = item.contextSentence.replace(
                /_{3,}/g,
                item.word
              );
              return (
                <article key={item.id} className="svp-card">
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    <div className="svp-card-top">
                      <div>
                        <div className="svp-card-meta">
                          <span className="svp-unit-tag">
                            {THEME_LABELS_TR[item.theme]}
                          </span>
                        </div>
                        <h2 className="svp-word">{item.word}</h2>
                        <div className="svp-phonetic-row">
                          <span className="svp-phonetic">
                            Okunuş: {item.turkishPronunciation}
                          </span>
                          <span style={{ fontSize: "12px", color: "#929292", fontWeight: 700 }}>
                            {item.phonetic}
                          </span>
                        </div>
                      </div>

                      <div className="svp-audio-actions">
                        <button
                          type="button"
                          onClick={() => speak(item.word, 1)}
                          title="Normal hızda dinle"
                          className="svp-listen-btn"
                        >
                          <Volume2 size={15} />
                          Dinle
                        </button>
                        <button
                          type="button"
                          onClick={() => speak(item.word, 0.72)}
                          title="Yavaş dinle"
                          className="svp-slow-btn"
                        >
                          0.75x
                        </button>
                      </div>
                    </div>

                    <div className="svp-meaning-box">
                      <div className="svp-meaning-label">Türkçe Anlamı</div>
                      <div className="svp-meaning-value">
                        {item.turkishMeaning}
                      </div>
                    </div>

                    <p className="svp-tip">
                      <strong>İngilizce Açıklama:</strong>{" "}
                      {item.englishDefinition}
                    </p>

                    <div className="svp-example-box">
                      <p className="svp-example-text">&ldquo;{fullSentence}&rdquo;</p>
                      <button
                        type="button"
                        onClick={() => speak(fullSentence, 0.95)}
                        title="Örnek cümleyi dinle"
                        className="svp-mini-audio"
                      >
                        <Volume2 size={15} />
                      </button>
                    </div>
                  </div>

                  <div className="svp-card-footer">
                    <p className="svp-tip" style={{ margin: 0 }}>
                      💡 {item.grammarNote}
                    </p>
                    <AddToNotebookButton
                      word={item.word}
                      meaning={item.turkishMeaning}
                      unit={THEME_LABELS_TR[item.theme]}
                      example={fullSentence}
                      compact
                      label="Defterime Ekle"
                    />
                  </div>
                </article>
              );
            })}
          </div>
        ))}
    </div>
  );
}
