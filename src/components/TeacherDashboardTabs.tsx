"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Check,
  ClipboardCheck,
  Clock,
  FileText,
  Gamepad2,
  LayoutGrid,
  Layers,
  Link2,
  Loader2,
  Mic,
  Plus,
  Radio,
  Search,
  Sparkles,
  Upload,
  Users,
  X,
} from "lucide-react";
import TeacherLogoutButton from "@/components/TeacherLogoutButton";
import TeacherSessionsPanel, {
  type StudentSessionRecord,
} from "@/components/TeacherSessionsPanel";
import TeacherTributeNote from "@/components/TeacherTributeNote";
import PWAInstallButton from "@/components/PWAInstallButton";
import {
  TEACHER_STUDIO_TEMPLATES,
  getTeacherTemplateBySlug,
  type TeacherStudioTemplate,
  type TeacherTemplateSlug,
} from "@/lib/games/teacher-studio-templates";
import {
  GeneratedActivityModal,
  TemplatePreviewModal,
  type GeneratedStudioPayload,
} from "@/components/TeacherStudioPreviewModal";
import "./TeacherDashboardTabs.css";

export interface DashboardClassStat {
  id: string;
  name: string;
  classCode: string;
  gender: string;
  studentCount: number;
  totalPoints: number;
}

type SecondaryView = "classes" | "logs" | "modules";

const ACCEPTED_FILES =
  ".docx,.doc,.pdf,.txt,.csv,image/jpeg,image/png,image/webp,image/heic,image/heif";
const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function isSupportedComposerFile(file: File): boolean {
  const name = (file.name || "").toLowerCase();
  const mime = (file.type || "").toLowerCase();
  if (
    name.endsWith(".docx") ||
    name.endsWith(".doc") ||
    name.endsWith(".pdf") ||
    name.endsWith(".txt") ||
    name.endsWith(".csv") ||
    /\.(jpg|jpeg|png|webp|heic|heif)$/i.test(name)
  ) {
    return true;
  }
  return (
    mime === "application/pdf" ||
    mime === "application/msword" ||
    mime === "application/vnd.ms-word" ||
    mime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mime.startsWith("text/") ||
    mime.startsWith("image/")
  );
}

const SAMPLE_PROMPTS = [
  "Unit 5 Health kelimelerinden 5A için kolay bir eşleştirme oyunu hazırla",
  "Daily Routines konusunda 10 kelimelik quiz yarışması oluştur",
  "School Life ünitesi için can / can't boşluk doldurma soruları hazırla",
  "My Town yer isimleriyle flash kart destesi yap",
] as const;

function TemplateCoverImage({ template }: { template: TeacherStudioTemplate }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className="yts-tpl-fallback"
        style={{
          background: `linear-gradient(135deg, ${template.accentColor}26, #f2ede2)`,
        }}
      >
        <span>{template.shortName}</span>
      </div>
    );
  }

  return (
    <img
      src={template.coverImage}
      alt={template.label}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
}

export default function TeacherDashboardTabs({
  teacherName,
  classStats,
  sessions,
  rosterTotals,
  loadError,
}: {
  teacherName: string;
  classStats: DashboardClassStat[];
  sessions: StudentSessionRecord[];
  rosterTotals: { total5A: number; total5B: number };
  loadError: string | null;
}) {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const popoverWrapRef = useRef<HTMLDivElement | null>(null);
  const submitLockRef = useRef(false);

  // Composer state
  const [prompt, setPrompt] = useState("");
  const [selectedClassId, setSelectedClassId] = useState<string>("all");
  const [selectedTemplateSlug, setSelectedTemplateSlug] =
    useState<TeacherTemplateSlug | null>(null);
  const [attachedFiles, setAttachedFiles] = useState<File[]>([]);
  const [pastedText, setPastedText] = useState("");
  const [pasteDraft, setPasteDraft] = useState("");
  const [showPasteBox, setShowPasteBox] = useState(false);
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Generation & modal state
  const [generating, setGenerating] = useState(false);
  const [composerError, setComposerError] = useState<string | null>(null);
  const [previewTemplate, setPreviewTemplate] =
    useState<TeacherStudioTemplate | null>(null);
  const [generatedPayload, setGeneratedPayload] =
    useState<GeneratedStudioPayload | null>(null);

  // Secondary tabs
  const [secondaryView, setSecondaryView] = useState<SecondaryView>("classes");

  const firstName = useMemo(
    () => teacherName.trim() || "Öğretmenim",
    [teacherName]
  );

  const totalStudents = useMemo(
    () => classStats.reduce((sum, cls) => sum + cls.studentCount, 0),
    [classStats]
  );

  const selectedClass = useMemo(
    () => classStats.find((cls) => cls.id === selectedClassId) ?? null,
    [classStats, selectedClassId]
  );

  const selectedClassCode: "all" | "5A" | "5B" =
    selectedClass?.classCode === "5A" || selectedClass?.classCode === "5B"
      ? selectedClass.classCode
      : "all";

  const selectedTemplate = useMemo(
    () => getTeacherTemplateBySlug(selectedTemplateSlug),
    [selectedTemplateSlug]
  );

  // Close "+ Ekle" popover on outside click or Escape
  useEffect(() => {
    if (!addMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (
        popoverWrapRef.current &&
        !popoverWrapRef.current.contains(e.target as Node)
      ) {
        setAddMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAddMenuOpen(false);
    };
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [addMenuOpen]);

  // Auto-grow textarea cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(Math.max(el.scrollHeight, 84), 220)}px`;
  }, [prompt]);

  const appendFiles = (incoming: FileList | File[]) => {
    const rawList = Array.from(incoming);
    if (rawList.length === 0) return;

    const validFiles: File[] = [];
    const errors: string[] = [];

    for (const file of rawList) {
      if (file.size === 0) {
        errors.push(`"${file.name}" boş bir dosya olduğu için eklenmedi.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        errors.push(`"${file.name}" 10 MB dosya boyutu sınırını aşıyor.`);
        continue;
      }
      if (!isSupportedComposerFile(file)) {
        errors.push(
          `"${file.name}" desteklenmiyor. Word (.docx, .doc), PDF, TXT/CSV veya JPG/PNG/WEBP yükleyin.`
        );
        continue;
      }
      validFiles.push(file);
    }

    let overflowCount = 0;
    if (validFiles.length > 0) {
      setAttachedFiles((prev) => {
        const merged = [...prev];
        for (const file of validFiles) {
          if (merged.length >= MAX_FILES) {
            overflowCount += 1;
            continue;
          }
          const exists = merged.some(
            (f) => f.name === file.name && f.size === file.size
          );
          if (!exists) merged.push(file);
        }
        return merged;
      });
    }

    if (overflowCount > 0) {
      errors.push(`En fazla ${MAX_FILES} dosya eklenebilir.`);
    }

    setComposerError(errors.length > 0 ? errors.join(" ") : null);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) appendFiles(e.target.files);
    e.target.value = "";
    setAddMenuOpen(false);
  };

  const handleRemoveFile = (index: number) => {
    setAttachedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSavePaste = () => {
    const trimmed = pasteDraft.trim();
    if (!trimmed) {
      setShowPasteBox(false);
      return;
    }
    setPastedText(trimmed);
    setShowPasteBox(false);
    setComposerError(null);
  };

  const hasInputContent =
    prompt.trim().length > 0 ||
    attachedFiles.length > 0 ||
    pastedText.trim().length > 0;

  const runGenerate = async (overrideTemplateSlug?: TeacherTemplateSlug | null) => {
    if (submitLockRef.current) return;

    const tplSlug =
      overrideTemplateSlug !== undefined
        ? overrideTemplateSlug
        : selectedTemplateSlug;

    if (!hasInputContent) {
      setComposerError(
        "Başlamak için bir konu yazın, dosya yükleyin veya metin yapıştırın."
      );
      textareaRef.current?.focus();
      return;
    }

    submitLockRef.current = true;
    setGenerating(true);
    setComposerError(null);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 55_000);

    try {
      const fd = new FormData();
      fd.append("prompt", prompt.trim());
      if (pastedText.trim()) fd.append("pastedText", pastedText.trim());
      if (tplSlug) fd.append("selectedTemplate", tplSlug);
      fd.append("classCode", selectedClassCode);
      for (const file of attachedFiles) {
        fd.append("files", file);
      }

      // FormData: tarayıcı multipart boundary başlığını otomatik ekler (Content-Type elle verilmez).
      const res = await fetch("/api/teacher/studio/generate", {
        method: "POST",
        body: fd,
        signal: controller.signal,
      });

      const rawText = await res.text();
      let data: Partial<GeneratedStudioPayload> & { error?: string } = {};
      let parsedOk = false;
      if (rawText) {
        try {
          data = JSON.parse(rawText) as Partial<GeneratedStudioPayload> & {
            error?: string;
          };
          parsedOk = true;
        } catch {
          parsedOk = false;
        }
      }

      if (!res.ok) {
        const plainBody = rawText
          .replace(/<[^>]+>/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 180);
        const serverMessage =
          typeof data.error === "string" && data.error.trim()
            ? data.error.trim()
            : plainBody;

        if (res.status === 413) {
          setComposerError(
            "API Hatası (413): Dosya boyutu sunucu sınırını aşıyor. Daha küçük bir dosya veya sıkıştırılmış fotoğraf yükleyin."
          );
        } else if (res.status === 404) {
          setComposerError(
            serverMessage
              ? `API Hatası (404): ${serverMessage}`
              : "API Hatası (404): İlgili endpoint bulunamadı (/api/teacher/studio/generate)."
          );
        } else if (res.status === 401) {
          setComposerError(
            serverMessage
              ? `API Hatası (401): ${serverMessage}`
              : "API Hatası (401): Oturumunuz geçersiz veya süresi dolmuş. Lütfen tekrar giriş yapın."
          );
        } else if (serverMessage) {
          setComposerError(
            serverMessage.includes(`(${res.status})`) ||
              serverMessage.includes(`HTTP ${res.status}`)
              ? serverMessage
              : `API Hatası (${res.status}): ${serverMessage}`
          );
        } else {
          setComposerError(
            `API Hatası (${res.status}): İçerik hazırlanamadı. Lütfen tekrar deneyin.`
          );
        }
        return;
      }

      if (!parsedOk) {
        setComposerError(
          `Sunucudan beklenmeyen yanıt alındı (JSON değil, HTTP ${res.status}). Lütfen tekrar deneyin.`
        );
        return;
      }

      setGeneratedPayload({
        title: data.title ?? "Yeni Etkinlik",
        templateSlug: data.templateSlug ?? tplSlug ?? "matching",
        mode: data.mode === "grammar_fill" ? "grammar_fill" : "vocab",
        difficulty:
          data.difficulty === "medium" || data.difficulty === "hard"
            ? data.difficulty
            : "easy",
        targetClass:
          data.targetClass === "5A" || data.targetClass === "5B"
            ? data.targetClass
            : selectedClassCode,
        reason: data.reason ?? "",
        words: Array.isArray(data.words) ? data.words : [],
        grammarQuestions: Array.isArray(data.grammarQuestions)
          ? data.grammarQuestions
          : [],
        fileCount: data.fileCount ?? attachedFiles.length,
      });
    } catch (err) {
      console.error("[TeacherStudio] /api/teacher/studio/generate hatası:", err);
      if (err instanceof DOMException && err.name === "AbortError") {
        setComposerError(
          "İstek zaman aşımına uğradı (55 sn). Daha küçük bir dosya veya daha kısa metinle tekrar deneyin."
        );
      } else {
        const detail =
          err instanceof Error && err.message ? err.message : "Bilinmeyen ağ hatası";
        setComposerError(
          `Sunucuya ulaşılamadı (${detail}). Sayfayı yenileyip tekrar deneyin.`
        );
      }
    } finally {
      clearTimeout(timeoutId);
      submitLockRef.current = false;
      setGenerating(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!generating) void runGenerate();
  };

  const handleTextareaKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!generating) void runGenerate();
    }
  };

  const handleCardClick = (tpl: TeacherStudioTemplate) => {
    setSelectedTemplateSlug(tpl.slug);
    setComposerError(null);
    if (hasInputContent && !generating) {
      void runGenerate(tpl.slug);
      return;
    }
    textareaRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    setTimeout(() => textareaRef.current?.focus(), 200);
  };

  const handleSelectFromPreview = (tpl: TeacherStudioTemplate) => {
    setPreviewTemplate(null);
    setSelectedTemplateSlug(tpl.slug);
    setComposerError(null);
    if (hasInputContent && !generating) {
      void runGenerate(tpl.slug);
      return;
    }
    textareaRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
    setTimeout(() => textareaRef.current?.focus(), 200);
  };

  return (
    <main className="yts-page">
      {/* A. Calm Welcome Header */}
      <header className="yts-header">
        <div className="yts-welcome-block">
          <h1 className="yts-title">Hoş geldiniz, {firstName}</h1>
          <p className="yts-subtitle">
            Konunuzu yazın veya Word, PDF ya da fotoğraf ekleyin; oyun veya
            ödeviniz anında hazırlansın.
          </p>
        </div>

        <div className="yts-header-actions">
          <PWAInstallButton variant="dark" />
          <TeacherLogoutButton />
        </div>
      </header>

      {/* B. Single-Box Prompt + File Composer (Padlet Arcade / Chat style) */}
      <section className="yts-hero" aria-label="Tek kutudan etkinlik oluşturma">
        <form
          onSubmit={handleSubmit}
          className={`yts-prompt-box ${isDragging ? "is-dragging" : ""}`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsDragging(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) {
              appendFiles(e.dataTransfer.files);
            }
          }}
        >
          {/* Active template & attachment chips */}
          {(selectedTemplate || attachedFiles.length > 0 || pastedText) && (
            <div className="yts-attachment-strip">
              {selectedTemplate && (
                <span className="yts-attach-chip is-template">
                  <Check size={13} strokeWidth={2.6} />
                  <span>Şablon: {selectedTemplate.shortName}</span>
                  <button
                    type="button"
                    aria-label="Şablon seçimini kaldır"
                    onClick={() => setSelectedTemplateSlug(null)}
                  >
                    <X size={13} />
                  </button>
                </span>
              )}

              {attachedFiles.map((file, idx) => (
                <span
                  key={`${file.name}-${file.size}-${idx}`}
                  className="yts-attach-chip"
                >
                  <FileText size={13} />
                  <span className="yts-chip-text">{file.name}</span>
                  <button
                    type="button"
                    aria-label={`${file.name} dosyasını kaldır`}
                    onClick={() => handleRemoveFile(idx)}
                  >
                    <X size={13} />
                  </button>
                </span>
              ))}

              {pastedText && (
                <span className="yts-attach-chip">
                  <Link2 size={13} />
                  <span className="yts-chip-text">
                    Eklenen metin ({pastedText.length} karakter)
                  </span>
                  <button
                    type="button"
                    aria-label="Eklenen metni kaldır"
                    onClick={() => {
                      setPastedText("");
                      setPasteDraft("");
                    }}
                  >
                    <X size={13} />
                  </button>
                </span>
              )}
            </div>
          )}

          {/* Main Prompt Textarea */}
          <label htmlFor="yts-main-prompt" className="yts-sr-only">
            Oluşturmak istediğiniz oyunu veya ödevi yazın
          </label>
          <textarea
            id="yts-main-prompt"
            ref={textareaRef}
            className="yts-prompt-textarea"
            rows={2}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (composerError) setComposerError(null);
            }}
            onKeyDown={handleTextareaKeyDown}
            placeholder="Örn. Unit 5 Health kelimelerinden 5A için kolay bir oyun hazırla..."
            disabled={generating}
          />

          {/* Inline Paste Link / Text Drawer */}
          {showPasteBox && (
            <div className="yts-paste-drawer">
              <label htmlFor="yts-paste-input" className="yts-paste-label">
                Bağlantı veya metin yapıştırın
              </label>
              <textarea
                id="yts-paste-input"
                rows={3}
                value={pasteDraft}
                onChange={(e) => setPasteDraft(e.target.value)}
                placeholder="Kelime listesi, ders metni, paragraf veya kaynak notunu buraya yapıştırın..."
                className="yts-paste-textarea"
              />
              <div className="yts-paste-actions">
                <button
                  type="button"
                  className="yts-btn-ghost"
                  onClick={() => setShowPasteBox(false)}
                >
                  İptal
                </button>
                <button
                  type="button"
                  className="yts-btn-dark-sm"
                  onClick={handleSavePaste}
                >
                  Metni Ekle
                </button>
              </div>
            </div>
          )}

          {/* Hidden File Input */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept={ACCEPTED_FILES}
            onChange={handleFileChange}
            className="yts-sr-only"
          />

          {/* Bottom Controls Row: + Ekle Popover & Round Send Arrow */}
          <div className="yts-prompt-bar">
            <div className="yts-prompt-left" ref={popoverWrapRef}>
              <button
                type="button"
                className={`yts-add-btn ${addMenuOpen ? "is-open" : ""}`}
                aria-expanded={addMenuOpen}
                aria-haspopup="menu"
                disabled={generating}
                onClick={() => setAddMenuOpen((v) => !v)}
              >
                <Plus size={18} strokeWidth={2.4} />
                <span>Ekle</span>
              </button>

              {addMenuOpen && (
                <div className="yts-add-popover" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    className="yts-popover-item"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <span className="yts-popover-icon">
                      <Upload size={17} />
                    </span>
                    <span className="yts-popover-copy">
                      <strong>Bilgisayardan yükle</strong>
                      <small>Word .docx, PDF, JPG/PNG fotoğraf</small>
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="yts-popover-item"
                    onClick={() => {
                      setAddMenuOpen(false);
                      setPasteDraft(pastedText);
                      setShowPasteBox(true);
                    }}
                  >
                    <span className="yts-popover-icon">
                      <Link2 size={17} />
                    </span>
                    <span className="yts-popover-copy">
                      <strong>Bağlantı / metin yapıştır</strong>
                      <small>Kelime listesi, paragraf veya not ekle</small>
                    </span>
                  </button>
                </div>
              )}

              <span className="yts-prompt-hint">
                {generating
                  ? "İçerik analiz ediliyor ve hazırlanıyor..."
                  : attachedFiles.length > 0
                    ? `${attachedFiles.length} dosya hazır · Enter ile gönderin`
                    : "Word, PDF veya fotoğraf sürükleyip bırakabilirsiniz"}
              </span>
            </div>

            <button
              type="submit"
              className="yts-send-btn"
              aria-label="Oluştur ve önizle"
              disabled={generating || !hasInputContent}
            >
              {generating ? (
                <Loader2 size={20} className="yts-spin" />
              ) : (
                <ArrowRight size={20} strokeWidth={2.5} />
              )}
            </button>
          </div>
        </form>

        {composerError && (
          <div className="yts-error-banner" role="alert">
            {composerError}
          </div>
        )}

        {/* Quiet Class Selector & Quick Prompt Links */}
        <div className="yts-subbar">
          <div className="yts-class-picker" role="group" aria-label="Hedef sınıf">
            <span className="yts-picker-label">Sınıf</span>
            <div className="yts-segment">
              <button
                type="button"
                className={`yts-seg-btn ${selectedClassId === "all" ? "is-active" : ""}`}
                onClick={() => setSelectedClassId("all")}
              >
                Tüm Sınıflar
                <span className="yts-seg-count">{totalStudents}</span>
              </button>
              {classStats.map((cls) => (
                <button
                  key={cls.id}
                  type="button"
                  className={`yts-seg-btn ${selectedClassId === cls.id ? "is-active" : ""}`}
                  onClick={() => setSelectedClassId(cls.id)}
                >
                  {cls.classCode} · {cls.gender}
                  <span className="yts-seg-count">{cls.studentCount}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="yts-quick-prompts" aria-label="Örnek komutlar">
            {SAMPLE_PROMPTS.slice(0, 3).map((sample) => (
              <button
                key={sample}
                type="button"
                className="yts-sample-btn"
                onClick={() => {
                  setPrompt(sample);
                  setComposerError(null);
                  textareaRef.current?.focus();
                }}
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* C. 14 Visual Template Cards Grid */}
      <section className="yts-templates" aria-label="Şablonlar">
        <div className="yts-section-head">
          <div>
            <h2 className="yts-section-title">Şablonlar</h2>
            <p className="yts-section-desc">
              {selectedTemplate
                ? `${selectedTemplate.label} seçili. Komutunuzu veya dosyanızı göndererek önizlemeye geçin.`
                : "Bir şablon seçin ya da büyütece basıp oyunun nasıl göründüğünü inceleyin."}
            </p>
          </div>
          <span className="yts-tpl-total">
            {TEACHER_STUDIO_TEMPLATES.length} şablon
          </span>
        </div>

        <div className="yts-arcade-grid">
          {TEACHER_STUDIO_TEMPLATES.map((tpl) => {
            const isSelected = selectedTemplateSlug === tpl.slug;
            return (
              <article
                key={tpl.slug}
                className={`yts-arcade-card ${isSelected ? "is-selected" : ""}`}
              >
                <button
                  type="button"
                  className="yts-arcade-card-hit"
                  onClick={() => handleCardClick(tpl)}
                  aria-pressed={isSelected}
                >
                  <div className="yts-arcade-cover">
                    <TemplateCoverImage template={tpl} />
                    {isSelected && (
                      <span className="yts-selected-mark" aria-hidden="true">
                        <Check size={14} strokeWidth={3} />
                      </span>
                    )}
                  </div>
                  <div className="yts-arcade-meta">
                    <h3 className="yts-arcade-title">{tpl.shortName}</h3>
                    <span className="yts-arcade-cat">{tpl.categoryLabel}</span>
                  </div>
                </button>

                <button
                  type="button"
                  className="yts-arcade-preview-btn"
                  aria-label={`${tpl.label} önizle`}
                  title="Önizle"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPreviewTemplate(tpl);
                  }}
                >
                  <Search size={15} strokeWidth={2.3} />
                </button>
              </article>
            );
          })}
        </div>
      </section>

      {/* D. Preserved Secondary Management Area */}
      <section className="yts-workspace" aria-label="Sınıf özeti ve yönetim araçları">
        <div className="yts-workspace-head">
          <nav
            className="yts-secondary-tabs"
            aria-label="Yönetim görünümleri"
            role="tablist"
          >
            <button
              type="button"
              role="tab"
              aria-selected={secondaryView === "classes"}
              className={`yts-tab-btn ${
                secondaryView === "classes" ? "is-active" : ""
              }`}
              onClick={() => setSecondaryView("classes")}
            >
              <Users size={15} />
              <span>Sınıflarım</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={secondaryView === "logs"}
              className={`yts-tab-btn ${
                secondaryView === "logs" ? "is-active" : ""
              }`}
              onClick={() => setSecondaryView("logs")}
            >
              <Clock size={15} />
              <span>Giriş Logları</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={secondaryView === "modules"}
              className={`yts-tab-btn ${
                secondaryView === "modules" ? "is-active" : ""
              }`}
              onClick={() => setSecondaryView("modules")}
            >
              <LayoutGrid size={15} />
              <span>Tüm Modüller</span>
            </button>
          </nav>

          <Link href="/ogretmen/raporlar" className="yts-reports-link">
            <BarChart3 size={15} />
            <span>Sınıf Raporları</span>
          </Link>
        </div>

        {secondaryView === "classes" && (
          <div className="yts-secondary-body">
            <div className="yts-class-grid">
              {classStats.map((cls) => (
                <article key={cls.id} className="yts-class-card">
                  <div className="yts-class-meta">
                    <span className="yts-class-name">
                      {cls.classCode} · {cls.gender} Sınıfı
                    </span>
                    <div className="yts-class-number">
                      {cls.studentCount} öğrenci
                    </div>
                    <div className="yts-class-points">
                      Toplam puan: {cls.totalPoints.toLocaleString("tr-TR")}
                    </div>
                  </div>
                  <Link
                    href={`/ogretmen/siniflar?classId=${cls.id}`}
                    className="yts-manage-link"
                  >
                    <span>Sınıfı Yönet</span>
                    <ArrowRight size={15} />
                  </Link>
                </article>
              ))}
            </div>

            <TeacherTributeNote />
          </div>
        )}

        {secondaryView === "logs" && (
          <div className="yts-secondary-body">
            <div className="yts-log-intro">
              <h3 className="yts-sub-title">Haftalık Giriş ve Çıkış Kayıtları</h3>
              <p className="yts-section-desc">
                Pazartesi–Pazar tüm öğrenci giriş ve çıkış saatlerini sınıf veya
                gün filtresiyle inceleyin.
              </p>
            </div>
            <TeacherSessionsPanel
              sessions={sessions}
              roster={rosterTotals}
              loadError={loadError}
            />
          </div>
        )}

        {secondaryView === "modules" && (
          <div className="yts-secondary-body">
            <div className="yts-modules-grid">
              <Link href="/ogretmen/oyunlar" className="yts-mod-link">
                <Gamepad2 size={18} />
                <div>
                  <strong>Oyun ve Ödev Stüdyosu</strong>
                  <span>Çoklu oyun şablonları, ödev atama ve paylaşım</span>
                </div>
              </Link>
              <Link href="/ogretmen/yapay-zeka" className="yts-mod-link">
                <Sparkles size={18} />
                <div>
                  <strong>Yapay Zeka Stüdyosu</strong>
                  <span>A4 çalışma kağıdı, hikaye/diyalog ve sınıf analizi</span>
                </div>
              </Link>
              <Link href="/ogretmen/flash-kartlar" className="yts-mod-link">
                <Layers size={18} />
                <div>
                  <strong>Flash Kart Yönetimi</strong>
                  <span>Deste oluşturma, sınıf ataması ve performans takibi</span>
                </div>
              </Link>
              <Link href="/ogretmen/kelimeler" className="yts-mod-link">
                <BookOpen size={18} />
                <div>
                  <strong>Ortak Kelime Havuzu</strong>
                  <span>Toplu giriş, fotoğraf/PDF/Word tarama ve onay</span>
                </div>
              </Link>
              <Link href="/ogretmen/telaffuz" className="yts-mod-link">
                <Mic size={18} />
                <div>
                  <strong>Telaffuz Testi Kelimeleri</strong>
                  <span>Mikrofonlu telaffuz listesi ve Word aktarımı</span>
                </div>
              </Link>
              <Link href="/ogretmen/canli" className="yts-mod-link">
                <Radio size={18} />
                <div>
                  <strong>Canlı Sınıf Yarışması</strong>
                  <span>Takım yarışması başlatma ve anlık duyuru</span>
                </div>
              </Link>
              <Link href="/ogretmen/raporlar" className="yts-mod-link">
                <BarChart3 size={18} />
                <div>
                  <strong>Sınıf ve Öğrenci Raporları</strong>
                  <span>5A ve 5B ödev tamamlama ve katılım istatistikleri</span>
                </div>
              </Link>
              <Link href="/ogretmen/siniflar" className="yts-mod-link">
                <Users size={18} />
                <div>
                  <strong>Sınıf ve Öğrenci Yönetimi</strong>
                  <span>Excel/CSV/Word ile öğrenci ekleme ve şube listeleri</span>
                </div>
              </Link>
              <Link href="/ogretmen/etkinlikler" className="yts-mod-link">
                <ClipboardCheck size={18} />
                <div>
                  <strong>Etkinlikler ve Sınavlar</strong>
                  <span>Klasik ödev, kelime testi ve değerlendirme takibi</span>
                </div>
              </Link>
            </div>
          </div>
        )}
      </section>

      {/* Modals */}
      <TemplatePreviewModal
        template={previewTemplate}
        topic={prompt}
        selectedClassCode={selectedClassCode}
        selectedClassId={selectedClass?.id}
        onClose={() => setPreviewTemplate(null)}
        onSelectForComposer={handleSelectFromPreview}
      />

      <GeneratedActivityModal
        payload={generatedPayload}
        classes={classStats}
        onClose={() => setGeneratedPayload(null)}
      />
    </main>
  );
}
