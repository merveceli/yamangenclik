"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Layers,
  Loader2,
  Upload,
} from "lucide-react";
import type { QuizDirection } from "@/lib/unit-study";
import { useTeacherToast } from "@/components/TeacherToast";
import "./TeacherMixedQuizBuilder.css";

interface ClassOption {
  id: string;
  name: string;
  label: string | null;
}

interface SubsectionOption {
  id: string;
  unit_id: string;
  code: string;
  title: string | null;
  order_index: number;
  is_published: boolean;
  wordCount: number;
}

interface UnitOption {
  id: string;
  title: string;
  order_index: number;
  totalWordCount: number;
  unassignedWordCount: number;
  subsections: SubsectionOption[];
}

interface MixedQuizRow {
  id: string;
  title: string;
  questionCount: number;
  targetClassIds: string[];
  dueDate: string | null;
  timeLimitSec: number | null;
  isPublished: boolean;
  createdAt: string;
  submissionCount: number;
  sourceSummary: string;
  direction: QuizDirection;
}

export default function TeacherMixedQuizBuilder() {
  const { showToast } = useTeacherToast();
  const [loading, setLoading] = useState(true);
  const [classes, setClasses] = useState<ClassOption[]>([]);
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [mixedQuizzes, setMixedQuizzes] = useState<MixedQuizRow[]>([]);

  const [selectedFullUnitIds, setSelectedFullUnitIds] = useState<string[]>([]);
  const [selectedSubsectionIds, setSelectedSubsectionIds] = useState<string[]>([]);

  const [title, setTitle] = useState("");
  const [questionCount, setQuestionCount] = useState(15);
  const [direction, setDirection] = useState<QuizDirection>("both");
  const [targetClassIds, setTargetClassIds] = useState<string[]>([]);
  const [dueDate, setDueDate] = useState("");
  const [timeLimitSec, setTimeLimitSec] = useState<string>("");
  const [notes, setNotes] = useState("");

  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (errorMsg) showToast("error", errorMsg);
  }, [errorMsg, showToast]);

  useEffect(() => {
    if (successMsg) showToast("success", successMsg);
  }, [successMsg, showToast]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/teacher/mixed-quiz");
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Karma quiz verileri yüklenemedi.");
        return;
      }
      setClasses(data.classes ?? []);
      setUnits(data.units ?? []);
      setMixedQuizzes(data.mixedQuizzes ?? []);
    } catch {
      setErrorMsg("Sunucu bağlantısı kurulamadı.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const toggleFullUnit = (unit: UnitOption) => {
    const isFull = selectedFullUnitIds.includes(unit.id);
    if (isFull) {
      setSelectedFullUnitIds((prev) => prev.filter((id) => id !== unit.id));
    } else {
      setSelectedFullUnitIds((prev) => [...prev, unit.id]);
      const unitSubIds = new Set(unit.subsections.map((s) => s.id));
      setSelectedSubsectionIds((prev) => prev.filter((id) => !unitSubIds.has(id)));
    }
  };

  const toggleSubsection = (unit: UnitOption, sub: SubsectionOption) => {
    const isFull = selectedFullUnitIds.includes(unit.id);
    if (isFull) {
      // Switch unit from "all" to all subsections except the clicked one
      setSelectedFullUnitIds((prev) => prev.filter((id) => id !== unit.id));
      const others = unit.subsections
        .filter((s) => s.id !== sub.id)
        .map((s) => s.id);
      setSelectedSubsectionIds((prev) => Array.from(new Set([...prev, ...others])));
      return;
    }

    setSelectedSubsectionIds((prev) =>
      prev.includes(sub.id) ? prev.filter((id) => id !== sub.id) : [...prev, sub.id]
    );
  };

  const selectAllUnits = () => {
    setSelectedFullUnitIds(units.map((u) => u.id));
    setSelectedSubsectionIds([]);
  };

  const clearAllSelections = () => {
    setSelectedFullUnitIds([]);
    setSelectedSubsectionIds([]);
  };

  const selectionSummary = useMemo(() => {
    const fullSet = new Set(selectedFullUnitIds);
    const subSet = new Set(selectedSubsectionIds);
    let approxWordCount = 0;
    const parts: string[] = [];

    for (const unit of units) {
      if (fullSet.has(unit.id)) {
        approxWordCount += unit.totalWordCount;
        parts.push(`${unit.title} (Tümü)`);
      } else {
        const pickedSubs = unit.subsections.filter((s) => subSet.has(s.id));
        if (pickedSubs.length > 0) {
          approxWordCount += pickedSubs.reduce((sum, s) => sum + s.wordCount, 0);
          parts.push(`${unit.title} (${pickedSubs.map((s) => s.code).join(", ")})`);
        }
      }
    }

    return {
      approxWordCount,
      parts,
      hasSelection: parts.length > 0,
    };
  }, [units, selectedFullUnitIds, selectedSubsectionIds]);

  const toggleClass = (classId: string) => {
    setTargetClassIds((prev) =>
      prev.includes(classId) ? prev.filter((id) => id !== classId) : [...prev, classId]
    );
  };

  const handleSubmit = async (publish: boolean) => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!title.trim()) {
      setErrorMsg("Lütfen karma quiz için bir başlık yazın.");
      return;
    }
    if (!selectionSummary.hasSelection) {
      setErrorMsg("Lütfen en az 1 ünite veya alt bölüm seçin.");
      return;
    }
    if (selectionSummary.approxWordCount < 2) {
      setErrorMsg(
        "Seçilen kaynaklarda quiz oluşturmak için yeterli onaylı kelime yok (en az 2 kelime gerekli)."
      );
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/teacher/mixed-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          selectedUnitIds: selectedFullUnitIds,
          selectedSubsectionIds,
          questionCount,
          direction,
          targetClassIds,
          dueDate: dueDate || null,
          timeLimitSec: timeLimitSec ? Number(timeLimitSec) : null,
          isPublished: publish,
          notes: notes.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Karma quiz oluşturulamadı.");
        return;
      }

      setSuccessMsg(
        publish
          ? `"${data.activity.title}" ${data.questionCount} soruyla oluşturuldu ve öğrencilerin Ödevler ekranında yayınlandı!`
          : `"${data.activity.title}" taslak olarak kaydedildi (${data.questionCount} soru).`
      );
      setTitle("");
      setNotes("");
      await loadData();
    } catch {
      setErrorMsg("Bağlantı hatası oluştu.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="tmq-page">
      <div className="tmq-header">
        <div>
          <h1 className="tmq-title">Karma Kelime Çalışması &amp; Quiz</h1>
          <p className="tmq-subtitle">
            Birden fazla ünite veya alt bölümü aynı anda seçerek dengeli karma quiz oluşturun ve yayınlayın.
          </p>
        </div>
        <div className="tmq-toolbar">
          <Link href="/ogretmen/hizli-kelime" className="tmq-btn tmq-btn--lime">
            <Upload size={15} /> Hızlı Kelime Yayınla
          </Link>
          <Link href="/ogretmen/raporlar" className="tmq-btn">
            <ClipboardCheck size={15} /> Raporlar
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="tmq-alert is-error" role="alert">
          <AlertTriangle size={18} style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="tmq-alert is-success" role="status">
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* 1. Ünite & Alt Bölüm Seçimi */}
      <section className="tmq-card">
        <div className="tmq-card-head">
          <h2 className="tmq-section-title">1. Kaynak Ünite ve Alt Bölümleri Seçin</h2>
          <div className="tmq-toolbar">
            <button type="button" className="tmq-btn tmq-btn--sm" onClick={selectAllUnits}>
              Tümünü Seç
            </button>
            <button type="button" className="tmq-btn tmq-btn--sm" onClick={clearAllSelections}>
              Seçimi Temizle
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700 }}>
            <Loader2 size={18} className="animate-spin" /> Üniteler yükleniyor...
          </div>
        ) : units.length === 0 ? (
          <div className="tmq-alert is-warn">
            Henüz ünite bulunamadı. Önce{" "}
            <Link href="/ogretmen/hizli-kelime" style={{ textDecoration: "underline" }}>
              Hızlı Yayınla
            </Link>{" "}
            ekranından kelime ekleyin.
          </div>
        ) : (
          <div className="tmq-unit-list">
            {units.map((unit) => {
              const isFull = selectedFullUnitIds.includes(unit.id);
              const pickedSubCount = unit.subsections.filter((s) =>
                selectedSubsectionIds.includes(s.id)
              ).length;
              const isUnitActive = isFull || pickedSubCount > 0;

              return (
                <div
                  key={unit.id}
                  className={`tmq-unit-item ${isUnitActive ? "is-selected" : ""}`}
                >
                  <div className="tmq-unit-row">
                    <label className="tmq-check-label">
                      <input
                        type="checkbox"
                        checked={isFull}
                        onChange={() => toggleFullUnit(unit)}
                      />
                      <span>{unit.title}</span>
                    </label>
                    <span className="tmq-meta">
                      {isFull
                        ? "Tüm bölümler seçili"
                        : pickedSubCount > 0
                          ? `${pickedSubCount} alt bölüm seçili`
                          : "Seçilmedi"}{" "}
                      · {unit.totalWordCount} onaylı kelime
                    </span>
                  </div>

                  {unit.subsections.length > 0 && (
                    <div className="tmq-sub-chips" role="group" aria-label={`${unit.title} alt bölümleri`}>
                      {unit.subsections.map((sub) => {
                        const active = isFull || selectedSubsectionIds.includes(sub.id);
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            className={`tmq-sub-chip ${active ? "is-active" : ""}`}
                            onClick={() => toggleSubsection(unit, sub)}
                            aria-pressed={active}
                          >
                            <span>{sub.code}</span>
                            <span style={{ opacity: 0.78 }}>({sub.wordCount})</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="tmq-summary-box">
          <span>
            {selectionSummary.hasSelection
              ? `Seçili kaynaklar: ${selectionSummary.parts.join(" • ")}`
              : "Henüz ünite veya alt bölüm seçilmedi."}
          </span>
          <span style={{ color: "#c5ef54" }}>
            Toplam uygun kelime: {selectionSummary.approxWordCount}
          </span>
        </div>

        {selectionSummary.hasSelection &&
          selectionSummary.approxWordCount < questionCount && (
            <div className="tmq-alert is-warn">
              <AlertTriangle size={16} style={{ flexShrink: 0 }} />
              <span>
                Seçilen kaynaklarda {selectionSummary.approxWordCount} onaylı kelime var. Quiz en fazla{" "}
                {selectionSummary.approxWordCount} soru olarak oluşturulacaktır.
              </span>
            </div>
          )}
      </section>

      {/* 2. Quiz Ayarları */}
      <section className="tmq-card">
        <h2 className="tmq-section-title">2. Quiz Ayarları ve Yayınlama</h2>

        <div className="tmq-form-grid">
          <div className="tmq-field" style={{ gridColumn: "1 / -1" }}>
            <label htmlFor="tmq-title">Çalışma / Quiz Başlığı</label>
            <input
              id="tmq-title"
              type="text"
              className="tmq-input"
              placeholder="Örn: 1–2. Ünite Karma Tekrar Quizi"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="tmq-field">
            <label htmlFor="tmq-count">Soru Sayısı</label>
            <input
              id="tmq-count"
              type="number"
              className="tmq-input"
              min={2}
              max={50}
              value={questionCount}
              onChange={(e) =>
                setQuestionCount(Math.max(2, Math.min(50, Number(e.target.value) || 10)))
              }
            />
          </div>

          <div className="tmq-field">
            <label htmlFor="tmq-dir">Soru Çeşitliliği</label>
            <select
              id="tmq-dir"
              className="tmq-select"
              value={direction}
              onChange={(e) => setDirection(e.target.value as QuizDirection)}
            >
              <option value="both">Karma (EN→TR ve TR→EN)</option>
              <option value="en_to_tr">İngilizce → Türkçe</option>
              <option value="tr_to_en">Türkçe → İngilizce</option>
            </select>
          </div>

          <div className="tmq-field">
            <label htmlFor="tmq-due">Son Tarih (İsteğe bağlı)</label>
            <input
              id="tmq-due"
              type="date"
              className="tmq-input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>

          <div className="tmq-field">
            <label htmlFor="tmq-time">Süre Sınırı / sn (İsteğe bağlı)</label>
            <input
              id="tmq-time"
              type="number"
              className="tmq-input"
              min={30}
              max={3600}
              placeholder="Süresiz"
              value={timeLimitSec}
              onChange={(e) => setTimeLimitSec(e.target.value)}
            />
          </div>
        </div>

        <div className="tmq-field">
          <label>Hedef Sınıflar (boş bırakırsanız tüm sınıflara yayınlanır)</label>
          <div className="tmq-class-row">
            {classes.map((cls) => {
              const active = targetClassIds.includes(cls.id);
              return (
                <button
                  key={cls.id}
                  type="button"
                  className={`tmq-sub-chip ${active ? "is-active" : ""}`}
                  onClick={() => toggleClass(cls.id)}
                  aria-pressed={active}
                >
                  {cls.name} {cls.label ? `(${cls.label})` : ""}
                </button>
              );
            })}
          </div>
        </div>

        <div className="tmq-field">
          <label htmlFor="tmq-notes">Öğrencilere Not (İsteğe bağlı)</label>
          <textarea
            id="tmq-notes"
            className="tmq-textarea"
            rows={2}
            placeholder="Örn: Sınav öncesi bu karma çalışmayı mutlaka tamamlayın."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="tmq-toolbar" style={{ justifyContent: "flex-end" }}>
          <button
            type="button"
            className="tmq-btn"
            disabled={saving}
            onClick={() => void handleSubmit(false)}
          >
            Taslak Kaydet
          </button>
          <button
            type="button"
            className="tmq-btn tmq-btn--primary"
            disabled={saving}
            onClick={() => void handleSubmit(true)}
          >
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Layers size={16} />}
            Karma Quiz Oluştur ve Yayınla
          </button>
        </div>
      </section>

      {/* 3. Oluşturulan Karma Quizler */}
      <section className="tmq-card">
        <h2 className="tmq-section-title">
          Oluşturulan Karma Quizler ({mixedQuizzes.length})
        </h2>

        {mixedQuizzes.length === 0 ? (
          <p className="tmq-meta" style={{ margin: 0 }}>
            Henüz oluşturulmuş karma kelime çalışması yok.
          </p>
        ) : (
          <div className="tmq-list">
            {mixedQuizzes.map((q) => (
              <div key={q.id} className="tmq-list-row">
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <strong style={{ fontSize: 15 }}>{q.title}</strong>
                  <span className="tmq-meta">
                    {q.sourceSummary || "Karma kaynak"} · {q.questionCount} soru ·{" "}
                    {q.submissionCount} öğrenci çözdü
                  </span>
                </div>
                <span className={`tmq-badge ${q.isPublished ? "is-live" : "is-draft"}`}>
                  {q.isPublished ? "Yayında (Ödevler)" : "Taslak"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
