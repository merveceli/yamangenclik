"use client";

import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import { UNIT_LESSONS } from "@/data/unitLessons";
import {
  getGrammarQuestionsByUnit,
  type GrammarBlankQuestion,
} from "@/data/grammarQuestions";
import type { Difficulty, Word } from "@/games/types";
import {
  DEFAULT_GAME_OPTIONS,
  STUDIO_TEMPLATES,
  buildWhatsAppShareUrl,
  getStudioTemplateMeta,
  getSwitchableTemplatesForPack,
  type ArcadeGameOptions,
  type ArcadeGamePack,
  type ArcadeGameTargetSlug,
  type StudioTemplateSlug,
} from "@/lib/games/arcade-pack-shared";
import { getArcadeGameShareMeta } from "@/lib/games/share-meta";
import type { TeacherGameResultRow } from "@/app/api/teacher/games/results/route";
import TeacherArcadeBuilder, {
  type BuilderClassItem,
  type BuilderDbUnit,
  type BuilderDbWord,
} from "@/components/TeacherArcadeBuilder";
import "./TeacherGameStudio.css";

type StudioMainTab = "wizard" | "library" | "units";
type WizardStep = 1 | 2 | 3 | 4;

interface EditableWordRow {
  localId: string;
  en: string;
  tr: string;
  emoji: string;
  category: string;
}

interface EditableGrammarRow {
  localId: string;
  sentence: string;
  answer: string;
  distractors: string;
  explanation: string;
  grammarTopic: string;
}

const EMOJI_PRESETS = [
  "📚", "✏️", "🎒", "🏫", "🧑‍🏫", "🌍",
  "⚽", "🎨", "🎵", "🧪", "💻", "🚌",
  "🍎", "🍕", "🥗", "☕", "🐱", "🐶",
  "🏠", "🌳", "🏥", "🏦", "🛒", "⏰",
];

function speakEnglishWord(text: string) {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const cleaned = text.trim();
  if (!cleaned) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = "en-US";
    utterance.rate = 0.92;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech errors silently
  }
}

function formatDueDate(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return null;
  return d.toLocaleDateString("tr-TR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatDuration(sec: number): string {
  if (!Number.isFinite(sec) || sec <= 0) return "—";
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return mins > 0 ? `${mins} dk ${rem} sn` : `${rem} sn`;
}

function classCodeOf(cls: BuilderClassItem): string {
  const upper = cls.name.toUpperCase().replace(/[^0-9A-Z]/g, "");
  if (upper.includes("5A")) return "5A";
  if (upper.includes("5B")) return "5B";
  return cls.name;
}

function copyTextFallback(text: string): boolean {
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

export default function TeacherGameStudio({
  initialClasses,
  initialUnits,
  initialDbWords,
  initialPacks,
  initialSubmissionCounts = {},
  initialTopic = "",
  initialClassMode = "all",
}: {
  initialClasses: BuilderClassItem[];
  initialUnits: BuilderDbUnit[];
  initialDbWords: BuilderDbWord[];
  initialPacks: ArcadeGamePack[];
  initialSubmissionCounts?: Record<string, number>;
  initialTopic?: string;
  initialClassMode?: "all" | "5A" | "5B";
}) {
  const seqRef = useRef(1);
  const nextLocalId = (prefix: string) => {
    seqRef.current += 1;
    return `${prefix}_${seqRef.current}`;
  };

  // Top-level tabs
  const [mainTab, setMainTab] = useState<StudioMainTab>("wizard");
  const [wizardStep, setWizardStep] = useState<WizardStep>(1);

  // Step 1: template selection
  const [templateSlug, setTemplateSlug] =
    useState<StudioTemplateSlug>("kostebek-yakala");

  // Step 2: content state
  const [importUnitSlug, setImportUnitSlug] = useState<string>(
    UNIT_LESSONS[0].slug
  );
  const [targetRows, setTargetRows] = useState<EditableWordRow[]>([]);
  const [distractorRows, setDistractorRows] = useState<EditableWordRow[]>([]);
  const [grammarRows, setGrammarRows] = useState<EditableGrammarRow[]>([]);
  const [showBulkPaste, setShowBulkPaste] = useState(false);
  const [bulkPasteText, setBulkPasteText] = useState("");
  const [wordImporting, setWordImporting] = useState(false);
  const [openEmojiFor, setOpenEmojiFor] = useState<string | null>(null);

  // Step 3: options state
  const [options, setOptions] = useState<ArcadeGameOptions>({
    ...DEFAULT_GAME_OPTIONS,
  });

  // Step 4: assignment & publish state
  const [title, setTitle] = useState(initialTopic);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [targetClassMode, setTargetClassMode] = useState<"all" | "5A" | "5B">(
    initialClassMode
  );
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [wizardError, setWizardError] = useState<string | null>(null);
  const [wizardSuccess, setWizardSuccess] = useState<string | null>(null);

  // Share banner / modal state
  const [sharePack, setSharePack] = useState<ArcadeGamePack | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Library state
  const [packs, setPacks] = useState<ArcadeGamePack[]>(initialPacks);
  const [submissionCounts, setSubmissionCounts] = useState<
    Record<string, number>
  >(initialSubmissionCounts);
  const [busyPackId, setBusyPackId] = useState<string | null>(null);
  const [libraryMessage, setLibraryMessage] = useState<string | null>(null);
  const [libraryError, setLibraryError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Results modal state
  const [resultsPack, setResultsPack] = useState<ArcadeGamePack | null>(null);
  const [resultsLoading, setResultsLoading] = useState(false);
  const [resultsError, setResultsError] = useState<string | null>(null);
  const [resultsRows, setResultsRows] = useState<TeacherGameResultRow[]>([]);
  const [resultsClassFilter, setResultsClassFilter] = useState<
    "all" | "5A" | "5B"
  >("all");

  const activeTemplate = useMemo(
    () =>
      STUDIO_TEMPLATES.find((t) => t.slug === templateSlug) ??
      STUDIO_TEMPLATES[0],
    [templateSlug]
  );

  const selectedClassIdsForMode = (mode: "all" | "5A" | "5B"): string[] => {
    if (mode === "all") return [];
    return initialClasses
      .filter((c) => classCodeOf(c) === mode)
      .map((c) => c.id);
  };

  const getShareUrl = (packId: string) => {
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    return `${origin}/oyun/${encodeURIComponent(packId)}`;
  };

  const handleCopyLink = async (packId: string) => {
    const url = getShareUrl(packId);
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        ok = true;
      } else {
        ok = copyTextFallback(url);
      }
    } catch {
      ok = copyTextFallback(url);
    }
    if (ok) {
      setCopiedId(packId);
      setTimeout(() => {
        setCopiedId((prev) => (prev === packId ? null : prev));
      }, 2200);
    }
  };

  // Import words from active unit (1-5. Ünite)
  const handleImportUnitWords = () => {
    const lesson =
      UNIT_LESSONS.find((u) => u.slug === importUnitSlug) ?? UNIT_LESSONS[0];
    const imported: EditableWordRow[] = lesson.vocabulary
      .slice(0, 12)
      .map((item) => ({
        localId: nextLocalId("tw"),
        en: item.en,
        tr: item.tr,
        emoji: "",
        category: lesson.titleTr,
      }));
    setTargetRows((prev) => {
      const seen = new Set(prev.map((r) => r.en.trim().toLowerCase()));
      const merged = [...prev];
      for (const row of imported) {
        if (seen.has(row.en.trim().toLowerCase())) continue;
        seen.add(row.en.trim().toLowerCase());
        merged.push(row);
      }
      return merged;
    });
    if (!title.trim()) {
      setTitle(`${lesson.number}. Ünite ${activeTemplate.label}`);
    }
    setWizardError(null);
  };

  // Auto-add distractors from OTHER units
  const handleAutoAddDistractors = () => {
    const targetEns = new Set(
      targetRows.map((r) => r.en.trim().toLowerCase()).filter(Boolean)
    );
    const targetTrs = new Set(
      targetRows.map((r) => r.tr.trim().toLowerCase()).filter(Boolean)
    );
    const otherUnits = UNIT_LESSONS.filter((u) => u.slug !== importUnitSlug);
    const candidates: EditableWordRow[] = [];

    // Prefer DB words from other units first if available
    const activeLesson = UNIT_LESSONS.find((u) => u.slug === importUnitSlug);
    for (const dbw of initialDbWords) {
      const enKey = dbw.en.trim().toLowerCase();
      const trKey = dbw.tr.trim().toLowerCase();
      if (!enKey || !trKey) continue;
      if (targetEns.has(enKey) || targetTrs.has(trKey)) continue;
      if (
        activeLesson &&
        dbw.unitTitle.toLowerCase().includes(activeLesson.titleEn.toLowerCase())
      ) {
        continue;
      }
      candidates.push({
        localId: nextLocalId("dw"),
        en: dbw.en,
        tr: dbw.tr,
        emoji: "",
        category: dbw.unitTitle,
      });
    }

    for (const unit of otherUnits) {
      for (const item of unit.vocabulary) {
        const enKey = item.en.trim().toLowerCase();
        const trKey = item.tr.trim().toLowerCase();
        if (targetEns.has(enKey) || targetTrs.has(trKey)) continue;
        candidates.push({
          localId: nextLocalId("dw"),
          en: item.en,
          tr: item.tr,
          emoji: "",
          category: unit.titleTr,
        });
      }
    }

    setDistractorRows((prev) => {
      const seen = new Set(prev.map((r) => r.en.trim().toLowerCase()));
      const next = [...prev];
      const desired = Math.max(8, targetRows.length);
      for (const c of candidates) {
        const key = c.en.trim().toLowerCase();
        if (seen.has(key)) continue;
        seen.add(key);
        next.push(c);
        if (next.length >= desired) break;
      }
      return next;
    });
    setWizardError(null);
  };

  // Import grammar questions from unit bank
  const handleImportUnitGrammar = () => {
    const lesson =
      UNIT_LESSONS.find((u) => u.slug === importUnitSlug) ?? UNIT_LESSONS[0];
    const bank = getGrammarQuestionsByUnit(lesson.slug).slice(0, 8);
    const rows: EditableGrammarRow[] = bank.map((q) => ({
      localId: nextLocalId("gq"),
      sentence: q.sentence,
      answer: q.answer,
      distractors: q.options
        .filter((o) => o.toLowerCase() !== q.answer.toLowerCase())
        .join(", "),
      explanation: q.explanation,
      grammarTopic: q.grammarTopic,
    }));
    setGrammarRows((prev) => {
      const seen = new Set(prev.map((r) => r.sentence.trim().toLowerCase()));
      const next = [...prev];
      for (const r of rows) {
        if (seen.has(r.sentence.trim().toLowerCase())) continue;
        seen.add(r.sentence.trim().toLowerCase());
        next.push(r);
      }
      return next;
    });
    if (!title.trim()) {
      setTitle(`${lesson.number}. Ünite Grammar Boşluk Doldurma`);
    }
    setWizardError(null);
  };

  const handleImportWordFile = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || wordImporting) return;

    setWordImporting(true);
    setWizardError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);

      if (activeTemplate.editorKind === "grammar_fill") {
        const res = await fetch("/api/teacher/files/extract-text", {
          method: "POST",
          body: fd,
        });
        const data = (await res.json().catch(() => ({}))) as {
          text?: string;
          error?: string;
        };
        if (!res.ok) {
          setWizardError(data.error ?? "Word dosyası okunamadı.");
          return;
        }
        const extracted = String(data.text ?? "").trim();
        if (!extracted) {
          setWizardError("Word dosyasında okunabilir metin bulunamadı.");
          return;
        }
        setBulkPasteText((prev) =>
          prev.trim() ? `${prev.trim()}\n${extracted}` : extracted
        );
        setShowBulkPaste(true);
        return;
      }

      const res = await fetch("/api/teacher/words/extract", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json().catch(() => ({}))) as {
        words?: Array<{ english?: string; turkish?: string }>;
        error?: string;
      };
      if (!res.ok) {
        setWizardError(data.error ?? "Word dosyası taranamadı.");
        return;
      }
      const list = Array.isArray(data.words) ? data.words : [];
      if (list.length === 0) {
        setWizardError("Word dosyasında kelime bulunamadı.");
        return;
      }
      const added: EditableWordRow[] = list
        .filter((w) => String(w.english ?? "").trim())
        .map((w) => ({
          localId: nextLocalId("tw"),
          en: String(w.english ?? "").trim(),
          tr: String(w.turkish ?? "").trim(),
          emoji: "",
          category:
            UNIT_LESSONS.find((u) => u.slug === importUnitSlug)?.titleTr ??
            "Word Dosyası",
        }));
      setTargetRows((prev) => {
        const seen = new Set(prev.map((r) => r.en.trim().toLowerCase()));
        const next = [...prev];
        for (const row of added) {
          if (seen.has(row.en.trim().toLowerCase())) continue;
          seen.add(row.en.trim().toLowerCase());
          next.push(row);
        }
        return next;
      });
    } catch {
      setWizardError("Word dosyası işlenirken bağlantı hatası oluştu.");
    } finally {
      setWordImporting(false);
    }
  };

  // Apply bulk paste text (CSV / pipe / dash / line-by-line)
  const handleApplyBulkPaste = () => {
    const lines = bulkPasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    if (activeTemplate.editorKind === "grammar_fill") {
      const added: EditableGrammarRow[] = [];
      for (const line of lines) {
        const parts = line.split("|").map((p) => p.trim());
        if (parts.length < 3) continue;
        const sentence = parts[0].includes("___")
          ? parts[0]
          : parts[0].replace(/_+/, "___");
        added.push({
          localId: nextLocalId("gq"),
          sentence,
          answer: parts[1],
          distractors: parts[2],
          explanation: parts[3] ?? "",
          grammarTopic: "Grammar",
        });
      }
      if (added.length > 0) {
        setGrammarRows((prev) => [...prev, ...added]);
        setBulkPasteText("");
        setShowBulkPaste(false);
      } else {
        setWizardError(
          "Format: Cümle (___) | Doğru Cevap | Çeldirici1, Çeldirici2"
        );
      }
      return;
    }

    const added: EditableWordRow[] = [];
    for (const line of lines) {
      const parts = line.split(/\s*(?:\||;|,|\t|[-–—:=])\s*/);
      if (parts.length < 2) continue;
      const en = parts[0].trim();
      const tr = parts.slice(1).join(" ").trim();
      if (!en || !tr) continue;
      added.push({
        localId: nextLocalId("tw"),
        en,
        tr,
        emoji: "",
        category:
          UNIT_LESSONS.find((u) => u.slug === importUnitSlug)?.titleTr ??
          "Özel Liste",
      });
    }
    if (added.length > 0) {
      setTargetRows((prev) => {
        const seen = new Set(prev.map((r) => r.en.trim().toLowerCase()));
        const next = [...prev];
        for (const row of added) {
          if (seen.has(row.en.trim().toLowerCase())) continue;
          seen.add(row.en.trim().toLowerCase());
          next.push(row);
        }
        return next;
      });
      setBulkPasteText("");
      setShowBulkPaste(false);
      setWizardError(null);
    } else {
      setWizardError("Format: apple | elma (veya virgül / tire ile ayırın).");
    }
  };

  // Validate step 2 before advancing
  const validTargetWords: Word[] = useMemo(
    () =>
      targetRows
        .filter((r) => r.en.trim() && r.tr.trim())
        .map((r) => ({
          id: r.localId,
          en: r.en.trim(),
          tr: r.tr.trim(),
          category: r.category.trim() || "Genel",
          ...(r.emoji.trim() ? { emoji: r.emoji.trim() } : {}),
        })),
    [targetRows]
  );

  const validDistractorWords: Word[] = useMemo(
    () =>
      distractorRows
        .filter((r) => r.en.trim() && r.tr.trim())
        .map((r) => ({
          id: r.localId,
          en: r.en.trim(),
          tr: r.tr.trim(),
          category: r.category.trim() || "Çeldirici",
          ...(r.emoji.trim() ? { emoji: r.emoji.trim() } : {}),
        })),
    [distractorRows]
  );

  const validGrammarQuestions: GrammarBlankQuestion[] = useMemo(
    () =>
      grammarRows
        .filter((r) => r.sentence.trim() && r.answer.trim())
        .map((r) => {
          const distList = r.distractors
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          const answer = r.answer.trim();
          const opts = Array.from(new Set([answer, ...distList])).slice(0, 4);
          if (opts.length < 2) {
            opts.push(answer === "is" ? "are" : "is");
          }
          const sentence = r.sentence.includes("___")
            ? r.sentence.trim()
            : r.sentence.trim().replace(/_+/, "___");
          return {
            id: r.localId,
            unitSlug: importUnitSlug,
            grammarTopic: r.grammarTopic || "Grammar",
            sentence,
            options: opts,
            answer,
            explanation: r.explanation.trim(),
          };
        }),
    [grammarRows, importUnitSlug]
  );

  const goToStep = (next: WizardStep) => {
    setWizardError(null);
    if (next >= 3) {
      if (activeTemplate.editorKind === "grammar_fill") {
        if (validGrammarQuestions.length < 2) {
          setWizardError(
            "Devam etmek için en az 2 boşluk doldurma sorusu ekleyin."
          );
          return;
        }
      } else if (validTargetWords.length < 2) {
        setWizardError("Devam etmek için en az 2 kelime satırı doldurun.");
        return;
      }
    }
    setWizardStep(next);
  };

  // Publish assignment
  const handlePublish = async () => {
    setWizardError(null);
    setWizardSuccess(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setWizardError("Lütfen oyun başlığı girin.");
      return;
    }

    const isGrammar = activeTemplate.editorKind === "grammar_fill";
    if (isGrammar && validGrammarQuestions.length < 2) {
      setWizardError("En az 2 grammar sorusu eklemelisiniz.");
      return;
    }
    if (!isGrammar && validTargetWords.length < 2) {
      setWizardError("En az 2 kelime eklemelisiniz.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/teacher/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: trimmedTitle,
          mode: isGrammar ? "grammar_fill" : "vocab",
          gameSlug: templateSlug,
          unitSlug: importUnitSlug,
          difficulty,
          useAsDefault: false,
          isPublished: true,
          targetClassIds: selectedClassIdsForMode(targetClassMode),
          dueDate: dueDate || null,
          notes: notes.trim(),
          words: isGrammar ? [] : validTargetWords,
          distractors:
            activeTemplate.editorKind === "target_distractor"
              ? validDistractorWords
              : [],
          options,
          grammarQuestions: isGrammar ? validGrammarQuestions : undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        pack?: ArcadeGamePack;
        error?: string;
      };
      if (!res.ok || !data.pack) {
        setWizardError(data.error ?? "Oyun yayınlanamadı.");
        return;
      }
      setPacks((prev) => [data.pack!, ...prev]);
      setSharePack(data.pack);
      setWizardSuccess(`"${data.pack.title}" yayınlandı ve ödev olarak atandı!`);
      setMainTab("library");
      // Reset wizard for next activity
      setTitle("");
      setDueDate("");
      setNotes("");
      setWizardStep(1);
    } catch {
      setWizardError("Sunucuya bağlanılamadı.");
    } finally {
      setSaving(false);
    }
  };

  // Switch Template ("Şablon Değiştir")
  const handleSwitchTemplate = async (
    pack: ArcadeGamePack,
    newSlug: ArcadeGameTargetSlug
  ) => {
    if (pack.payload.gameSlug === newSlug) return;
    setBusyPackId(pack.id);
    setLibraryError(null);
    setLibraryMessage(null);
    try {
      const res = await fetch("/api/teacher/games", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pack.id, gameSlug: newSlug }),
      });
      const data = (await res.json()) as {
        pack?: ArcadeGamePack;
        error?: string;
      };
      if (!res.ok || !data.pack) {
        setLibraryError(data.error ?? "Şablon değiştirilemedi.");
        return;
      }
      setPacks((prev) => prev.map((p) => (p.id === pack.id ? data.pack! : p)));
      const label = getStudioTemplateMeta(newSlug)?.label ?? newSlug;
      setLibraryMessage(
        `"${pack.title}" tek tıkla "${label}" şablonuna çevrildi.`
      );
    } catch {
      setLibraryError("Bağlantı hatası oluştu.");
    } finally {
      setBusyPackId(null);
    }
  };

  const handleTogglePublish = async (pack: ArcadeGamePack) => {
    setBusyPackId(pack.id);
    setLibraryError(null);
    try {
      const res = await fetch("/api/teacher/games", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pack.id, isPublished: !pack.isPublished }),
      });
      const data = (await res.json()) as {
        pack?: ArcadeGamePack;
        error?: string;
      };
      if (!res.ok || !data.pack) {
        setLibraryError(data.error ?? "Durum güncellenemedi.");
        return;
      }
      setPacks((prev) => prev.map((p) => (p.id === pack.id ? data.pack! : p)));
    } catch {
      setLibraryError("Bağlantı hatası oluştu.");
    } finally {
      setBusyPackId(null);
    }
  };

  const handleDeletePack = async (packId: string) => {
    setBusyPackId(packId);
    setLibraryError(null);
    try {
      const res = await fetch(
        `/api/teacher/games?id=${encodeURIComponent(packId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setLibraryError(data.error ?? "Silinemedi.");
        return;
      }
      setPacks((prev) => prev.filter((p) => p.id !== packId));
      setConfirmDeleteId(null);
      if (sharePack?.id === packId) setSharePack(null);
    } catch {
      setLibraryError("Bağlantı hatası oluştu.");
    } finally {
      setBusyPackId(null);
    }
  };

  const openResultsModal = async (pack: ArcadeGamePack) => {
    setResultsPack(pack);
    setResultsClassFilter("all");
    setResultsLoading(true);
    setResultsError(null);
    setResultsRows([]);
    try {
      const res = await fetch(
        `/api/teacher/games/results?activityId=${encodeURIComponent(pack.id)}`
      );
      const data = (await res.json()) as {
        results?: TeacherGameResultRow[];
        error?: string;
      };
      if (!res.ok) {
        setResultsError(data.error ?? "Sonuçlar yüklenemedi.");
        return;
      }
      const list = data.results ?? [];
      setResultsRows(list);
      setSubmissionCounts((prev) => ({ ...prev, [pack.id]: list.length }));
    } catch {
      setResultsError("Sunucuya bağlanılamadı.");
    } finally {
      setResultsLoading(false);
    }
  };

  const filteredResults = useMemo(() => {
    if (resultsClassFilter === "all") return resultsRows;
    return resultsRows.filter((r) => r.className === resultsClassFilter);
  }, [resultsRows, resultsClassFilter]);

  const classLabelForPack = (pack: ArcadeGamePack): string => {
    if (pack.targetClassIds.length === 0) return "Tüm Sınıflar";
    const names = pack.targetClassIds
      .map((id) => {
        const found = initialClasses.find((c) => c.id === id);
        return found ? classCodeOf(found) : null;
      })
      .filter((x): x is string => Boolean(x));
    return names.length > 0 ? Array.from(new Set(names)).join(", ") : "Özel Sınıf";
  };

  const renderWordRow = (
    row: EditableWordRow,
    listKind: "target" | "distractor"
  ) => {
    const updateRow = (patch: Partial<EditableWordRow>) => {
      const setter = listKind === "target" ? setTargetRows : setDistractorRows;
      setter((prev) =>
        prev.map((item) =>
          item.localId === row.localId ? { ...item, ...patch } : item
        )
      );
    };
    const removeRow = () => {
      const setter = listKind === "target" ? setTargetRows : setDistractorRows;
      setter((prev) => prev.filter((item) => item.localId !== row.localId));
    };

    return (
      <div key={row.localId} className="tgs-word-row">
        <button
          type="button"
          className="tgs-emoji-btn"
          title="Görsel / Emoji Seç"
          onClick={() =>
            setOpenEmojiFor((prev) =>
              prev === row.localId ? null : row.localId
            )
          }
        >
          {row.emoji || "➕"}
        </button>

        {openEmojiFor === row.localId && (
          <div className="tgs-emoji-popover" role="listbox" aria-label="Emoji seç">
            {EMOJI_PRESETS.map((em) => (
              <button
                key={em}
                type="button"
                className="tgs-emoji-opt"
                onClick={() => {
                  updateRow({ emoji: em });
                  setOpenEmojiFor(null);
                }}
              >
                {em}
              </button>
            ))}
            <button
              type="button"
              className="tgs-emoji-opt"
              title="Emojiyi kaldır"
              onClick={() => {
                updateRow({ emoji: "" });
                setOpenEmojiFor(null);
              }}
            >
              ✕
            </button>
          </div>
        )}

        <input
          type="text"
          className="tgs-input"
          placeholder="İngilizce (ör. library)"
          value={row.en}
          onChange={(e) => updateRow({ en: e.target.value })}
        />
        <input
          type="text"
          className="tgs-input tgs-input-tr"
          placeholder="Türkçe anlam / ipucu"
          value={row.tr}
          onChange={(e) => updateRow({ tr: e.target.value })}
        />

        <button
          type="button"
          className="tgs-icon-btn"
          title="Okunuşu Dinle"
          onClick={() => speakEnglishWord(row.en)}
        >
          <Volume2 size={16} />
        </button>

        <button
          type="button"
          className="tgs-icon-btn is-del"
          title="Satırı Sil"
          onClick={removeRow}
        >
          <Trash2 size={15} />
        </button>
      </div>
    );
  };

  return (
    <div className="tgs-root">
      <header className="tgs-header">
        <div className="tgs-header-inner">
          <div className="tgs-header-left">
            <Link href="/ogretmen" className="tgs-back-btn">
              <ArrowLeft size={15} />
              Panele Dön
            </Link>
            <div>
              <div className="tgs-eyebrow">Tek İçerik → Çoklu Oyun</div>
              <h1 className="tgs-title">Oyun &amp; Ödev Stüdyosu</h1>
            </div>
          </div>
          <Link href="/oyunlar" className="tgs-back-btn">
            <ExternalLink size={14} />
            Öğrenci Oyun Merkezi
          </Link>
        </div>
      </header>

      <div className="tgs-container">
        {/* Main Navigation Tabs */}
        <nav className="tgs-tabs" aria-label="Stüdyo sekmeleri">
          <button
            type="button"
            className={`tgs-tab-btn ${mainTab === "wizard" ? "is-active" : ""}`}
            onClick={() => setMainTab("wizard")}
          >
            <Sparkles size={16} />
            Oyun Stüdyosu (Yeni Aktivite)
          </button>
          <button
            type="button"
            className={`tgs-tab-btn ${mainTab === "library" ? "is-active" : ""}`}
            onClick={() => setMainTab("library")}
          >
            <Layers size={16} />
            Oyunlar &amp; Sonuçlar
            <span className="tgs-tab-count">{packs.length}</span>
          </button>
          <button
            type="button"
            className={`tgs-tab-btn ${mainTab === "units" ? "is-active" : ""}`}
            onClick={() => setMainTab("units")}
          >
            <RefreshCw size={16} />
            Ünite Kurulumu (5 Ünite)
          </button>
        </nav>

        {/* Share Card Banner */}
        {sharePack && (
          <section className="tgs-share-banner" aria-label="Paylaşım kartı">
            <div className="tgs-share-head">
              <div>
                <div className="tgs-share-kicker">
                  Oyun Hazır · Sınıf Grubunda Paylaş
                </div>
                <h2 className="tgs-share-title">{sharePack.title}</h2>
              </div>
              <button
                type="button"
                className="tgs-icon-btn"
                aria-label="Paylaşım kartını kapat"
                onClick={() => setSharePack(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="tgs-share-url">{getShareUrl(sharePack.id)}</div>

            <div className="tgs-share-actions">
              <button
                type="button"
                className="tgs-btn tgs-btn-primary"
                onClick={() => handleCopyLink(sharePack.id)}
              >
                {copiedId === sharePack.id ? (
                  <>
                    <Check size={15} /> Link Kopyalandı
                  </>
                ) : (
                  <>
                    <Copy size={15} /> Linki Kopyala
                  </>
                )}
              </button>

              <a
                href={buildWhatsAppShareUrl(
                  sharePack.title,
                  getShareUrl(sharePack.id),
                  sharePack.payload.mode === "grammar_fill",
                  {
                    ...getArcadeGameShareMeta(sharePack),
                    dueDateLabel: formatDueDate(sharePack.dueDate),
                  }
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="tgs-btn tgs-btn-wa"
              >
                <Share2 size={15} />
                WhatsApp&apos;tan Duyur
              </a>

              <Link
                href={`/oyun/${encodeURIComponent(sharePack.id)}`}
                target="_blank"
                className="tgs-btn"
              >
                <ExternalLink size={15} />
                Oyunu Önizle
              </Link>
            </div>
          </section>
        )}

        {/* TAB 1: 4-STEP WIZARD */}
        {mainTab === "wizard" && (
          <>
            <div className="tgs-stepper" role="tablist" aria-label="Oluşturma adımları">
              {(
                [
                  { step: 1, kicker: "Adım 1", label: "Şablon Seç" },
                  { step: 2, kicker: "Adım 2", label: "İçerik Girişi" },
                  { step: 3, kicker: "Adım 3", label: "Oyun Ayarları" },
                  { step: 4, kicker: "Adım 4", label: "Yayınla & Ödev Ata" },
                ] as const
              ).map((item) => {
                const isActive = wizardStep === item.step;
                const isDone = wizardStep > item.step;
                return (
                  <button
                    key={item.step}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`tgs-step ${isActive ? "is-active" : ""} ${
                      isDone ? "is-done" : ""
                    }`}
                    onClick={() => goToStep(item.step)}
                  >
                    <span className="tgs-step-num">
                      {isDone ? <Check size={14} /> : item.step}
                    </span>
                    <span>
                      <div className="tgs-step-kicker">{item.kicker}</div>
                      <div className="tgs-step-label">{item.label}</div>
                    </span>
                  </button>
                );
              })}
            </div>

            <section className="tgs-panel">
              {wizardError && (
                <div className="tgs-alert is-error">{wizardError}</div>
              )}
              {wizardSuccess && (
                <div className="tgs-alert is-success">{wizardSuccess}</div>
              )}

              {/* STEP 1 — TEMPLATE SELECTION */}
              {wizardStep === 1 && (
                <>
                  <div className="tgs-panel-head">
                    <div>
                      <h2 className="tgs-panel-title">
                        Adım 1 — Oyun Şablonunu Seç
                      </h2>
                      <p className="tgs-panel-sub">
                        Bir içerik seti oluşturun; daha sonra tek tıkla diğer
                        şablonlara da dönüştürebilirsiniz.
                      </p>
                    </div>
                  </div>

                  <div className="tgs-template-grid">
                    {STUDIO_TEMPLATES.map((tpl) => {
                      const selected = templateSlug === tpl.slug;
                      return (
                        <button
                          key={tpl.slug}
                          type="button"
                          className={`tgs-tpl-card ${selected ? "is-selected" : ""}`}
                          onClick={() => {
                            setTemplateSlug(tpl.slug);
                            setWizardError(null);
                          }}
                        >
                          <div className="tgs-tpl-top">
                            <span className="tgs-tpl-icon" aria-hidden="true">
                              {tpl.emoji}
                            </span>
                            {selected && (
                              <span className="tgs-tpl-selected-mark">
                                <CheckCircle2 size={13} /> Seçili
                              </span>
                            )}
                          </div>
                          <span className="tgs-tpl-badge">
                            {tpl.dataTypeBadge}
                          </span>
                          <h3 className="tgs-tpl-name">{tpl.label}</h3>
                          <p className="tgs-tpl-desc">{tpl.description}</p>
                        </button>
                      );
                    })}
                  </div>

                  <div className="tgs-step-nav">
                    <span className="tgs-pack-meta">
                      Seçilen şablon: <strong>{activeTemplate.label}</strong>
                    </span>
                    <button
                      type="button"
                      className="tgs-btn tgs-btn-primary"
                      onClick={() => goToStep(2)}
                    >
                      İçerik Girişine Geç
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </>
              )}

              {/* STEP 2 — TEMPLATE-AWARE CONTENT EDITOR */}
              {wizardStep === 2 && (
                <>
                  <div className="tgs-panel-head">
                    <div>
                      <h2 className="tgs-panel-title">
                        Adım 2 — İçerik Girişi ({activeTemplate.label})
                      </h2>
                      <p className="tgs-panel-sub">
                        {activeTemplate.editorKind === "target_distractor"
                          ? "Sol sütuna doğru (hedef) kelimeleri, sağ sütuna yanlış (çeldirici) kelimeleri ekleyin."
                          : activeTemplate.editorKind === "grammar_fill"
                            ? "Boşluk için ___ kullanarak cümleleri, doğru cevabı ve çeldiricileri girin."
                            : "İngilizce kelime ve Türkçe anlam / ipucu ikililerini satır satır veya toplu ekleyin."}
                      </p>
                    </div>
                  </div>

                  {/* Quick Unit Import Toolbar */}
                  <div className="tgs-toolbar">
                    <select
                      className="tgs-select"
                      aria-label="Aktif ünite seç"
                      value={importUnitSlug}
                      onChange={(e) => setImportUnitSlug(e.target.value)}
                    >
                      {UNIT_LESSONS.map((u) => (
                        <option key={u.slug} value={u.slug}>
                          {u.number}. Ünite: {u.titleTr}
                        </option>
                      ))}
                    </select>

                    {activeTemplate.editorKind === "grammar_fill" ? (
                      <button
                        type="button"
                        className="tgs-btn tgs-btn-dark"
                        onClick={handleImportUnitGrammar}
                      >
                        <Plus size={14} />
                        Aktif Üniteden Soru Çek
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="tgs-btn tgs-btn-dark"
                        onClick={handleImportUnitWords}
                      >
                        <Plus size={14} />
                        Aktif Üniteden Çek (1-5. Ünite)
                      </button>
                    )}

                    {activeTemplate.editorKind === "target_distractor" && (
                      <button
                        type="button"
                        className="tgs-btn tgs-btn-primary"
                        onClick={handleAutoAddDistractors}
                      >
                        <Sparkles size={14} />
                        Diğer Ünitelerden Otomatik Çeldirici Ekle
                      </button>
                    )}

                    {activeTemplate.editorKind !== "target_distractor" && (
                      <button
                        type="button"
                        className="tgs-btn"
                        onClick={() => setShowBulkPaste((prev) => !prev)}
                      >
                        {showBulkPaste
                          ? "Toplu Yapıştırmayı Kapat"
                          : "Toplu Yapıştır (CSV / Alt Alta)"}
                      </button>
                    )}

                    <label
                      className="tgs-btn"
                      style={{
                        cursor: wordImporting ? "wait" : "pointer",
                        background: "#fff7f3",
                        borderColor: "#ff7139",
                        color: "#202020",
                      }}
                    >
                      {wordImporting ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Upload size={14} />
                      )}
                      {wordImporting
                        ? "Word Okunuyor..."
                        : "Word'den Aktar (.docx / .doc)"}
                      <input
                        type="file"
                        accept=".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
                        disabled={wordImporting}
                        onChange={handleImportWordFile}
                        style={{ display: "none" }}
                      />
                    </label>
                  </div>

                  {showBulkPaste &&
                    activeTemplate.editorKind !== "target_distractor" && (
                      <div className="tgs-bulk-box">
                        <div className="tgs-pack-meta">
                          {activeTemplate.editorKind === "grammar_fill"
                            ? "Her satıra: Cümle (___) | Doğru Cevap | çeldirici1, çeldirici2 | açıklama (opsiyonel)"
                            : "Her satıra bir ikili yazın (ör: library | kütüphane veya book, kitap)"}
                        </div>
                        <textarea
                          className="tgs-textarea"
                          placeholder={
                            activeTemplate.editorKind === "grammar_fill"
                              ? "She ___ a student. | is | am, are\nI ___ from Türkiye. | am | is, are"
                              : "library | kütüphane\nnotebook | defter\nscience | fen bilimleri"
                          }
                          value={bulkPasteText}
                          onChange={(e) => setBulkPasteText(e.target.value)}
                        />
                        <div style={{ display: "flex", gap: 8 }}>
                          <button
                            type="button"
                            className="tgs-btn tgs-btn-green"
                            onClick={handleApplyBulkPaste}
                          >
                            <Plus size={14} /> Listeye Ekle
                          </button>
                          <button
                            type="button"
                            className="tgs-btn"
                            onClick={() => setBulkPasteText("")}
                          >
                            Temizle
                          </button>
                        </div>
                      </div>
                    )}

                  {/* TARGET / DISTRACTOR 2-COL EDITOR */}
                  {activeTemplate.editorKind === "target_distractor" && (
                    <div className="tgs-two-col">
                      <div className="tgs-col-card is-target">
                        <div className="tgs-col-head">
                          <h3 className="tgs-col-title">
                            ✅ Doğru (Hedef) Kelimeler
                          </h3>
                          <span className="tgs-col-count">
                            {validTargetWords.length} kelime
                          </span>
                        </div>
                        <div className="tgs-rows">
                          {targetRows.length === 0 ? (
                            <div className="tgs-empty">
                              Yukarıdan aktif üniteden çekin veya satır ekleyin.
                            </div>
                          ) : (
                            targetRows.map((row) =>
                              renderWordRow(row, "target")
                            )
                          )}
                        </div>
                        <button
                          type="button"
                          className="tgs-btn tgs-btn-green"
                          onClick={() =>
                            setTargetRows((prev) => [
                              ...prev,
                              {
                                localId: nextLocalId("tw"),
                                en: "",
                                tr: "",
                                emoji: "",
                                category:
                                  UNIT_LESSONS.find(
                                    (u) => u.slug === importUnitSlug
                                  )?.titleTr ?? "Hedef",
                              },
                            ])
                          }
                        >
                          <Plus size={14} /> Doğru Kelime Ekle
                        </button>
                      </div>

                      <div className="tgs-col-card is-distractor">
                        <div className="tgs-col-head">
                          <h3 className="tgs-col-title">
                            ❌ Yanlış (Çeldirici) Kelimeler
                          </h3>
                          <span className="tgs-col-count">
                            {validDistractorWords.length} kelime
                          </span>
                        </div>
                        <div className="tgs-rows">
                          {distractorRows.length === 0 ? (
                            <div className="tgs-empty">
                              Boş bırakırsanız oyun diğer ünitelerden otomatik
                              çeldirici seçer; dilerseniz yukarıdaki butonla
                              hemen doldurun.
                            </div>
                          ) : (
                            distractorRows.map((row) =>
                              renderWordRow(row, "distractor")
                            )
                          )}
                        </div>
                        <button
                          type="button"
                          className="tgs-btn tgs-btn-danger"
                          onClick={() =>
                            setDistractorRows((prev) => [
                              ...prev,
                              {
                                localId: nextLocalId("dw"),
                                en: "",
                                tr: "",
                                emoji: "",
                                category: "Çeldirici",
                              },
                            ])
                          }
                        >
                          <Plus size={14} /> Çeldirici Kelime Ekle
                        </button>
                      </div>
                    </div>
                  )}

                  {/* PAIR LIST EDITOR (Matching, Memory, Quiz) */}
                  {activeTemplate.editorKind === "pair_list" && (
                    <>
                      <div className="tgs-rows">
                        {targetRows.length === 0 ? (
                          <div className="tgs-empty">
                            Henüz kelime eklenmedi. Üniteden çekebilir, toplu
                            yapıştırabilir veya yeni satır ekleyebilirsiniz.
                          </div>
                        ) : (
                          targetRows.map((row) => renderWordRow(row, "target"))
                        )}
                      </div>
                      <div style={{ display: "flex", gap: 10 }}>
                        <button
                          type="button"
                          className="tgs-btn tgs-btn-green"
                          onClick={() =>
                            setTargetRows((prev) => [
                              ...prev,
                              {
                                localId: nextLocalId("tw"),
                                en: "",
                                tr: "",
                                emoji: "",
                                category:
                                  UNIT_LESSONS.find(
                                    (u) => u.slug === importUnitSlug
                                  )?.titleTr ?? "Genel",
                              },
                            ])
                          }
                        >
                          <Plus size={15} /> Yeni Satır Ekle
                        </button>
                      </div>
                    </>
                  )}

                  {/* GRAMMAR FILL-IN-THE-BLANK EDITOR */}
                  {activeTemplate.editorKind === "grammar_fill" && (
                    <>
                      <div className="tgs-rows">
                        {grammarRows.length === 0 ? (
                          <div className="tgs-empty">
                            Henüz soru eklenmedi. Üstteki butonla ünite
                            sorularını çekebilir veya yeni satır
                            ekleyebilirsiniz.
                          </div>
                        ) : (
                          grammarRows.map((row) => (
                            <div key={row.localId} className="tgs-grammar-row">
                              <div className="tgs-grammar-grid">
                                <input
                                  type="text"
                                  className="tgs-input"
                                  placeholder="Cümle (boşluk için ___ kullan)"
                                  value={row.sentence}
                                  onChange={(e) =>
                                    setGrammarRows((prev) =>
                                      prev.map((q) =>
                                        q.localId === row.localId
                                          ? { ...q, sentence: e.target.value }
                                          : q
                                      )
                                    )
                                  }
                                />
                                <input
                                  type="text"
                                  className="tgs-input"
                                  placeholder="Doğru Cevap"
                                  value={row.answer}
                                  onChange={(e) =>
                                    setGrammarRows((prev) =>
                                      prev.map((q) =>
                                        q.localId === row.localId
                                          ? { ...q, answer: e.target.value }
                                          : q
                                      )
                                    )
                                  }
                                />
                                <input
                                  type="text"
                                  className="tgs-input"
                                  placeholder="Çeldiriciler (virgülle ayır)"
                                  value={row.distractors}
                                  onChange={(e) =>
                                    setGrammarRows((prev) =>
                                      prev.map((q) =>
                                        q.localId === row.localId
                                          ? { ...q, distractors: e.target.value }
                                          : q
                                      )
                                    )
                                  }
                                />
                                <div style={{ display: "flex", gap: 6 }}>
                                  <button
                                    type="button"
                                    className="tgs-icon-btn"
                                    title="Cümleyi Dinle"
                                    onClick={() =>
                                      speakEnglishWord(
                                        row.sentence.replace("___", row.answer)
                                      )
                                    }
                                  >
                                    <Volume2 size={16} />
                                  </button>
                                  <button
                                    type="button"
                                    className="tgs-icon-btn is-del"
                                    title="Soruyu Sil"
                                    onClick={() =>
                                      setGrammarRows((prev) =>
                                        prev.filter(
                                          (q) => q.localId !== row.localId
                                        )
                                      )
                                    }
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              </div>
                              <input
                                type="text"
                                className="tgs-input"
                                placeholder="Açıklama (opsiyonel — öğrenci yanlış yapınca gösterilir)"
                                value={row.explanation}
                                onChange={(e) =>
                                  setGrammarRows((prev) =>
                                    prev.map((q) =>
                                      q.localId === row.localId
                                        ? { ...q, explanation: e.target.value }
                                        : q
                                    )
                                  )
                                }
                              />
                            </div>
                          ))
                        )}
                      </div>
                      <div>
                        <button
                          type="button"
                          className="tgs-btn tgs-btn-green"
                          onClick={() =>
                            setGrammarRows((prev) => [
                              ...prev,
                              {
                                localId: nextLocalId("gq"),
                                sentence: "",
                                answer: "",
                                distractors: "",
                                explanation: "",
                                grammarTopic: "Grammar",
                              },
                            ])
                          }
                        >
                          <Plus size={15} /> Yeni Grammar Satırı Ekle
                        </button>
                      </div>
                    </>
                  )}

                  <div className="tgs-step-nav">
                    <button
                      type="button"
                      className="tgs-btn"
                      onClick={() => setWizardStep(1)}
                    >
                      <ArrowLeft size={15} /> Şablona Dön
                    </button>
                    <button
                      type="button"
                      className="tgs-btn tgs-btn-primary"
                      onClick={() => goToStep(3)}
                    >
                      Oyun Ayarlarına Geç
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </>
              )}

              {/* STEP 3 — GAME OPTIONS */}
              {wizardStep === 3 && (
                <>
                  <div className="tgs-panel-head">
                    <div>
                      <h2 className="tgs-panel-title">
                        Adım 3 — Oyun Ayarları (Options)
                      </h2>
                      <p className="tgs-panel-sub">
                        Süre, can hakkı ve geri bildirim kurallarını tek tıkla
                        belirleyin.
                      </p>
                    </div>
                  </div>

                  <div className="tgs-options-grid">
                    <div className="tgs-opt-card">
                      <div>
                        <h3 className="tgs-opt-title">Süre Sınırı</h3>
                        <p className="tgs-opt-desc">
                          Öğrencinin oyunu tamamlaması için verilen toplam süre.
                        </p>
                      </div>
                      <div className="tgs-pill-group">
                        {(
                          [
                            { label: "Süresiz", value: null },
                            { label: "60 sn", value: 60 },
                            { label: "90 sn", value: 90 },
                            { label: "120 sn", value: 120 },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            className={`tgs-pill-btn ${
                              options.timeLimitSec === opt.value
                                ? "is-active"
                                : ""
                            }`}
                            onClick={() =>
                              setOptions((prev) => ({
                                ...prev,
                                timeLimitSec: opt.value,
                              }))
                            }
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="tgs-opt-card">
                      <div>
                        <h3 className="tgs-opt-title">Can Hakkı</h3>
                        <p className="tgs-opt-desc">
                          Yanlış cevaplarda düşecek maksimum can sayısı.
                        </p>
                      </div>
                      <div className="tgs-pill-group">
                        {(
                          [
                            { label: "3 Can", value: 3 },
                            { label: "5 Can", value: 5 },
                            { label: "Sınırsız", value: null },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.label}
                            type="button"
                            className={`tgs-pill-btn ${
                              options.lives === opt.value ? "is-active" : ""
                            }`}
                            onClick={() =>
                              setOptions((prev) => ({
                                ...prev,
                                lives: opt.value,
                              }))
                            }
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="tgs-opt-card">
                      <div className="tgs-toggle-row">
                        <div>
                          <h3 className="tgs-opt-title">Soruları Karıştır</h3>
                          <p className="tgs-opt-desc">
                            Her denemede soruların sırası rastgele gelsin.
                          </p>
                        </div>
                        <button
                          type="button"
                          className={`tgs-switch ${
                            options.shuffleQuestions ? "is-on" : "is-off"
                          }`}
                          onClick={() =>
                            setOptions((prev) => ({
                              ...prev,
                              shuffleQuestions: !prev.shuffleQuestions,
                            }))
                          }
                        >
                          {options.shuffleQuestions ? "Açık" : "Kapalı"}
                        </button>
                      </div>
                    </div>

                    <div className="tgs-opt-card">
                      <div className="tgs-toggle-row">
                        <div>
                          <h3 className="tgs-opt-title">
                            Yanlışta Doğruyu Göster
                          </h3>
                          <p className="tgs-opt-desc">
                            Öğrenci yanlış yaptığında doğru cevap anında
                            gösterilsin.
                          </p>
                        </div>
                        <button
                          type="button"
                          className={`tgs-switch ${
                            options.showCorrectOnWrong ? "is-on" : "is-off"
                          }`}
                          onClick={() =>
                            setOptions((prev) => ({
                              ...prev,
                              showCorrectOnWrong: !prev.showCorrectOnWrong,
                            }))
                          }
                        >
                          {options.showCorrectOnWrong ? "Açık" : "Kapalı"}
                        </button>
                      </div>
                    </div>

                    <div className="tgs-opt-card">
                      <div className="tgs-toggle-row">
                        <div>
                          <h3 className="tgs-opt-title">
                            Liderlik Tablosunu Göster
                          </h3>
                          <p className="tgs-opt-desc">
                            Oyun ekranında en iyi skorları paylaş.
                          </p>
                        </div>
                        <button
                          type="button"
                          className={`tgs-switch ${
                            options.showLeaderboard ? "is-on" : "is-off"
                          }`}
                          onClick={() =>
                            setOptions((prev) => ({
                              ...prev,
                              showLeaderboard: !prev.showLeaderboard,
                            }))
                          }
                        >
                          {options.showLeaderboard ? "Açık" : "Kapalı"}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="tgs-step-nav">
                    <button
                      type="button"
                      className="tgs-btn"
                      onClick={() => setWizardStep(2)}
                    >
                      <ArrowLeft size={15} /> İçeriğe Dön
                    </button>
                    <button
                      type="button"
                      className="tgs-btn tgs-btn-primary"
                      onClick={() => goToStep(4)}
                    >
                      Yayınla &amp; Ödev Ata
                      <ArrowRight size={15} />
                    </button>
                  </div>
                </>
              )}

              {/* STEP 4 — SAVE & ASSIGN AS HOMEWORK */}
              {wizardStep === 4 && (
                <>
                  <div className="tgs-panel-head">
                    <div>
                      <h2 className="tgs-panel-title">
                        Adım 4 — Kaydet ve Ödev Olarak Ata
                      </h2>
                      <p className="tgs-panel-sub">
                        Oyun yayınlandığında seçilen sınıfın öğrenci panelinde
                        hemen görünür ve WhatsApp paylaşım kartı açılır.
                      </p>
                    </div>
                  </div>

                  <div className="tgs-publish-grid">
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: 14,
                      }}
                    >
                      <div className="tgs-field">
                        <label className="tgs-label" htmlFor="tgs-game-title">
                          Oyun / Ödev Başlığı *
                        </label>
                        <input
                          id="tgs-game-title"
                          type="text"
                          className="tgs-input"
                          placeholder="Örn: 1. Ünite School Life — Köstebek Yakala"
                          value={title}
                          onChange={(e) => setTitle(e.target.value)}
                        />
                      </div>

                      <div className="tgs-field">
                        <span className="tgs-label">Hedef Sınıf</span>
                        <div className="tgs-pill-group">
                          {(
                            [
                              { id: "all", label: "Tümü (5A + 5B)" },
                              { id: "5A", label: "5A Sınıfı" },
                              { id: "5B", label: "5B Sınıfı" },
                            ] as const
                          ).map((cls) => (
                            <button
                              key={cls.id}
                              type="button"
                              className={`tgs-pill-btn ${
                                targetClassMode === cls.id ? "is-active" : ""
                              }`}
                              onClick={() => setTargetClassMode(cls.id)}
                            >
                              {cls.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="tgs-field">
                        <span className="tgs-label">Zorluk Seviyesi</span>
                        <div className="tgs-pill-group">
                          {(
                            [
                              { id: "easy", label: "Kolay" },
                              { id: "medium", label: "Orta" },
                              { id: "hard", label: "Zor" },
                            ] as const
                          ).map((d) => (
                            <button
                              key={d.id}
                              type="button"
                              className={`tgs-pill-btn ${
                                difficulty === d.id ? "is-active" : ""
                              }`}
                              onClick={() => setDifficulty(d.id)}
                            >
                              {d.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="tgs-field">
                        <label className="tgs-label" htmlFor="tgs-due-date">
                          Son Teslim Tarihi (Opsiyonel)
                        </label>
                        <input
                          id="tgs-due-date"
                          type="date"
                          className="tgs-input"
                          value={dueDate}
                          onChange={(e) => setDueDate(e.target.value)}
                        />
                      </div>

                      <div className="tgs-field">
                        <label className="tgs-label" htmlFor="tgs-notes">
                          Öğretmen Notu (Opsiyonel)
                        </label>
                        <input
                          id="tgs-notes"
                          type="text"
                          className="tgs-input"
                          placeholder="Örn: Pazartesi dersine kadar en az 1 kez tamamlayın."
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                        />
                      </div>
                    </div>

                    <aside className="tgs-summary-card">
                      <h3 className="tgs-summary-title">Özet</h3>
                      <ul className="tgs-summary-list">
                        <li>
                          <span>Şablon</span>
                          <strong>
                            {activeTemplate.emoji} {activeTemplate.label}
                          </strong>
                        </li>
                        <li>
                          <span>İçerik</span>
                          <strong>
                            {activeTemplate.editorKind === "grammar_fill"
                              ? `${validGrammarQuestions.length} soru`
                              : `${validTargetWords.length} hedef${
                                  activeTemplate.editorKind ===
                                  "target_distractor"
                                    ? ` · ${validDistractorWords.length} çeldirici`
                                    : ""
                                }`}
                          </strong>
                        </li>
                        <li>
                          <span>Süre</span>
                          <strong>
                            {options.timeLimitSec
                              ? `${options.timeLimitSec} sn`
                              : "Süresiz"}
                          </strong>
                        </li>
                        <li>
                          <span>Can Hakkı</span>
                          <strong>
                            {options.lives ? `${options.lives} can` : "Sınırsız"}
                          </strong>
                        </li>
                        <li>
                          <span>Karıştır / Doğruyu Göster</span>
                          <strong>
                            {options.shuffleQuestions ? "Evet" : "Hayır"} /{" "}
                            {options.showCorrectOnWrong ? "Evet" : "Hayır"}
                          </strong>
                        </li>
                        <li>
                          <span>Liderlik Tablosu</span>
                          <strong>
                            {options.showLeaderboard ? "Açık" : "Kapalı"}
                          </strong>
                        </li>
                        <li>
                          <span>Hedef Sınıf</span>
                          <strong>
                            {targetClassMode === "all"
                              ? "Tümü (5A + 5B)"
                              : `${targetClassMode} Sınıfı`}
                          </strong>
                        </li>
                      </ul>

                      <button
                        type="button"
                        className="tgs-btn tgs-btn-primary"
                        disabled={saving}
                        onClick={handlePublish}
                      >
                        <CheckCircle2 size={16} />
                        {saving ? "Yayınlanıyor..." : "Yayınla & Ödev Ata"}
                      </button>
                    </aside>
                  </div>

                  <div className="tgs-step-nav">
                    <button
                      type="button"
                      className="tgs-btn"
                      onClick={() => setWizardStep(3)}
                    >
                      <ArrowLeft size={15} /> Ayarlara Dön
                    </button>
                  </div>
                </>
              )}
            </section>
          </>
        )}

        {/* TAB 2: PUBLISHED GAMES, TEMPLATE SWITCHER & RESULTS */}
        {mainTab === "library" && (
          <section className="tgs-panel">
            <div className="tgs-panel-head">
              <div>
                <h2 className="tgs-panel-title">
                  Yayınlanan Oyunlar &amp; Ödev Sonuçları
                </h2>
                <p className="tgs-panel-sub">
                  Tek tıkla &quot;Şablon Değiştir&quot; yaparak aynı kelime
                  setini başka bir oyuna dönüştürün, paylaşın veya sonuçları
                  inceleyin.
                </p>
              </div>
              <button
                type="button"
                className="tgs-btn tgs-btn-primary"
                onClick={() => {
                  setMainTab("wizard");
                  setWizardStep(1);
                }}
              >
                <Plus size={15} /> Yeni Oyun Oluştur
              </button>
            </div>

            {libraryMessage && (
              <div className="tgs-alert is-success">{libraryMessage}</div>
            )}
            {libraryError && (
              <div className="tgs-alert is-error">{libraryError}</div>
            )}

            {packs.length === 0 ? (
              <div className="tgs-empty">
                Henüz oluşturulmuş bir oyun veya ödev yok. İlk oyununuzu Oyun
                Stüdyosu sekmesinden oluşturabilirsiniz.
              </div>
            ) : (
              <div className="tgs-pack-grid">
                {packs.map((pack) => {
                  const tplMeta = getStudioTemplateMeta(pack.payload.gameSlug);
                  const switchables = getSwitchableTemplatesForPack(pack);
                  const countText =
                    pack.payload.mode === "grammar_fill"
                      ? `${pack.payload.grammarQuestions?.length ?? pack.questionCount} grammar sorusu`
                      : `${pack.payload.words.length} kelime${
                          pack.payload.distractors?.length
                            ? ` · ${pack.payload.distractors.length} çeldirici`
                            : ""
                        }`;
                  const dueFormatted = formatDueDate(pack.dueDate);
                  const completedCount = submissionCounts[pack.id] ?? 0;

                  return (
                    <article key={pack.id} className="tgs-pack-card">
                      <div className="tgs-pack-head">
                        <div style={{ minWidth: 0 }}>
                          <div className="tgs-pack-badges">
                            <span className="tgs-badge is-accent">
                              {tplMeta?.emoji ?? "🎮"}{" "}
                              {tplMeta?.label ?? "Çoklu Oyun"}
                            </span>
                            <span className="tgs-badge">
                              {classLabelForPack(pack)}
                            </span>
                            <span
                              className={`tgs-badge ${
                                pack.isPublished ? "is-green" : "is-muted"
                              }`}
                            >
                              {pack.isPublished ? "Yayında" : "Gizli"}
                            </span>
                          </div>
                          <h3
                            className="tgs-pack-title"
                            style={{ marginTop: 8 }}
                          >
                            {pack.title}
                          </h3>
                          <div className="tgs-pack-meta" style={{ marginTop: 4 }}>
                            {countText}
                            {dueFormatted ? ` · Son teslim: ${dueFormatted}` : ""}
                            {pack.payload.options?.timeLimitSec
                              ? ` · ${pack.payload.options.timeLimitSec}sn`
                              : ""}
                            {completedCount > 0
                              ? ` · ${completedCount} öğrenci tamamladı`
                              : ""}
                          </div>
                        </div>
                      </div>

                      {/* One-click Template Switcher */}
                      {switchables.length > 0 && (
                        <div className="tgs-switch-row">
                          <span className="tgs-pack-meta">
                            Şablon Değiştir:
                          </span>
                          <select
                            className="tgs-select"
                            aria-label={`${pack.title} şablon değiştir`}
                            value={pack.payload.gameSlug}
                            disabled={busyPackId === pack.id}
                            onChange={(e) =>
                              handleSwitchTemplate(
                                pack,
                                e.target.value as ArcadeGameTargetSlug
                              )
                            }
                          >
                            {switchables.map((sw) => (
                              <option key={sw.slug} value={sw.slug}>
                                {sw.emoji} {sw.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="tgs-pack-actions">
                        <button
                          type="button"
                          className="tgs-btn tgs-btn-dark tgs-btn-sm"
                          onClick={() => openResultsModal(pack)}
                        >
                          <BarChart3 size={14} /> Sonuçları Gör
                        </button>

                        <button
                          type="button"
                          className="tgs-btn tgs-btn-primary tgs-btn-sm"
                          onClick={() => setSharePack(pack)}
                        >
                          <Share2 size={14} /> Paylaş
                        </button>

                        <button
                          type="button"
                          className="tgs-btn tgs-btn-sm"
                          disabled={busyPackId === pack.id}
                          onClick={() => handleTogglePublish(pack)}
                        >
                          {pack.isPublished ? (
                            <>
                              <EyeOff size={14} /> Gizle
                            </>
                          ) : (
                            <>
                              <Eye size={14} /> Yayınla
                            </>
                          )}
                        </button>

                        <Link
                          href={`/oyun/${encodeURIComponent(pack.id)}`}
                          target="_blank"
                          className="tgs-btn tgs-btn-sm"
                        >
                          <ExternalLink size={14} /> Aç
                        </Link>

                        {confirmDeleteId === pack.id ? (
                          <>
                            <button
                              type="button"
                              className="tgs-btn tgs-btn-danger tgs-btn-sm"
                              disabled={busyPackId === pack.id}
                              onClick={() => handleDeletePack(pack.id)}
                            >
                              Evet, Sil
                            </button>
                            <button
                              type="button"
                              className="tgs-btn tgs-btn-sm"
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Vazgeç
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className="tgs-btn tgs-btn-danger tgs-btn-sm"
                            onClick={() => setConfirmDeleteId(pack.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: EXISTING 5-UNIT SYNC & ADVANCED BUILDER */}
        {mainTab === "units" && (
          <TeacherArcadeBuilder
            initialClasses={initialClasses}
            initialUnits={initialUnits}
            initialDbWords={initialDbWords}
            initialPacks={packs}
          />
        )}
      </div>

      {/* RESULTS MODAL */}
      {resultsPack && (
        <div
          className="tgs-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Oyun sonuçları"
        >
          <div className="tgs-modal">
            <div className="tgs-modal-head">
              <div>
                <div className="tgs-eyebrow">Ödev Sonuçları</div>
                <h2 className="tgs-title" style={{ fontSize: 20 }}>
                  {resultsPack.title}
                </h2>
              </div>
              <button
                type="button"
                className="tgs-icon-btn"
                aria-label="Sonuç penceresini kapat"
                onClick={() => setResultsPack(null)}
              >
                <X size={16} />
              </button>
            </div>

            <div className="tgs-modal-body">
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                }}
              >
                <div className="tgs-pill-group">
                  {(
                    [
                      { id: "all", label: "Tüm Sınıflar" },
                      { id: "5A", label: "5A Sınıfı" },
                      { id: "5B", label: "5B Sınıfı" },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      className={`tgs-pill-btn ${
                        resultsClassFilter === tab.id ? "is-active" : ""
                      }`}
                      onClick={() => setResultsClassFilter(tab.id)}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
                <span className="tgs-pack-meta">
                  Toplam <strong>{filteredResults.length}</strong> öğrenci kaydı
                </span>
              </div>

              {resultsError && (
                <div className="tgs-alert is-error">{resultsError}</div>
              )}

              {resultsLoading ? (
                <div className="tgs-empty">Sonuçlar yükleniyor...</div>
              ) : filteredResults.length === 0 ? (
                <div className="tgs-empty">
                  Bu sınıftan henüz oyunu tamamlayan öğrenci yok.
                </div>
              ) : (
                <div className="tgs-table-wrap">
                  <table className="tgs-table">
                    <thead>
                      <tr>
                        <th>Öğrenci</th>
                        <th>Sınıf</th>
                        <th>Deneme</th>
                        <th>Doğru / Yanlış</th>
                        <th>Puan (En İyi)</th>
                        <th>Süre</th>
                        <th>Son Tarih</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredResults.map((row) => (
                        <tr key={row.studentId}>
                          <td>
                            {row.fullName}
                            {row.schoolNumber ? ` (#${row.schoolNumber})` : ""}
                          </td>
                          <td>
                            <span className="tgs-badge">{row.className}</span>
                          </td>
                          <td>{row.attemptCount}. deneme</td>
                          <td>
                            <span style={{ color: "#0f7a3e" }}>
                              {row.correctCount} D
                            </span>{" "}
                            /{" "}
                            <span style={{ color: "#b91c1c" }}>
                              {row.wrongCount} Y
                            </span>
                          </td>
                          <td>
                            {row.score}
                            {row.bestScore > row.score
                              ? ` (${row.bestScore})`
                              : ""}
                          </td>
                          <td>{formatDuration(row.durationSec)}</td>
                          <td>{formatDueDate(row.completedAt) ?? "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
