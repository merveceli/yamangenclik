"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import {
  BarChart3,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Eye,
  Globe,
  Image as ImageIcon,
  Loader2,
  Lock,
  Plus,
  Save,
  Send,
  Share2,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { DashboardClassStat } from "@/components/TeacherDashboardTabs";
import type { CreationMeta } from "@/components/TeacherArcadeCreator";
import {
  DEFAULT_GAME_OPTIONS,
  buildWhatsAppShareUrl,
  getArcadeModeLabel,
  getArcadePackItemCount,
  resolveModeForGameSlug,
  type ArcadeGameOptions,
  type ArcadeGamePack,
  type ArcadePackMode,
  type CrosswordItem,
  type GroupingItem,
  type OrderingItem,
  type TrueFalseItem,
} from "@/lib/games/arcade-pack-shared";
import { getArcadeGameShareMeta } from "@/lib/games/share-meta";
import type { Difficulty, Word } from "@/games/types";
import type { GrammarBlankQuestion } from "@/data/grammarQuestions";
import { ArcadeGameWordsProvider } from "@/components/games/ArcadeGameContext";
import GrammarFillGame from "@/components/games/GrammarFillGame";
import {
  StudioMatchingGame,
  StudioQuizMarathonGame,
} from "@/components/games/StudioGamePlayers";
import {
  StudioCrosswordGame,
  StudioFlashcardDeckGame,
  StudioGroupingGame,
  StudioOrderingGame,
  StudioTrueFalseGame,
  StudioWordSearchGame,
} from "@/components/games/ExtendedGamePlayers";
import "./TeacherGameWorkspace.css";

const HafizaKartlariGame = dynamic(
  () => import("@/games/hafiza-kartlari/HafizaKartlariGame"),
  { ssr: false }
);
const BalonPatlatGame = dynamic(
  () => import("@/games/balon-patlat/BalonPatlatGame"),
  { ssr: false }
);
const KostebekYakalaGame = dynamic(
  () => import("@/games/kostebek-yakala/KostebekYakalaGame"),
  { ssr: false }
);

interface ChatMsg {
  role: "user" | "ai" | "err";
  text: string;
}

interface ResultRow {
  studentId: string;
  fullName: string;
  className: string;
  bestScore: number;
  correctCount: number;
  wrongCount: number;
  attemptCount: number;
  completedAt: string;
}

const QUICK_AI_SUGGESTIONS = [
  "Daha kolay sorular hazırla",
  "5 yeni soru ekle",
  "Görselleri değiştir",
  "Yanlış cevap seçeneklerini zorlaştır",
  "Kelimelerin Türkçe anlamlarını ekle",
] as const;

export default function TeacherGameWorkspace({
  pack,
  classStats,
  creationMeta,
  initialTab = "preview",
  onClose,
  onPackUpdated,
}: {
  pack: ArcadeGamePack;
  classStats: DashboardClassStat[];
  creationMeta?: CreationMeta | null;
  initialTab?: "preview" | "edit" | "ai";
  onClose: () => void;
  onPackUpdated: (updated: ArcadeGamePack) => void;
}) {
  const mode: ArcadePackMode =
    pack.payload.mode ?? resolveModeForGameSlug(pack.payload.gameSlug);

  const [activeTab, setActiveTab] = useState<"preview" | "edit" | "ai" | "results">(
    initialTab
  );

  // Editable draft state
  const [title, setTitle] = useState(pack.title);
  const [topic, setTopic] = useState(pack.payload.topic ?? "");
  const [difficulty, setDifficulty] = useState<Difficulty>(pack.payload.difficulty);
  const [targetClassIds, setTargetClassIds] = useState<string[]>(pack.targetClassIds);
  const [dueDate, setDueDate] = useState(
    pack.dueDate ? pack.dueDate.slice(0, 10) : ""
  );
  const [options, setOptions] = useState<ArcadeGameOptions>(
    pack.payload.options ?? { ...DEFAULT_GAME_OPTIONS, timeLimitSec: null }
  );
  const [isPublished, setIsPublished] = useState(pack.isPublished);

  const [words, setWords] = useState<Word[]>(pack.payload.words ?? []);
  const [grammarQuestions, setGrammarQuestions] = useState<GrammarBlankQuestion[]>(
    pack.payload.grammarQuestions ?? []
  );
  const [trueFalseItems, setTrueFalseItems] = useState<TrueFalseItem[]>(
    pack.payload.trueFalseItems ?? []
  );
  const [orderingItems, setOrderingItems] = useState<OrderingItem[]>(
    pack.payload.orderingItems ?? []
  );
  const [groupingItems, setGroupingItems] = useState<GroupingItem[]>(
    pack.payload.groupingItems ?? []
  );
  const [crosswordItems, setCrosswordItems] = useState<CrosswordItem[]>(
    pack.payload.crosswordItems ?? []
  );

  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [loadingImgKey, setLoadingImgKey] = useState<string | null>(null);

  // AI chat state
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);
  const [chatLog, setChatLog] = useState<ChatMsg[]>([
    {
      role: "ai",
      text: "Bu oyunu baştan silmeden istediğiniz gibi düzenleyebilirim. Örn: '5 yeni soru ekle', 'Daha kolay yap' veya 'Görselleri değiştir'.",
    },
  ]);

  // Results state
  const [results, setResults] = useState<ResultRow[]>([]);
  const [resultsLoaded, setResultsLoaded] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (activeTab !== "results" || resultsLoaded) return;
    fetch(`/api/teacher/games/results?activityId=${encodeURIComponent(pack.id)}`)
      .then((r) => r.json())
      .then((data: { results?: ResultRow[] }) => {
        setResults(data.results ?? []);
        setResultsLoaded(true);
      })
      .catch(() => setResultsLoaded(true));
  }, [activeTab, resultsLoaded, pack.id]);

  const classSelectionMode = (() => {
    if (targetClassIds.length === 0) return "all";
    const c5A = classStats.find((c) => c.classCode === "5A");
    const c5B = classStats.find((c) => c.classCode === "5B");
    if (c5A && targetClassIds.length === 1 && targetClassIds[0] === c5A.id) return "5A";
    if (c5B && targetClassIds.length === 1 && targetClassIds[0] === c5B.id) return "5B";
    return "all";
  })();

  const setClassMode = (val: "all" | "5A" | "5B") => {
    setDirty(true);
    if (val === "all") {
      setTargetClassIds([]);
      return;
    }
    const found = classStats.find((c) => c.classCode === val);
    setTargetClassIds(found ? [found.id] : []);
  };

  const shareUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/oyun/${encodeURIComponent(pack.id)}`
      : `/oyun/${encodeURIComponent(pack.id)}`;

  const livePack: ArcadeGamePack = {
    ...pack,
    title,
    isPublished,
    targetClassIds,
    dueDate: dueDate || null,
    payload: {
      ...pack.payload,
      mode,
      topic,
      difficulty,
      options,
      words,
      grammarQuestions,
      trueFalseItems,
      orderingItems,
      groupingItems,
      crosswordItems,
    },
  };

  const whatsappUrl = buildWhatsAppShareUrl(
    title,
    shareUrl,
    mode === "grammar_fill",
    getArcadeGameShareMeta(livePack)
  );

  const persistChanges = async (nextPublishState?: boolean) => {
    if (saving) return;
    setSaving(true);
    setErrorMsg(null);
    setNotice(null);

    const publishFlag =
      typeof nextPublishState === "boolean" ? nextPublishState : isPublished;

    try {
      const res = await fetch("/api/teacher/games", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: pack.id,
          title: title.trim() || pack.title,
          topic: topic.trim(),
          difficulty,
          targetClassIds,
          dueDate: dueDate || null,
          isPublished: publishFlag,
          options,
          words: mode === "vocab" ? words : undefined,
          grammarQuestions: mode === "grammar_fill" ? grammarQuestions : undefined,
          trueFalseItems: mode === "true_false" ? trueFalseItems : undefined,
          orderingItems: mode === "ordering" ? orderingItems : undefined,
          groupingItems: mode === "grouping" ? groupingItems : undefined,
          crosswordItems: mode === "crossword" ? crosswordItems : undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        pack?: ArcadeGamePack;
        error?: string;
      };
      if (!res.ok || !data.pack) {
        setErrorMsg(data.error ?? "Değişiklikler kaydedilemedi.");
        return;
      }
      setIsPublished(data.pack.isPublished);
      setDirty(false);
      onPackUpdated(data.pack);
      setNotice(
        typeof nextPublishState === "boolean"
          ? nextPublishState
            ? "Etkinlik öğrencilere yayınlandı!"
            : "Etkinlik yayından kaldırıldı (Taslak)."
          : "Değişiklikler kaydedildi."
      );
    } catch {
      setErrorMsg("Sunucuya ulaşılamadı. Lütfen tekrar deneyin.");
    } finally {
      setSaving(false);
    }
  };

  const handleFindWordImage = async (wordIndex: number, enWord: string, trWord?: string) => {
    const query = enWord.trim();
    if (!query) return;
    const key = `w_${wordIndex}`;
    setLoadingImgKey(key);
    try {
      const res = await fetch("/api/word-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ english: query, turkish: trWord ?? null }),
      });
      const data = (await res.json()) as { imageUrl?: string | null };
      if (data.imageUrl) {
        setWords((prev) =>
          prev.map((w, i) => (i === wordIndex ? { ...w, imageUrl: data.imageUrl! } : w))
        );
        setDirty(true);
      } else {
        setErrorMsg(`"${query}" için uygun görsel bulunamadı.`);
      }
    } catch {
      setErrorMsg("Görsel aranırken bağlantı hatası oluştu.");
    } finally {
      setLoadingImgKey(null);
    }
  };

  const handleRefreshAllImages = async () => {
    const targets = words.slice(0, 8);
    if (targets.length === 0) return;
    const resultsImg = await Promise.all(
      targets.map(async (w, idx) => {
        try {
          const r = await fetch("/api/word-image", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ english: w.en, turkish: w.tr }),
          });
          const d = (await r.json()) as { imageUrl?: string | null };
          return { idx, url: d.imageUrl || null };
        } catch {
          return { idx, url: null };
        }
      })
    );
    let updatedCount = 0;
    setWords((prev) =>
      prev.map((w, idx) => {
        const hit = resultsImg.find((x) => x.idx === idx && x.url);
        if (hit?.url) {
          updatedCount += 1;
          return { ...w, imageUrl: hit.url };
        }
        return w;
      })
    );
    if (updatedCount > 0) {
      setDirty(true);
      setOptions((prev) => ({ ...prev, useImages: true }));
    }
    return updatedCount;
  };

  const handleSendAiRefine = async (rawInstruction: string) => {
    const instruction = rawInstruction.trim();
    if (!instruction || chatBusy) return;

    setChatInput("");
    setChatLog((prev) => [...prev, { role: "user", text: instruction }]);
    setChatBusy(true);

    try {
      // Dedicated real image refresh shortcut
      if (
        mode === "vocab" &&
        /görsel.*değiştir|resim.*değiştir|yeni görsel|görsel.*ekle/i.test(instruction)
      ) {
        const count = (await handleRefreshAllImages()) ?? 0;
        setChatLog((prev) => [
          ...prev,
          {
            role: "ai",
            text:
              count > 0
                ? `${count} kelimenin görseli yenilendi. Kaydetmeyi unutmayın.`
                : "Yeni görsel bulunamadı. Soruları Düzenle sekmesinden tek tek görsel arayabilirsiniz.",
          },
        ]);
        return;
      }

      const res = await fetch("/api/teacher/studio/refine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instruction,
          currentPack: {
            title,
            topic,
            mode,
            gameSlug: pack.payload.gameSlug,
            difficulty,
            words,
            grammarQuestions,
            trueFalseItems,
            orderingItems,
            groupingItems,
            crosswordItems,
          },
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        summary?: string;
        title?: string;
        difficulty?: Difficulty;
        words?: Word[];
        grammarQuestions?: GrammarBlankQuestion[];
        trueFalseItems?: TrueFalseItem[];
        orderingItems?: OrderingItem[];
        groupingItems?: GroupingItem[];
        crosswordItems?: CrosswordItem[];
        error?: string;
      };

      if (!res.ok) {
        setChatLog((prev) => [
          ...prev,
          {
            role: "err",
            text: data.error ?? "Düzenleme uygulanamadı. Lütfen tekrar deneyin.",
          },
        ]);
        return;
      }

      if (data.title) setTitle(data.title);
      if (data.difficulty) setDifficulty(data.difficulty);
      if (Array.isArray(data.words)) setWords(data.words);
      if (Array.isArray(data.grammarQuestions)) setGrammarQuestions(data.grammarQuestions);
      if (Array.isArray(data.trueFalseItems)) setTrueFalseItems(data.trueFalseItems);
      if (Array.isArray(data.orderingItems)) setOrderingItems(data.orderingItems);
      if (Array.isArray(data.groupingItems)) setGroupingItems(data.groupingItems);
      if (Array.isArray(data.crosswordItems)) setCrosswordItems(data.crosswordItems);
      setDirty(true);

      setChatLog((prev) => [
        ...prev,
        {
          role: "ai",
          text: `${data.summary ?? "İstediğiniz değişiklikler uygulandı."} (Canlı Önizleme'de kontrol edip kaydedebilirsiniz.)`,
        },
      ]);
    } catch {
      setChatLog((prev) => [
        ...prev,
        { role: "err", text: "Sunucuya ulaşılamadı. Tekrar deneyin." },
      ]);
    } finally {
      setChatBusy(false);
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setErrorMsg("Link kopyalanamadı. Lütfen adresi elle kopyalayın.");
    }
  };

  const previewSlug = pack.payload.gameSlug;

  return (
    <div
      className="tgw-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} çalışma alanı`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="tgw-modal">
        {/* Header */}
        <header className="tgw-head">
          <div className="tgw-head-info">
            <h2 className="tgw-title">{title}</h2>
            <div className="tgw-meta">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <span
                  className={`tgw-status-dot ${
                    isPublished ? "is-pub" : "is-draft"
                  }`}
                />
                {isPublished ? "Yayında" : "Taslak"}
              </span>
              <span>· {getArcadeModeLabel(previewSlug)}</span>
              <span>· {getArcadePackItemCount(livePack.payload)} öğe</span>
              {dirty && <span style={{ color: "#f59e0b" }}>· Kaydedilmemiş değişiklik</span>}
            </div>
          </div>
          <button
            type="button"
            className="tgw-close"
            onClick={onClose}
            aria-label="Kapat"
          >
            <X size={20} />
          </button>
        </header>

        {creationMeta?.reason && (
          <div className="tgw-ai-note">
            <Sparkles size={15} color="#f26e35" />
            <span>
              {creationMeta.reason}
              {creationMeta.extractedSummary
                ? ` (${creationMeta.extractedSummary})`
                : ""}
            </span>
          </div>
        )}

        {/* Tabs */}
        <nav className="tgw-tabs" role="tablist" aria-label="Etkinlik araçları">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "preview"}
            className={`tgw-tab ${activeTab === "preview" ? "is-active" : ""}`}
            onClick={() => setActiveTab("preview")}
          >
            <Eye size={15} /> Canlı Önizleme
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "edit"}
            className={`tgw-tab ${activeTab === "edit" ? "is-active" : ""}`}
            onClick={() => setActiveTab("edit")}
          >
            <Edit3 size={15} /> Soruları Düzenle
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "ai"}
            className={`tgw-tab ${activeTab === "ai" ? "is-active" : ""}`}
            onClick={() => setActiveTab("ai")}
          >
            <Sparkles size={15} /> Yapay Zekâ ile Düzenle
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "results"}
            className={`tgw-tab ${activeTab === "results" ? "is-active" : ""}`}
            onClick={() => setActiveTab("results")}
          >
            <BarChart3 size={15} /> Sonuçlar
          </button>
        </nav>

        {/* Body */}
        <div className="tgw-body">
          {notice && <div className="tgw-banner-ok">{notice}</div>}
          {errorMsg && <div className="tgw-banner-err">{errorMsg}</div>}

          {/* TAB 1: LIVE PREVIEW */}
          {activeTab === "preview" && (
            <div>
              {mode === "grammar_fill" && (
                <GrammarFillGame
                  title={title}
                  questions={grammarQuestions}
                  shareUrl={shareUrl}
                  backHref="/ogretmen"
                  backLabel="Panele Dön"
                />
              )}
              {mode === "true_false" && (
                <StudioTrueFalseGame items={trueFalseItems} options={options} />
              )}
              {mode === "ordering" && (
                <StudioOrderingGame items={orderingItems} options={options} />
              )}
              {mode === "grouping" && (
                <StudioGroupingGame groups={groupingItems} />
              )}
              {mode === "crossword" && (
                <StudioCrosswordGame items={crosswordItems} />
              )}
              {mode === "vocab" && (
                <ArcadeGameWordsProvider words={words}>
                  {previewSlug === "matching" && (
                    <StudioMatchingGame words={words} options={options} />
                  )}
                  {previewSlug === "word_search" && (
                    <StudioWordSearchGame words={words} options={options} />
                  )}
                  {previewSlug === "bilgi-kartlari" && (
                    <StudioFlashcardDeckGame words={words} options={options} />
                  )}
                  {previewSlug === "hafiza-kartlari" && (
                    <HafizaKartlariGame
                      words={words}
                      difficulty={difficulty}
                      onBack={() => {}}
                      onOtherGame={() => {}}
                    />
                  )}
                  {previewSlug === "balon-patlat" && (
                    <BalonPatlatGame
                      words={words}
                      distractors={words}
                      difficulty={difficulty}
                      onBack={() => {}}
                      onOtherGame={() => {}}
                    />
                  )}
                  {previewSlug === "kostebek-yakala" && (
                    <KostebekYakalaGame
                      words={words}
                      distractors={words}
                      difficulty={difficulty}
                      onBack={() => {}}
                      onOtherGame={() => {}}
                    />
                  )}
                  {previewSlug !== "matching" &&
                    previewSlug !== "word_search" &&
                    previewSlug !== "bilgi-kartlari" &&
                    previewSlug !== "hafiza-kartlari" &&
                    previewSlug !== "balon-patlat" &&
                    previewSlug !== "kostebek-yakala" && (
                      <StudioQuizMarathonGame
                        words={words}
                        distractors={words}
                        options={options}
                      />
                    )}
                </ArcadeGameWordsProvider>
              )}
            </div>
          )}

          {/* TAB 2: INLINE EDITOR */}
          {activeTab === "edit" && (
            <>
              <div className="tgw-card">
                <h3 className="tgw-card-title">Etkinlik Bilgileri</h3>
                <div className="tgw-meta-grid">
                  <div className="tgw-field">
                    <label className="tgw-label">Başlık</label>
                    <input
                      type="text"
                      className="tgw-input"
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        setDirty(true);
                      }}
                    />
                  </div>
                  <div className="tgw-field">
                    <label className="tgw-label">Konu</label>
                    <input
                      type="text"
                      className="tgw-input"
                      value={topic}
                      onChange={(e) => {
                        setTopic(e.target.value);
                        setDirty(true);
                      }}
                    />
                  </div>
                  <div className="tgw-field">
                    <label className="tgw-label">Hedef Sınıf</label>
                    <select
                      className="tgw-select"
                      value={classSelectionMode}
                      onChange={(e) =>
                        setClassMode(e.target.value as "all" | "5A" | "5B")
                      }
                    >
                      <option value="all">Her İki Sınıf</option>
                      <option value="5A">5-A</option>
                      <option value="5B">5-B</option>
                    </select>
                  </div>
                  <div className="tgw-field">
                    <label className="tgw-label">Zorluk</label>
                    <select
                      className="tgw-select"
                      value={difficulty}
                      onChange={(e) => {
                        setDifficulty(e.target.value as Difficulty);
                        setDirty(true);
                      }}
                    >
                      <option value="easy">Kolay</option>
                      <option value="medium">Orta</option>
                      <option value="hard">Zor</option>
                    </select>
                  </div>
                  <div className="tgw-field">
                    <label className="tgw-label">Süre</label>
                    <select
                      className="tgw-select"
                      value={options.timeLimitSec ?? 0}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setOptions((p) => ({
                          ...p,
                          timeLimitSec: v > 0 ? v : null,
                        }));
                        setDirty(true);
                      }}
                    >
                      <option value={0}>Süresiz</option>
                      <option value={60}>60 saniye</option>
                      <option value={90}>90 saniye</option>
                      <option value={120}>2 dakika</option>
                      <option value={180}>3 dakika</option>
                    </select>
                  </div>
                  <div className="tgw-field">
                    <label className="tgw-label">Son Tarih (İsteğe Bağlı)</label>
                    <input
                      type="date"
                      className="tgw-input"
                      value={dueDate}
                      onChange={(e) => {
                        setDueDate(e.target.value);
                        setDirty(true);
                      }}
                    />
                  </div>
                </div>
                <label
                  style={{
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 8,
                    fontSize: 13.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={options.useImages !== false}
                    onChange={(e) => {
                      setOptions((p) => ({ ...p, useImages: e.target.checked }));
                      setDirty(true);
                    }}
                  />
                  Oyun içinde görselleri göster
                </label>
              </div>

              {/* Mode-specific inline editors */}
              {mode === "vocab" && (
                <div className="tgw-card">
                  <h3 className="tgw-card-title">Kelimeler ({words.length})</h3>
                  <div className="tgw-item-list">
                    {words.map((w, idx) => (
                      <div key={w.id} className="tgw-item-row">
                        <div className="tgw-row-head">
                          <span>Kelime {idx + 1}</span>
                          <button
                            type="button"
                            className="tgw-small-btn is-danger"
                            disabled={words.length <= 2}
                            onClick={() => {
                              setWords((prev) => prev.filter((_, i) => i !== idx));
                              setDirty(true);
                            }}
                          >
                            <Trash2 size={13} /> Sil
                          </button>
                        </div>
                        <div className="tgw-two-col">
                          <input
                            type="text"
                            className="tgw-input"
                            placeholder="İngilizce"
                            value={w.en}
                            onChange={(e) => {
                              setWords((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, en: e.target.value } : x
                                )
                              );
                              setDirty(true);
                            }}
                          />
                          <input
                            type="text"
                            className="tgw-input"
                            placeholder="Türkçe anlamı"
                            value={w.tr}
                            onChange={(e) => {
                              setWords((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, tr: e.target.value } : x
                                )
                              );
                              setDirty(true);
                            }}
                          />
                        </div>
                        <div className="tgw-img-bar">
                          {w.imageUrl && (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={w.imageUrl}
                              alt={w.en}
                              referrerPolicy="no-referrer"
                              className="tgw-thumb"
                            />
                          )}
                          <button
                            type="button"
                            className="tgw-small-btn"
                            disabled={loadingImgKey === `w_${idx}`}
                            onClick={() =>
                              void handleFindWordImage(idx, w.en, w.tr)
                            }
                          >
                            {loadingImgKey === `w_${idx}` ? (
                              <Loader2 size={13} className="tgw-spin" />
                            ) : (
                              <ImageIcon size={13} />
                            )}
                            {w.imageUrl ? "Görseli Değiştir" : "Görsel Bul"}
                          </button>
                          {w.imageUrl && (
                            <button
                              type="button"
                              className="tgw-small-btn is-danger"
                              onClick={() => {
                                setWords((prev) =>
                                  prev.map((x, i) =>
                                    i === idx ? { ...x, imageUrl: undefined } : x
                                  )
                                );
                                setDirty(true);
                              }}
                            >
                              Kaldır
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="tgw-add-btn"
                    onClick={() => {
                      setWords((prev) => [
                        ...prev,
                        {
                          id: `w_${Date.now()}`,
                          en: "",
                          tr: "",
                          category: topic || "Genel",
                        },
                      ]);
                      setDirty(true);
                    }}
                  >
                    <Plus size={15} /> Yeni Kelime Ekle
                  </button>
                </div>
              )}

              {mode === "grammar_fill" && (
                <div className="tgw-card">
                  <h3 className="tgw-card-title">
                    Boşluk Doldurma Soruları ({grammarQuestions.length})
                  </h3>
                  <div className="tgw-item-list">
                    {grammarQuestions.map((q, idx) => (
                      <div key={q.id} className="tgw-item-row">
                        <div className="tgw-row-head">
                          <span>Soru {idx + 1}</span>
                          <button
                            type="button"
                            className="tgw-small-btn is-danger"
                            disabled={grammarQuestions.length <= 2}
                            onClick={() => {
                              setGrammarQuestions((prev) =>
                                prev.filter((_, i) => i !== idx)
                              );
                              setDirty(true);
                            }}
                          >
                            <Trash2 size={13} /> Sil
                          </button>
                        </div>
                        <input
                          type="text"
                          className="tgw-input"
                          placeholder="Boşluklu cümle (___ kullanın)"
                          value={q.sentence}
                          onChange={(e) => {
                            setGrammarQuestions((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, sentence: e.target.value } : x
                              )
                            );
                            setDirty(true);
                          }}
                        />
                        <div className="tgw-two-col">
                          <input
                            type="text"
                            className="tgw-input"
                            placeholder="Doğru cevap"
                            value={q.answer}
                            onChange={(e) => {
                              setGrammarQuestions((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, answer: e.target.value } : x
                                )
                              );
                              setDirty(true);
                            }}
                          />
                          <input
                            type="text"
                            className="tgw-input"
                            placeholder="Şıklar (virgülle ayırın)"
                            value={q.options.join(", ")}
                            onChange={(e) => {
                              const opts = e.target.value
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean);
                              setGrammarQuestions((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, options: opts } : x
                                )
                              );
                              setDirty(true);
                            }}
                          />
                        </div>
                        <input
                          type="text"
                          className="tgw-input"
                          placeholder="Kısa Türkçe açıklama"
                          value={q.explanation}
                          onChange={(e) => {
                            setGrammarQuestions((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, explanation: e.target.value } : x
                              )
                            );
                            setDirty(true);
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="tgw-add-btn"
                    onClick={() => {
                      setGrammarQuestions((prev) => [
                        ...prev,
                        {
                          id: `gq_${Date.now()}`,
                          unitSlug: "general",
                          grammarTopic: topic || "Grammar",
                          sentence: "She ___ to school every day.",
                          options: ["go", "goes", "going", "went"],
                          answer: "goes",
                          explanation: "",
                        },
                      ]);
                      setDirty(true);
                    }}
                  >
                    <Plus size={15} /> Yeni Soru Ekle
                  </button>
                </div>
              )}

              {mode === "true_false" && (
                <div className="tgw-card">
                  <h3 className="tgw-card-title">
                    Doğru / Yanlış İfadeleri ({trueFalseItems.length})
                  </h3>
                  <div className="tgw-item-list">
                    {trueFalseItems.map((item, idx) => (
                      <div key={item.id} className="tgw-item-row">
                        <div className="tgw-row-head">
                          <span>İfade {idx + 1}</span>
                          <button
                            type="button"
                            className="tgw-small-btn is-danger"
                            disabled={trueFalseItems.length <= 2}
                            onClick={() => {
                              setTrueFalseItems((prev) =>
                                prev.filter((_, i) => i !== idx)
                              );
                              setDirty(true);
                            }}
                          >
                            <Trash2 size={13} /> Sil
                          </button>
                        </div>
                        <input
                          type="text"
                          className="tgw-input"
                          value={item.statement}
                          onChange={(e) => {
                            setTrueFalseItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, statement: e.target.value } : x
                              )
                            );
                            setDirty(true);
                          }}
                        />
                        <div className="tgw-two-col">
                          <select
                            className="tgw-select"
                            value={item.isTrue ? "true" : "false"}
                            onChange={(e) => {
                              setTrueFalseItems((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, isTrue: e.target.value === "true" }
                                    : x
                                )
                              );
                              setDirty(true);
                            }}
                          >
                            <option value="true">Doğru</option>
                            <option value="false">Yanlış</option>
                          </select>
                          <input
                            type="text"
                            className="tgw-input"
                            placeholder="Açıklama (Türkçe)"
                            value={item.explanation ?? ""}
                            onChange={(e) => {
                              setTrueFalseItems((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? { ...x, explanation: e.target.value }
                                    : x
                                )
                              );
                              setDirty(true);
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="tgw-add-btn"
                    onClick={() => {
                      setTrueFalseItems((prev) => [
                        ...prev,
                        {
                          id: `tf_${Date.now()}`,
                          statement: "",
                          isTrue: true,
                          explanation: "",
                        },
                      ]);
                      setDirty(true);
                    }}
                  >
                    <Plus size={15} /> Yeni İfade Ekle
                  </button>
                </div>
              )}

              {mode === "ordering" && (
                <div className="tgw-card">
                  <h3 className="tgw-card-title">
                    Sıralama Soruları ({orderingItems.length})
                  </h3>
                  <div className="tgw-item-list">
                    {orderingItems.map((item, idx) => (
                      <div key={item.id} className="tgw-item-row">
                        <div className="tgw-row-head">
                          <span>Soru {idx + 1}</span>
                          <button
                            type="button"
                            className="tgw-small-btn is-danger"
                            disabled={orderingItems.length <= 1}
                            onClick={() => {
                              setOrderingItems((prev) =>
                                prev.filter((_, i) => i !== idx)
                              );
                              setDirty(true);
                            }}
                          >
                            <Trash2 size={13} /> Sil
                          </button>
                        </div>
                        <input
                          type="text"
                          className="tgw-input"
                          placeholder="Yönerge"
                          value={item.prompt}
                          onChange={(e) => {
                            setOrderingItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, prompt: e.target.value } : x
                              )
                            );
                            setDirty(true);
                          }}
                        />
                        <textarea
                          className="tgw-textarea"
                          placeholder="Her satıra DOĞRU sıradaki bir öğe yazın"
                          value={item.items.join("\n")}
                          onChange={(e) => {
                            const lines = e.target.value
                              .split("\n")
                              .map((l) => l.trim())
                              .filter(Boolean);
                            setOrderingItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, items: lines } : x
                              )
                            );
                            setDirty(true);
                          }}
                        />
                        <input
                          type="text"
                          className="tgw-input"
                          placeholder="İpucu (isteğe bağlı)"
                          value={item.hint ?? ""}
                          onChange={(e) => {
                            setOrderingItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, hint: e.target.value } : x
                              )
                            );
                            setDirty(true);
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="tgw-add-btn"
                    onClick={() => {
                      setOrderingItems((prev) => [
                        ...prev,
                        {
                          id: `ord_${Date.now()}`,
                          prompt: "Doğru sıraya dizin",
                          items: ["First step", "Second step", "Third step"],
                          hint: "",
                        },
                      ]);
                      setDirty(true);
                    }}
                  >
                    <Plus size={15} /> Yeni Sıralama Sorusu Ekle
                  </button>
                </div>
              )}

              {mode === "grouping" && (
                <div className="tgw-card">
                  <h3 className="tgw-card-title">
                    Kategori Grupları ({groupingItems.length})
                  </h3>
                  <div className="tgw-item-list">
                    {groupingItems.map((g, idx) => (
                      <div key={g.id} className="tgw-item-row">
                        <div className="tgw-row-head">
                          <span>Grup {idx + 1}</span>
                          <button
                            type="button"
                            className="tgw-small-btn is-danger"
                            disabled={groupingItems.length <= 2}
                            onClick={() => {
                              setGroupingItems((prev) =>
                                prev.filter((_, i) => i !== idx)
                              );
                              setDirty(true);
                            }}
                          >
                            <Trash2 size={13} /> Sil
                          </button>
                        </div>
                        <input
                          type="text"
                          className="tgw-input"
                          placeholder="Kategori başlığı"
                          value={g.groupName}
                          onChange={(e) => {
                            setGroupingItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, groupName: e.target.value } : x
                              )
                            );
                            setDirty(true);
                          }}
                        />
                        <input
                          type="text"
                          className="tgw-input"
                          placeholder="Kelimeler (virgülle ayırın)"
                          value={g.items.join(", ")}
                          onChange={(e) => {
                            const ws = e.target.value
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean);
                            setGroupingItems((prev) =>
                              prev.map((x, i) =>
                                i === idx ? { ...x, items: ws } : x
                              )
                            );
                            setDirty(true);
                          }}
                        />
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="tgw-add-btn"
                    onClick={() => {
                      setGroupingItems((prev) => [
                        ...prev,
                        { id: `grp_${Date.now()}`, groupName: "Yeni Grup", items: [] },
                      ]);
                      setDirty(true);
                    }}
                  >
                    <Plus size={15} /> Yeni Grup Ekle
                  </button>
                </div>
              )}

              {mode === "crossword" && (
                <div className="tgw-card">
                  <h3 className="tgw-card-title">
                    Bulmaca Kelimeleri ({crosswordItems.length})
                  </h3>
                  <div className="tgw-item-list">
                    {crosswordItems.map((c, idx) => (
                      <div key={c.id} className="tgw-item-row">
                        <div className="tgw-row-head">
                          <span>Kelime {idx + 1}</span>
                          <button
                            type="button"
                            className="tgw-small-btn is-danger"
                            disabled={crosswordItems.length <= 2}
                            onClick={() => {
                              setCrosswordItems((prev) =>
                                prev.filter((_, i) => i !== idx)
                              );
                              setDirty(true);
                            }}
                          >
                            <Trash2 size={13} /> Sil
                          </button>
                        </div>
                        <div className="tgw-two-col">
                          <input
                            type="text"
                            className="tgw-input"
                            placeholder="Cevap (tek kelime, İngilizce)"
                            value={c.answer}
                            onChange={(e) => {
                              setCrosswordItems((prev) =>
                                prev.map((x, i) =>
                                  i === idx
                                    ? {
                                        ...x,
                                        answer: e.target.value
                                          .replace(/[^a-zA-Z]/g, "")
                                          .toUpperCase(),
                                      }
                                    : x
                                )
                              );
                              setDirty(true);
                            }}
                          />
                          <input
                            type="text"
                            className="tgw-input"
                            placeholder="İpucu (Türkçe)"
                            value={c.clue}
                            onChange={(e) => {
                              setCrosswordItems((prev) =>
                                prev.map((x, i) =>
                                  i === idx ? { ...x, clue: e.target.value } : x
                                )
                              );
                              setDirty(true);
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="tgw-add-btn"
                    onClick={() => {
                      setCrosswordItems((prev) => [
                        ...prev,
                        { id: `cw_${Date.now()}`, answer: "", clue: "" },
                      ]);
                      setDirty(true);
                    }}
                  >
                    <Plus size={15} /> Yeni Kelime Ekle
                  </button>
                </div>
              )}
            </>
          )}

          {/* TAB 3: AI CHAT REFINE */}
          {activeTab === "ai" && (
            <div className="tgw-chat-wrap">
              <div className="tgw-quick-chips">
                {QUICK_AI_SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    className="tgw-chip-btn"
                    disabled={chatBusy}
                    onClick={() => void handleSendAiRefine(s)}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <div className="tgw-chat-log">
                {chatLog.map((m, idx) => (
                  <div key={idx} className={`tgw-msg is-${m.role}`}>
                    {m.text}
                  </div>
                ))}
                {chatBusy && (
                  <div className="tgw-msg is-ai">
                    <Loader2
                      size={14}
                      className="tgw-spin"
                      style={{ display: "inline", verticalAlign: "-2px", marginRight: 6 }}
                    />
                    İstenen değişiklikler uygulanıyor...
                  </div>
                )}
              </div>

              <form
                className="tgw-chat-form"
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSendAiRefine(chatInput);
                }}
              >
                <input
                  type="text"
                  className="tgw-input"
                  placeholder="Neyi değiştirmek istersiniz? (ör. 3 yeni kolay soru ekle)"
                  value={chatInput}
                  disabled={chatBusy}
                  onChange={(e) => setChatInput(e.target.value)}
                />
                <button
                  type="submit"
                  className="tgw-btn tgw-btn--orange"
                  disabled={chatBusy || !chatInput.trim()}
                >
                  <Send size={15} /> Uygula
                </button>
              </form>
            </div>
          )}

          {/* TAB 4: RESULTS */}
          {activeTab === "results" && (
            <div className="tgw-card">
              <h3 className="tgw-card-title">Öğrenci Katılım ve Sonuçları</h3>
              {!resultsLoaded ? (
                <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600 }}>
                  Sonuçlar yükleniyor...
                </p>
              ) : results.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13.5, fontWeight: 600, color: "#6b6355" }}>
                  Bu etkinlikte henüz öğrenci sonucu bulunmuyor.
                </p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table className="tgw-results-table">
                    <thead>
                      <tr>
                        <th>Öğrenci</th>
                        <th>Sınıf</th>
                        <th>En Yüksek Puan</th>
                        <th>Doğru / Yanlış</th>
                        <th>Deneme</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.map((r, i) => (
                        <tr key={`${r.studentId}-${i}`}>
                          <td>{r.fullName}</td>
                          <td>{r.className}</td>
                          <td>{r.bestScore}</td>
                          <td>
                            {r.correctCount}/{r.wrongCount}
                          </td>
                          <td>{r.attemptCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Sticky Footer Action Bar */}
        <footer className="tgw-foot">
          <div className="tgw-foot-group">
            {isPublished && (
              <>
                <button
                  type="button"
                  className="tgw-btn"
                  onClick={() => void handleCopyLink()}
                >
                  {copiedLink ? <Check size={15} /> : <Copy size={15} />}
                  {copiedLink ? "Kopyalandı" : "Link Kopyala"}
                </button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tgw-btn"
                >
                  <Share2 size={15} /> WhatsApp
                </a>
                <a
                  href={`/oyun/${encodeURIComponent(pack.id)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="tgw-btn"
                >
                  <ExternalLink size={15} /> Öğrenci Görünümü
                </a>
              </>
            )}
          </div>

          <div className="tgw-foot-group">
            <button
              type="button"
              className="tgw-btn"
              disabled={saving}
              onClick={() => void persistChanges()}
            >
              {saving ? <Loader2 size={15} className="tgw-spin" /> : <Save size={15} />}
              {isPublished ? "Değişiklikleri Kaydet" : "Taslak Olarak Kaydet"}
            </button>
            {isPublished ? (
              <button
                type="button"
                className="tgw-btn"
                disabled={saving}
                onClick={() => void persistChanges(false)}
              >
                <Lock size={15} /> Yayından Kaldır
              </button>
            ) : (
              <button
                type="button"
                className="tgw-btn tgw-btn--green"
                disabled={saving}
                onClick={() => void persistChanges(true)}
              >
                <Globe size={15} /> Öğrencilere Yayınla
              </button>
            )}
          </div>
        </footer>
      </div>
    </div>
  );
}
