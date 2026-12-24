"use client";

import { useState } from "react";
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
} from "lucide-react";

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
}: {
  initialUnits: UnitItem[];
  initialWords: WordItem[];
}) {
  const router = useRouter();
  const [units, setUnits] = useState<UnitItem[]>(initialUnits);
  const [words, setWords] = useState<WordItem[]>(initialWords);
  const [selectedUnitId, setSelectedUnitId] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "pending_approval" | "approved"
  >("all");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Unit creation
  const [newUnitTitle, setNewUnitTitle] = useState("");

  // Add mode tabs
  const [addTab, setAddTab] = useState<"paste" | "excel" | "media" | "single">("paste");
  const [targetUnitId, setTargetUnitId] = useState<string>(
    initialUnits[0]?.id ?? ""
  );
  const [pasteText, setPasteText] = useState("");
  const [singleEnglish, setSingleEnglish] = useState("");
  const [singleTurkish, setSingleTurkish] = useState("");
  const [singlePhonetic, setSinglePhonetic] = useState("");
  const [singleExample, setSingleExample] = useState("");
  const [publishImmediately, setPublishImmediately] = useState(true);

  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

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
      const approvedCount = Number(data.approvedCount ?? 0);
      setStatusFilter(approvedCount > 0 ? "approved" : "pending_approval");
      setMsg({
        type: "ok",
        text:
          approvedCount > 0
            ? `${approvedCount} kelime anında Ortak Kelime Havuzuna yayınlandı ve 5A & 5B öğrencilerine bildirim gönderildi!${
                data.count > approvedCount
                  ? ` (${data.count - approvedCount} kelime anlamı eksik olduğu için onay kuyruğunda)`
                  : ""
              }`
            : `${data.count} kelime onay kuyruğuna eklendi. Şimdi AI ile zenginleştirip onaylayabilirsiniz.`,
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
              } else if (nk.includes("exam") || nk.includes("cümle") || nk.includes("cumle")) {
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
        const approvedCount = Number(data.approvedCount ?? 0);
        setStatusFilter(approvedCount > 0 ? "approved" : "pending_approval");
        setMsg({
          type: "ok",
          text:
            approvedCount > 0
              ? `${approvedCount} kelime Excel/CSV'den anında Ortak Kelime Havuzuna yayınlandı ve öğrencilere bildirim gönderildi!`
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

  async function handleMediaUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const MAX_BYTES = 10 * 1024 * 1024;
    if (file.size > MAX_BYTES) {
      setMsg({
        type: "err",
        text: "Dosya boyutu en fazla 10 MB olabilir.",
      });
      e.target.value = "";
      return;
    }

    setBusy(true);
    setMsg(null);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const extractRes = await fetch("/api/teacher/words/extract", {
        method: "POST",
        body: formData,
      });
      const extractData = await extractRes
        .json()
        .catch(() => ({ error: "Sunucudan geçersiz yanıt alındı." }));
      if (!extractRes.ok) {
        setMsg({
          type: "err",
          text: extractData.error ?? "Dosya okunamadı.",
        });
        return;
      }

      const extracted = Array.isArray(extractData.words)
        ? extractData.words
        : [];
      if (extracted.length === 0) {
        setMsg({
          type: "err",
          text: "Yüklenen dosya içinde kelime bulunamadı.",
        });
        return;
      }

      const bulkRes = await fetch("/api/teacher/words/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitId: targetUnitId || null,
          words: extracted.map(
            (item: {
              english: string;
              turkish?: string;
              phonetic?: string;
              example_sentence?: string;
            }) => ({
              english: item.english,
              turkish: item.turkish ?? "",
              phonetic: item.phonetic ?? "",
              exampleSentence: item.example_sentence ?? "",
            })
          ),
          autoApprove: publishImmediately,
        }),
      });
      const bulkData = await bulkRes
        .json()
        .catch(() => ({ error: "Sunucudan geçersiz yanıt alındı." }));
      if (!bulkRes.ok) {
        setMsg({
          type: "err",
          text: bulkData.error ?? "Kelimeler kaydedilemedi.",
        });
        return;
      }

      const approvedCount = Number(bulkData.approvedCount ?? 0);
      setStatusFilter(approvedCount > 0 ? "approved" : "pending_approval");
      setMsg({
        type: "ok",
        text:
          approvedCount > 0
            ? `${approvedCount} kelime dosyadan AI ile okundu, Ortak Kelime Havuzuna yayınlandı ve 5A & 5B öğrencilerine bildirim gönderildi!`
            : `${bulkData.count} kelime dosyadan otomatik okundu ve onay kuyruğuna eklendi.`,
      });
      await refreshAll();
    } catch (err) {
      setMsg({
        type: "err",
        text:
          err instanceof Error
            ? `Yükleme hatası: ${err.message}`
            : "Fotoğraf/PDF işlenirken hata oluştu (bağlantı veya bucket iznini kontrol edin).",
      });
    } finally {
      setBusy(false);
      e.target.value = "";
    }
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

  async function handleAiEnrich() {
    if (selectedIds.length === 0) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/teacher/words/ai-enrich", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ wordIds: selectedIds.slice(0, 20) }),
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

  const pendingCount = words.filter((w) => w.status === "pending_approval").length;
  const approvedCount = words.filter((w) => w.status === "approved").length;

  function toggleSelect(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function selectAllVisible() {
    const visibleIds = filteredWords.map((w) => w.id);
    const allSelected = visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleIds);
    }
  }

  return (
    <div className="space-y-6">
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
          {msg.text}
        </div>
      )}

      {/* Top Grid: Units + Word Entry */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Units Card */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <FolderPlus className="w-5 h-5 text-[#202020]" />
            <h2 className="font-extrabold text-slate-900">Üniteler / Konular</h2>
          </div>

          <form onSubmit={handleCreateUnit} className="flex gap-2">
            <input
              type="text"
              placeholder="Örn: Unit 1 - Hello!"
              value={newUnitTitle}
              onChange={(e) => setNewUnitTitle(e.target.value)}
              className="flex-1 px-3.5 py-2 rounded-xl border border-slate-200 focus:border-[#DDD7C8] focus:outline-none text-sm font-semibold"
            />
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 rounded-xl bg-[#FFFDF7] hover:bg-[#FFFDF7] text-white font-bold text-sm cursor-pointer"
            >
              Ekle
            </button>
          </form>

          <div className="space-y-1.5 max-h-52 overflow-y-auto">
            <button
              onClick={() => setSelectedUnitId("all")}
              className={`w-full text-left px-3 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                selectedUnitId === "all"
                  ? "bg-[#FFFDF7] text-[#202020]"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              Tüm Üniteler ({words.length})
            </button>
            {units.map((u) => (
              <button
                key={u.id}
                onClick={() => setSelectedUnitId(u.id)}
                className={`w-full text-left px-3 py-2 rounded-xl text-sm font-bold transition cursor-pointer ${
                  selectedUnitId === u.id
                    ? "bg-[#FFFDF7] text-[#202020]"
                    : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {u.title} ({words.filter((w) => w.unit_id === u.id).length})
              </button>
            ))}
          </div>
        </div>

        {/* Word Entry Card */}
        <div className="lg:col-span-2 bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setAddTab("paste")}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  addTab === "paste"
                    ? "bg-[#FFFDF7] text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <FileText className="w-4 h-4" />
                Toplu Metin Yapıştır
              </button>
              <button
                type="button"
                onClick={() => setAddTab("excel")}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  addTab === "excel"
                    ? "bg-[#FFFDF7] text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <Upload className="w-4 h-4" />
                Excel / CSV
              </button>
              <button
                type="button"
                onClick={() => setAddTab("media")}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  addTab === "media"
                    ? "bg-[#FFFDF7] text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <Camera className="w-4 h-4" />
                Fotoğraf / PDF
              </button>
              <button
                type="button"
                onClick={() => setAddTab("single")}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
                  addTab === "single"
                    ? "bg-[#FFFDF7] text-white"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                <Plus className="w-4 h-4" />
                Tek Kelime
              </button>
            </div>

            <select
              value={targetUnitId}
              onChange={(e) => setTargetUnitId(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700"
            >
              <option value="">Ünite Seçilmedi</option>
              {units.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.title}
                </option>
              ))}
            </select>
          </div>

          <label className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-extrabold text-emerald-900 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={publishImmediately}
              onChange={(e) => setPublishImmediately(e.target.checked)}
              className="h-4 w-4 accent-emerald-600"
            />
            Anında Ortak Havuza Yayınla (5A &amp; 5B öğrencileri hemen görsün ve bildirim alsın)
          </label>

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
                className="w-full p-3.5 rounded-2xl border border-slate-200 focus:border-[#DDD7C8] focus:outline-none text-sm font-medium"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-5 py-2.5 rounded-xl bg-[#FFFDF7] hover:bg-[#FFFDF7] disabled:opacity-50 text-white font-bold text-sm cursor-pointer"
              >
                Onay Kuyruğuna Ekle
              </button>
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
                className="block w-full text-sm text-slate-600 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-[#FFFDF7] file:text-[#202020] hover:file:bg-[#FFFDF7] cursor-pointer"
              />
            </div>
          )}

          {addTab === "media" && (
            <div className="space-y-3 py-2">
              <p className="text-xs text-slate-500">
                Kitap sayfası fotoğrafı (<strong>JPG, PNG, WEBP</strong>),{" "}
                <strong>PDF</strong> veya <strong>TXT</strong> kelime listesi
                yükleyin; sistem kelimeleri ve anlamlarını otomatik okuyup
                eklesin.
              </p>
              <input
                type="file"
                accept="image/*,.pdf,.txt,.csv"
                disabled={busy}
                onChange={handleMediaUpload}
                className="block w-full text-sm text-slate-600 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-[#FFFDF7] file:text-[#202020] hover:file:bg-[#FFFDF7] cursor-pointer disabled:opacity-50"
              />
              {busy && (
                <p className="text-xs font-bold text-[#202020]">
                  Dosya okunuyor ve kelimeler çıkarılıyor, lütfen bekleyin...
                </p>
              )}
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
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
              />
              <input
                type="text"
                placeholder="Türkçe (boşsa AI doldurur)"
                value={singleTurkish}
                onChange={(e) => setSingleTurkish(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
              />
              <input
                type="text"
                placeholder="Fonetik (ör. /ˈlaɪ.brer.i/)"
                value={singlePhonetic}
                onChange={(e) => setSinglePhonetic(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
              />
              <input
                type="text"
                placeholder="Örnek cümle"
                value={singleExample}
                onChange={(e) => setSingleExample(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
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

      {/* Vocabulary Table & AI / Approval Bar */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setStatusFilter("all")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                statusFilter === "all"
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600"
              }`}
            >
              Tümü ({words.length})
            </button>
            <button
              onClick={() => setStatusFilter("pending_approval")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                statusFilter === "pending_approval"
                  ? "bg-amber-500 text-white"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              Onay Bekleyenler ({pendingCount})
            </button>
            <button
              onClick={() => setStatusFilter("approved")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer ${
                statusFilter === "approved"
                  ? "bg-emerald-600 text-white"
                  : "bg-emerald-50 text-emerald-800"
              }`}
            >
              Ortak Havuz ({approvedCount})
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAiEnrich}
              disabled={busy || selectedIds.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFFDF7] hover:bg-[#FFFDF7] disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              AI ile Zenginleştir ({Math.min(selectedIds.length, 20)})
            </button>
            <button
              type="button"
              onClick={() => handleApproveSelected(selectedIds)}
              disabled={busy || selectedIds.length === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer"
            >
              <Check className="w-4 h-4" />
              Seçilenleri Onayla ({selectedIds.length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold text-xs uppercase">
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
                  <tr key={w.id} className="hover:bg-slate-50/70 align-top">
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(w.id)}
                        onChange={() => toggleSelect(w.id)}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => speakWord(w.english, w.audio_url)}
                          title="Telaffuzu dinle"
                          className="p-1.5 rounded-lg bg-[#FFFDF7] text-[#202020] hover:bg-[#FFFDF7] cursor-pointer"
                        >
                          <Volume2 className="w-4 h-4" />
                        </button>
                        <div>
                          <div className="font-extrabold text-slate-900">
                            {w.english}
                          </div>
                          {w.phonetic && (
                            <div className="text-xs text-slate-400 font-mono">
                              {w.phonetic}
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-bold text-slate-700">
                      {w.turkish}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-xs space-y-1">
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
                        <div className="text-[#202020] bg-[#FFFDF7] rounded-lg px-2 py-1">
                          💡 {w.memory_tip}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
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
                    <td className="px-4 py-3 text-right space-x-1 whitespace-nowrap">
                      {w.status !== "approved" && (
                        <button
                          type="button"
                          onClick={() => handleApproveSelected([w.id])}
                          className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                        >
                          Onayla
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteWord(w.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Sil"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
