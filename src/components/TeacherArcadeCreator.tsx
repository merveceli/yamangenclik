"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpDown,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileText,
  FolderOpen,
  Grid2x2,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Link2,
  ListChecks,
  Loader2,
  NotebookPen,
  Puzzle,
  Scale,
  Search,
  SlidersHorizontal,
  Sparkles,
  TextCursorInput,
  Upload,
  X,
} from "lucide-react";
import type { DashboardClassStat } from "@/components/TeacherDashboardTabs";
import {
  PADLET_ARCADE_GAME_TYPES,
  type PadletArcadeGameType,
} from "@/lib/games/teacher-studio-templates";
import type {
  ArcadeGamePack,
  ArcadePackMode,
  CrosswordItem,
  GroupingItem,
  OrderingItem,
  TrueFalseItem,
} from "@/lib/games/arcade-pack-shared";
import type { Difficulty, Word } from "@/games/types";
import type { GrammarBlankQuestion } from "@/data/grammarQuestions";
import "./TeacherArcadeCreator.css";

interface SourceWord {
  id: string;
  en: string;
  tr: string;
  category: string;
  unitId?: string | null;
  exampleSentence?: string | null;
  imageUrl?: string | null;
  studentCount?: number;
}

interface SourceUnit {
  id: string;
  title: string;
}

interface AttachedFileItem {
  id: string;
  file: File;
  status: "reading" | "ready" | "error";
  extractedText: string;
  format?: string;
  error?: string;
  truncated?: boolean;
}

export interface CreationMeta {
  reason: string;
  extractedSummary?: string;
}

const ACCEPTED_FILES =
  ".docx,.doc,.pdf,.txt,.csv,image/jpeg,image/png,image/webp,image/heic,image/heif";
const MAX_FILES = 5;
const MAX_FILE_BYTES = 10 * 1024 * 1024;

function GameTypeIcon({ iconKey, color }: { iconKey: PadletArcadeGameType["iconKey"]; color: string }) {
  const props = { size: 20, color, strokeWidth: 2.2 };
  switch (iconKey) {
    case "auto":
      return <Sparkles {...props} />;
    case "quiz":
      return <ListChecks {...props} />;
    case "matching":
      return <Link2 {...props} />;
    case "word_search":
      return <Search {...props} />;
    case "memory":
      return <Grid2x2 {...props} />;
    case "flashcard":
      return <Layers {...props} />;
    case "fill_blank":
      return <TextCursorInput {...props} />;
    case "true_false":
      return <Scale {...props} />;
    case "ordering":
      return <ArrowUpDown {...props} />;
    case "grouping":
      return <FolderOpen {...props} />;
    case "crossword":
      return <Puzzle {...props} />;
    default:
      return <LayoutGrid {...props} />;
  }
}

function isSupportedFile(file: File): boolean {
  const name = (file.name || "").toLowerCase();
  const mime = (file.type || "").toLowerCase();
  return (
    name.endsWith(".docx") ||
    name.endsWith(".doc") ||
    name.endsWith(".pdf") ||
    name.endsWith(".txt") ||
    name.endsWith(".csv") ||
    /\.(jpg|jpeg|png|webp|heic|heif)$/i.test(name) ||
    mime === "application/pdf" ||
    mime === "application/msword" ||
    mime === "application/vnd.ms-word" ||
    mime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    mime.startsWith("text/") ||
    mime.startsWith("image/")
  );
}

const PROGRESS_LABELS = [
  "Form ve kaynak içerikler doğrulanıyor",
  "Yapay zekâ oyunu hazırlıyor",
  "Üretilen sorular ve cevaplar kontrol ediliyor",
  "Taslak olarak kaydediliyor",
] as const;

export default function TeacherArcadeCreator({
  classStats,
  onCreated,
}: {
  classStats: DashboardClassStat[];
  onCreated: (pack: ArcadeGamePack, meta: CreationMeta) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const submitLockRef = useRef(false);

  // Step 1: Content
  const [topic, setTopic] = useState("");
  const [prompt, setPrompt] = useState("");
  const [pastedText, setPastedText] = useState("");
  const [showPasteDrawer, setShowPasteDrawer] = useState(false);
  const [attachedFiles, setAttachedFiles] = useState<AttachedFileItem[]>([]);
  const [isDragging, setIsDragging] = useState(false);

  // Vocab sources (Pool & Personal Notebook)
  const [sourceDrawer, setSourceDrawer] = useState<"pool" | "notebook" | null>(null);
  const [sourcesLoaded, setSourcesLoaded] = useState(false);
  const [sourcesLoading, setSourcesLoading] = useState(false);
  const [sourcesError, setSourcesError] = useState<string | null>(null);
  const [units, setUnits] = useState<SourceUnit[]>([]);
  const [poolWords, setPoolWords] = useState<SourceWord[]>([]);
  const [notebookWords, setNotebookWords] = useState<SourceWord[]>([]);
  const [notebookError, setNotebookError] = useState<string | null>(null);
  const [sourceSearch, setSourceSearch] = useState("");
  const [selectedUnitId, setSelectedUnitId] = useState<string>("all");
  const [selectedWordsMap, setSelectedWordsMap] = useState<Record<string, SourceWord>>({});

  // Step 2: Class
  const [selectedClassTarget, setSelectedClassTarget] = useState<string>("all");

  // Step 3: Game type (default: auto "Yapay Zekâ Seçsin")
  const [selectedGameSlug, setSelectedGameSlug] = useState<string>("auto");

  // Step 4: Optional settings
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [timeLimitSec, setTimeLimitSec] = useState<number | null>(null);
  const [useImages, setUseImages] = useState<boolean>(true);

  // Step 5: Generation state
  const [creating, setCreating] = useState(false);
  const [progressStage, setProgressStage] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const selectedWords = useMemo(() => Object.values(selectedWordsMap), [selectedWordsMap]);
  const totalStudents = useMemo(
    () => classStats.reduce((sum, c) => sum + c.studentCount, 0),
    [classStats]
  );

  // Clean class target options
  const classOptions = useMemo(() => {
    const class5A = classStats.find((c) => c.classCode === "5A");
    const class5B = classStats.find((c) => c.classCode === "5B");
    if (class5A && class5B) {
      return [
        { id: "5A", label: "5-A", sub: `${class5A.studentCount} öğrenci`, classIds: [class5A.id] },
        { id: "5B", label: "5-B", sub: `${class5B.studentCount} öğrenci`, classIds: [class5B.id] },
        { id: "all", label: "Her İki Sınıf", sub: `${totalStudents} öğrenci`, classIds: [] },
      ];
    }
    return [
      ...classStats.map((c) => ({
        id: c.id,
        label: c.classCode || c.name,
        sub: `${c.studentCount} öğrenci`,
        classIds: [c.id],
      })),
      { id: "all", label: "Her İki Sınıf", sub: `${totalStudents} öğrenci`, classIds: [] },
    ];
  }, [classStats, totalStudents]);

  const activeClassOpt =
    classOptions.find((o) => o.id === selectedClassTarget) ?? classOptions[classOptions.length - 1];

  const loadSources = async () => {
    if (sourcesLoaded || sourcesLoading) return;
    setSourcesLoading(true);
    setSourcesError(null);
    try {
      const res = await fetch("/api/teacher/studio/sources");
      const data = (await res.json()) as {
        units?: SourceUnit[];
        poolWords?: SourceWord[];
        notebookWords?: SourceWord[];
        notebookError?: string | null;
        error?: string;
      };
      if (!res.ok) {
        setSourcesError(data.error ?? "Kelime kaynakları yüklenemedi.");
        return;
      }
      setUnits(data.units ?? []);
      setPoolWords(data.poolWords ?? []);
      setNotebookWords(data.notebookWords ?? []);
      setNotebookError(data.notebookError ?? null);
      setSourcesLoaded(true);
    } catch {
      setSourcesError("Sunucuya bağlanılamadı. Tekrar deneyin.");
    } finally {
      setSourcesLoading(false);
    }
  };

  const openSourceDrawer = (kind: "pool" | "notebook") => {
    if (sourceDrawer === kind) {
      setSourceDrawer(null);
      return;
    }
    setSourceDrawer(kind);
    setSourceSearch("");
    void loadSources();
  };

  const toggleWordSelection = (word: SourceWord) => {
    const key = word.en.toLowerCase();
    setSelectedWordsMap((prev) => {
      const copy = { ...prev };
      if (copy[key]) {
        delete copy[key];
      } else {
        copy[key] = word;
      }
      return copy;
    });
  };

  const visibleSourceWords = useMemo(() => {
    const list = sourceDrawer === "notebook" ? notebookWords : poolWords;
    const q = sourceSearch.trim().toLowerCase();
    return list.filter((w) => {
      if (
        sourceDrawer === "pool" &&
        selectedUnitId !== "all" &&
        w.unitId !== selectedUnitId
      ) {
        return false;
      }
      if (!q) return true;
      return (
        w.en.toLowerCase().includes(q) ||
        w.tr.toLowerCase().includes(q) ||
        w.category.toLowerCase().includes(q)
      );
    });
  }, [sourceDrawer, poolWords, notebookWords, sourceSearch, selectedUnitId]);

  const extractOneFile = async (item: AttachedFileItem) => {
    try {
      const fd = new FormData();
      fd.append("file", item.file);
      const res = await fetch("/api/teacher/files/extract-text", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as {
        text?: string;
        truncated?: boolean;
        format?: string;
        error?: string;
      };
      if (!res.ok || !data.text) {
        setAttachedFiles((prev) =>
          prev.map((f) =>
            f.id === item.id
              ? {
                  ...f,
                  status: "error",
                  error: data.error ?? "Dosya içeriği okunamadı.",
                }
              : f
          )
        );
        return;
      }
      setAttachedFiles((prev) =>
        prev.map((f) =>
          f.id === item.id
            ? {
                ...f,
                status: "ready",
                extractedText: data.text ?? "",
                truncated: Boolean(data.truncated),
                format: data.format,
                error: undefined,
              }
            : f
        )
      );
    } catch {
      setAttachedFiles((prev) =>
        prev.map((f) =>
          f.id === item.id
            ? {
                ...f,
                status: "error",
                error: "Dosya okunurken bağlantı hatası oluştu.",
              }
            : f
        )
      );
    }
  };

  const appendFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming);
    if (arr.length === 0) return;

    const errs: string[] = [];
    const newItems: AttachedFileItem[] = [];

    for (const file of arr) {
      if (file.size === 0) {
        errs.push(`"${file.name}" boş olduğu için eklenmedi.`);
        continue;
      }
      if (file.size > MAX_FILE_BYTES) {
        errs.push(`"${file.name}" 10 MB sınırını aşıyor.`);
        continue;
      }
      if (!isSupportedFile(file)) {
        errs.push(
          `"${file.name}" desteklenmiyor. PDF, Word (.docx/.doc), görsel veya TXT yükleyin.`
        );
        continue;
      }
      if (attachedFiles.length + newItems.length >= MAX_FILES) {
        errs.push(`En fazla ${MAX_FILES} dosya eklenebilir.`);
        break;
      }
      const dup = attachedFiles.some(
        (x) => x.file.name === file.name && x.file.size === file.size
      );
      if (dup) continue;
      newItems.push({
        id: `f_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        file,
        status: "reading",
        extractedText: "",
      });
    }

    if (errs.length > 0) setErrorMsg(errs.join(" "));
    else setErrorMsg(null);

    if (newItems.length > 0) {
      setAttachedFiles((prev) => [...prev, ...newItems]);
      newItems.forEach((item) => void extractOneFile(item));
    }
  };

  // Track ESC to close drawers nicely
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSourceDrawer(null);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const hasContent =
    topic.trim().length > 0 ||
    prompt.trim().length > 0 ||
    pastedText.trim().length > 0 ||
    selectedWords.length > 0 ||
    attachedFiles.length > 0;

  const isReadingAnyFile = attachedFiles.some((f) => f.status === "reading");

  const handleCreate = async () => {
    if (submitLockRef.current || creating) return;
    if (!hasContent) {
      setErrorMsg(
        "Lütfen bir konu başlığı yazın, dosya yükleyin, metin yapıştırın veya kelime havuzundan seçim yapın."
      );
      return;
    }
    if (isReadingAnyFile) {
      setErrorMsg("Dosyalar okunuyor. Lütfen birkaç saniye bekleyip tekrar deneyin.");
      return;
    }

    submitLockRef.current = true;
    setCreating(true);
    setProgressStage(0);
    setErrorMsg(null);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 58_000);

    try {
      const fd = new FormData();
      if (topic.trim()) fd.append("topic", topic.trim());
      if (prompt.trim()) fd.append("prompt", prompt.trim());

      // Combine pasted text + already-extracted readable file text so AI gets complete text
      const extractedSections = attachedFiles
        .filter((f) => f.status === "ready" && f.extractedText.trim())
        .map((f) => `[Dosya: ${f.file.name}]\n${f.extractedText.trim()}`);
      const combinedText = [pastedText.trim(), ...extractedSections]
        .filter(Boolean)
        .join("\n\n---\n\n");
      if (combinedText) {
        fd.append("pastedText", combinedText.slice(0, 16_000));
      }

      // Send original files that failed pre-extraction (or images/PDFs so server can inspect if needed)
      for (const item of attachedFiles) {
        if (item.status === "error" || !item.extractedText.trim()) {
          fd.append("files", item.file);
        }
      }

      if (selectedWords.length > 0) {
        fd.append(
          "selectedWords",
          JSON.stringify(
            selectedWords.map((w) => ({
              en: w.en,
              tr: w.tr,
              category: w.category,
              exampleSentence: w.exampleSentence ?? undefined,
              imageUrl: w.imageUrl ?? undefined,
            }))
          )
        );
      }

      fd.append("selectedTemplate", selectedGameSlug);
      const classCodeForApi =
        activeClassOpt?.id === "5A" || activeClassOpt?.id === "5B"
          ? activeClassOpt.id
          : "all";
      fd.append("classCode", classCodeForApi);
      fd.append("questionCount", String(questionCount));
      fd.append("difficulty", difficulty);
      fd.append("timeLimitSec", timeLimitSec === null ? "" : String(timeLimitSec));
      fd.append("useImages", useImages ? "true" : "false");

      setProgressStage(1);
      const genRes = await fetch("/api/teacher/studio/generate", {
        method: "POST",
        body: fd,
        signal: controller.signal,
      });

      const genData = (await genRes.json().catch(() => ({}))) as {
        error?: string;
        title?: string;
        topic?: string;
        gameSlug?: string;
        templateSlug?: string;
        mode?: ArcadePackMode;
        difficulty?: Difficulty;
        targetClass?: "all" | "5A" | "5B";
        reason?: string;
        extractedSummary?: string;
        options?: { timeLimitSec: number | null; useImages: boolean; questionCount: number };
        words?: Word[];
        grammarQuestions?: GrammarBlankQuestion[];
        trueFalseItems?: TrueFalseItem[];
        orderingItems?: OrderingItem[];
        groupingItems?: GroupingItem[];
        crosswordItems?: CrosswordItem[];
      };

      if (!genRes.ok) {
        setErrorMsg(
          genData.error ?? "Etkinlik oluşturulamadı. Lütfen tekrar deneyin."
        );
        return;
      }

      setProgressStage(2);
      const resolvedMode: ArcadePackMode = genData.mode ?? "vocab";
      const resolvedSlug = genData.gameSlug ?? genData.templateSlug ?? "quiz_marathon";

      // Resolve target class UUIDs strictly from teacher's selection
      let targetClassIds: string[] = activeClassOpt?.classIds ?? [];
      if (targetClassIds.length === 0 && activeClassOpt?.id === "all") {
        if (genData.targetClass === "5A") {
          const c = classStats.find((x) => x.classCode === "5A");
          if (c) targetClassIds = [c.id];
        } else if (genData.targetClass === "5B") {
          const c = classStats.find((x) => x.classCode === "5B");
          if (c) targetClassIds = [c.id];
        }
      }

      setProgressStage(3);
      // Save immediately as DRAFT (isPublished: false)
      const saveRes = await fetch("/api/teacher/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: genData.title || topic.trim() || "Yeni Etkinlik",
          topic: genData.topic || topic.trim() || undefined,
          mode: resolvedMode,
          gameSlug: resolvedSlug,
          difficulty: genData.difficulty ?? difficulty,
          targetClassIds,
          isPublished: false,
          options: {
            timeLimitSec: genData.options?.timeLimitSec ?? timeLimitSec,
            useImages: genData.options?.useImages ?? useImages,
            questionCount: genData.options?.questionCount ?? questionCount,
          },
          words: genData.words ?? [],
          grammarQuestions: genData.grammarQuestions ?? [],
          trueFalseItems: genData.trueFalseItems ?? [],
          orderingItems: genData.orderingItems ?? [],
          groupingItems: genData.groupingItems ?? [],
          crosswordItems: genData.crosswordItems ?? [],
        }),
      });

      const saveData = (await saveRes.json().catch(() => ({}))) as {
        ok?: boolean;
        pack?: ArcadeGamePack;
        error?: string;
      };

      if (!saveRes.ok || !saveData.pack) {
        setErrorMsg(
          saveData.error ??
            "Etkinlik hazırlandı fakat taslak olarak kaydedilemedi. Lütfen tekrar deneyin."
        );
        return;
      }

      // Reset form inputs cleanly on confirmed success
      setTopic("");
      setPrompt("");
      setPastedText("");
      setAttachedFiles([]);
      setSelectedWordsMap({});
      setSourceDrawer(null);
      setShowPasteDrawer(false);

      onCreated(saveData.pack, {
        reason: genData.reason ?? "",
        extractedSummary: genData.extractedSummary,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setErrorMsg(
          "İşlem zaman aşımına uğradı. Daha kısa bir metin veya daha küçük bir dosyayla tekrar deneyin."
        );
      } else {
        setErrorMsg("Sunucuya ulaşılamadı. Bağlantınızı kontrol edip tekrar deneyin.");
      }
    } finally {
      clearTimeout(timeoutId);
      submitLockRef.current = false;
      setCreating(false);
    }
  };

  const settingsSummary = `${questionCount} soru · ${
    difficulty === "easy" ? "Kolay" : difficulty === "medium" ? "Orta" : "Zor"
  } · ${timeLimitSec ? `${timeLimitSec} sn` : "Süresiz"} · ${
    useImages ? "Görseller açık" : "Görseller kapalı"
  }`;

  return (
    <section className="tac-wrap" aria-label="Yeni Etkinlik Oluştur">
      {/* ADIM 1: İÇERİK BELİRLEME */}
      <div className="tac-step">
        <div className="tac-step-head">
          <h2 className="tac-step-title">
            <span className="tac-step-num">1</span>
            İçeriği Belirle
          </h2>
          <span className="tac-step-hint">Konu, dosya veya kelime havuzundan seçin</span>
        </div>

        <div className="tac-field-grid">
          <label htmlFor="tac-topic" className="tac-sr-only">
            Konu başlığı
          </label>
          <input
            id="tac-topic"
            type="text"
            className="tac-input"
            placeholder="Konu başlığı (ör. Health & Illnesses, Daily Routines)"
            value={topic}
            disabled={creating}
            onChange={(e) => {
              setTopic(e.target.value);
              if (errorMsg) setErrorMsg(null);
            }}
          />

          <div
            className={`tac-dropzone ${isDragging ? "is-dragging" : ""}`}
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
              if (e.dataTransfer.files?.length) appendFiles(e.dataTransfer.files);
            }}
          >
            <label htmlFor="tac-prompt" className="tac-sr-only">
              Serbest metin veya istek
            </label>
            <textarea
              id="tac-prompt"
              className="tac-textarea"
              placeholder="Ne tür bir etkinlik istiyorsunuz? (İsteğe bağlı — ör. 5. sınıf düzeyinde kolay sorular, günlük hayat örnekleri...)"
              value={prompt}
              disabled={creating}
              onChange={(e) => {
                setPrompt(e.target.value);
                if (errorMsg) setErrorMsg(null);
              }}
            />

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPTED_FILES}
              className="tac-sr-only"
              onChange={(e) => {
                if (e.target.files) appendFiles(e.target.files);
                e.target.value = "";
              }}
            />

            <div className="tac-source-actions">
              <button
                type="button"
                className="tac-source-btn"
                disabled={creating}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={16} />
                PDF / Word / Görsel Yükle
              </button>
              <button
                type="button"
                className={`tac-source-btn ${sourceDrawer === "pool" ? "is-active" : ""}`}
                disabled={creating}
                onClick={() => openSourceDrawer("pool")}
              >
                <BookOpen size={16} />
                Ortak Kelime Havuzu
              </button>
              <button
                type="button"
                className={`tac-source-btn ${sourceDrawer === "notebook" ? "is-active" : ""}`}
                disabled={creating}
                onClick={() => openSourceDrawer("notebook")}
              >
                <NotebookPen size={16} />
                Kelime Defteri
              </button>
              <button
                type="button"
                className={`tac-source-btn ${showPasteDrawer ? "is-active" : ""}`}
                disabled={creating}
                onClick={() => setShowPasteDrawer((v) => !v)}
              >
                <ClipboardList size={16} />
                Metin Yapıştır
              </button>
            </div>

            {showPasteDrawer && (
              <div className="tac-picker-drawer">
                <div className="tac-picker-head">
                  <span className="tac-picker-title">Ders Notu / Kelime Listesi</span>
                  <button
                    type="button"
                    className="tac-remove-btn"
                    onClick={() => setShowPasteDrawer(false)}
                    aria-label="Kapat"
                  >
                    <X size={14} />
                  </button>
                </div>
                <textarea
                  className="tac-textarea"
                  placeholder="İngilizce - Türkçe kelime listesi veya paragraf yapıştırın..."
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                />
              </div>
            )}

            {sourceDrawer && (
              <div className="tac-picker-drawer">
                <div className="tac-picker-head">
                  <span className="tac-picker-title">
                    {sourceDrawer === "pool"
                      ? "Ortak Kelime Havuzu"
                      : "Kişisel Kelime Defterleri"}
                  </span>
                  <button
                    type="button"
                    className="tac-remove-btn"
                    onClick={() => setSourceDrawer(null)}
                    aria-label="Kapat"
                  >
                    <X size={14} />
                  </button>
                </div>

                {sourcesLoading ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 600 }}>
                    <Loader2 size={16} className="tac-spin" /> Kelimeler yükleniyor...
                  </div>
                ) : sourcesError ? (
                  <div className="tac-error">{sourcesError}</div>
                ) : (
                  <>
                    {sourceDrawer === "notebook" && notebookError && (
                      <div className="tac-file-status is-err">{notebookError}</div>
                    )}
                    <div className="tac-picker-filters">
                      <input
                        type="text"
                        className="tac-input"
                        placeholder="Kelime ara (İngilizce veya Türkçe)"
                        value={sourceSearch}
                        onChange={(e) => setSourceSearch(e.target.value)}
                      />
                      {sourceDrawer === "pool" && units.length > 0 && (
                        <select
                          className="tac-select"
                          value={selectedUnitId}
                          onChange={(e) => setSelectedUnitId(e.target.value)}
                        >
                          <option value="all">Tüm Üniteler</option>
                          {units.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.title}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>

                    {visibleSourceWords.length === 0 ? (
                      <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: "#6b6355" }}>
                        {sourceDrawer === "notebook"
                          ? "Kişisel kelime defterinde henüz kayıt bulunmuyor."
                          : "Eşleşen kelime bulunamadı."}
                      </p>
                    ) : (
                      <div className="tac-word-grid">
                        {visibleSourceWords.slice(0, 80).map((w) => {
                          const picked = Boolean(selectedWordsMap[w.en.toLowerCase()]);
                          return (
                            <button
                              key={`${sourceDrawer}-${w.id}`}
                              type="button"
                              className={`tac-word-opt ${picked ? "is-selected" : ""}`}
                              onClick={() => toggleWordSelection(w)}
                            >
                              <span className="tac-word-en">
                                {picked ? "✓ " : ""}
                                {w.en}
                              </span>
                              <span className="tac-word-tr">
                                {w.tr}
                                {w.studentCount && w.studentCount > 1
                                  ? ` · ${w.studentCount} öğr.`
                                  : ""}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {selectedWords.length > 0 && (
              <div className="tac-selected-summary">
                <span>
                  {selectedWords.length} kelime seçildi:{" "}
                  {selectedWords
                    .slice(0, 4)
                    .map((w) => w.en)
                    .join(", ")}
                  {selectedWords.length > 4 ? ` ve ${selectedWords.length - 4} diğer` : ""}
                </span>
                <button
                  type="button"
                  className="tac-sample-link"
                  onClick={() => setSelectedWordsMap({})}
                >
                  Seçimi temizle
                </button>
              </div>
            )}

            {attachedFiles.length > 0 && (
              <div className="tac-attachments">
                {attachedFiles.map((item) => (
                  <div key={item.id} className="tac-file-card">
                    <div className="tac-file-top">
                      <span className="tac-file-name">
                        <FileText size={16} color="#f26e35" />
                        {item.file.name}
                      </span>
                      <button
                        type="button"
                        className="tac-remove-btn"
                        aria-label={`${item.file.name} kaldır`}
                        onClick={() =>
                          setAttachedFiles((prev) => prev.filter((f) => f.id !== item.id))
                        }
                      >
                        <X size={14} />
                      </button>
                    </div>
                    {item.status === "reading" && (
                      <span className="tac-file-status">
                        <Loader2
                          size={13}
                          className="tac-spin"
                          style={{ display: "inline", verticalAlign: "-2px", marginRight: 5 }}
                        />
                        Dosya içeriği okunuyor...
                      </span>
                    )}
                    {item.status === "ready" && (
                      <>
                        <span className="tac-file-status is-ok">
                          İçerik okundu ({item.extractedText.length} karakter
                          {item.truncated ? ", kısaltıldı" : ""})
                        </span>
                        <div className="tac-extract-preview">
                          {item.extractedText.slice(0, 320)}
                          {item.extractedText.length > 320 ? "..." : ""}
                        </div>
                      </>
                    )}
                    {item.status === "error" && (
                      <span className="tac-file-status is-err">
                        Ön okuma başarısız: {item.error} (Oluşturma sırasında doğrudan
                        dosya yapay zekâya gönderilecek.)
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div className="tac-samples">
              <span style={{ fontSize: 12.5, fontWeight: 700, color: "#6b6355" }}>
                Hızlı örnek:
              </span>
              {[
                { label: "Health & Illnesses", text: "5. sınıf Health ünitesi hastalık ve belirti kelimeleri" },
                { label: "Daily Routines", text: "Günlük rutinler ve saat ifadeleri" },
                { label: "My Town", text: "Yer isimleri ve yön tarifleri" },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  className="tac-sample-link"
                  onClick={() => {
                    setTopic(s.label);
                    setPrompt(s.text);
                    setErrorMsg(null);
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ADIM 2: SINIF SEÇİMİ */}
      <div className="tac-step">
        <div className="tac-step-head">
          <h2 className="tac-step-title">
            <span className="tac-step-num">2</span>
            Sınıf Seçimi
          </h2>
          <span className="tac-step-hint">Yayınladığınızda yalnızca seçili sınıf görür</span>
        </div>

        <div className="tac-class-grid" role="group" aria-label="Sınıf seçimi">
          {classOptions.map((opt) => {
            const active = activeClassOpt?.id === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={creating}
                className={`tac-class-btn ${active ? "is-active" : ""}`}
                onClick={() => setSelectedClassTarget(opt.id)}
              >
                <span>{opt.label}</span>
                <span className="tac-class-count">{opt.sub}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ADIM 3: OYUN TÜRÜ SEÇİMİ */}
      <div className="tac-step">
        <div className="tac-step-head">
          <h2 className="tac-step-title">
            <span className="tac-step-num">3</span>
            Oyun Türünü Seç
          </h2>
          <span className="tac-step-hint">Emin değilseniz Yapay Zekâ Seçsin</span>
        </div>

        <div className="tac-games-grid">
          {PADLET_ARCADE_GAME_TYPES.map((game) => {
            const isSelected = selectedGameSlug === game.slug;
            const isAuto = game.slug === "auto";
            return (
              <button
                key={game.slug}
                type="button"
                disabled={creating}
                aria-pressed={isSelected}
                className={`tac-game-card ${isSelected ? "is-selected" : ""} ${
                  isAuto ? "is-auto" : ""
                }`}
                onClick={() => setSelectedGameSlug(game.slug)}
              >
                {isSelected && (
                  <span className="tac-game-check" aria-hidden="true">
                    <Check size={13} strokeWidth={3} />
                  </span>
                )}
                <span
                  className="tac-game-icon"
                  style={{ background: game.surfaceBg }}
                >
                  <GameTypeIcon iconKey={game.iconKey} color={game.accentColor} />
                </span>
                <h3 className="tac-game-title">{game.label}</h3>
                <p className="tac-game-desc">{game.description}</p>
              </button>
            );
          })}
        </div>
      </div>

      {/* ADIM 4: İSTEĞE BAĞLI AYARLAR */}
      <div className="tac-step">
        <button
          type="button"
          className="tac-settings-toggle"
          aria-expanded={settingsOpen}
          onClick={() => setSettingsOpen((v) => !v)}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <SlidersHorizontal size={16} color="#f26e35" />
            4. Oluşturma Ayarları (İsteğe Bağlı)
          </span>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <span className="tac-settings-meta">{settingsSummary}</span>
            {settingsOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </span>
        </button>

        {settingsOpen && (
          <div className="tac-settings-panel">
            <div className="tac-setting-item">
              <label htmlFor="tac-qcount" className="tac-setting-label">
                Soru / Kelime Sayısı
              </label>
              <select
                id="tac-qcount"
                className="tac-select"
                value={questionCount}
                onChange={(e) => setQuestionCount(Number(e.target.value))}
              >
                {[6, 8, 10, 12, 15, 20].map((n) => (
                  <option key={n} value={n}>
                    {n} adet
                  </option>
                ))}
              </select>
            </div>

            <div className="tac-setting-item">
              <label htmlFor="tac-diff" className="tac-setting-label">
                Zorluk Seviyesi
              </label>
              <select
                id="tac-diff"
                className="tac-select"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as Difficulty)}
              >
                <option value="easy">Kolay (5. Sınıf Başlangıç)</option>
                <option value="medium">Orta</option>
                <option value="hard">Zor</option>
              </select>
            </div>

            <div className="tac-setting-item">
              <label htmlFor="tac-time" className="tac-setting-label">
                Oyun Süresi
              </label>
              <select
                id="tac-time"
                className="tac-select"
                value={timeLimitSec ?? 0}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  setTimeLimitSec(v > 0 ? v : null);
                }}
              >
                <option value={0}>Süresiz</option>
                <option value={60}>60 saniye</option>
                <option value={90}>90 saniye</option>
                <option value={120}>2 dakika</option>
                <option value={180}>3 dakika</option>
              </select>
            </div>

            <div className="tac-setting-item">
              <span className="tac-setting-label">Görsel Kullanımı</span>
              <button
                type="button"
                className={`tac-toggle-btn ${useImages ? "is-on" : ""}`}
                onClick={() => setUseImages((v) => !v)}
              >
                <ImageIcon size={16} />
                {useImages ? "Açık" : "Kapalı"}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ADIM 5: OLUŞTUR */}
      <div className="tac-submit-row">
        {errorMsg && (
          <div className="tac-error" role="alert">
            {errorMsg}
          </div>
        )}

        {creating && (
          <div className="tac-progress-box" aria-live="polite">
            {PROGRESS_LABELS.map((label, idx) => {
              const isDone = idx < progressStage;
              const isActive = idx === progressStage;
              return (
                <div
                  key={label}
                  className={`tac-progress-step ${isDone ? "is-done" : ""} ${
                    isActive ? "is-active" : ""
                  }`}
                >
                  {isDone ? (
                    <CheckCircle2 size={16} color="#15803d" />
                  ) : isActive ? (
                    <Loader2 size={16} className="tac-spin" color="#f26e35" />
                  ) : (
                    <span
                      style={{
                        width: 14,
                        height: 14,
                        borderRadius: "50%",
                        border: "2px solid #cfc5b4",
                        display: "inline-block",
                      }}
                    />
                  )}
                  <span>{label}</span>
                </div>
              );
            })}
          </div>
        )}

        <button
          type="button"
          className="tac-create-btn"
          disabled={creating || isReadingAnyFile}
          onClick={() => void handleCreate()}
        >
          {creating ? (
            <>
              <Loader2 size={20} className="tac-spin" />
              Oyun Hazırlanıyor...
            </>
          ) : (
            <>
              <Sparkles size={20} />
              Oyunu Oluştur ve Önizle
            </>
          )}
        </button>

        <p className="tac-draft-note">
          Oluşturulan oyun önce taslak olarak kaydedilir; siz onaylamadan öğrenciler göremez.
        </p>
      </div>
    </section>
  );
}
