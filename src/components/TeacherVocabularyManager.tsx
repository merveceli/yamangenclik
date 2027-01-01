"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import {
  Sparkles,
  Upload,
  Plus,
  CheckCircle2,
  AlertCircle,
  Volume2,
  Trash2,
  FolderPlus,
  FileText,
  Check,
  Camera,
  Wand2,
  ImagePlus,
  Loader2,
  X,
} from "lucide-react";
import Link from "next/link";
import { useTeacherToast } from "@/components/TeacherToast";
import "./TeacherVocabularyManager.css";

export interface UnitItem {
  id: string;
  title: string;
  order_index: number;
}

export interface WordItem {
  id: string;
  unit_id: string | null;
  english: string;
  turkish: string;
  phonetic: string | null;
  example_sentence: string | null;
  example_sentence_tr: string | null;
  memory_tip: string | null;
  audio_url: string | null;
  difficulty: number;
  status: "draft" | "pending_approval" | "approved";
}

interface AiPreviewWord {
  uid: string;
  selected: boolean;
  english: string;
  turkish: string;
  phonetic: string;
  example_sentence: string;
  example_sentence_tr: string;
  memory_tip: string;
  difficulty: 1 | 2 | 3;
}

interface SelectedMediaFile {
  id: string;
  file: File;
  previewUrl: string | null;
}

function speakWord(english: string, audioUrl: string | null) {
  if (audioUrl) {
    const audio = new Audio(audioUrl);
    audio.play().catch(() => {
      if ("speechSynthesis" in window) {
        const u = new SpeechSynthesisUtterance(english);
        u.lang = "en-US";
        window.speechSynthesis.speak(u);
      }
    });
    return;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    const u = new SpeechSynthesisUtterance(english);
    u.lang = "en-US";
    window.speechSynthesis.speak(u);
  }
}

export default function TeacherVocabularyManager({
  initialUnits,
  initialWords,
  initialTopic = "",
}: {
  initialUnits: UnitItem[];
  initialWords: WordItem[];
  initialTopic?: string;
}) {
  const router = useRouter();
  const { showToast } = useTeacherToast();
  const [units, setUnits] = useState<UnitItem[]>(initialUnits);
  const [words, setWords] = useState<WordItem[]>(initialWords);
  const [selectedUnitId, setSelectedUnitId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending_approval" | "approved"
  >("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Unit creation
  const [newUnitTitle, setNewUnitTitle] = useState("");

  // Add mode tabs — AI Photo Scanner front and center
  const [addTab, setAddTab] = useState<
    "media" | "ai-topic" | "paste" | "excel" | "single"
  >(initialTopic ? "ai-topic" : "media");
  const [targetUnitId, setTargetUnitId] = useState<string>(
    initialUnits[0]?.id ?? ""
  );
  const [publishImmediately, setPublishImmediately] = useState(true);

  // Manual inputs
  const [pasteText, setPasteText] = useState("");
  const [singleEnglish, setSingleEnglish] = useState("");
  const [singleTurkish, setSingleTurkish] = useState("");
  const [singlePhonetic, setSinglePhonetic] = useState("");
  const [singleExample, setSingleExample] = useState("");

  // AI Photo/PDF Scanner state
  const [mediaFiles, setMediaFiles] = useState<SelectedMediaFile[]>([]);
  const [mediaNote, setMediaNote] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  // AI Topic Generator state
  const [topicQuery, setTopicQuery] = useState(initialTopic);
  const [topicCount, setTopicCount] = useState(12);
  const [topicDifficulty, setTopicDifficulty] = useState<
    "easy" | "mixed" | "hard"
  >("mixed");

  // Shared editable AI Preview table
  const [previewWords, setPreviewWords] = useState<AiPreviewWord[]>([]);
  const [previewSourceLabel, setPreviewSourceLabel] = useState("");

  const [busy, setBusy] = useState(false);
  const [busyLabel, setBusyLabel] = useState("");
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  // Mirror every feedback message to the viewport-fixed Toast so scrolled actions are always visible
  useEffect(() => {
    if (!msg) return;
    showToast(msg.type === "ok" ? "success" : "error", msg.text);
  }, [msg, showToast]);

  // Cleanup blob preview URLs
  useEffect(() => {
    return () => {
      for (const item of mediaFiles) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Support Ctrl+V image paste when on the Photo Scanner tab
  useEffect(() => {
    if (addTab !== "media") return;
    function handlePaste(e: ClipboardEvent) {
      const items = e.clipboardData?.items;
      if (!items) return;
      const imageFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        if (it.kind === "file" && it.type.startsWith("image/")) {
          const f = it.getAsFile();
          if (f) imageFiles.push(f);
        }
      }
      if (imageFiles.length > 0) {
        addMediaFiles(imageFiles);
        setMsg({
          type: "ok",
          text: `Panodan ${imageFiles.length} görsel eklendi. Şimdi "AI ile Kelimeleri Çıkar" butonuna basabilirsiniz.`,
        });
      }
    }
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addTab, mediaFiles.length]);

  const existingWordSet = useMemo(() => {
    return new Set(words.map((w) => w.english.trim().toLowerCase()));
  }, [words]);

  const incompleteWordIds = useMemo(() => {
    return words
      .filter(
        (w) =>
          !w.turkish ||
          w.turkish === "(AI ile doldurulacak)" ||
          !w.example_sentence ||
          !w.memory_tip
      )
      .map((w) => w.id);
  }, [words]);

  async function refreshAll() {
    const [uRes, wRes] = await Promise.all([
      fetch("/api/teacher/units"),
      fetch("/api/teacher/words"),
    ]);
    if (uRes.ok) {
      const uData = await uRes.json();
      setUnits(uData.units ?? []);
    }
    if (wRes.ok) {
      const wData = await wRes.json();
      setWords(wData.words ?? []);
    }
    router.refresh();
  }

  function addMediaFiles(incoming: FileList | File[]) {
    const MAX_BYTES = 10 * 1024 * 1024;
    const arr = Array.from(incoming);
    const added: SelectedMediaFile[] = [];

    for (const file of arr) {
      if (mediaFiles.length + added.length >= 5) {
        setMsg({
          type: "err",
          text: "Tek seferde en fazla 5 fotoğraf/PDF/Word dosyası yükleyebilirsiniz.",
        });
        break;
      }
      if (file.size > MAX_BYTES) {
        setMsg({
          type: "err",
          text: `"${file.name}" dosyası 10 MB sınırını aşıyor.`,
        });
        continue;
      }
      const isImg = file.type.startsWith("image/");
      added.push({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        file,
        previewUrl: isImg ? URL.createObjectURL(file) : null,
      });
    }

    if (added.length > 0) {
      setMediaFiles((prev) => [...prev, ...added]);
    }
  }

  function removeMediaFile(id: string) {
    setMediaFiles((prev) => {
      const target = prev.find((f) => f.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((f) => f.id !== id);
    });
  }

  function clearMediaFiles() {
    for (const item of mediaFiles) {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    }
    setMediaFiles([]);
  }

  function loadIntoPreview(
    rows: Array<{
      english?: string;
      turkish?: string;
      phonetic?: string;
      example_sentence?: string;
      example_sentence_tr?: string;
      memory_tip?: string;
      difficulty?: number;
    }>,
    sourceLabel: string
  ) {
    const mapped: AiPreviewWord[] = rows
      .filter((r) => String(r.english ?? "").trim().length > 0)
      .map((r, idx) => {
        const eng = String(r.english ?? "").trim();
        const isDuplicate = existingWordSet.has(eng.toLowerCase());
        const diff = Number(r.difficulty);
        return {
          uid: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          selected: !isDuplicate,
          english: eng,
          turkish: String(r.turkish ?? "").trim(),
          phonetic: String(r.phonetic ?? "").trim(),
          example_sentence: String(r.example_sentence ?? "").trim(),
          example_sentence_tr: String(r.example_sentence_tr ?? "").trim(),
          memory_tip: String(r.memory_tip ?? "").trim(),
          difficulty: diff === 2 || diff === 3 ? diff : 1,
        };
      });

    setPreviewWords(mapped);
    setPreviewSourceLabel(sourceLabel);
  }

  async function handleScanMediaWithAi() {
    if (mediaFiles.length === 0) {
      setMsg({
        type: "err",
        text: "Önce en az bir fotoğraf, PDF veya Word (.docx / .doc) dosyası seçin.",
      });
      return;
    }

    setBusy(true);
    setBusyLabel("Dosyalar yapay zeka ile taranıyor...");
    setMsg(null);
    try {
      const formData = new FormData();
      for (const item of mediaFiles) {
        formData.append("files", item.file);
      }
      if (mediaNote.trim()) {
        formData.append("note", mediaNote.trim());
      }

      const res = await fetch("/api/teacher/words/extract", {
        method: "POST",
        body: formData,
      });
      const data = await res
        .json()
        .catch(() => ({ error: "Sunucudan geçersiz yanıt alındı." }));

      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "Dosya taranamadı." });
        return;
      }

      const extracted = Array.isArray(data.words) ? data.words : [];
      if (extracted.length === 0) {
        setMsg({
          type: "err",
          text: "Dosyada kelime bulunamadı. Daha net bir görsel veya metin içeren belge deneyin.",
        });
        return;
      }

      loadIntoPreview(
        extracted,
        `${mediaFiles.length} dosyadan AI ile çıkarıldı`
      );
      setMsg({
        type: "ok",
        text: `${extracted.length} kelime bulundu! Aşağıdaki önizleme tablosundan kontrol edip kaydedebilirsiniz.`,
      });
    } catch (err) {
      setMsg({
        type: "err",
        text:
          err instanceof Error
            ? `Tarama hatası: ${err.message}`
            : "Dosya taranırken bir hata oluştu.",
      });
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  }

  async function handleGenerateFromTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!topicQuery.trim()) return;

    setBusy(true);
    setBusyLabel(`"${topicQuery.trim()}" için kelimeler üretiliyor...`);
    setMsg(null);
    try {
      const res = await fetch("/api/teacher/words/ai-generate-topic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: topicQuery.trim(),
          count: topicCount,
          difficulty: topicDifficulty,
          existingWords: words.slice(0, 60).map((w) => w.english),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "Kelime üretilemedi." });
        return;
      }

      const generated = Array.isArray(data.words) ? data.words : [];
      if (generated.length === 0) {
        setMsg({ type: "err", text: "AI kelime döndürmedi. Tekrar deneyin." });
        return;
      }

      loadIntoPreview(generated, `"${topicQuery.trim()}" konusu için üretildi`);
      setMsg({
        type: "ok",
        text: `${generated.length} kelime AI ile üretildi! Önizlemeden düzenleyip kaydedebilirsiniz.`,
      });
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  }

  async function handleSavePreviewWords() {
    const selected = previewWords.filter(
      (w) => w.selected && w.english.trim().length > 0
    );
    if (selected.length === 0) {
      setMsg({ type: "err", text: "Kaydedilecek en az bir kelime işaretleyin." });
      return;
    }

    setBusy(true);
    setBusyLabel("Kelimeler kaydediliyor...");
    setMsg(null);
    try {
      const res = await fetch("/api/teacher/words/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitId: targetUnitId || null,
          autoApprove: publishImmediately,
          words: selected.map((w) => ({
            english: w.english.trim(),
            turkish: w.turkish.trim(),
            phonetic: w.phonetic.trim(),
            exampleSentence: w.example_sentence.trim(),
            exampleSentenceTr: w.example_sentence_tr.trim(),
            memoryTip: w.memory_tip.trim(),
            difficulty: w.difficulty,
          })),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "Kelimeler kaydedilemedi." });
        return;
      }

      const approvedNum = Number(data.approvedCount ?? 0);
      setPreviewWords([]);
      clearMediaFiles();
      setMediaNote("");
      setStatusFilter(approvedNum > 0 ? "approved" : "pending_approval");
      setMsg({
        type: "ok",
        text:
          approvedNum > 0
            ? `${approvedNum} kelime tüm örnek cümle ve ipuçlarıyla Ortak Kelime Havuzuna yayınlandı!`
            : `${data.count} kelime onay kuyruğuna eklendi.`,
      });
      await refreshAll();
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  }

  async function handleCreateUnit(e: React.FormEvent) {
    e.preventDefault();
    if (!newUnitTitle.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/teacher/units", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newUnitTitle.trim(),
          orderIndex: units.length + 1,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "Ünite eklenemedi." });
        return;
      }
      setNewUnitTitle("");
      if (!targetUnitId && data.unit?.id) setTargetUnitId(data.unit.id);
      setMsg({ type: "ok", text: `"${data.unit.title}" ünitesi eklendi.` });
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function handlePasteSubmit(e: React.FormEvent) {
    e.preventDefault();
    const lines = pasteText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;

    const parsed = lines.map((line) => {
      const parts = line.split(/\s*[-–=,;\t]\s*/);
      return {
        english: parts[0]?.trim() ?? "",
        turkish: parts.slice(1).join(", ").trim() || undefined,
      };
    });

    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/teacher/words/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitId: targetUnitId || null,
          words: parsed,
          autoApprove: publishImmediately,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "Toplu ekleme hatası." });
        return;
      }
      setPasteText("");
      const approvedNum = Number(data.approvedCount ?? 0);
      setStatusFilter(approvedNum > 0 ? "approved" : "pending_approval");
      setMsg({
        type: "ok",
        text:
          approvedNum > 0
            ? `${approvedNum} kelime anında Ortak Kelime Havuzuna yayınlandı!`
            : `${data.count} kelime onay kuyruğuna eklendi. AI ile zenginleştirip onaylayabilirsiniz.`,
      });
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  function handleExcelUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setMsg(null);

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const workbook = XLSX.read(evt.target?.result, {
          type: "array",
          codepage: 65001,
        });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, {
          defval: "",
        });

        const parsed = rows
          .map((row) => {
            let english = "";
            let turkish = "";
            let phonetic = "";
            let exampleSentence = "";
            for (const [k, v] of Object.entries(row)) {
              const nk = k.toLowerCase().trim();
              const val = String(v ?? "").trim();
              if (nk.includes("eng") || nk.includes("ing") || nk === "word") {
                english = val;
              } else if (
                nk.includes("turk") ||
                nk.includes("türk") ||
                nk.includes("anlam")
              ) {
                turkish = val;
              } else if (nk.includes("phon") || nk.includes("fonetik")) {
                phonetic = val;
              } else if (
                nk.includes("exam") ||
                nk.includes("cümle") ||
                nk.includes("cumle")
              ) {
                exampleSentence = val;
              }
            }
            return { english, turkish, phonetic, exampleSentence };
          })
          .filter((w) => w.english);

        if (parsed.length === 0) {
          setMsg({
            type: "err",
            text: "Excel/CSV içinde geçerli kelime bulunamadı (English sütunu zorunludur).",
          });
          return;
        }

        setBusy(true);
        const res = await fetch("/api/teacher/words/bulk", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            unitId: targetUnitId || null,
            words: parsed,
            autoApprove: publishImmediately,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setMsg({ type: "err", text: data.error ?? "Yükleme hatası." });
          return;
        }
        const approvedNum = Number(data.approvedCount ?? 0);
        setStatusFilter(approvedNum > 0 ? "approved" : "pending_approval");
        setMsg({
          type: "ok",
          text:
            approvedNum > 0
              ? `${approvedNum} kelime Excel/CSV'den yayınlandı!`
              : `${data.count} kelime Excel/CSV'den aktarıldı.`,
        });
        await refreshAll();
      } catch {
        setMsg({ type: "err", text: "Dosya okunamadı." });
      } finally {
        setBusy(false);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  async function handleSingleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!singleEnglish.trim()) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/teacher/words", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitId: targetUnitId || null,
          english: singleEnglish,
          turkish: singleTurkish,
          phonetic: singlePhonetic,
          exampleSentence: singleExample,
          status: singleTurkish.trim() ? "approved" : "pending_approval",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "Kelime eklenemedi." });
        return;
      }
      setSingleEnglish("");
      setSingleTurkish("");
      setSinglePhonetic("");
      setSingleExample("");
      setMsg({ type: "ok", text: "Kelime eklendi." });
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleAiEnrich(idsOverride?: string[]) {
    const targetIds = (idsOverride ?? selectedIds).slice(0, 20);
    if (targetIds.length === 0) return;
    setBusy(true);
    setBusyLabel(`${targetIds.length} kelime AI ile zenginleştiriliyor...`);
    setMsg(null);
    try {
      const res = await fetch("/api/teacher/words/ai-enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wordIds: targetIds }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "AI zenginleştirme hatası." });
        return;
      }
      setMsg({
        type: "ok",
        text: `${data.count} kelime Gemini AI ile zenginleştirildi! Kontrol edip onaylayabilirsiniz.`,
      });
      await refreshAll();
    } finally {
      setBusy(false);
      setBusyLabel("");
    }
  }

  async function handleApproveSelected(idsToApprove: string[]) {
    if (idsToApprove.length === 0) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/teacher/words/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wordIds: idsToApprove, generateAudio: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "Onaylama hatası." });
        return;
      }
      setSelectedIds([]);
      setMsg({
        type: "ok",
        text: `${data.count} kelime onaylandı ve ortak havuza eklendi.`,
      });
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteWord(id: string) {
    setBusy(true);
    try {
      await fetch(`/api/teacher/words?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      await refreshAll();
    } finally {
      setBusy(false);
    }
  }

  const filteredWords = words.filter((w) => {
    if (selectedUnitId !== "all" && w.unit_id !== selectedUnitId) return false;
    if (statusFilter !== "all" && w.status !== statusFilter) return false;
    return true;
  });

  const pendingCount = words.filter(
    (w) => w.status === "pending_approval"
  ).length;
  const approvedCount = words.filter((w) => w.status === "approved").length;
  const selectedPreviewCount = previewWords.filter((w) => w.selected).length;

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function selectAllVisible() {
    const visibleIds = filteredWords.map((w) => w.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    setSelectedIds(allSelected ? [] : visibleIds);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#FCFBF7] border border-[#DDD7C8] px-4 py-3 text-sm font-bold text-[#4f483d]">
        <span>Alt bölüm (1A–1E) dosya yükleme veya çoklu ünite karma quiz için:</span>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/ogretmen/hizli-kelime"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C5EF54] border-2 border-[#202020] px-3 py-1.5 text-xs font-extrabold text-[#202020]"
          >
            Hızlı Yayınla
          </Link>
          <Link
            href="/ogretmen/karma-quiz"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF7139] border-2 border-[#202020] px-3 py-1.5 text-xs font-extrabold text-[#202020]"
          >
            Karma Quiz
          </Link>
        </div>
      </div>

      {msg && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-bold flex items-center gap-2 ${
            msg.type === "ok"
              ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
              : "bg-rose-50 border border-rose-200 text-rose-800"
          }`}
        >
          {msg.type === "ok" ? (
            <CheckCircle2 className="w-5 h-5 shrink-0" />
          ) : (
            <AlertCircle className="w-5 h-5 shrink-0" />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      {/* Top Grid: Units + Word Entry */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Units Card */}
        <div className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <FolderPlus className="w-5 h-5 text-[#202020]" />
            <h2 className="font-extrabold text-[#202020]">Üniteler / Konular</h2>
          </div>

          <form onSubmit={handleCreateUnit} className="tvm-unit-form">
            <input
              type="text"
              placeholder="Örn: 1. Ünite - School Life"
              value={newUnitTitle}
              onChange={(e) => setNewUnitTitle(e.target.value)}
              className="px-3.5 py-2 rounded-xl border border-[#DDD7C8] focus:border-[#202020] focus:outline-none text-sm font-semibold"
            />
            <button
              type="submit"
              disabled={busy}
              className="tvm-btn rounded-xl bg-[#202020] hover:bg-black text-[#C5EF54] font-extrabold text-sm cursor-pointer disabled:opacity-50"
            >
              Ekle
            </button>
          </form>

          <div className="space-y-1.5 max-h-60 overflow-y-auto">
            <button
              type="button"
              onClick={() => setSelectedUnitId("all")}
              className={`w-full text-left px-3 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                selectedUnitId === "all"
                  ? "bg-[#202020] text-[#C5EF54]"
                  : "text-slate-700 hover:bg-[#F6F3EA]"
              }`}
            >
              Tüm Üniteler ({words.length})
            </button>
            {units.map((u) => (
              <button
                type="button"
                key={u.id}
                onClick={() => setSelectedUnitId(u.id)}
                className={`w-full text-left px-3 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                  selectedUnitId === u.id
                    ? "bg-[#202020] text-[#C5EF54]"
                    : "text-slate-700 hover:bg-[#F6F3EA]"
                }`}
              >
                {u.title} ({words.filter((w) => w.unit_id === u.id).length})
              </button>
            ))}
          </div>
        </div>

        {/* Word Entry Card */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-4 sm:p-6 border border-[#DDD7C8] shadow-sm space-y-4">
          <div className="tvm-entry-controls">
            {/* Row 1: Unit Selector & Immediate Publish */}
            <div className="tvm-entry-row-unit">
              <select
                value={targetUnitId}
                onChange={(e) => setTargetUnitId(e.target.value)}
                aria-label="Hedef ünite seçimi"
                className="rounded-xl border border-[#DDD7C8] bg-[#FCFBF7] text-xs font-bold text-[#202020]"
              >
                <option value="">Ünite Seçilmedi</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </select>

              <label className="tvm-entry-publish flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 text-xs font-extrabold text-emerald-900 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={publishImmediately}
                  onChange={(e) => setPublishImmediately(e.target.checked)}
                  className="h-4 w-4 shrink-0 accent-emerald-600"
                />
                Anında Ortak Havuza Yayınla (5A &amp; 5B öğrencileri hemen görsün ve bildirim alsın)
              </label>
            </div>

            {/* Row 2: Word Entry Mode Buttons */}
            <div className="tvm-entry-row-modes">
              <button
                type="button"
                onClick={() => setAddTab("media")}
                className={`tvm-btn rounded-xl text-xs font-extrabold cursor-pointer transition ${
                  addTab === "media"
                    ? "bg-[#FF7139] text-[#202020] shadow-sm"
                    : "bg-[#F6F3EA] text-[#202020] hover:bg-[#EAE4D3]"
                }`}
              >
                <Camera className="w-4 h-4 shrink-0" />
                Fotoğraf / PDF / Word (AI)
              </button>
              <button
                type="button"
                onClick={() => setAddTab("ai-topic")}
                className={`tvm-btn rounded-xl text-xs font-extrabold cursor-pointer transition ${
                  addTab === "ai-topic"
                    ? "bg-[#202020] text-[#C5EF54]"
                    : "bg-[#F6F3EA] text-[#202020] hover:bg-[#EAE4D3]"
                }`}
              >
                <Wand2 className="w-4 h-4 shrink-0" />
                Konudan AI Üret
              </button>
              <button
                type="button"
                onClick={() => setAddTab("paste")}
                className={`tvm-btn rounded-xl text-xs font-extrabold cursor-pointer transition ${
                  addTab === "paste"
                    ? "bg-[#202020] text-white"
                    : "bg-[#F6F3EA] text-[#202020] hover:bg-[#EAE4D3]"
                }`}
              >
                <FileText className="w-4 h-4 shrink-0" />
                Toplu Metin
              </button>
              <button
                type="button"
                onClick={() => setAddTab("excel")}
                className={`tvm-btn rounded-xl text-xs font-extrabold cursor-pointer transition ${
                  addTab === "excel"
                    ? "bg-[#202020] text-white"
                    : "bg-[#F6F3EA] text-[#202020] hover:bg-[#EAE4D3]"
                }`}
              >
                <Upload className="w-4 h-4 shrink-0" />
                Excel / CSV
              </button>
              <button
                type="button"
                onClick={() => setAddTab("single")}
                className={`tvm-btn rounded-xl text-xs font-extrabold cursor-pointer transition ${
                  addTab === "single"
                    ? "bg-[#202020] text-white"
                    : "bg-[#F6F3EA] text-[#202020] hover:bg-[#EAE4D3]"
                }`}
              >
                <Plus className="w-4 h-4 shrink-0" />
                Tek Kelime
              </button>
            </div>
          </div>

          {/* AI PHOTO / PDF SCANNER */}
          {addTab === "media" && (
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files?.length) {
                    addMediaFiles(e.dataTransfer.files);
                  }
                }}
                className={`rounded-2xl border-2 border-dashed p-6 text-center transition ${
                  isDragging
                    ? "border-[#FF7139] bg-[#FFF4EE]"
                    : "border-[#CFC8B6] bg-[#FCFBF7]"
                }`}
              >
                <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FF7139]/15 flex items-center justify-center mb-3">
                  <ImagePlus className="w-6 h-6 text-[#FF7139]" />
                </div>
                <p className="text-sm font-extrabold text-[#202020]">
                  Kitap sayfası fotoğrafı, PDF veya Word (.docx / .doc) dosyasını buraya sürükleyin
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  El yazısı ve Word belgeleri desteklenir · Aynı anda{" "}
                  <strong>5 adede kadar</strong> dosya · <strong>Ctrl+V</strong>{" "}
                  ile ekran görüntüsü yapıştırabilirsiniz
                </p>

                <div className="tvm-media-actions mt-4">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => cameraInputRef.current?.click()}
                    className="tvm-btn rounded-xl bg-[#202020] hover:bg-black text-[#C5EF54] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    <Camera className="w-4 h-4 shrink-0" />
                    Kamerayla Çek
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => galleryInputRef.current?.click()}
                    className="tvm-btn rounded-xl bg-white border border-[#202020] text-[#202020] hover:bg-[#F6F3EA] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                  >
                    <Upload className="w-4 h-4 shrink-0" />
                    Dosya / PDF / Word Seç
                  </button>
                </div>

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) addMediaFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
                <input
                  ref={galleryInputRef}
                  type="file"
                  accept="image/*,.pdf,.docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,.txt,.csv"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) addMediaFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              </div>

              {mediaFiles.length > 0 && (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-2.5">
                    {mediaFiles.map((item) => (
                      <div
                        key={item.id}
                        className="relative group w-24 h-24 rounded-xl overflow-hidden border border-[#DDD7C8] bg-[#F6F3EA] flex items-center justify-center"
                      >
                        {item.previewUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={item.previewUrl}
                            alt={item.file.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="px-2 text-center">
                            <FileText className="w-6 h-6 text-[#202020] mx-auto mb-1" />
                            <span className="text-[10px] font-bold text-[#202020] line-clamp-2 break-all">
                              {item.file.name}
                            </span>
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => removeMediaFile(item.id)}
                          className="absolute top-1 right-1 w-6 h-6 rounded-full bg-[#202020]/90 text-white flex items-center justify-center cursor-pointer"
                          aria-label="Dosyayı kaldır"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={mediaNote}
                      onChange={(e) => setMediaNote(e.target.value)}
                      placeholder="Opsiyonel AI talimatı (ör: sadece koyu yazılmış kelimeleri çıkar)"
                      className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DDD7C8] focus:border-[#202020] focus:outline-none text-xs font-semibold"
                    />
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleScanMediaWithAi}
                      className="tvm-btn rounded-xl bg-[#FF7139] hover:bg-[#eb612a] text-[#202020] font-black text-sm cursor-pointer disabled:opacity-50 shrink-0"
                    >
                      {busy ? (
                        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      ) : (
                        <Sparkles className="w-4 h-4 shrink-0" />
                      )}
                      {busy ? busyLabel || "Taranıyor..." : "AI ile Kelimeleri Çıkar"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* AI TOPIC GENERATOR */}
          {addTab === "ai-topic" && (
            <form onSubmit={handleGenerateFromTopic} className="space-y-3">
              <p className="text-xs text-slate-600 font-medium">
                Ünite veya konu adını yazın; yapay zeka 5. sınıf MEB seviyesine
                uygun kelimeleri, Türkçe anlamlarını, fonetik okunuşlarını, örnek
                cümlelerini ve eğlenceli hafıza ipuçlarını tek tıkla üretsin.
              </p>
              <div className="grid sm:grid-cols-4 gap-3">
                <input
                  type="text"
                  required
                  value={topicQuery}
                  onChange={(e) => setTopicQuery(e.target.value)}
                  placeholder="Örn: School Life, Classroom Life, Family Life..."
                  className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#DDD7C8] focus:border-[#202020] focus:outline-none text-sm font-semibold"
                />
                <select
                  value={topicCount}
                  onChange={(e) => setTopicCount(Number(e.target.value))}
                  className="px-3 py-2.5 rounded-xl border border-[#DDD7C8] bg-[#FCFBF7] text-sm font-bold"
                >
                  <option value={8}>8 Kelime</option>
                  <option value={12}>12 Kelime</option>
                  <option value={15}>15 Kelime</option>
                  <option value={20}>20 Kelime</option>
                </select>
                <select
                  value={topicDifficulty}
                  onChange={(e) =>
                    setTopicDifficulty(
                      e.target.value as "easy" | "mixed" | "hard"
                    )
                  }
                  className="px-3 py-2.5 rounded-xl border border-[#DDD7C8] bg-[#FCFBF7] text-sm font-bold"
                >
                  <option value="easy">Kolay</option>
                  <option value="mixed">Karışık</option>
                  <option value="hard">Orta-Zor</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="tvm-btn w-full sm:w-auto rounded-xl bg-[#202020] hover:bg-black text-[#C5EF54] font-extrabold text-sm cursor-pointer disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <Wand2 className="w-4 h-4 shrink-0" />
                )}
                {busy ? busyLabel || "Üretiliyor..." : "AI ile Kelime Seti Üret"}
              </button>
            </form>
          )}

          {addTab === "paste" && (
            <form onSubmit={handlePasteSubmit} className="space-y-3">
              <p className="text-xs text-slate-500">
                Her satıra bir kelime yazın (<code>apple - elma</code> veya sadece{" "}
                <code>apple</code>). Türkçe anlamı boş bırakırsanız Gemini AI
                doldurur.
              </p>
              <textarea
                rows={4}
                placeholder={"library - kütüphane\nplayground\nhistory - tarih"}
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                className="w-full p-3.5 rounded-2xl border border-[#DDD7C8] focus:border-[#202020] focus:outline-none text-sm font-medium"
              />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="tvm-btn rounded-xl bg-[#202020] hover:bg-black disabled:opacity-50 text-[#C5EF54] font-bold text-sm cursor-pointer"
                >
                  Kelimeleri Ekle
                </button>
                <label className="tvm-btn rounded-xl bg-[#F6F3EA] border border-[#202020] text-[#202020] hover:bg-[#EAE4D3] font-bold text-sm cursor-pointer">
                  <Upload className="w-4 h-4 shrink-0" />
                  Word&apos;den Metin Yükle (.docx / .doc)
                  <input
                    type="file"
                    accept=".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,.txt,.csv"
                    disabled={busy}
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      setBusy(true);
                      setBusyLabel("Word dosyası okunuyor...");
                      setMsg(null);
                      try {
                        const fd = new FormData();
                        fd.append("file", file);
                        const res = await fetch("/api/teacher/files/extract-text", {
                          method: "POST",
                          body: fd,
                        });
                        const data = await res.json().catch(() => ({}));
                        if (!res.ok) {
                          setMsg({
                            type: "err",
                            text: data.error ?? "Word dosyası okunamadı.",
                          });
                          return;
                        }
                        const extracted = String(data.text ?? "").trim();
                        setPasteText((prev) =>
                          prev.trim() ? `${prev.trim()}\n${extracted}` : extracted
                        );
                        setMsg({
                          type: "ok",
                          text: `"${file.name}" içindeki metin kutuya aktarıldı. Kontrol edip "Kelimeleri Ekle"ye basın.`,
                        });
                      } catch {
                        setMsg({
                          type: "err",
                          text: "Word dosyası yüklenirken hata oluştu.",
                        });
                      } finally {
                        setBusy(false);
                        setBusyLabel("");
                      }
                    }}
                  />
                </label>
              </div>
            </form>
          )}

          {addTab === "excel" && (
            <div className="space-y-3 py-2">
              <p className="text-xs text-slate-500">
                Excel/CSV dosyasında <strong>English</strong> sütunu zorunludur;{" "}
                <strong>Turkish</strong>, <strong>Phonetic</strong> ve{" "}
                <strong>Example</strong> sütunları isteğe bağlıdır.
              </p>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleExcelUpload}
                className="block w-full text-sm text-slate-600 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-[#F6F3EA] file:text-[#202020] hover:file:bg-[#EAE4D3] cursor-pointer"
              />
            </div>
          )}

          {addTab === "single" && (
            <form onSubmit={handleSingleAdd} className="grid sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="İngilizce (ör. library)"
                value={singleEnglish}
                onChange={(e) => setSingleEnglish(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-[#DDD7C8] text-sm font-semibold"
              />
              <input
                type="text"
                placeholder="Türkçe (boşsa AI doldurur)"
                value={singleTurkish}
                onChange={(e) => setSingleTurkish(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-[#DDD7C8] text-sm font-semibold"
              />
              <input
                type="text"
                placeholder="Fonetik (ör. /ˈlaɪ.brer.i/)"
                value={singlePhonetic}
                onChange={(e) => setSinglePhonetic(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-[#DDD7C8] text-sm font-semibold"
              />
              <input
                type="text"
                placeholder="Örnek cümle"
                value={singleExample}
                onChange={(e) => setSingleExample(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-[#DDD7C8] text-sm font-semibold"
              />
              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={busy}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-sm cursor-pointer"
                >
                  Kelimeyi Kaydet
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* EDITABLE AI PREVIEW TABLE */}
      {previewWords.length > 0 && (
        <div className="bg-[#FCFBF7] rounded-3xl border-2 border-[#202020] shadow-[6px_6px_0_rgba(32,32,32,0.12)] overflow-hidden">
          <div className="tvm-preview-head px-4 sm:px-6 py-4 bg-[#202020] text-white">
            <div className="min-w-0">
              <h3 className="font-black text-base flex items-center gap-2 text-[#C5EF54]">
                <Sparkles className="w-5 h-5 shrink-0" />
                AI Önizleme &amp; Düzenleme ({selectedPreviewCount}/
                {previewWords.length} seçili)
              </h3>
              <p className="text-xs text-white/75 mt-0.5">
                {previewSourceLabel} · Kaydetmeden önce istediğiniz kelimeyi
                düzenleyebilir veya çıkarabilirsiniz.
              </p>
            </div>
            <div className="tvm-preview-actions">
              <button
                type="button"
                onClick={() => setPreviewWords([])}
                className="tvm-btn rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold cursor-pointer"
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={busy || selectedPreviewCount === 0}
                onClick={handleSavePreviewWords}
                className="tvm-btn rounded-xl bg-[#C5EF54] hover:bg-[#b5df44] text-[#202020] text-xs font-black cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4 shrink-0" />
                {publishImmediately
                  ? `Seçilen ${selectedPreviewCount} Kelimeyi Yayınla`
                  : `Seçilen ${selectedPreviewCount} Kelimeyi Kuyruğa Ekle`}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-[420px]">
            <table className="tvm-preview-table w-full text-xs text-left">
              <thead className="bg-[#EFECE3] text-[#202020] font-extrabold uppercase sticky top-0">
                <tr>
                  <th className="px-4 py-2.5 w-10">
                    <input
                      type="checkbox"
                      checked={
                        previewWords.length > 0 &&
                        previewWords.every((w) => w.selected)
                      }
                      onChange={(e) => {
                        const val = e.target.checked;
                        setPreviewWords((prev) =>
                          prev.map((item) => ({ ...item, selected: val }))
                        );
                      }}
                    />
                  </th>
                  <th className="px-3 py-2.5">İngilizce</th>
                  <th className="px-3 py-2.5">Türkçe</th>
                  <th className="px-3 py-2.5">Örnek Cümle</th>
                  <th className="px-3 py-2.5">Hafıza İpucu</th>
                  <th className="px-3 py-2.5 w-12"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E0D3] bg-white">
                {previewWords.map((row) => {
                  const isDup = existingWordSet.has(
                    row.english.trim().toLowerCase()
                  );
                  return (
                    <tr
                      key={row.uid}
                      className={row.selected ? "" : "opacity-50 bg-slate-50"}
                    >
                      <td className="px-4 py-2">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) =>
                            setPreviewWords((prev) =>
                              prev.map((item) =>
                                item.uid === row.uid
                                  ? { ...item, selected: e.target.checked }
                                  : item
                              )
                            )
                          }
                        />
                      </td>
                      <td data-label="İngilizce" className="px-3 py-2 min-w-[140px]">
                        <input
                          value={row.english}
                          onChange={(e) =>
                            setPreviewWords((prev) =>
                              prev.map((item) =>
                                item.uid === row.uid
                                  ? { ...item, english: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-[#DDD7C8] font-bold text-[#202020]"
                        />
                        {isDup && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                            Havuzda var
                          </span>
                        )}
                      </td>
                      <td data-label="Türkçe" className="px-3 py-2 min-w-[140px]">
                        <input
                          value={row.turkish}
                          onChange={(e) =>
                            setPreviewWords((prev) =>
                              prev.map((item) =>
                                item.uid === row.uid
                                  ? { ...item, turkish: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-[#DDD7C8] font-semibold"
                        />
                      </td>
                      <td data-label="Örnek Cümle" className="px-3 py-2 min-w-[200px]">
                        <input
                          value={row.example_sentence}
                          onChange={(e) =>
                            setPreviewWords((prev) =>
                              prev.map((item) =>
                                item.uid === row.uid
                                  ? { ...item, example_sentence: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-[#DDD7C8]"
                        />
                      </td>
                      <td data-label="Hafıza İpucu" className="px-3 py-2 min-w-[180px]">
                        <input
                          value={row.memory_tip}
                          onChange={(e) =>
                            setPreviewWords((prev) =>
                              prev.map((item) =>
                                item.uid === row.uid
                                  ? { ...item, memory_tip: e.target.value }
                                  : item
                              )
                            )
                          }
                          className="w-full px-2 py-1.5 rounded-lg border border-[#DDD7C8]"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewWords((prev) =>
                              prev.filter((item) => item.uid !== row.uid)
                            )
                          }
                          className="tvm-icon-btn rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Önizlemeden çıkar"
                          aria-label="Önizlemeden çıkar"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Vocabulary Table & AI / Approval Bar */}
      <div className="bg-white rounded-3xl border border-[#DDD7C8] shadow-sm overflow-hidden">
        <div className="tvm-table-toolbar px-4 sm:px-6 py-4 border-b border-[#EAE5D8]">
          {/* Row 1: Status Filters */}
          <div className="tvm-filter-row">
            <button
              type="button"
              onClick={() => setStatusFilter("all")}
              className={`tvm-btn rounded-xl text-xs font-extrabold cursor-pointer ${
                statusFilter === "all"
                  ? "bg-[#202020] text-white"
                  : "bg-[#F6F3EA] text-slate-700"
              }`}
            >
              Tümü ({words.length})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("pending_approval")}
              className={`tvm-btn rounded-xl text-xs font-extrabold cursor-pointer ${
                statusFilter === "pending_approval"
                  ? "bg-amber-500 text-white"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              Onay Bekleyenler ({pendingCount})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter("approved")}
              className={`tvm-btn rounded-xl text-xs font-extrabold cursor-pointer ${
                statusFilter === "approved"
                  ? "bg-emerald-600 text-white"
                  : "bg-emerald-50 text-emerald-800"
              }`}
            >
              Ortak Havuz ({approvedCount})
            </button>
          </div>

          {/* Row 2: Bulk AI & Approval Actions */}
          <div className="tvm-bulk-row">
            {incompleteWordIds.length > 0 && (
              <button
                type="button"
                onClick={() => handleAiEnrich(incompleteWordIds)}
                disabled={busy}
                className="tvm-btn rounded-xl bg-[#FF7139] hover:bg-[#eb612a] disabled:opacity-40 text-[#202020] text-xs font-black cursor-pointer"
              >
                <Wand2 className="w-4 h-4 shrink-0" />
                Eksikleri AI ile Doldur ({Math.min(incompleteWordIds.length, 20)})
              </button>
            )}
            <button
              type="button"
              onClick={() => handleAiEnrich()}
              disabled={busy || selectedIds.length === 0}
              className="tvm-btn rounded-xl bg-[#202020] hover:bg-black disabled:opacity-40 text-[#C5EF54] text-xs font-extrabold cursor-pointer"
            >
              <Sparkles className="w-4 h-4 shrink-0" />
              AI ile Zenginleştir ({Math.min(selectedIds.length, 20)})
            </button>
            <button
              type="button"
              onClick={() => handleApproveSelected(selectedIds)}
              disabled={busy || selectedIds.length === 0}
              className="tvm-btn rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer"
            >
              <Check className="w-4 h-4 shrink-0" />
              Seçilenleri Onayla ({selectedIds.length})
            </button>
          </div>
        </div>

        <div className="tvm-table-wrap">
          <table className="tvm-table text-sm text-left">
            <thead className="bg-[#FCFBF7] text-slate-600 font-bold text-xs uppercase">
              <tr>
                <th className="px-4 py-3 w-10">
                  <input
                    type="checkbox"
                    checked={
                      filteredWords.length > 0 &&
                      filteredWords.every((w) => selectedIds.includes(w.id))
                    }
                    onChange={selectAllVisible}
                  />
                </th>
                <th className="px-4 py-3">Kelime</th>
                <th className="px-4 py-3">Türkçe</th>
                <th className="px-4 py-3">Örnek Cümle &amp; Hafıza İpucu</th>
                <th className="px-4 py-3">Durum</th>
                <th className="px-4 py-3 text-right">İşlem</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredWords.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-slate-400 font-medium"
                  >
                    Bu filtrede kelime bulunamadı.
                  </td>
                </tr>
              ) : (
                filteredWords.map((w) => (
                  <tr key={w.id} className="hover:bg-[#FCFBF7] align-top">
                    <td className="tvm-cell-check px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(w.id)}
                        onChange={() => toggleSelect(w.id)}
                      />
                    </td>
                    <td className="tvm-cell-word px-4 py-3">
                      <div className="flex items-center gap-2 min-w-0">
                        <button
                          type="button"
                          onClick={() => speakWord(w.english, w.audio_url)}
                          title="Telaffuzu dinle"
                          aria-label={`${w.english} telaffuzunu dinle`}
                          className="tvm-icon-btn rounded-lg bg-[#F6F3EA] text-[#202020] hover:bg-[#EAE4D3] cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                        <div className="min-w-0">
                          <div className="font-extrabold text-[#202020] break-words">
                            {w.english}
                          </div>
                          {w.phonetic && (
                            <div className="text-xs text-slate-400 font-mono break-words">
                              {w.phonetic}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="tvm-cell-tr px-4 py-3 font-bold text-slate-700">
                      {w.turkish}
                    </td>
                    <td className="tvm-cell-example px-4 py-3 text-xs text-slate-600 max-w-xs space-y-1">
                      {w.example_sentence && (
                        <div>
                          <span className="font-semibold text-slate-800">
                            {w.example_sentence}
                          </span>
                          {w.example_sentence_tr && (
                            <div className="text-slate-400">
                              {w.example_sentence_tr}
                            </div>
                          )}
                        </div>
                      )}
                      {w.memory_tip && (
                        <div className="text-[#202020] bg-[#F6F3EA] rounded-lg px-2 py-1">
                          💡 {w.memory_tip}
                        </div>
                      )}
                    </td>
                    <td className="tvm-cell-status px-4 py-3">
                      {w.status === "approved" ? (
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-xs font-extrabold">
                          Onaylı
                        </span>
                      ) : (
                        <span className="inline-block px-2.5 py-1 rounded-lg bg-amber-100 text-amber-800 text-xs font-extrabold">
                          Onay Bekliyor
                        </span>
                      )}
                    </td>
                    <td className="tvm-cell-actions px-4 py-3 text-right">
                      <div className="tvm-row-actions">
                        {w.status !== "approved" && (
                          <button
                            type="button"
                            onClick={() => handleApproveSelected([w.id])}
                            className="tvm-btn rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                          >
                            Onayla
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDeleteWord(w.id)}
                          className="tvm-icon-btn rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Sil"
                          aria-label={`${w.english} kelimesini sil`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
