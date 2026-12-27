"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  PencilLine,
  Plus,
  RotateCw,
  Share2,
  Trash2,
  X,
} from "lucide-react";
import {
  TEACHER_STUDIO_TEMPLATES,
  getTeacherTemplateBySlug,
  type TeacherStudioTemplate,
  type TeacherTemplateSlug,
} from "@/lib/games/teacher-studio-templates";
import {
  DEFAULT_GAME_OPTIONS,
  buildWhatsAppShareUrl,
} from "@/lib/games/arcade-pack-shared";
import {
  StudioMatchingGame,
  StudioQuizMarathonGame,
} from "@/components/games/StudioGamePlayers";
import type { Difficulty, Word } from "@/games/types";
import type { GrammarBlankQuestion } from "@/data/grammarQuestions";

export interface GeneratedWordItem {
  id: string;
  en: string;
  tr: string;
  category?: string;
  example_sentence?: string;
  example_sentence_tr?: string;
}

export interface GeneratedStudioPayload {
  title: string;
  templateSlug: TeacherTemplateSlug;
  mode: "vocab" | "grammar_fill";
  difficulty: Difficulty;
  targetClass: "all" | "5A" | "5B";
  reason: string;
  words: GeneratedWordItem[];
  grammarQuestions: GrammarBlankQuestion[];
  fileCount: number;
}

export interface StudioClassOption {
  id: string;
  name: string;
  classCode: string;
  gender: string;
  studentCount: number;
}

function classIdsForMode(
  classes: StudioClassOption[],
  mode: "all" | "5A" | "5B"
): string[] {
  if (mode === "all") return [];
  return classes.filter((c) => c.classCode === mode).map((c) => c.id);
}

function copyFallback(text: string): boolean {
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
}

/* ==========================================================================
   1. Template Preview Modal (Triggered by magnifying glass on each card)
   ========================================================================== */
export function TemplatePreviewModal({
  template,
  topic,
  selectedClassCode,
  selectedClassId,
  onClose,
  onSelectForComposer,
}: {
  template: TeacherStudioTemplate | null;
  topic: string;
  selectedClassCode: "all" | "5A" | "5B";
  selectedClassId?: string;
  onClose: () => void;
  onSelectForComposer: (tpl: TeacherStudioTemplate) => void;
}) {
  const [failedSlug, setFailedSlug] = useState<string | null>(null);
  const imgFailed = Boolean(template && failedSlug === template.slug);

  useEffect(() => {
    if (!template) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [template, onClose]);

  if (!template) return null;

  return (
    <div
      className="yts-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tpl-preview-title"
      onClick={onClose}
    >
      <div
        className="yts-modal-card is-preview"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="yts-modal-cover">
          {!imgFailed ? (
            <img
              src={template.coverImage}
              alt={template.label}
              referrerPolicy="no-referrer"
              onError={() => setFailedSlug(template.slug)}
            />
          ) : (
            <div
              className="yts-cover-fallback"
              style={{
                background: `linear-gradient(135deg, ${template.accentColor}22, #f2ede2)`,
              }}
            >
              <span>{template.shortName}</span>
            </div>
          )}
          <button
            type="button"
            className="yts-modal-close is-over-media"
            aria-label="Önizlemeyi kapat"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="yts-modal-body">
          <div className="yts-preview-meta">
            <span>{template.categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span>
              {template.saveTarget === "games"
                ? "Oyun Stüdyosu"
                : template.saveTarget === "flashcards"
                  ? "Flash Kart Destesi"
                  : "Sınıf Ödevi / Test"}
            </span>
          </div>

          <h2 id="tpl-preview-title" className="yts-modal-title">
            {template.label}
          </h2>
          <p className="yts-modal-desc">{template.description}</p>

          <div className="yts-howto-box">
            <h3 className="yts-howto-title">Nasıl çalışır?</h3>
            <ol className="yts-howto-list">
              {template.howToPlay.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </div>
        </div>

        <div className="yts-modal-footer">
          <Link
            href={template.studioHref(
              topic.trim(),
              selectedClassCode,
              selectedClassId
            )}
            className="yts-btn-secondary"
          >
            <span>Klasik Ekranda Aç</span>
            <ExternalLink size={15} />
          </Link>
          <button
            type="button"
            className="yts-btn-primary"
            onClick={() => onSelectForComposer(template)}
          >
            <span>Bu Şablonla Oluştur</span>
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

/* ==========================================================================
   2. Flashcard / Grammar Live Mini-Previewers
   ========================================================================== */
function MiniFlashcardPreview({ words }: { words: Word[] }) {
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const current = words[idx] ?? words[0];
  if (!current) return null;

  return (
    <div className="yts-mini-fc">
      <button
        type="button"
        className={`yts-mini-fc-card ${flipped ? "is-flipped" : ""}`}
        onClick={() => setFlipped((v) => !v)}
      >
        <span className="yts-mini-fc-side">
          {flipped ? "Türkçe Anlamı" : "İngilizce Kelime"}
        </span>
        <strong className="yts-mini-fc-word">
          {flipped ? current.tr : current.en}
        </strong>
        <span className="yts-mini-fc-hint">
          <RotateCw size={13} /> Çevirmek için dokunun
        </span>
      </button>
      <div className="yts-mini-fc-nav">
        <button
          type="button"
          className="yts-btn-ghost"
          onClick={() => {
            setFlipped(false);
            setIdx((prev) => (prev - 1 + words.length) % words.length);
          }}
        >
          Önceki
        </button>
        <span className="yts-mini-fc-count">
          {idx + 1} / {words.length}
        </span>
        <button
          type="button"
          className="yts-btn-ghost"
          onClick={() => {
            setFlipped(false);
            setIdx((prev) => (prev + 1) % words.length);
          }}
        >
          Sonraki
        </button>
      </div>
    </div>
  );
}

function MiniGrammarPreview({ questions }: { questions: GrammarBlankQuestion[] }) {
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const current = questions[idx] ?? questions[0];
  if (!current) return null;

  return (
    <div className="yts-mini-grammar">
      <div className="yts-mini-fc-count">
        Soru {idx + 1} / {questions.length} · {current.grammarTopic}
      </div>
      <p className="yts-mini-grammar-q">{current.sentence}</p>
      <div className="yts-mini-grammar-opts">
        {current.options.map((opt) => {
          const isChosen = picked === opt;
          const isRight = opt.toLowerCase() === current.answer.toLowerCase();
          const stateClass = picked
            ? isRight
              ? "is-right"
              : isChosen
                ? "is-wrong"
                : ""
            : "";
          return (
            <button
              key={opt}
              type="button"
              className={`yts-mini-grammar-opt ${stateClass}`}
              onClick={() => setPicked(opt)}
            >
              {opt}
            </button>
          );
        })}
      </div>
      {picked && current.explanation && (
        <p className="yts-mini-grammar-exp">{current.explanation}</p>
      )}
      <div className="yts-mini-fc-nav">
        <button
          type="button"
          className="yts-btn-ghost"
          onClick={() => {
            setPicked(null);
            setIdx((prev) => (prev - 1 + questions.length) % questions.length);
          }}
        >
          Önceki
        </button>
        <button
          type="button"
          className="yts-btn-ghost"
          onClick={() => {
            setPicked(null);
            setIdx((prev) => (prev + 1) % questions.length);
          }}
        >
          Sonraki
        </button>
      </div>
    </div>
  );
}

/* ==========================================================================
   3. Generated Activity Preview & Publish Modal
   ========================================================================== */
export function GeneratedActivityModal({
  payload,
  classes,
  onClose,
  onPublished,
}: {
  payload: GeneratedStudioPayload | null;
  classes: StudioClassOption[];
  onClose: () => void;
  onPublished?: () => void;
}) {
  if (!payload) return null;
  const resetKey = `${payload.templateSlug}:${payload.title}:${payload.words.length}:${payload.grammarQuestions.length}`;
  return (
    <GeneratedActivityModalContent
      key={resetKey}
      payload={payload}
      classes={classes}
      onClose={onClose}
      onPublished={onPublished}
    />
  );
}

function GeneratedActivityModalContent({
  payload,
  classes,
  onClose,
  onPublished,
}: {
  payload: GeneratedStudioPayload;
  classes: StudioClassOption[];
  onClose: () => void;
  onPublished?: () => void;
}) {
  const [view, setView] = useState<"edit" | "preview">("preview");
  const [title, setTitle] = useState(payload.title);
  const [templateSlug, setTemplateSlug] =
    useState<TeacherTemplateSlug>(payload.templateSlug);
  const [difficulty, setDifficulty] = useState<Difficulty>(payload.difficulty);
  const [targetClass, setTargetClass] = useState<"all" | "5A" | "5B">(
    payload.targetClass
  );
  const [words, setWords] = useState<GeneratedWordItem[]>(payload.words);
  const [grammarQuestions, setGrammarQuestions] = useState<
    GrammarBlankQuestion[]
  >(payload.grammarQuestions);
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedResult, setPublishedResult] = useState<{
    kind: "games" | "activities" | "flashcards";
    id?: string;
    shareUrl?: string;
    manageHref: string;
    label: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !publishing) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [publishing, onClose]);

  const activeTemplate = useMemo(
    () =>
      getTeacherTemplateBySlug(templateSlug) ?? TEACHER_STUDIO_TEMPLATES[3],
    [templateSlug]
  );

  const compatibleTemplates = useMemo(() => {
    return TEACHER_STUDIO_TEMPLATES.filter((t) =>
      payload.mode === "grammar_fill"
        ? t.contentMode === "grammar_fill"
        : t.contentMode === "vocab"
    );
  }, [payload.mode]);

  const playableWords: Word[] = useMemo(
    () =>
      words
        .filter((w) => w.en.trim() && w.tr.trim())
        .map((w, i) => ({
          id: w.id || `prev_${i}`,
          en: w.en.trim(),
          tr: w.tr.trim(),
          category: w.category || "Genel",
        })),
    [words]
  );

  const isGrammar = activeTemplate.contentMode === "grammar_fill";

  const handlePublish = async () => {
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setPublishError("Lütfen bir başlık girin.");
      return;
    }

    if (isGrammar) {
      const validQ = grammarQuestions.filter(
        (q) => q.sentence.trim() && q.answer.trim() && q.options.length >= 2
      );
      if (validQ.length < 2) {
        setPublishError("En az 2 boşluk doldurma sorusu olmalıdır.");
        return;
      }
    } else if (playableWords.length < 2) {
      setPublishError("En az 2 geçerli İngilizce–Türkçe kelime olmalıdır.");
      return;
    }

    setPublishing(true);
    setPublishError(null);
    const targetClassIds = classIdsForMode(classes, targetClass);

    try {
      if (activeTemplate.saveTarget === "games") {
        const res = await fetch("/api/teacher/games", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: cleanTitle,
            mode: isGrammar ? "grammar_fill" : "vocab",
            gameSlug: activeTemplate.apiGameSlug ?? "matching",
            difficulty,
            targetClassIds,
            isPublished: true,
            notes: payload.reason,
            options: DEFAULT_GAME_OPTIONS,
            words: isGrammar ? [] : playableWords,
            grammarQuestions: isGrammar ? grammarQuestions : undefined,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          pack?: { id?: string };
          error?: string;
        };
        if (!res.ok) {
          setPublishError(data.error ?? "Oyun yayınlanamadı.");
          return;
        }
        const packId = data.pack?.id;
        const origin =
          typeof window !== "undefined" ? window.location.origin : "";
        setPublishedResult({
          kind: "games",
          id: packId,
          shareUrl: packId ? `${origin}/oyun/${encodeURIComponent(packId)}` : undefined,
          manageHref: "/ogretmen/oyunlar",
          label: `${activeTemplate.label} oyunu yayınlandı.`,
        });
        onPublished?.();
        return;
      }

      if (activeTemplate.saveTarget === "flashcards") {
        const res = await fetch("/api/teacher/flashcards/decks", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: cleanTitle,
            topicLabel: cleanTitle,
            description: payload.reason,
            cards: words
              .filter((w) => w.en.trim() && w.tr.trim())
              .map((w) => ({
                english: w.en.trim(),
                turkish: w.tr.trim(),
                exampleSentence: w.example_sentence || null,
                exampleSentenceTr: w.example_sentence_tr || null,
              })),
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          deck?: { id?: string };
          error?: string;
        };
        if (!res.ok) {
          setPublishError(data.error ?? "Flash kart destesi kaydedilemedi.");
          return;
        }
        setPublishedResult({
          kind: "flashcards",
          id: data.deck?.id,
          manageHref: "/ogretmen/flash-kartlar",
          label: "Flash kart destesi kaydedildi. Sınıf ataması yapabilirsiniz.",
        });
        onPublished?.();
        return;
      }

      // Activities / homework / word tests
      const res = await fetch("/api/teacher/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: cleanTitle,
          description: payload.reason,
          type: "homework",
          assignmentType: activeTemplate.assignmentType,
          questionType: activeTemplate.questionType ?? "mcq",
          targetClassIds,
          isPublished: true,
          customWords: playableWords.map((w) => ({
            english: w.en,
            turkish: w.tr,
          })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        activity?: { id?: string };
        error?: string;
      };
      if (!res.ok) {
        setPublishError(data.error ?? "Ödev oluşturulamadı.");
        return;
      }
      setPublishedResult({
        kind: "activities",
        id: data.activity?.id,
        manageHref: "/ogretmen/etkinlikler",
        label: `${activeTemplate.label} ödevi yayınlandı ve sınıfa duyuruldu.`,
      });
      onPublished?.();
    } catch {
      setPublishError("Bağlantı hatası oluştu. Lütfen tekrar deneyin.");
    } finally {
      setPublishing(false);
    }
  };

  const handleCopyShare = async () => {
    if (!publishedResult?.shareUrl) return;
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(publishedResult.shareUrl);
        ok = true;
      } else {
        ok = copyFallback(publishedResult.shareUrl);
      }
    } catch {
      ok = copyFallback(publishedResult.shareUrl);
    }
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const selectedClassId =
    targetClass === "all"
      ? undefined
      : classes.find((c) => c.classCode === targetClass)?.id;

  return (
    <div
      className="yts-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gen-modal-title"
      onClick={() => {
        if (!publishing) onClose();
      }}
    >
      <div
        className="yts-modal-card is-studio"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="yts-studio-head">
          <div className="yts-studio-head-info">
            <span className="yts-studio-kicker">
              {activeTemplate.categoryLabel} · {activeTemplate.label}
              {payload.fileCount > 0 ? ` · ${payload.fileCount} dosya okundu` : ""}
            </span>
            <h2 id="gen-modal-title" className="yts-modal-title">
              {publishedResult ? "Etkinlik Hazır" : "Etkinliği İncele ve Yayınla"}
            </h2>
          </div>
          <button
            type="button"
            className="yts-modal-close"
            aria-label="Kapat"
            onClick={() => {
              if (!publishing) onClose();
            }}
          >
            <X size={18} />
          </button>
        </div>

        {publishedResult ? (
          <div className="yts-published-state">
            <div className="yts-published-icon">
              <CheckCircle2 size={32} />
            </div>
            <h3>{title}</h3>
            <p>{publishedResult.label}</p>

            {publishedResult.shareUrl && (
              <div className="yts-share-box">
                <input
                  type="text"
                  readOnly
                  value={publishedResult.shareUrl}
                  className="yts-share-input"
                  aria-label="Paylaşım bağlantısı"
                />
                <button
                  type="button"
                  className="yts-btn-secondary"
                  onClick={handleCopyShare}
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copied ? "Kopyalandı" : "Kopyala"}</span>
                </button>
                <a
                  href={buildWhatsAppShareUrl(
                    title,
                    publishedResult.shareUrl,
                    isGrammar
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="yts-btn-primary"
                >
                  <Share2 size={15} />
                  <span>WhatsApp</span>
                </a>
              </div>
            )}

            <div className="yts-modal-footer is-embedded">
              <button
                type="button"
                className="yts-btn-secondary"
                onClick={onClose}
              >
                Ana Ekrana Dön
              </button>
              <Link
                href={publishedResult.manageHref}
                className="yts-btn-primary"
              >
                <span>Yönetim Ekranına Git</span>
                <ArrowRight size={15} />
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="yts-studio-toolbar">
              <div className="yts-segment" role="tablist" aria-label="Görünüm seçimi">
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "preview"}
                  className={`yts-seg-btn ${view === "preview" ? "is-active" : ""}`}
                  onClick={() => setView("preview")}
                >
                  <Eye size={15} />
                  <span>Canlı Önizleme</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "edit"}
                  className={`yts-seg-btn ${view === "edit" ? "is-active" : ""}`}
                  onClick={() => setView("edit")}
                >
                  <PencilLine size={15} />
                  <span>
                    İçeriği Düzenle (
                    {isGrammar ? grammarQuestions.length : words.length})
                  </span>
                </button>
              </div>

              <span className="yts-studio-reason">{payload.reason}</span>
            </div>

            <div className="yts-studio-scroll">
              {/* Quick Settings Row */}
              <div className="yts-gen-settings">
                <label className="yts-gen-field is-grow">
                  <span>Başlık</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Etkinlik başlığı..."
                  />
                </label>

                <label className="yts-gen-field">
                  <span>Şablon</span>
                  <select
                    value={templateSlug}
                    onChange={(e) =>
                      setTemplateSlug(e.target.value as TeacherTemplateSlug)
                    }
                  >
                    {compatibleTemplates.map((t) => (
                      <option key={t.slug} value={t.slug}>
                        {t.shortName}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="yts-gen-field">
                  <span>Sınıf</span>
                  <select
                    value={targetClass}
                    onChange={(e) =>
                      setTargetClass(e.target.value as "all" | "5A" | "5B")
                    }
                  >
                    <option value="all">Tüm Sınıflar</option>
                    <option value="5A">5A Sınıfı</option>
                    <option value="5B">5B Sınıfı</option>
                  </select>
                </label>

                <label className="yts-gen-field">
                  <span>Zorluk</span>
                  <select
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as Difficulty)
                    }
                  >
                    <option value="easy">Kolay</option>
                    <option value="medium">Orta</option>
                    <option value="hard">Zor</option>
                  </select>
                </label>
              </div>

              {view === "preview" ? (
                <div className="yts-live-preview-wrap">
                  {isGrammar ? (
                    <MiniGrammarPreview questions={grammarQuestions} />
                  ) : activeTemplate.slug === "flashcards" ? (
                    <MiniFlashcardPreview words={playableWords} />
                  ) : activeTemplate.slug === "matching" ||
                    activeTemplate.slug === "hafiza-kartlari" ? (
                    <StudioMatchingGame
                      words={playableWords}
                      options={{
                        ...DEFAULT_GAME_OPTIONS,
                        timeLimitSec: null,
                        lives: null,
                        showLeaderboard: false,
                      }}
                    />
                  ) : (
                    <StudioQuizMarathonGame
                      words={playableWords}
                      options={{
                        ...DEFAULT_GAME_OPTIONS,
                        timeLimitSec: null,
                        lives: null,
                        showLeaderboard: false,
                      }}
                    />
                  )}
                </div>
              ) : isGrammar ? (
                <div className="yts-edit-list">
                  {grammarQuestions.map((q, idx) => (
                    <div key={q.id || idx} className="yts-edit-grammar-row">
                      <input
                        type="text"
                        value={q.sentence}
                        aria-label={`Soru ${idx + 1} cümle`}
                        onChange={(e) =>
                          setGrammarQuestions((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? { ...item, sentence: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder="Cümle (___ içeren)"
                      />
                      <div className="yts-edit-grammar-sub">
                        <input
                          type="text"
                          value={q.answer}
                          aria-label={`Soru ${idx + 1} doğru cevap`}
                          onChange={(e) =>
                            setGrammarQuestions((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? { ...item, answer: e.target.value }
                                  : item
                              )
                            )
                          }
                          placeholder="Doğru cevap"
                        />
                        <input
                          type="text"
                          value={q.options.join(", ")}
                          aria-label={`Soru ${idx + 1} seçenekler`}
                          onChange={(e) =>
                            setGrammarQuestions((prev) =>
                              prev.map((item, i) =>
                                i === idx
                                  ? {
                                      ...item,
                                      options: e.target.value
                                        .split(",")
                                        .map((s) => s.trim())
                                        .filter(Boolean),
                                    }
                                  : item
                              )
                            )
                          }
                          placeholder="Seçenekler (virgülle)"
                        />
                        <button
                          type="button"
                          className="yts-icon-del"
                          aria-label="Soruyu sil"
                          onClick={() =>
                            setGrammarQuestions((prev) =>
                              prev.filter((_, i) => i !== idx)
                            )
                          }
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="yts-btn-ghost is-add"
                    onClick={() =>
                      setGrammarQuestions((prev) => [
                        ...prev,
                        {
                          id: `new_gq_${Date.now()}`,
                          unitSlug: "general",
                          grammarTopic: "Grammar",
                          sentence: "",
                          options: [],
                          answer: "",
                          explanation: "",
                        },
                      ])
                    }
                  >
                    <Plus size={15} /> Soru Ekle
                  </button>
                </div>
              ) : (
                <div className="yts-edit-list">
                  {words.map((w, idx) => (
                    <div key={w.id || idx} className="yts-edit-word-row">
                      <span className="yts-edit-idx">{idx + 1}</span>
                      <input
                        type="text"
                        value={w.en}
                        aria-label={`Kelime ${idx + 1} İngilizce`}
                        onChange={(e) =>
                          setWords((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, en: e.target.value } : item
                            )
                          )
                        }
                        placeholder="İngilizce"
                      />
                      <input
                        type="text"
                        value={w.tr}
                        aria-label={`Kelime ${idx + 1} Türkçe`}
                        onChange={(e) =>
                          setWords((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, tr: e.target.value } : item
                            )
                          )
                        }
                        placeholder="Türkçe"
                      />
                      <button
                        type="button"
                        className="yts-icon-del"
                        aria-label="Kelimeyi sil"
                        onClick={() =>
                          setWords((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    className="yts-btn-ghost is-add"
                    onClick={() =>
                      setWords((prev) => [
                        ...prev,
                        {
                          id: `new_w_${Date.now()}`,
                          en: "",
                          tr: "",
                          category: "Genel",
                        },
                      ])
                    }
                  >
                    <Plus size={15} /> Kelime Ekle
                  </button>
                </div>
              )}

              {publishError && (
                <div className="yts-error-banner" role="alert">
                  {publishError}
                </div>
              )}
            </div>

            <div className="yts-modal-footer">
              <Link
                href={activeTemplate.studioHref(
                  title.trim(),
                  targetClass,
                  selectedClassId
                )}
                className="yts-btn-secondary"
              >
                <span>Gelişmiş Stüdyoda Aç</span>
                <ExternalLink size={15} />
              </Link>
              <button
                type="button"
                className="yts-btn-primary"
                disabled={publishing}
                onClick={handlePublish}
              >
                {publishing ? (
                  <span>Yayınlanıyor...</span>
                ) : (
                  <>
                    <span>Yayınla</span>
                    <ArrowRight size={16} />
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
