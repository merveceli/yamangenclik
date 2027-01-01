"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  Loader2,
  Save,
  Square,
  Trash2,
} from "lucide-react";
import type { QuizDirection } from "@/lib/unit-study";
import "./TeacherMixedQuizBuilder.css";

interface SubsectionItem {
  id: string;
  unit_id: string;
  code: string;
  title: string | null;
  order_index: number;
  is_published: boolean;
  wordCount: number;
}

interface UnitItem {
  id: string;
  title: string;
  order_index: number;
  totalWordCount: number;
  subsections: SubsectionItem[];
}

interface ClassItem {
  id: string;
  name: string;
  label: string | null;
}

interface MixedQuizItem {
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
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [units, setUnits] = useState<UnitItem[]>([]);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [quizzes, setQuizzes] = useState<MixedQuizItem[]>([]);
  const [selectedUnits, setSelectedUnits] = useState<string[]>([]);
  const [selectedSubs, setSelectedSubs] = useState<string[]>([]);
  const [targetClassIds, setTargetClassIds] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [questionCount, setQuestionCount] = useState(10);
  const [direction, setDirection] = useState<QuizDirection>("both");
  const [dueDate, setDueDate] = useState("");
  const [timeLimitSec, setTimeLimitSec] = useState(600);
  const [publish, setPublish] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/teacher/mixed-quiz");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Veriler yüklenemedi.");
      setUnits(data.units ?? []);
      setClasses(data.classes ?? []);
      setQuizzes(data.mixedQuizzes ?? []);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Veriler yüklenemedi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const toggleFullUnit = (unitId: string) => {
    setSelectedUnits((prev) =>
      prev.includes(unitId)
        ? prev.filter((id) => id !== unitId)
        : [...prev, unitId]
    );
    setSelectedSubs((prev) =>
      prev.filter((subId) => {
        const unit = units.find((item) =>
          item.subsections.some((sub) => sub.id === subId)
        );
        return unit?.id !== unitId;
      })
    );
  };

  const toggleSub = (subId: string) => {
    setSelectedSubs((prev) =>
      prev.includes(subId)
        ? prev.filter((id) => id !== subId)
        : [...prev, subId]
    );
  };

  const selectAllUnits = () => {
    setSelectedUnits(units.map((unit) => unit.id));
    setSelectedSubs([]);
  };

  const clearSelection = () => {
    setSelectedUnits([]);
    setSelectedSubs([]);
  };

  const availableWordCount = units.reduce((sum, unit) => {
    if (selectedUnits.includes(unit.id)) return sum + unit.totalWordCount;
    return (
      sum +
      unit.subsections
        .filter((sub) => selectedSubs.includes(sub.id))
        .reduce((subSum, sub) => subSum + sub.wordCount, 0)
    );
  }, 0);

  const createQuiz = async () => {
    setSaving(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const res = await fetch("/api/teacher/mixed-quiz", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          selectedUnitIds: selectedUnits,
          selectedSubsectionIds: selectedSubs,
          questionCount,
          direction,
          targetClassIds,
          dueDate: dueDate || null,
          timeLimitSec,
          isPublished: publish,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Karma quiz kaydedilemedi.");
      setSuccessMsg(
        publish
          ? `"${title}" yayınlandı. ${data.questionCount} soru oluşturuldu.`
          : `"${title}" taslak olarak kaydedildi.`
      );
      setTitle("");
      await load();
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : "Karma quiz kaydedilemedi.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="tmq-page">
      <header className="tmq-header">
        <div>
          <h1>Karma Kelime Çalışması</h1>
          <p>Birden fazla ünite ve alt bölümden tek bir quiz oluştur.</p>
        </div>
        <Link className="tmq-link" href="/ogretmen/hizli-kelime">
          Hızlı Kelime Yayınla
        </Link>
      </header>

      {errorMsg && (
        <div className="tmq-alert is-error"><AlertTriangle size={18} />{errorMsg}</div>
      )}
      {successMsg && (
        <div className="tmq-alert is-success"><CheckCircle2 size={18} />{successMsg}</div>
      )}

      {loading ? (
        <div className="tmq-empty"><Loader2 className="animate-spin" /> Yükleniyor...</div>
      ) : (
        <>
          <section className="tmq-card">
            <div className="tmq-card-head">
              <h2>1. Kaynakları Seç</h2>
              <div className="tmq-actions">
                <button type="button" onClick={selectAllUnits}>Tüm Üniteleri Seç</button>
                <button type="button" onClick={clearSelection}>Temizle</button>
              </div>
            </div>
            <div className="tmq-selection-summary">
              {selectedUnits.length + selectedSubs.length} seçim · {availableWordCount} uygun kelime
            </div>
            <div className="tmq-units">
              {units.map((unit) => {
                const full = selectedUnits.includes(unit.id);
                return (
                  <article key={unit.id} className={`tmq-unit ${full ? "is-full" : ""}`}>
                    <button
                      type="button"
                      className="tmq-unit-toggle"
                      onClick={() => toggleFullUnit(unit.id)}
                    >
                      {full ? <CheckSquare size={18} /> : <Square size={18} />}
                      <span>
                        <strong>{unit.title}</strong>
                        <small>{full ? "Tüm ünite seçildi" : `${unit.totalWordCount} kelime`}</small>
                      </span>
                    </button>
                    {!full && unit.subsections.length > 0 && (
                      <div className="tmq-subs">
                        {unit.subsections.map((sub) => {
                          const checked = selectedSubs.includes(sub.id);
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              className={checked ? "is-selected" : ""}
                              onClick={() => toggleSub(sub.id)}
                            >
                              {checked ? <CheckSquare size={15} /> : <Square size={15} />}
                              {sub.code} <span>{sub.wordCount}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>

          <section className="tmq-card">
            <h2>2. Quiz Ayarları</h2>
            <div className="tmq-form-grid">
              <label>
                Çalışma başlığı
                <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Örn. Karma Kelime 1" />
              </label>
              <label>
                Soru sayısı
                <input type="number" min={2} max={50} value={questionCount} onChange={(e) => setQuestionCount(Number(e.target.value))} />
              </label>
              <label>
                Soru yönü
                <select value={direction} onChange={(e) => setDirection(e.target.value as QuizDirection)}>
                  <option value="both">Karışık EN ↔ TR</option>
                  <option value="en_to_tr">İngilizce → Türkçe</option>
                  <option value="tr_to_en">Türkçe → İngilizce</option>
                </select>
              </label>
              <label>
                Süre (saniye)
                <input type="number" min={60} max={3600} value={timeLimitSec} onChange={(e) => setTimeLimitSec(Number(e.target.value))} />
              </label>
              <label>
                Son teslim
                <input type="datetime-local" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </label>
              <label className="tmq-check">
                <input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />
                Hemen öğrencilerle yayınla
              </label>
            </div>

            <div className="tmq-classes">
              <strong>Hedef sınıflar</strong>
              <span>Boş bırakılırsa tüm sınıflara yayınlanır.</span>
              <div>
                {classes.map((cls) => (
                  <label key={cls.id}>
                    <input
                      type="checkbox"
                      checked={targetClassIds.includes(cls.id)}
                      onChange={(e) =>
                        setTargetClassIds((prev) =>
                          e.target.checked
                            ? [...prev, cls.id]
                            : prev.filter((id) => id !== cls.id)
                        )
                      }
                    />
                    {cls.name}{cls.label ? ` · ${cls.label}` : ""}
                  </label>
                ))}
              </div>
            </div>

            <button
              type="button"
              className="tmq-save"
              disabled={saving || !title.trim() || selectedUnits.length + selectedSubs.length === 0}
              onClick={() => void createQuiz()}
            >
              {saving ? <Loader2 className="animate-spin" size={17} /> : <Save size={17} />}
              {publish ? "Kaydet ve Yayınla" : "Taslak Olarak Kaydet"}
            </button>
          </section>

          {quizzes.length > 0 && (
            <section className="tmq-card">
              <h2>Oluşturulan Karma Çalışmalar</h2>
              <div className="tmq-list">
                {quizzes.map((quiz) => (
                  <div key={quiz.id} className="tmq-list-item">
                    <div>
                      <strong>{quiz.title}</strong>
                      <span>{quiz.sourceSummary} · {quiz.questionCount} soru · {quiz.submissionCount} teslim</span>
                    </div>
                    <span className={quiz.isPublished ? "is-live" : ""}>
                      {quiz.isPublished ? "Yayında" : "Taslak"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </main>
  );
}
