"use client";

import { useState } from "react";
import {
  Sparkles,
  FileText,
  BookOpen,
  BarChart3,
  Camera,
  Printer,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  Eye,
  EyeOff,
  Upload,
  X,
} from "lucide-react";

interface UnitOption {
  id: string;
  title: string;
}

interface WorksheetResult {
  title: string;
  instructions: string;
  questions: Array<{
    type: string;
    question: string;
    options: string[];
    answer: string;
    explanation: string;
  }>;
}

interface StoryResult {
  title: string;
  levelNote: string;
  storyEnglish: string;
  summaryTurkish: string;
  targetWords: Array<{ english: string; turkish: string }>;
  questions: Array<{ question: string; answer: string }>;
  classroomActivity: string;
}

interface InsightsResult {
  headline: string;
  summary: string;
  strengths: string[];
  focusAreas: string[];
  actionPlan: string[];
  warmUpIdea: string;
}

interface InsightsStats {
  totalStudents: number;
  totalGamesPlayed: number;
  accuracyPercent: number;
  hardestWords: Array<{ word: string; errors: number }>;
  classSummaries: Array<{
    name: string;
    studentCount: number;
    totalPoints: number;
    averagePoints: number;
    inactiveCount: number;
  }>;
}

export default function TeacherAiStudio({
  units,
  initialTopic = "",
  initialTab = "worksheet",
}: {
  units: UnitOption[];
  initialTopic?: string;
  initialTab?: "worksheet" | "story" | "insights";
}) {
  const [tab, setTab] = useState<"worksheet" | "story" | "insights">(initialTab);

  // Worksheet state
  const [wsTopic, setWsTopic] = useState(initialTopic);
  const [wsUnitId, setWsUnitId] = useState("");
  const [wsText, setWsText] = useState("");
  const [wsType, setWsType] = useState("karma");
  const [wsCount, setWsCount] = useState(10);
  const [wsFile, setWsFile] = useState<File | null>(null);
  const [wsResult, setWsResult] = useState<WorksheetResult | null>(null);
  const [showAnswers, setShowAnswers] = useState(true);

  // Story state
  const [stTopic, setStTopic] = useState(initialTopic);
  const [stUnitId, setStUnitId] = useState("");
  const [stText, setStText] = useState("");
  const [stFormat, setStFormat] = useState<"hikaye" | "diyalog">("hikaye");
  const [stFile, setStFile] = useState<File | null>(null);
  const [stResult, setStResult] = useState<StoryResult | null>(null);

  // Insights state
  const [inQuestion, setInQuestion] = useState("");
  const [inResult, setInResult] = useState<InsightsResult | null>(null);
  const [inStats, setInStats] = useState<InsightsStats | null>(null);

  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleCopyText(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  }

  async function readApiResponse<T extends Record<string, unknown>>(
    res: Response,
    fallbackLabel: string
  ): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
    const rawText = await res.text();
    let parsed: Partial<T> & { error?: unknown } = {};
    let isJson = false;
    if (rawText) {
      try {
        parsed = JSON.parse(rawText) as Partial<T> & { error?: unknown };
        isJson = true;
      } catch {
        isJson = false;
      }
    }

    if (!res.ok) {
      const plain = rawText
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 180);
      const serverMsg =
        typeof parsed.error === "string" && parsed.error.trim()
          ? parsed.error.trim()
          : plain;
      if (res.status === 413) {
        return {
          ok: false,
          error: "API Hatası (413): Dosya boyutu sunucu sınırını aşıyor.",
        };
      }
      return {
        ok: false,
        error: serverMsg
          ? `API Hatası (${res.status}): ${serverMsg}`
          : `API Hatası (${res.status}): ${fallbackLabel}`,
      };
    }

    if (!isJson) {
      return {
        ok: false,
        error: `API Hatası (${res.status}): Sunucudan geçersiz yanıt alındı (JSON değil).`,
      };
    }

    return { ok: true, data: parsed as T };
  }

  async function handleGenerateWorksheet(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr(null);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 55_000);
    try {
      const formData = new FormData();
      formData.append("mode", "worksheet");
      formData.append("topic", wsTopic);
      formData.append("unitId", wsUnitId);
      formData.append("text", wsText);
      formData.append("questionType", wsType);
      formData.append("questionCount", String(wsCount));
      if (wsFile) formData.append("file", wsFile);

      const res = await fetch("/api/teacher/ai/assistant", {
        method: "POST",
        body: formData,
        signal: controller.signal,
      });
      const parsed = await readApiResponse<{ worksheet?: WorksheetResult }>(
        res,
        "Çalışma kağıdı üretilemedi."
      );
      if (!parsed.ok) {
        setErr(parsed.error);
        return;
      }
      if (!parsed.data.worksheet) {
        setErr("API Hatası (502): Çalışma kağıdı boş döndü. Lütfen tekrar deneyin.");
        return;
      }
      setWsResult(parsed.data.worksheet);
    } catch (error) {
      console.error("[TeacherAiStudio] worksheet error:", error);
      setErr(
        error instanceof DOMException && error.name === "AbortError"
          ? "İstek zaman aşımına uğradı (55 sn). Daha küçük bir dosya veya daha kısa metinle deneyin."
          : `Sunucuya bağlanılamadı (${error instanceof Error ? error.message : "Ağ hatası"}).`
      );
    } finally {
      clearTimeout(timeoutId);
      setBusy(false);
    }
  }

  async function handleGenerateStory(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr(null);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 55_000);
    try {
      let res: Response;
      if (stFile) {
        const formData = new FormData();
        formData.append("mode", "story");
        formData.append("topic", stTopic);
        formData.append("unitId", stUnitId);
        formData.append("text", stText);
        formData.append("storyFormat", stFormat);
        formData.append("file", stFile);
        res = await fetch("/api/teacher/ai/assistant", {
          method: "POST",
          body: formData,
          signal: controller.signal,
        });
      } else {
        res = await fetch("/api/teacher/ai/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            mode: "story",
            topic: stTopic,
            unitId: stUnitId,
            text: stText,
            storyFormat: stFormat,
          }),
          signal: controller.signal,
        });
      }
      const parsed = await readApiResponse<{ story?: StoryResult }>(
        res,
        "Hikaye/diyalog üretilemedi."
      );
      if (!parsed.ok) {
        setErr(parsed.error);
        return;
      }
      if (!parsed.data.story) {
        setErr("API Hatası (502): Hikaye/diyalog boş döndü. Lütfen tekrar deneyin.");
        return;
      }
      setStResult(parsed.data.story);
    } catch (error) {
      console.error("[TeacherAiStudio] story error:", error);
      setErr(
        error instanceof DOMException && error.name === "AbortError"
          ? "İstek zaman aşımına uğradı (55 sn). Daha kısa bir metinle deneyin."
          : `Sunucuya bağlanılamadı (${error instanceof Error ? error.message : "Ağ hatası"}).`
      );
    } finally {
      clearTimeout(timeoutId);
      setBusy(false);
    }
  }

  async function handleAnalyzeClasses(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setErr(null);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 55_000);
    try {
      const res = await fetch("/api/teacher/ai/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "class_insights",
          topic: inQuestion,
        }),
        signal: controller.signal,
      });
      const parsed = await readApiResponse<{
        insights?: InsightsResult;
        stats?: InsightsStats;
      }>(res, "Sınıf analizi oluşturulamadı.");
      if (!parsed.ok) {
        setErr(parsed.error);
        return;
      }
      if (!parsed.data.insights) {
        setErr("API Hatası (502): Sınıf analizi boş döndü. Lütfen tekrar deneyin.");
        return;
      }
      setInResult(parsed.data.insights);
      setInStats(parsed.data.stats ?? null);
    } catch (error) {
      console.error("[TeacherAiStudio] class_insights error:", error);
      setErr(
        error instanceof DOMException && error.name === "AbortError"
          ? "İstek zaman aşımına uğradı (55 sn). Lütfen tekrar deneyin."
          : `Sunucuya bağlanılamadı (${error instanceof Error ? error.message : "Ağ hatası"}).`
      );
    } finally {
      clearTimeout(timeoutId);
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Studio Tabs */}
      <div className="grid sm:grid-cols-3 gap-3 print:hidden">
        <button
          type="button"
          onClick={() => {
            setTab("worksheet");
            setErr(null);
          }}
          className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer ${
            tab === "worksheet"
              ? "bg-[#202020] text-white border-[#202020] shadow-md"
              : "bg-white text-[#202020] border-[#DDD7C8] hover:border-[#202020]"
          }`}
        >
          <FileText
            className={`w-6 h-6 mb-2 ${
              tab === "worksheet" ? "text-[#C5EF54]" : "text-[#FF7139]"
            }`}
          />
          <div className="font-black text-sm">
            Fotoğraf / Word Sınav &amp; Kağıt
          </div>
          <div
            className={`text-xs mt-0.5 ${
              tab === "worksheet" ? "text-white/75" : "text-slate-500"
            }`}
          >
            Fotoğraf, PDF, Word dosyası veya üniteden yazdırılabilir test hazırla.
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab("story");
            setErr(null);
          }}
          className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer ${
            tab === "story"
              ? "bg-[#202020] text-white border-[#202020] shadow-md"
              : "bg-white text-[#202020] border-[#DDD7C8] hover:border-[#202020]"
          }`}
        >
          <BookOpen
            className={`w-6 h-6 mb-2 ${
              tab === "story" ? "text-[#C5EF54]" : "text-emerald-600"
            }`}
          />
          <div className="font-black text-sm">Hikaye &amp; Diyalog Üretici</div>
          <div
            className={`text-xs mt-0.5 ${
              tab === "story" ? "text-white/75" : "text-slate-500"
            }`}
          >
            Ünite kelimelerini kullanan okuma metni ve sınıf etkinliği.
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setTab("insights");
            setErr(null);
          }}
          className={`p-4 rounded-2xl border-2 text-left transition cursor-pointer ${
            tab === "insights"
              ? "bg-[#202020] text-white border-[#202020] shadow-md"
              : "bg-white text-[#202020] border-[#DDD7C8] hover:border-[#202020]"
          }`}
        >
          <BarChart3
            className={`w-6 h-6 mb-2 ${
              tab === "insights" ? "text-[#C5EF54]" : "text-[#202020]"
            }`}
          />
          <div className="font-black text-sm">Sınıf Analiz Asistanı</div>
          <div
            className={`text-xs mt-0.5 ${
              tab === "insights" ? "text-white/75" : "text-slate-500"
            }`}
          >
            Zorlanılan kelimeleri analiz et ve ders başlangıcı oyunu al.
          </div>
        </button>
      </div>

      {err && (
        <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-bold text-rose-800 flex items-center gap-2 print:hidden">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{err}</span>
        </div>
      )}

      {/* TAB 1: WORKSHEET & EXAM GENERATOR */}
      {tab === "worksheet" && (
        <div className="space-y-6">
          <form
            onSubmit={handleGenerateWorksheet}
            className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm space-y-4 print:hidden"
          >
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-extrabold text-[#202020] mb-1">
                  Konu veya Öğretmen Talimatı
                </label>
                <input
                  type="text"
                  value={wsTopic}
                  onChange={(e) => setWsTopic(e.target.value)}
                  placeholder="Örn: 1. Ünite School Life — 5 çoktan seçmeli, 5 boşluk doldurma"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD7C8] focus:border-[#202020] focus:outline-none text-sm font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-extrabold text-[#202020] mb-1">
                  Ünite Seç (Opsiyonel)
                </label>
                <select
                  value={wsUnitId}
                  onChange={(e) => setWsUnitId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DDD7C8] bg-[#FCFBF7] text-sm font-bold"
                >
                  <option value="">Ünite seçilmedi</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.title}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-extrabold text-[#202020] mb-1">
                    Tür
                  </label>
                  <select
                    value={wsType}
                    onChange={(e) => setWsType(e.target.value)}
                    className="w-full px-2.5 py-2.5 rounded-xl border border-[#DDD7C8] bg-[#FCFBF7] text-xs font-bold"
                  >
                    <option value="karma">Karma</option>
                    <option value="coktan_secmeli">Test</option>
                    <option value="bosluk_doldurma">Boşluk</option>
                    <option value="ceviri">Çeviri</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-[#202020] mb-1">
                    Soru
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={25}
                    value={wsCount}
                    onChange={(e) => setWsCount(Number(e.target.value))}
                    className="w-full px-2.5 py-2.5 rounded-xl border border-[#DDD7C8] text-sm font-bold"
                  />
                </div>
              </div>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-extrabold text-[#202020] mb-1">
                  Ek Metin / Kelimeler (Opsiyonel)
                </label>
                <textarea
                  rows={3}
                  value={wsText}
                  onChange={(e) => setWsText(e.target.value)}
                  placeholder="Bir okuma parçası veya kelime listesi yapıştırabilirsiniz..."
                  className="w-full p-3 rounded-xl border border-[#DDD7C8] focus:border-[#202020] focus:outline-none text-sm font-medium"
                />
              </div>

              <div className="rounded-2xl border-2 border-dashed border-[#FF7139]/70 bg-[#FFF7F3] p-4 flex flex-col justify-between gap-2">
                <div>
                  <div className="text-xs font-black text-[#202020] flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-[#FF7139] shrink-0" />
                    Fotoğraf / PDF / Word (.docx, .doc) Yükle
                  </div>
                  <p className="text-xs text-slate-600 mt-1">
                    Ders kitabı fotoğrafı, PDF veya Word belgesini atın; AI doğrudan
                    o içerikten yazdırılabilir sınav oluştursun.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#202020] text-[#C5EF54] text-xs font-extrabold cursor-pointer leading-snug text-center">
                    <Upload className="w-4 h-4 shrink-0" />
                    {wsFile ? "Dosyayı Değiştir" : "Fotoğraf / PDF / Word Seç"}
                    <input
                      type="file"
                      accept="image/*,.pdf,.docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
                      className="hidden"
                      onChange={(e) => {
                        setWsFile(e.target.files?.[0] ?? null);
                        e.target.value = "";
                      }}
                    />
                  </label>
                  {wsFile && (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[#202020] max-w-full break-all">
                      {wsFile.name}
                      <button
                        type="button"
                        onClick={() => setWsFile(null)}
                        aria-label="Dosyayı kaldır"
                        className="p-1 text-slate-600 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FF7139] hover:bg-[#eb612a] text-[#202020] font-black text-sm cursor-pointer disabled:opacity-50"
            >
              {busy ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              {busy ? "Çalışma Kağıdı Hazırlanıyor..." : "AI ile Çalışma Kağıdı Üret"}
            </button>
          </form>

          {wsResult && (
            <div className="bg-white rounded-3xl border-2 border-[#202020] p-6 md:p-8 space-y-5 shadow-sm">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#EAE5D8] pb-4">
                <div>
                  <h2 className="text-2xl font-black text-[#202020]">
                    {wsResult.title}
                  </h2>
                  <p className="text-sm text-slate-600 font-medium mt-1">
                    {wsResult.instructions}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => setShowAnswers((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F6F3EA] text-[#202020] text-xs font-extrabold cursor-pointer"
                  >
                    {showAnswers ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                    {showAnswers ? "Cevapları Gizle" : "Cevapları Göster"}
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#202020] text-[#C5EF54] text-xs font-extrabold cursor-pointer"
                  >
                    <Printer className="w-4 h-4" />
                    A4 Yazdır / PDF
                  </button>
                </div>
              </div>

              <div className="space-y-4">
                {wsResult.questions.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-[#FCFBF7] border border-[#E5E0D3] space-y-2"
                  >
                    <div className="font-extrabold text-[#202020] text-sm">
                      {idx + 1}. {q.question}
                    </div>
                    {q.options.length > 0 && (
                      <div className="grid sm:grid-cols-2 gap-1.5 pl-4 text-sm text-slate-700">
                        {q.options.map((opt, oi) => (
                          <div key={oi} className="font-medium">
                            <strong>{String.fromCharCode(65 + oi)})</strong>{" "}
                            {opt}
                          </div>
                        ))}
                      </div>
                    )}
                    {showAnswers && (
                      <div className="pt-2 border-t border-[#E5E0D3] text-xs flex flex-wrap gap-x-3 gap-y-1">
                        <span className="font-black text-emerald-700">
                          Cevap: {q.answer}
                        </span>
                        {q.explanation && (
                          <span className="text-slate-600">{q.explanation}</span>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: STORY / DIALOGUE GENERATOR */}
      {tab === "story" && (
        <div className="space-y-6">
          <form
            onSubmit={handleGenerateStory}
            className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm space-y-4"
          >
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-extrabold text-[#202020] mb-1">
                  Tema / Konu
                </label>
                <input
                  type="text"
                  value={stTopic}
                  onChange={(e) => setStTopic(e.target.value)}
                  placeholder="Örn: A rainy day in London"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#DDD7C8] text-sm font-semibold"
                />
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#202020] mb-1">
                  Ünite Kelimelerini Kullan
                </label>
                <select
                  value={stUnitId}
                  onChange={(e) => setStUnitId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DDD7C8] bg-[#FCFBF7] text-sm font-bold"
                >
                  <option value="">Ünite seçilmedi</option>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-extrabold text-[#202020] mb-1">
                  Format
                </label>
                <select
                  value={stFormat}
                  onChange={(e) =>
                    setStFormat(e.target.value as "hikaye" | "diyalog")
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DDD7C8] bg-[#FCFBF7] text-sm font-bold"
                >
                  <option value="hikaye">Kısa Hikaye</option>
                  <option value="diyalog">Sınıf İçi Diyalog</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-extrabold text-[#202020] mb-1">
                Mutlaka Geçsin İstediğiniz Kelimeler (Opsiyonel)
              </label>
              <textarea
                rows={2}
                value={stText}
                onChange={(e) => setStText(e.target.value)}
                placeholder="Örn: library, headache, dentist, delicious..."
                className="w-full p-3 rounded-xl border border-[#DDD7C8] text-sm font-medium"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-xl bg-[#202020] hover:bg-black text-[#C5EF54] font-black text-sm cursor-pointer disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                ) : (
                  <BookOpen className="w-4 h-4 shrink-0" />
                )}
                {busy ? "Metin Yazılıyor..." : "AI ile Hikaye / Diyalog Üret"}
              </button>

              <label className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#F6F3EA] border border-[#202020] text-[#202020] hover:bg-[#EAE4D3] font-extrabold text-xs cursor-pointer leading-snug text-center">
                <Upload className="w-4 h-4 shrink-0" />
                {stFile ? "Word Değiştir" : "Word Dosyası Ekle (.docx / .doc)"}
                <input
                  type="file"
                  accept=".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,.txt,.csv"
                  className="hidden"
                  onChange={(e) => {
                    setStFile(e.target.files?.[0] ?? null);
                    e.target.value = "";
                  }}
                />
              </label>

              {stFile && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#202020] break-all">
                  {stFile.name}
                  <button
                    type="button"
                    onClick={() => setStFile(null)}
                    aria-label="Word dosyasını kaldır"
                    className="p-1 text-slate-600 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </span>
              )}
            </div>
          </form>

          {stResult && (
            <div className="bg-white rounded-3xl border-2 border-[#202020] p-6 md:p-8 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#EAE5D8] pb-4">
                <div>
                  <h2 className="text-2xl font-black text-[#202020]">
                    {stResult.title}
                  </h2>
                  <p className="text-xs font-bold text-emerald-700 mt-1">
                    {stResult.levelNote}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      `${stResult.title}\n\n${stResult.storyEnglish}\n\nQuestions:\n${stResult.questions
                        .map((q, i) => `${i + 1}. ${q.question}`)
                        .join("\n")}`
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F6F3EA] text-[#202020] text-xs font-extrabold cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  {copied ? "Kopyalandı!" : "Metni Kopyala"}
                </button>
              </div>

              <div className="p-5 rounded-2xl bg-[#FCFBF7] border border-[#E5E0D3] text-[15px] leading-relaxed font-medium text-[#202020] whitespace-pre-line">
                {stResult.storyEnglish}
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-950">
                <strong className="font-black">Türkçe Özet:</strong>{" "}
                {stResult.summaryTurkish}
              </div>

              {stResult.targetWords.length > 0 && (
                <div>
                  <h3 className="font-black text-sm text-[#202020] mb-2">
                    Hedef Kelimeler
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {stResult.targetWords.map((tw, idx) => (
                      <span
                        key={idx}
                        className="px-3 py-1.5 rounded-xl bg-[#F6F3EA] border border-[#DDD7C8] text-xs font-bold text-[#202020]"
                      >
                        <strong>{tw.english}</strong> — {tw.turkish}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-[#FCFBF7] border border-[#E5E0D3] space-y-2">
                  <h3 className="font-black text-sm text-[#202020]">
                    Okuduğunu Anlama Soruları
                  </h3>
                  {stResult.questions.map((q, idx) => (
                    <div key={idx} className="text-xs space-y-0.5">
                      <div className="font-extrabold text-[#202020]">
                        {idx + 1}. {q.question}
                      </div>
                      <div className="text-emerald-700 font-semibold">
                        → {q.answer}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-4 rounded-2xl bg-[#FFF7F3] border border-[#FF7139]/50 space-y-1.5">
                  <h3 className="font-black text-sm text-[#202020]">
                    Ders İçi Hızlı Etkinlik Önerisi
                  </h3>
                  <p className="text-xs leading-relaxed text-[#202020] font-medium">
                    {stResult.classroomActivity}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: CLASS INSIGHTS */}
      {tab === "insights" && (
        <div className="space-y-6">
          <form
            onSubmit={handleAnalyzeClasses}
            className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm space-y-4"
          >
            <p className="text-sm text-slate-600 font-medium">
              Sistemdeki gerçek sınıf puanlarını, oyun doğruluk oranlarını ve
              öğrencilerin en çok hata yaptığı kelimeleri inceleyip size somut
              bir ders planı önerisi çıkarır.
            </p>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={inQuestion}
                onChange={(e) => setInQuestion(e.target.value)}
                placeholder="Özel sorunuz (opsiyonel — ör: Cuma günü için 10 dakikalık tekrar öner)"
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DDD7C8] text-sm font-semibold"
              />
              <button
                type="submit"
                disabled={busy}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#202020] hover:bg-black text-[#C5EF54] font-black text-sm cursor-pointer disabled:opacity-50 shrink-0"
              >
                {busy ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <BarChart3 className="w-4 h-4" />
                )}
                {busy ? "Veriler Analiz Ediliyor..." : "Sınıfları AI ile Analiz Et"}
              </button>
            </div>
          </form>

          {inStats && (
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl p-4 border border-[#DDD7C8]">
                <div className="text-xs font-bold text-slate-500">
                  Aktif Öğrenci
                </div>
                <div className="text-2xl font-black text-[#202020] mt-1">
                  {inStats.totalStudents}
                </div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-[#DDD7C8]">
                <div className="text-xs font-bold text-slate-500">
                  Oynanan Oyun
                </div>
                <div className="text-2xl font-black text-[#202020] mt-1">
                  {inStats.totalGamesPlayed}
                </div>
              </div>
              <div className="bg-white rounded-2xl p-4 border border-[#DDD7C8] col-span-2 md:col-span-1">
                <div className="text-xs font-bold text-slate-500">
                  Genel Doğruluk
                </div>
                <div className="text-2xl font-black text-emerald-700 mt-1">
                  %{inStats.accuracyPercent}
                </div>
              </div>
            </div>
          )}

          {inResult && (
            <div className="bg-white rounded-3xl border-2 border-[#202020] p-6 md:p-8 space-y-5">
              <div>
                <h2 className="text-xl font-black text-[#202020]">
                  {inResult.headline}
                </h2>
                <p className="text-sm text-slate-700 font-medium mt-2 leading-relaxed">
                  {inResult.summary}
                </p>
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2">
                  <h3 className="font-black text-sm text-emerald-900">
                    Güçlü Yönler
                  </h3>
                  <ul className="list-disc list-inside text-xs font-semibold text-emerald-900 space-y-1">
                    {inResult.strengths.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 space-y-2">
                  <h3 className="font-black text-sm text-amber-900">
                    Tekrar Gerektiren Noktalar
                  </h3>
                  <ul className="list-disc list-inside text-xs font-semibold text-amber-900 space-y-1">
                    {inResult.focusAreas.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-[#FCFBF7] border border-[#E5E0D3] space-y-2">
                <h3 className="font-black text-sm text-[#202020]">
                  Uygulanabilir Aksiyon Planı
                </h3>
                <ol className="list-decimal list-inside text-xs font-semibold text-[#202020] space-y-1.5">
                  {inResult.actionPlan.map((s, i) => (
                    <li key={i}>{s}</li>
                  ))}
                </ol>
              </div>

              <div className="p-4 rounded-2xl bg-[#202020] text-[#C5EF54]">
                <div className="text-xs font-black uppercase tracking-wide mb-1">
                  10 Dakikalık Ders Isınma Oyunu Önerisi
                </div>
                <p className="text-sm font-semibold text-white">
                  {inResult.warmUpIdea}
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
