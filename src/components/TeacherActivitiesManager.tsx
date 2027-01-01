"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTeacherToast } from "@/components/TeacherToast";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Pencil,
  PlusCircle,
  Send,
  Trash2,
  Users,
  X,
  Sparkles,
  Camera,
  Loader2,
  Wand2,
} from "lucide-react";
import { deriveClassInfo } from "@/lib/auth/student-class";
import "./TeacherActivitiesManager.css";

interface ClassItem {
  id: string;
  name: string;
  label?: string | null;
}

interface UnitItem {
  id: string;
  title: string;
}

interface StudentRef {
  id: string;
  class_id: string;
  first_name?: string;
  last_name?: string;
  school_number?: string;
  class_name?: string | null;
  gender?: string | null;
}

interface SubmissionItem {
  id: string;
  score: number;
  correct_count?: number;
  wrong_count?: number;
  student_id: string;
  completed_at?: string;
  students?: {
    first_name: string;
    last_name: string;
    class_id: string;
    school_number: string;
  } | null;
}

interface ActivityItem {
  id: string;
  title: string;
  description: string | null;
  type: string;
  target_class_ids: string[];
  question_count: number;
  due_date: string | null;
  is_published: boolean;
  created_at: string;
  activity_submissions: SubmissionItem[];
}

interface WordPreviewRow {
  id: string;
  english: string;
  turkish: string;
}

const ASSIGNMENT_TYPES = [
  { value: "Çoktan seçmeli test", label: "Çoktan Seçmeli" },
  { value: "Boşluk doldurma", label: "Boşluk Doldurma" },
  { value: "Kelime eşleştirme", label: "Eşleştirme" },
  { value: "Kelime ezberleme", label: "Kelime Ezberleme" },
  { value: "İngilizce-Türkçe çeviri", label: "İng–Tr Çeviri" },
  { value: "Kelime tekrar çalışması", label: "Kelime Tekrarı" },
] as const;

const QUESTION_COUNT_PRESETS = [5, 10, 15, 20] as const;

function getOffsetDateInput(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function formatDateTr(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "long",
  }).format(d);
}

function getClassDisplayLabel(cls: ClassItem): string {
  const info = deriveClassInfo(cls.name, cls.label ?? undefined);
  if (info.gender === "Kız") return "5A Kızlar";
  if (info.gender === "Erkek") return "5B Erkekler";
  return cls.name;
}

function extractTypeTag(activity: ActivityItem): string {
  const match = activity.description?.match(/^\[([^\]]+)\]/);
  if (match?.[1]) return match[1];
  const map: Record<string, string> = {
    study: "Kelime Çalışması",
    game: "Oyun Etkinliği",
    homework: "Ödev",
    exam: "Çoktan Seçmeli",
  };
  return map[activity.type] ?? "Ödev";
}

function parseBulkText(raw: string): WordPreviewRow[] {
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line, idx) => {
      const parts = line.split(/\s*[-–=,;\t|]\s*/);
      return {
        id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        english: (parts[0] ?? "").trim().replace(/^"|"$/g, ""),
        turkish: parts.slice(1).join(" ").trim().replace(/^"|"$/g, ""),
      };
    });
}

export default function TeacherActivitiesManager({
  classes,
  units,
  initialActivities,
  students,
  approvedWordCount = 0,
  initialTopic = "",
  initialClassId = "",
}: {
  classes: ClassItem[];
  units: UnitItem[];
  initialActivities: ActivityItem[];
  students: StudentRef[];
  approvedWordCount?: number;
  initialTopic?: string;
  initialClassId?: string;
}) {
  const router = useRouter();
  const { showToast } = useTeacherToast();
  const [activities, setActivities] =
    useState<ActivityItem[]>(initialActivities);

  // Simple 1-screen form state
  const [assignmentType, setAssignmentType] = useState<string>(
    ASSIGNMENT_TYPES[0].value
  );
  const [targetMode, setTargetMode] = useState<"both" | string>(
    initialClassId && classes.some((c) => c.id === initialClassId)
      ? initialClassId
      : "both"
  );
  const [dueDate, setDueDate] = useState<string>(() => getOffsetDateInput(3));
  const [title, setTitle] = useState(initialTopic);
  const [unitId, setUnitId] = useState("");
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [description, setDescription] = useState("");

  // Optional collapsible advanced custom words
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [customWords, setCustomWords] = useState<WordPreviewRow[]>([]);

  // Tracking list state (expand newest assignment by default)
  const [classFilter, setClassFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(
    initialActivities[0]?.id ?? null
  );

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const [busy, setBusy] = useState(false);
  const [aiTopic, setAiTopic] = useState(initialTopic);
  const [aiBusy, setAiBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!msg) return;
    showToast(msg.type === "ok" ? "success" : "error", msg.text);
  }, [msg, showToast]);

  const classLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of classes) {
      map.set(c.id, getClassDisplayLabel(c));
    }
    return map;
  }, [classes]);

  const selectedClassIds = useMemo(() => {
    if (targetMode === "both") return classes.map((c) => c.id);
    return [targetMode];
  }, [targetMode, classes]);

  const filteredActivities = useMemo(() => {
    if (classFilter === "all") return activities;
    return activities.filter((a) => {
      const ids = a.target_class_ids ?? [];
      return ids.length === 0 || ids.includes(classFilter);
    });
  }, [activities, classFilter]);

  function getSuggestedTitle(): string {
    const shortType =
      ASSIGNMENT_TYPES.find((t) => t.value === assignmentType)?.label ?? "Ödev";
    const unitTitle = units.find((u) => u.id === unitId)?.title;
    return unitTitle ? `${unitTitle} - ${shortType}` : `${shortType} Ödevi`;
  }

  function handleParseCustomWords() {
    if (!pasteText.trim()) return;
    setCustomWords((prev) => [...prev, ...parseBulkText(pasteText)]);
    setPasteText("");
  }

  async function handleAiPhotoForHomework(
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAiBusy(true);
    setMsg(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/teacher/words/extract", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "Dosya okunamadı." });
        return;
      }
      const list = Array.isArray(data.words) ? data.words : [];
      if (list.length === 0) {
        setMsg({ type: "err", text: "Dosyada kelime bulunamadı." });
        return;
      }
      setCustomWords(
        list.map((w: { english: string; turkish?: string }, idx: number) => ({
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          english: String(w.english ?? "").trim(),
          turkish: String(w.turkish ?? "").trim(),
        }))
      );
      setQuestionCount(Math.min(Math.max(list.length, 5), 25));
      if (!title.trim()) {
        const shortType =
          ASSIGNMENT_TYPES.find((t) => t.value === assignmentType)?.label ??
          "Ödev";
        const isDoc = /\.(docx?|pdf|txt|csv)$/i.test(file.name);
        setTitle(`${isDoc ? "Belge" : "Kitap Sayfası"} - ${shortType}`);
      }
      setShowAdvanced(true);
      setMsg({
        type: "ok",
        text: `${list.length} kelime "${file.name}" dosyasından okunup ödeve eklendi! Kontrol edip "Ödevi Yayınla"ya basabilirsiniz.`,
      });
    } catch {
      setMsg({ type: "err", text: "Dosya işlenirken hata oluştu." });
    } finally {
      setAiBusy(false);
      e.target.value = "";
    }
  }

  async function handleAiTopicForHomework() {
    const topic = aiTopic.trim() || title.trim();
    if (!topic) {
      setMsg({
        type: "err",
        text: "Lütfen AI için kısa bir konu yazın (ör: 1. Ünite School Life).",
      });
      return;
    }
    setAiBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/teacher/words/ai-generate-topic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic,
          count: Math.min(Math.max(questionCount, 5), 20),
          difficulty: "mixed",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "AI kelime üretemedi." });
        return;
      }
      const list = Array.isArray(data.words) ? data.words : [];
      if (list.length === 0) {
        setMsg({ type: "err", text: "AI kelime döndürmedi." });
        return;
      }
      setCustomWords(
        list.map((w: { english: string; turkish?: string }, idx: number) => ({
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          english: String(w.english ?? "").trim(),
          turkish: String(w.turkish ?? "").trim(),
        }))
      );
      if (!title.trim()) {
        const shortType =
          ASSIGNMENT_TYPES.find((t) => t.value === assignmentType)?.label ??
          "Ödev";
        setTitle(`${topic} - ${shortType}`);
      }
      setShowAdvanced(true);
      setMsg({
        type: "ok",
        text: `"${topic}" için ${list.length} soru kelimesi AI ile hazırlandı! Kontrol edip yayınlayabilirsiniz.`,
      });
    } finally {
      setAiBusy(false);
    }
  }

  async function refreshActivities() {
    const res = await fetch("/api/teacher/activities", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setActivities(data.activities ?? []);
    }
    router.refresh();
  }

  async function handleSubmit(isPublished: boolean) {
    const finalTitle = title.trim() || getSuggestedTitle();
    if (selectedClassIds.length === 0) {
      setMsg({ type: "err", text: "Lütfen hedef sınıf seçin." });
      return;
    }

    const validCustom = customWords.filter(
      (w) => w.english.trim().length > 0 && w.turkish.trim().length > 0
    );

    if (isPublished && validCustom.length === 0 && approvedWordCount === 0) {
      setMsg({
        type: "err",
        text: "Ortak kelime havuzunda henüz onaylı kelime yok. Önce kelime ekleyin veya 'Özel Kelime Ekle' alanını kullanın.",
      });
      return;
    }

    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/teacher/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: finalTitle,
          description: description.trim(),
          assignmentType,
          dueDate: dueDate || null,
          unitId: unitId || null,
          questionCount,
          targetClassIds: selectedClassIds,
          isPublished,
          customWords: validCustom.map((w) => ({
            english: w.english.trim(),
            turkish: w.turkish.trim(),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "Ödev oluşturulamadı." });
        return;
      }

      setTitle("");
      setDescription("");
      setPasteText("");
      setCustomWords([]);
      if (data.activity?.id) {
        setExpandedId(data.activity.id);
      }
      setMsg({
        type: "ok",
        text: isPublished
          ? `"${finalTitle}" yayınlandı! Seçili öğrencilerin panelinde "Yeni Ödevin Var" uyarısı görünecek.`
          : `"${finalTitle}" taslak olarak kaydedildi.`,
      });
      await refreshActivities();
    } catch {
      setMsg({ type: "err", text: "Sunucuya bağlanılamadı. Tekrar deneyin." });
    } finally {
      setBusy(false);
    }
  }

  function startEdit(a: ActivityItem) {
    setEditingId(a.id);
    setEditTitle(a.title);
    setEditDueDate(a.due_date ? a.due_date.slice(0, 10) : "");
    setEditDesc(a.description ?? "");
  }

  async function handleSaveEdit(id: string) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/teacher/activities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          title: editTitle.trim(),
          description: editDesc.trim() || null,
          dueDate: editDueDate || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "Güncellenemedi." });
        return;
      }
      setEditingId(null);
      setMsg({ type: "ok", text: "Ödev güncellendi." });
      await refreshActivities();
    } finally {
      setBusy(false);
    }
  }

  async function handleTogglePublish(a: ActivityItem) {
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/teacher/activities", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: a.id, isPublished: !a.is_published }),
      });
      if (!res.ok) {
        const data = await res.json();
        setMsg({ type: "err", text: data.error ?? "Durum değiştirilemedi." });
        return;
      }
      setMsg({
        type: "ok",
        text: !a.is_published
          ? "Ödev yayınlandı ve öğrencilere açıldı."
          : "Ödev taslağa alındı.",
      });
      await refreshActivities();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Bu ödevi silmek istediğinize emin misiniz?")) return;
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(
        `/api/teacher/activities?id=${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json();
        setMsg({ type: "err", text: data.error ?? "Ödev silinemedi." });
        return;
      }
      if (expandedId === id) setExpandedId(null);
      setMsg({ type: "ok", text: "Ödev silindi." });
      await refreshActivities();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="tam-root">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          padding: "10px 14px",
          borderRadius: 14,
          background: "#FCFBF7",
          border: "1.5px solid #DDD7C8",
          fontSize: 13,
          fontWeight: 700,
          color: "#4f483d",
          marginBottom: 14,
        }}
      >
        <span>Birden fazla ünite veya alt bölüm (1A–1E) birleştirmek için Karma Quiz kullanabilirsiniz.</span>
        <Link
          href="/ogretmen/karma-quiz"
          style={{
            display: "inline-flex",
            alignItems: "center",
            padding: "8px 12px",
            minHeight: 40,
            borderRadius: 10,
            background: "#C5EF54",
            border: "2px solid #202020",
            color: "#202020",
            fontSize: 12,
            fontWeight: 800,
            textDecoration: "none",
          }}
        >
          Karma Quiz Oluştur
        </Link>
      </div>

      {msg && (
        <div
          role="status"
          className={`tam-toast ${
            msg.type === "ok" ? "tam-toast--ok" : "tam-toast--err"
          }`}
        >
          {msg.type === "ok" ? (
            <CheckCircle2 size={18} />
          ) : (
            <AlertCircle size={18} />
          )}
          <span>{msg.text}</span>
        </div>
      )}

      {/* 1. HIZLI & SADE ÖDEV OLUŞTURMA */}
      <section className="tam-card" aria-label="Hızlı ödev oluşturma">
        <div className="tam-card-header">
          <h2 className="tam-card-title">
            <PlusCircle size={21} color="#FF7139" />
            Yeni Ödev Oluştur (Hızlı)
          </h2>
          <span
            className={`tam-pool-badge ${
              approvedWordCount === 0 ? "tam-pool-badge--warn" : ""
            }`}
          >
            Havuzda {approvedWordCount} onaylı kelime
          </span>
        </div>

        <div className="tam-step-grid">
          {/* Step 1: Type */}
          <div className="tam-field-group">
            <span className="tam-label">1. Ödev Türü</span>
            <div className="tam-chips">
              {ASSIGNMENT_TYPES.map((t) => {
                const active = assignmentType === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    className={`tam-chip ${active ? "tam-chip--active" : ""}`}
                    onClick={() => setAssignmentType(t.value)}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Step 2: Target Class + Due Date */}
          <div className="tam-row-2">
            <div className="tam-field-group">
              <span className="tam-label">2. Hedef Sınıf</span>
              <div className="tam-chips">
                {classes.map((c) => {
                  const active = targetMode === c.id;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`tam-chip ${
                        active ? "tam-chip--class-active" : ""
                      }`}
                      onClick={() => setTargetMode(c.id)}
                    >
                      {getClassDisplayLabel(c)}
                    </button>
                  );
                })}
                <button
                  type="button"
                  className={`tam-chip ${
                    targetMode === "both" ? "tam-chip--class-active" : ""
                  }`}
                  onClick={() => setTargetMode("both")}
                >
                  Her İkisi (5A + 5B)
                </button>
              </div>
            </div>

            <div className="tam-field-group">
              <label className="tam-label" htmlFor="tam-due-date">
                3. Son Teslim Tarihi
              </label>
              <div className="tam-date-wrap">
                <input
                  id="tam-due-date"
                  type="date"
                  className="tam-input"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
                <button
                  type="button"
                  className="tam-chip tam-chip--sm"
                  onClick={() => setDueDate(getOffsetDateInput(1))}
                >
                  Yarın
                </button>
                <button
                  type="button"
                  className="tam-chip tam-chip--sm"
                  onClick={() => setDueDate(getOffsetDateInput(3))}
                >
                  3 Gün
                </button>
                <button
                  type="button"
                  className="tam-chip tam-chip--sm"
                  onClick={() => setDueDate(getOffsetDateInput(7))}
                >
                  1 Hafta
                </button>
              </div>
            </div>
          </div>

          {/* Step 3: Title, Unit, Question Count */}
          <div className="tam-row-3">
            <div className="tam-field-group">
              <label className="tam-label" htmlFor="tam-title">
                Başlık (boş bırakırsanız otomatik yazılır)
              </label>
              <input
                id="tam-title"
                type="text"
                className="tam-input"
                placeholder={`Örn: ${getSuggestedTitle()}`}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="tam-field-group">
              <label className="tam-label" htmlFor="tam-unit">
                Ünite (Opsiyonel)
              </label>
              <select
                id="tam-unit"
                className="tam-input"
                value={unitId}
                onChange={(e) => setUnitId(e.target.value)}
              >
                <option value="">Tüm Ortak Havuz</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="tam-field-group">
              <span className="tam-label">Soru Sayısı</span>
              <div className="tam-chips">
                {QUESTION_COUNT_PRESETS.map((n) => (
                  <button
                    key={n}
                    type="button"
                    className={`tam-chip tam-chip--sm ${
                      questionCount === n ? "tam-chip--active" : ""
                    }`}
                    onClick={() => setQuestionCount(n)}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Quick AI Homework Builder */}
          <div
            style={{
              background: "#FFF7F3",
              border: "1.5px dashed #FF7139",
              borderRadius: "14px",
              padding: "12px 14px",
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                fontSize: "13px",
                fontWeight: 900,
                color: "#202020",
              }}
            >
              <Sparkles size={16} color="#FF7139" />
              Yapay Zeka ile Hızlı Ödev Doldur (Fotoğraf, PDF, Word veya Konudan)
            </div>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "8px",
                alignItems: "center",
              }}
            >
              <input
                type="text"
                className="tam-input"
                style={{ flex: "1 1 220px", height: "38px", fontSize: "13px" }}
                placeholder="Konu yazın (ör: School Life, Daily Routines...)"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
              />
              <button
                type="button"
                disabled={aiBusy || busy}
                onClick={handleAiTopicForHomework}
                className="tam-chip"
                style={{
                  background: "#202020",
                  color: "#C5EF54",
                  borderColor: "#202020",
                  height: "38px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  cursor: "pointer",
                }}
              >
                {aiBusy ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Wand2 size={14} />
                )}
                Konudan Üret
              </button>
              <label
                className="tam-chip"
                style={{
                  background: "#FF7139",
                  color: "#202020",
                  borderColor: "#202020",
                  minHeight: "44px",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  cursor: "pointer",
                }}
              >
                {aiBusy ? (
                  <Loader2 size={14} className="animate-spin" />
                ) : (
                  <Camera size={14} />
                )}
                Fotoğraf / PDF / Word Yükle
                <input
                  type="file"
                  accept="image/*,.pdf,.docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
                  disabled={aiBusy || busy}
                  onChange={handleAiPhotoForHomework}
                  style={{ display: "none" }}
                />
              </label>
            </div>
          </div>

          {/* Optional Collapsible Advanced Section */}
          <button
            type="button"
            className="tam-advanced-toggle"
            onClick={() => setShowAdvanced((prev) => !prev)}
          >
            {showAdvanced ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
            Opsiyonel: Kısa Not veya Özel Kelime Listesi Ekle ({customWords.length})
          </button>

          {showAdvanced && (
            <div className="tam-advanced-box">
              <div className="tam-field-group">
                <label className="tam-label" htmlFor="tam-desc">
                  Öğrenciler için Kısa Not
                </label>
                <textarea
                  id="tam-desc"
                  rows={2}
                  className="tam-textarea"
                  placeholder="Örn: Başlamadan önce kelimeleri sesli dinleyin."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <div className="tam-field-group">
                <label className="tam-label" htmlFor="tam-custom-words">
                  Özel Kelime Yapıştır (her satıra: english - türkçe)
                </label>
                <textarea
                  id="tam-custom-words"
                  rows={3}
                  className="tam-textarea"
                  placeholder={"library - kütüphane\nplayground - oyun bahçesi"}
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                />
                <div className="tam-actions">
                  <button
                    type="button"
                    className="tam-btn-secondary"
                    style={{ minHeight: "36px", padding: "0 14px", fontSize: "12.5px" }}
                    onClick={handleParseCustomWords}
                  >
                    Listeye Ekle ({customWords.length})
                  </button>
                </div>
                {customWords.length > 0 && (
                  <div className="tam-word-preview-table">
                    {customWords.map((row) => (
                      <div key={row.id} className="tam-word-preview-row">
                        <input
                          className="tam-input"
                          style={{ height: "36px", fontSize: "13px" }}
                          value={row.english}
                          onChange={(e) =>
                            setCustomWords((prev) =>
                              prev.map((w) =>
                                w.id === row.id
                                  ? { ...w, english: e.target.value }
                                  : w
                              )
                            )
                          }
                        />
                        <input
                          className="tam-input"
                          style={{ height: "36px", fontSize: "13px" }}
                          value={row.turkish}
                          onChange={(e) =>
                            setCustomWords((prev) =>
                              prev.map((w) =>
                                w.id === row.id
                                  ? { ...w, turkish: e.target.value }
                                  : w
                              )
                            )
                          }
                        />
                        <button
                          type="button"
                          className="tam-btn-icon tam-btn-icon--danger"
                          onClick={() =>
                            setCustomWords((prev) =>
                              prev.filter((w) => w.id !== row.id)
                            )
                          }
                          aria-label="Kelimeyi kaldır"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Primary Actions */}
          <div className="tam-actions">
            <button
              type="button"
              className="tam-btn-primary"
              disabled={busy}
              onClick={() => handleSubmit(true)}
            >
              <Send size={16} />
              {busy ? "Kaydediliyor..." : "Ödevi Yayınla"}
            </button>
            <button
              type="button"
              className="tam-btn-secondary"
              disabled={busy}
              onClick={() => handleSubmit(false)}
            >
              Taslak Kaydet
            </button>
          </div>
        </div>
      </section>

      {/* 2. KİMLER YAPTI / KİMLER YAPMADI TAKİP LİSTESİ */}
      <section className="tam-card" aria-label="Ödev takip listesi">
        <div className="tam-list-header">
          <h2 className="tam-card-title">
            <Users size={20} color="#202020" />
            Kimler Yaptı / Kimler Yapmadı ({filteredActivities.length})
          </h2>

          <div className="tam-chips">
            <button
              type="button"
              className={`tam-chip tam-chip--sm ${
                classFilter === "all" ? "tam-chip--active" : ""
              }`}
              onClick={() => setClassFilter("all")}
            >
              Tüm Sınıflar
            </button>
            {classes.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`tam-chip tam-chip--sm ${
                  classFilter === c.id ? "tam-chip--active" : ""
                }`}
                onClick={() => setClassFilter(c.id)}
              >
                {getClassDisplayLabel(c)}
              </button>
            ))}
          </div>
        </div>

        {filteredActivities.length === 0 ? (
          <div className="tam-empty-box">
            Bu filtrede henüz ödev bulunmuyor. Yukarıdan 1-2 tıklamayla ilk
            ödevi oluşturabilirsiniz.
          </div>
        ) : (
          <div className="tam-list">
            {filteredActivities.map((a) => {
              const targetIds = a.target_class_ids ?? [];
              const targetStudents = students.filter(
                (s) => targetIds.length === 0 || targetIds.includes(s.class_id)
              );
              const subs = a.activity_submissions ?? [];
              const subByStudent = new Map(subs.map((s) => [s.student_id, s]));

              const doneStudents = targetStudents.filter((s) =>
                subByStudent.has(s.id)
              );
              const pendingStudents = targetStudents.filter(
                (s) => !subByStudent.has(s.id)
              );

              const totalCount = targetStudents.length;
              const pct =
                totalCount > 0
                  ? Math.round((doneStudents.length / totalCount) * 100)
                  : 0;
              const avgScore =
                subs.length > 0
                  ? Math.round(
                      subs.reduce((sum, s) => sum + s.score, 0) / subs.length
                    )
                  : 0;

              const isExpanded = expandedId === a.id;
              const isEditing = editingId === a.id;

              return (
                <article key={a.id} className="tam-item">
                  {isEditing ? (
                    <div className="tam-edit-box">
                      <div className="tam-edit-row">
                        <input
                          type="text"
                          className="tam-input"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Ödev başlığı"
                        />
                        <input
                          type="date"
                          className="tam-input"
                          value={editDueDate}
                          onChange={(e) => setEditDueDate(e.target.value)}
                        />
                      </div>
                      <textarea
                        rows={2}
                        className="tam-textarea"
                        value={editDesc}
                        onChange={(e) => setEditDesc(e.target.value)}
                        placeholder="Açıklama"
                      />
                      <div className="tam-actions">
                        <button
                          type="button"
                          className="tam-btn-primary"
                          style={{ minHeight: "38px", padding: "0 16px" }}
                          disabled={busy}
                          onClick={() => handleSaveEdit(a.id)}
                        >
                          Kaydet
                        </button>
                        <button
                          type="button"
                          className="tam-btn-secondary"
                          style={{ minHeight: "38px", padding: "0 14px" }}
                          onClick={() => setEditingId(null)}
                        >
                          <X size={14} />
                          İptal
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="tam-item-top">
                        <div className="tam-item-info">
                          <div className="tam-item-title-row">
                            <h3 className="tam-item-title">{a.title}</h3>
                            <span className="tam-pill tam-pill--type">
                              {extractTypeTag(a)}
                            </span>
                            <span
                              className={`tam-pill ${
                                a.is_published
                                  ? "tam-pill--pub"
                                  : "tam-pill--draft"
                              }`}
                            >
                              {a.is_published ? "Yayınlandı" : "Taslak"}
                            </span>
                          </div>
                          <div className="tam-item-meta">
                            <span>{a.question_count} Soru</span>
                            <span>
                              Sınıf:{" "}
                              {targetIds.length > 0
                                ? targetIds
                                    .map((id) => classLabelMap.get(id) ?? "?")
                                    .join(" & ")
                                : "Tüm Sınıflar"}
                            </span>
                            {a.due_date && (
                              <span style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                                <Calendar size={13} />
                                Son Teslim: {formatDateTr(a.due_date)}
                              </span>
                            )}
                            {subs.length > 0 && <span>Ort: {avgScore}/100</span>}
                          </div>
                        </div>

                        <div className="tam-item-controls">
                          <button
                            type="button"
                            className="tam-track-btn"
                            onClick={() =>
                              setExpandedId(isExpanded ? null : a.id)
                            }
                          >
                            <Users size={14} />
                            {doneStudents.length} Yaptı · {pendingStudents.length}{" "}
                            Yapmadı
                            {isExpanded ? (
                              <ChevronUp size={15} />
                            ) : (
                              <ChevronDown size={15} />
                            )}
                          </button>
                          <button
                            type="button"
                            className="tam-chip tam-chip--sm"
                            disabled={busy}
                            onClick={() => handleTogglePublish(a)}
                          >
                            {a.is_published ? "Taslağa Al" : "Yayınla"}
                          </button>
                          <button
                            type="button"
                            className="tam-btn-icon"
                            title="Düzenle"
                            aria-label="Ödevi düzenle"
                            onClick={() => startEdit(a)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className="tam-btn-icon tam-btn-icon--danger"
                            title="Sil"
                            aria-label="Ödevi sil"
                            onClick={() => handleDelete(a.id)}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>

                      <div className="tam-progress-row">
                        <div className="tam-progress-track">
                          <div
                            className="tam-progress-fill"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="tam-progress-text">
                          %{pct} ({doneStudents.length}/{totalCount})
                        </span>
                      </div>

                      {isExpanded && (
                        <div className="tam-split">
                          {/* YAPANLAR */}
                          <div className="tam-col tam-col--done">
                            <h4 className="tam-col-title tam-col-title--done">
                              <CheckCircle2 size={16} />
                              Yapanlar ({doneStudents.length})
                            </h4>
                            {doneStudents.length === 0 ? (
                              <div className="tam-empty-mini">
                                Henüz tamamlayan öğrenci yok.
                              </div>
                            ) : (
                              <div className="tam-student-list">
                                {doneStudents.map((st) => {
                                  const sub = subByStudent.get(st.id);
                                  const score = sub?.score ?? 0;
                                  return (
                                    <div key={st.id} className="tam-student-row">
                                      <div>
                                        <div className="tam-student-name">
                                          {st.first_name} {st.last_name}
                                        </div>
                                        <div className="tam-student-meta">
                                          {classLabelMap.get(st.class_id) ?? ""}{" "}
                                          · No: {st.school_number}
                                        </div>
                                      </div>
                                      <span
                                        className={`tam-score-badge ${
                                          score >= 70
                                            ? "tam-score-badge--high"
                                            : "tam-score-badge--low"
                                        }`}
                                      >
                                        {score}/100
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          {/* YAPMAYANLAR */}
                          <div className="tam-col tam-col--pending">
                            <h4 className="tam-col-title tam-col-title--pending">
                              <Clock size={16} />
                              Yapmayanlar ({pendingStudents.length})
                            </h4>
                            {pendingStudents.length === 0 ? (
                              <div className="tam-empty-mini">
                                Harika! Tüm öğrenciler bu ödevi tamamladı.
                              </div>
                            ) : (
                              <div className="tam-student-list">
                                {pendingStudents.map((st) => (
                                  <div key={st.id} className="tam-student-row">
                                    <div>
                                      <div className="tam-student-name">
                                        {st.first_name} {st.last_name}
                                      </div>
                                      <div className="tam-student-meta">
                                        {classLabelMap.get(st.class_id) ?? ""} ·
                                        No: {st.school_number}
                                      </div>
                                    </div>
                                    <span className="tam-score-badge tam-score-badge--low">
                                      Bekliyor
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
