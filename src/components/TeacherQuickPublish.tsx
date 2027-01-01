"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FileText,
  Layers,
  Loader2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useTeacherToast } from "@/components/TeacherToast";
import "./TeacherQuickPublish.css";

interface SubsectionItem {
  id: string;
  unit_id: string;
  code: string;
  title: string | null;
  order_index: number;
  is_published: boolean;
  wordCount: number;
  publishedWordCount: number;
}

interface UnitWithSubsections {
  id: string;
  title: string;
  description: string | null;
  order_index: number;
  approvedWordCount: number;
  subsections: SubsectionItem[];
}

interface PreviewWordRow {
  localId: string;
  english: string;
  turkish: string;
  existsInDb?: boolean;
}

interface ExistingWordRow {
  id: string;
  english: string;
  turkish: string;
  status: string;
}

interface InvalidRow {
  rowNumber: number;
  raw: string;
  reason: string;
}

export default function TeacherQuickPublish() {
  const { showToast } = useTeacherToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [loading, setLoading] = useState(true);
  const [units, setUnits] = useState<UnitWithSubsections[]>([]);
  const [selectedUnitId, setSelectedUnitId] = useState<string>("");
  const [selectedSubId, setSelectedSubId] = useState<string>("");

  const [newSubCode, setNewSubCode] = useState("");
  const [newSubTitle, setNewSubTitle] = useState("");
  const [creatingSub, setCreatingSub] = useState(false);

  const [isDragging, setIsDragging] = useState(false);
  const [parsing, setParsing] = useState(false);
  const [previewRows, setPreviewRows] = useState<PreviewWordRow[]>([]);
  const [invalidRows, setInvalidRows] = useState<InvalidRow[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [parsedMeta, setParsedMeta] = useState<{ filename: string; format: string } | null>(null);
  const [skipDuplicates, setSkipDuplicates] = useState(true);

  const [saving, setSaving] = useState(false);
  const [existingWords, setExistingWords] = useState<ExistingWordRow[]>([]);
  const [loadingWords, setLoadingWords] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (errorMsg) showToast("error", errorMsg);
  }, [errorMsg, showToast]);

  useEffect(() => {
    if (successMsg) showToast("success", successMsg);
  }, [successMsg, showToast]);

  const loadUnits = useCallback(async (keepUnitId?: string, keepSubId?: string) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/teacher/subsections");
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.migrationHint || data.error || "Üniteler yüklenemedi.");
        setLoading(false);
        return;
      }
      const list = (data.units ?? []) as UnitWithSubsections[];
      setUnits(list);
      const targetUnit =
        list.find((u) => u.id === (keepUnitId ?? selectedUnitId)) ?? list[0];
      if (targetUnit) {
        setSelectedUnitId(targetUnit.id);
        const targetSub =
          targetUnit.subsections.find((s) => s.id === (keepSubId ?? selectedSubId)) ??
          targetUnit.subsections[0];
        setSelectedSubId(targetSub?.id ?? "");
      }
    } catch {
      setErrorMsg("Sunucu bağlantısı kurulamadı.");
    } finally {
      setLoading(false);
    }
  }, [selectedSubId, selectedUnitId]);

  useEffect(() => {
    void loadUnits();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadExistingWords = useCallback(async (subId: string) => {
    if (!subId) {
      setExistingWords([]);
      return;
    }
    setLoadingWords(true);
    try {
      const res = await fetch(
        `/api/teacher/quick-publish/save?subsectionId=${encodeURIComponent(subId)}`
      );
      const data = await res.json();
      if (res.ok) {
        setExistingWords(data.words ?? []);
      }
    } catch {
      setExistingWords([]);
    } finally {
      setLoadingWords(false);
    }
  }, []);

  useEffect(() => {
    void loadExistingWords(selectedSubId);
  }, [selectedSubId, loadExistingWords]);

  const activeUnit = units.find((u) => u.id === selectedUnitId) ?? null;
  const activeSub =
    activeUnit?.subsections.find((s) => s.id === selectedSubId) ?? null;

  // Suggest next subsection code (e.g. 1A, 1B, 1C...)
  useEffect(() => {
    if (!activeUnit) return;
    const nextSlot = activeUnit.subsections.length + 1;
    if (nextSlot > 5) {
      setNewSubCode("");
      return;
    }
    const letter = String.fromCharCode(64 + nextSlot);
    const unitNum = activeUnit.order_index > 0 ? activeUnit.order_index : 1;
    const candidate = `${unitNum}${letter}`;
    const exists = activeUnit.subsections.some(
      (s) => s.code.toLowerCase() === candidate.toLowerCase()
    );
    setNewSubCode(exists ? letter : candidate);
  }, [activeUnit]);

  const handleSelectUnit = (unit: UnitWithSubsections) => {
    setSelectedUnitId(unit.id);
    setSelectedSubId(unit.subsections[0]?.id ?? "");
    setErrorMsg(null);
    setSuccessMsg(null);
    setPreviewRows([]);
    setInvalidRows([]);
    setWarnings([]);
    setParsedMeta(null);
  };

  const handleCreateSubsection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeUnit || !newSubCode.trim()) return;
    setCreatingSub(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/teacher/subsections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitId: activeUnit.id,
          code: newSubCode.trim(),
          title: newSubTitle.trim() || undefined,
          isPublished: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Alt bölüm oluşturulamadı.");
        return;
      }
      setNewSubTitle("");
      setSuccessMsg(`"${data.subsection.code}" alt bölümü oluşturuldu.`);
      await loadUnits(activeUnit.id, data.subsection.id);
    } catch {
      setErrorMsg("Bağlantı hatası oluştu.");
    } finally {
      setCreatingSub(false);
    }
  };

  const handleToggleSubPublish = async (sub: SubsectionItem) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/teacher/subsections", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: sub.id,
          isPublished: !sub.is_published,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Yayın durumu güncellenemedi.");
        return;
      }
      setSuccessMsg(
        !sub.is_published
          ? `"${sub.code}" alt bölümü yayınlandı. Öğrenciler artık görebilir.`
          : `"${sub.code}" alt bölümü yayından kaldırıldı.`
      );
      await loadUnits(activeUnit?.id, sub.id);
      await loadExistingWords(sub.id);
    } catch {
      setErrorMsg("Bağlantı hatası.");
    }
  };

  const handleDeleteSubsection = async (sub: SubsectionItem) => {
    if (
      !window.confirm(
        `"${sub.code}" alt bölümünü silmek istiyor musunuz? (Kelimeler ortak havuzda korunur, sadece bölüm bağlantısı kalkar.)`
      )
    ) {
      return;
    }
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/teacher/subsections?id=${encodeURIComponent(sub.id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Alt bölüm silinemedi.");
        return;
      }
      setSuccessMsg(`"${sub.code}" alt bölümü silindi.`);
      await loadUnits(activeUnit?.id, "");
    } catch {
      setErrorMsg("Bağlantı hatası.");
    }
  };

  const handleFileUpload = async (file: File) => {
    if (!activeUnit || !activeSub) {
      setErrorMsg("Önce bir ünite ve alt bölüm seçin.");
      return;
    }
    setParsing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    setWarnings([]);
    setInvalidRows([]);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("unitId", activeUnit.id);
      formData.append("subsectionId", activeSub.id);

      const res = await fetch("/api/teacher/quick-publish/parse", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Dosya okunamadı.");
        return;
      }

      setPreviewRows(data.words ?? []);
      setInvalidRows(data.invalidRows ?? []);
      setWarnings(data.warnings ?? []);
      setParsedMeta({ filename: data.filename, format: data.format });
    } catch {
      setErrorMsg("Dosya yüklenirken bağlantı hatası oluştu.");
    } finally {
      setParsing(false);
    }
  };

  const handleSaveAndPublish = async (publish: boolean) => {
    if (!activeUnit || !activeSub) {
      setErrorMsg("Ünite ve alt bölüm seçili olmalıdır.");
      return;
    }
    const valid = previewRows.filter(
      (r) => r.english.trim().length > 0 && r.turkish.trim().length > 0
    );
    if (valid.length === 0) {
      setErrorMsg("Kaydedilecek en az 1 İngilizce–Türkçe kelime ekleyin.");
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const res = await fetch("/api/teacher/quick-publish/save", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          unitId: activeUnit.id,
          subsectionId: activeSub.id,
          words: valid.map((w) => ({
            english: w.english.trim(),
            turkish: w.turkish.trim(),
          })),
          publish,
          skipDuplicates,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Kelimeler kaydedilemedi.");
        return;
      }

      setSuccessMsg(
        publish
          ? `${data.insertedCount} yeni kelime "${activeSub.code}" bölümüne kaydedildi ve yayınlandı!${
              data.skippedCount > 0 ? ` (${data.skippedCount} tekrar atlandı.)` : ""
            }`
          : `${data.insertedCount} yeni kelime taslak olarak kaydedildi.${
              data.skippedCount > 0 ? ` (${data.skippedCount} tekrar atlandı.)` : ""
            }`
      );
      setPreviewRows([]);
      setInvalidRows([]);
      setWarnings([]);
      setParsedMeta(null);
      await loadUnits(activeUnit.id, activeSub.id);
      await loadExistingWords(activeSub.id);
    } catch {
      setErrorMsg("Kayıt sırasında bağlantı hatası oluştu.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateExistingWord = async (word: ExistingWordRow) => {
    setErrorMsg(null);
    try {
      const res = await fetch("/api/teacher/words", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: word.id,
          english: word.english,
          turkish: word.turkish,
        }),
      });
      if (!res.ok) {
        const d = await res.json();
        setErrorMsg(d.error || "Kelime güncellenemedi.");
        return;
      }
      setSuccessMsg(`"${word.english}" güncellendi.`);
    } catch {
      setErrorMsg("Bağlantı hatası.");
    }
  };

  const handleDeleteExistingWord = async (id: string) => {
    setErrorMsg(null);
    try {
      const res = await fetch(`/api/teacher/words?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const d = await res.json();
        setErrorMsg(d.error || "Kelime silinemedi.");
        return;
      }
      setExistingWords((prev) => prev.filter((w) => w.id !== id));
      await loadUnits(activeUnit?.id, activeSub?.id);
    } catch {
      setErrorMsg("Bağlantı hatası.");
    }
  };

  const addEmptyPreviewRow = () => {
    setPreviewRows((prev) => [
      ...prev,
      { localId: `manual_${Date.now()}_${prev.length}`, english: "", turkish: "" },
    ]);
  };

  return (
    <div className="tqp-page">
      <div className="tqp-header">
        <div>
          <h1 className="tqp-title">Hızlı Kelime Yayınla</h1>
          <p className="tqp-subtitle">
            Word, PDF veya Excel dosyasından alt bölüm kelimelerini yükleyin, kontrol edip yayınlayın.
          </p>
        </div>
        <div className="tqp-header-links">
          <Link href="/ogretmen/karma-quiz" className="tqp-btn tqp-btn--lime">
            <Layers size={16} /> Karma Quiz Oluştur
          </Link>
          <Link href="/ogretmen/kelimeler" className="tqp-btn">
            Kelime Havuzu
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="tqp-alert is-error" role="alert">
          <AlertTriangle size={18} style={{ flexShrink: 0 }} />
          <span>{errorMsg}</span>
        </div>
      )}
      {successMsg && (
        <div className="tqp-alert is-success" role="status">
          <CheckCircle2 size={18} style={{ flexShrink: 0 }} />
          <span>{successMsg}</span>
        </div>
      )}

      {/* ADIM 1: ÜNİTE SEÇİMİ */}
      <section className="tqp-card">
        <div className="tqp-step-head">
          <span className="tqp-step-badge">1</span>
          <h2 className="tqp-step-title">Ünite Seçin</h2>
        </div>

        {loading ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700 }}>
            <Loader2 size={18} className="animate-spin" /> Üniteler yükleniyor...
          </div>
        ) : units.length === 0 ? (
          <div className="tqp-alert is-warn">
            Henüz ünite bulunamadı. Önce{" "}
            <Link href="/ogretmen/kelimeler" style={{ textDecoration: "underline" }}>
              Kelime Havuzu
            </Link>{" "}
            sayfasından ünite ekleyin.
          </div>
        ) : (
          <div className="tqp-unit-grid">
            {units.map((unit) => (
              <button
                key={unit.id}
                type="button"
                className={`tqp-unit-btn ${unit.id === selectedUnitId ? "is-active" : ""}`}
                onClick={() => handleSelectUnit(unit)}
              >
                <span className="tqp-unit-name">{unit.title}</span>
                <span className="tqp-unit-meta">
                  {unit.subsections.length}/5 bölüm · {unit.approvedWordCount} onaylı kelime
                </span>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* ADIM 2: ALT BÖLÜM SEÇİMİ */}
      {activeUnit && (
        <section className="tqp-card">
          <div className="tqp-step-head" style={{ justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="tqp-step-badge">2</span>
              <h2 className="tqp-step-title">
                Alt Bölüm Seçin ({activeUnit.title})
              </h2>
            </div>
            <span style={{ fontSize: 12, fontWeight: 800, color: "#5f584c" }}>
              {activeUnit.subsections.length} / 5 alt bölüm
            </span>
          </div>

          <div className="tqp-sub-row">
            {activeUnit.subsections.map((sub) => (
              <button
                key={sub.id}
                type="button"
                className={`tqp-sub-pill ${sub.id === selectedSubId ? "is-active" : ""}`}
                onClick={() => {
                  setSelectedSubId(sub.id);
                  setErrorMsg(null);
                }}
              >
                <span className="tqp-sub-code">
                  {sub.code}
                  <span
                    className={`tqp-status-dot ${sub.is_published ? "is-live" : ""}`}
                    title={sub.is_published ? "Yayında" : "Taslak"}
                  />
                </span>
                <span className="tqp-sub-info">
                  {sub.wordCount} kelime · {sub.is_published ? "Yayında" : "Taslak"}
                </span>
              </button>
            ))}
          </div>

          {activeSub && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              <button
                type="button"
                className="tqp-btn tqp-btn--sm"
                onClick={() => void handleToggleSubPublish(activeSub)}
              >
                {activeSub.is_published ? (
                  <>
                    <EyeOff size={14} /> Yayından Kaldır
                  </>
                ) : (
                  <>
                    <Eye size={14} /> Bölümü Yayınla
                  </>
                )}
              </button>
              <button
                type="button"
                className="tqp-btn tqp-btn--sm tqp-btn--danger"
                onClick={() => void handleDeleteSubsection(activeSub)}
              >
                <Trash2 size={14} /> {activeSub.code} Bölümünü Sil
              </button>
            </div>
          )}

          {activeUnit.subsections.length < 5 && (
            <form className="tqp-inline-form" onSubmit={handleCreateSubsection}>
              <input
                type="text"
                className="tqp-input"
                placeholder="Kod (ör: 1A)"
                value={newSubCode}
                onChange={(e) => setNewSubCode(e.target.value)}
                maxLength={16}
                style={{ width: 110 }}
                required
              />
              <input
                type="text"
                className="tqp-input"
                placeholder="Bölüm başlığı (isteğe bağlı)"
                value={newSubTitle}
                onChange={(e) => setNewSubTitle(e.target.value)}
                style={{ flex: 1, minWidth: 180 }}
              />
              <button
                type="submit"
                className="tqp-btn tqp-btn--lime tqp-btn--sm"
                disabled={creatingSub || !newSubCode.trim()}
              >
                {creatingSub ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
                Alt Bölüm Ekle
              </button>
            </form>
          )}
        </section>
      )}

      {/* ADIM 3: DOSYA YÜKLEME */}
      {activeUnit && activeSub && (
        <section className="tqp-card">
          <div className="tqp-step-head">
            <span className="tqp-step-badge">3</span>
            <h2 className="tqp-step-title">
              Dosya Yükle → {activeUnit.title} / {activeSub.code}
            </h2>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".docx,.doc,.pdf,.xlsx,.xls"
            style={{ display: "none" }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleFileUpload(f);
              e.target.value = "";
            }}
          />

          <div
            className={`tqp-dropzone ${isDragging ? "is-dragging" : ""}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void handleFileUpload(f);
            }}
          >
            {parsing ? (
              <>
                <Loader2 size={32} className="animate-spin" color="#FF7139" />
                <strong>Dosya okunuyor ve kelimeler ayrıştırılıyor...</strong>
              </>
            ) : (
              <>
                <Upload size={32} color="#FF7139" />
                <strong style={{ fontSize: 15 }}>
                  Dosyayı buraya sürükleyin veya tıklayıp seçin
                </strong>
                <div style={{ display: "flex", gap: 12, fontSize: 12, fontWeight: 700, color: "#5f584c" }}>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <FileText size={14} /> Word (.docx / .doc)
                  </span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <FileText size={14} /> PDF (.pdf)
                  </span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
                    <FileSpreadsheet size={14} /> Excel (.xlsx / .xls)
                  </span>
                </div>
                <span style={{ fontSize: 11.5, color: "#7c7466" }}>
                  Maks. 10 MB · Tablo, liste veya &quot;kelime - anlam&quot; biçimleri otomatik tanınır.
                </span>
              </>
            )}
          </div>

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button type="button" className="tqp-btn tqp-btn--sm" onClick={addEmptyPreviewRow}>
              <Plus size={14} /> Manuel Kelime Satırı Ekle
            </button>
          </div>
        </section>
      )}

      {/* ADIM 4 & 5: ÖNİZLEME, DOĞRULAMA & YAYINLAMA */}
      {previewRows.length > 0 && activeUnit && activeSub && (
        <section className="tqp-card">
          <div className="tqp-step-head" style={{ justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span className="tqp-step-badge">4</span>
              <h2 className="tqp-step-title">
                Önizleme ve Doğrulama ({previewRows.length} kelime)
                {parsedMeta ? ` · ${parsedMeta.filename}` : ""}
              </h2>
            </div>
            <button type="button" className="tqp-btn tqp-btn--sm" onClick={addEmptyPreviewRow}>
              <Plus size={14} /> Satır Ekle
            </button>
          </div>

          {warnings.map((w, idx) => (
            <div key={idx} className="tqp-alert is-warn">
              <AlertTriangle size={16} style={{ flexShrink: 0 }} />
              <span>{w}</span>
            </div>
          ))}

          {invalidRows.length > 0 && (
            <div className="tqp-alert is-warn" style={{ flexDirection: "column" }}>
              <strong>Atlanan / Eksik Satırlar ({invalidRows.length}):</strong>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5 }}>
                {invalidRows.slice(0, 8).map((r, i) => (
                  <li key={i}>
                    Satır {r.rowNumber}: &quot;{r.raw}&quot; — {r.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="tqp-table-wrap">
            <table className="tqp-table">
              <thead>
                <tr>
                  <th style={{ width: 42 }}>#</th>
                  <th>İngilizce Kelime</th>
                  <th>Türkçe Anlam</th>
                  <th style={{ width: 120 }}>Durum</th>
                  <th style={{ width: 64 }}>Sil</th>
                </tr>
              </thead>
              <tbody>
                {previewRows.map((row, idx) => (
                  <tr key={row.localId} className={row.existsInDb ? "is-duplicate" : ""}>
                    <td style={{ fontWeight: 700, color: "#6e6759" }}>{idx + 1}</td>
                    <td>
                      <input
                        type="text"
                        className="tqp-input"
                        style={{ width: "100%" }}
                        value={row.english}
                        onChange={(e) =>
                          setPreviewRows((prev) =>
                            prev.map((item) =>
                              item.localId === row.localId
                                ? { ...item, english: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder="English"
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="tqp-input"
                        style={{ width: "100%" }}
                        value={row.turkish}
                        onChange={(e) =>
                          setPreviewRows((prev) =>
                            prev.map((item) =>
                              item.localId === row.localId
                                ? { ...item, turkish: e.target.value }
                                : item
                            )
                          )
                        }
                        placeholder="Türkçe"
                      />
                    </td>
                    <td>
                      {row.existsInDb ? (
                        <span className="tqp-badge is-dup">Zaten kayıtlı</span>
                      ) : (
                        <span className="tqp-badge is-new">Yeni</span>
                      )}
                    </td>
                    <td>
                      <button
                        type="button"
                        className="tqp-btn tqp-btn--sm tqp-btn--danger"
                        onClick={() =>
                          setPreviewRows((prev) =>
                            prev.filter((item) => item.localId !== row.localId)
                          )
                        }
                        aria-label="Satırı sil"
                      >
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="tqp-actions-bar">
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8, fontSize: 13, fontWeight: 700 }}>
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
              />
              Bu bölümde zaten kayıtlı olan kelimeleri atla
            </label>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <button
                type="button"
                className="tqp-btn"
                disabled={saving}
                onClick={() => void handleSaveAndPublish(false)}
              >
                Taslak Kaydet
              </button>
              <button
                type="button"
                className="tqp-btn tqp-btn--primary"
                disabled={saving}
                onClick={() => void handleSaveAndPublish(true)}
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                Kaydet ve Yayınla ({activeSub.code})
              </button>
            </div>
          </div>
        </section>
      )}

      {/* MEVCUT ALT BÖLÜM KELİMELERİ */}
      {activeSub && (
        <section className="tqp-card">
          <div className="tqp-step-head" style={{ justifyContent: "space-between" }}>
            <h2 className="tqp-step-title">
              {activeSub.code} Bölümündeki Kayıtlı Kelimeler ({existingWords.length})
            </h2>
            <span className={`tqp-badge ${activeSub.is_published ? "is-new" : "is-draft"}`}>
              {activeSub.is_published ? "Öğrencilere Açık" : "Taslak (Gizli)"}
            </span>
          </div>

          {loadingWords ? (
            <div style={{ fontSize: 13, fontWeight: 700 }}>Kelimeler yükleniyor...</div>
          ) : existingWords.length === 0 ? (
            <p style={{ margin: 0, fontSize: 13.5, color: "#6e6759", fontWeight: 600 }}>
              Bu alt bölümde henüz kayıtlı kelime yok. Yukarıdan dosya yükleyerek veya manuel ekleyerek başlayabilirsiniz.
            </p>
          ) : (
            <div className="tqp-table-wrap">
              <table className="tqp-table">
                <thead>
                  <tr>
                    <th>İngilizce</th>
                    <th>Türkçe</th>
                    <th style={{ width: 100 }}>Durum</th>
                    <th style={{ width: 130 }}>İşlem</th>
                  </tr>
                </thead>
                <tbody>
                  {existingWords.map((w) => (
                    <tr key={w.id}>
                      <td>
                        <input
                          type="text"
                          className="tqp-input"
                          style={{ width: "100%" }}
                          value={w.english}
                          onChange={(e) =>
                            setExistingWords((prev) =>
                              prev.map((item) =>
                                item.id === w.id ? { ...item, english: e.target.value } : item
                              )
                            )
                          }
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          className="tqp-input"
                          style={{ width: "100%" }}
                          value={w.turkish}
                          onChange={(e) =>
                            setExistingWords((prev) =>
                              prev.map((item) =>
                                item.id === w.id ? { ...item, turkish: e.target.value } : item
                              )
                            )
                          }
                        />
                      </td>
                      <td>
                        <span className={`tqp-badge ${w.status === "approved" ? "is-new" : "is-draft"}`}>
                          {w.status === "approved" ? "Yayında" : "Taslak"}
                        </span>
                      </td>
                      <td style={{ display: "flex", gap: 6 }}>
                        <button
                          type="button"
                          className="tqp-btn tqp-btn--sm"
                          onClick={() => void handleUpdateExistingWord(w)}
                        >
                          Kaydet
                        </button>
                        <button
                          type="button"
                          className="tqp-btn tqp-btn--sm tqp-btn--danger"
                          onClick={() => void handleDeleteExistingWord(w.id)}
                          aria-label="Kelimeyi sil"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
