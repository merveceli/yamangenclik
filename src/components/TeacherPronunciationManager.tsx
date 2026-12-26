"use client";

import { useMemo, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Loader2,
  Plus,
  Search,
  Trash2,
  Volume2,
} from "lucide-react";
import { UNIT_LESSONS } from "@/data/unitLessons";
import type { TeacherPronunciationWord } from "@/lib/pronunciation-pack";
import "./TeacherPronunciationManager.css";

export default function TeacherPronunciationManager({
  initialWords,
}: {
  initialWords: TeacherPronunciationWord[];
}) {
  const [words, setWords] = useState<TeacherPronunciationWord[]>(initialWords);
  const [customInput, setCustomInput] = useState("");
  const [customTurkish, setCustomTurkish] = useState("");
  const [activeUnitSlug, setActiveUnitSlug] = useState<string>(
    UNIT_LESSONS[0].slug
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const activeUnit =
    UNIT_LESSONS.find((u) => u.slug === activeUnitSlug) ?? UNIT_LESSONS[0];

  const assignedKeySet = useMemo(() => {
    return new Set(words.map((w) => w.english.trim().toLowerCase()));
  }, [words]);

  const filteredUnitWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeUnit.vocabulary;
    return activeUnit.vocabulary.filter(
      (item) =>
        item.en.toLowerCase().includes(q) || item.tr.toLowerCase().includes(q)
    );
  }, [activeUnit, searchQuery]);

  const speakPreview = (text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "en-US";
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
    } catch {
      // optional
    }
  };

  async function handleAddCustom(e: React.FormEvent) {
    e.preventDefault();
    if (!customInput.trim() || saving) return;

    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/teacher/pronunciation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_custom",
          input: customInput,
          turkish: customTurkish,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        addedCount?: number;
        words?: TeacherPronunciationWord[];
      };
      if (!res.ok || !data.ok) {
        setNotice({
          type: "err",
          text: data.error ?? "Kelime eklenirken hata oluştu.",
        });
        return;
      }
      setWords(data.words ?? []);
      setCustomInput("");
      setCustomTurkish("");
      setNotice({
        type: "ok",
        text: `${data.addedCount ?? 1} kelime telaffuz listesine eklendi.`,
      });
    } catch {
      setNotice({
        type: "err",
        text: "Bağlantı hatası. Lütfen tekrar deneyin.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleUnitWord(item: {
    en: string;
    tr: string;
    phonetic?: string;
    example?: string;
  }) {
    const key = item.en.trim().toLowerCase();
    if (busyKey) return;
    setBusyKey(key);
    setNotice(null);

    try {
      const res = await fetch("/api/teacher/pronunciation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggle_unit_word",
          word: {
            english: item.en,
            turkish: item.tr,
            unitSlug: activeUnit.slug,
            unitLabel: `${activeUnit.number}. ${activeUnit.titleTr}`,
            phonetic: item.phonetic ?? null,
            exampleSentence: item.example ?? null,
          },
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        mode?: "added" | "removed";
        error?: string;
        words?: TeacherPronunciationWord[];
      };
      if (!res.ok || !data.ok) {
        setNotice({
          type: "err",
          text: data.error ?? "Güncelleme yapılamadı.",
        });
        return;
      }
      setWords(data.words ?? []);
      setNotice({
        type: "ok",
        text:
          data.mode === "removed"
            ? `"${item.en}" listeden çıkarıldı.`
            : `"${item.en}" telaffuz listesine eklendi.`,
      });
    } catch {
      setNotice({
        type: "err",
        text: "Bağlantı hatası. Tekrar deneyin.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleRemove(english: string) {
    const key = english.trim().toLowerCase();
    if (busyKey) return;
    setBusyKey(key);
    setNotice(null);
    try {
      const res = await fetch("/api/teacher/pronunciation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "remove", english }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        words?: TeacherPronunciationWord[];
      };
      if (!res.ok || !data.ok) {
        setNotice({ type: "err", text: data.error ?? "Silinemedi." });
        return;
      }
      setWords(data.words ?? []);
    } catch {
      setNotice({ type: "err", text: "Bağlantı hatası." });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleClearAll() {
    if (words.length === 0 || saving) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch("/api/teacher/pronunciation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "clear_all" }),
      });
      const data = (await res.json()) as { ok?: boolean; words?: TeacherPronunciationWord[] };
      if (res.ok && data.ok) {
        setWords([]);
        setNotice({ type: "ok", text: "Telaffuz listesi temizlendi." });
      }
    } catch {
      setNotice({ type: "err", text: "Bağlantı hatası." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="tpm-root">
      {notice && (
        <div
          className={`tpm-alert ${
            notice.type === "ok" ? "tpm-alert--ok" : "tpm-alert--err"
          }`}
          role="status"
        >
          {notice.type === "ok" ? (
            <CheckCircle2 size={17} />
          ) : (
            <AlertCircle size={17} />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="tpm-grid">
        {/* Left: Custom Word Form */}
        <section className="tpm-card" aria-label="Özel kelime ekle">
          <div>
            <h2 className="tpm-card-title">Özel Kelime Ekle</h2>
            <p className="tpm-card-sub">
              Kelimeleri tek tek veya virgülle ayırarak topluca ekleyebilirsiniz.
            </p>
          </div>

          <form className="tpm-form" onSubmit={handleAddCustom}>
            <label htmlFor="tpm-custom-words" className="tpm-label">
              İngilizce Kelimeler
            </label>
            <textarea
              id="tpm-custom-words"
              className="tpm-textarea"
              value={customInput}
              onChange={(e) => setCustomInput(e.target.value)}
              placeholder={"Örnek: library, notebook, teacher\nveya: apple - elma, cat - kedi"}
            />
            <p className="tpm-hint">
              İpucu: Türkçe anlamını &ldquo;kelime - anlam&rdquo; biçiminde veya aşağıdaki alana yazabilirsiniz.
            </p>

            <label htmlFor="tpm-custom-tr" className="tpm-label">
              Türkçe Anlamı (Tek kelime için isteğe bağlı)
            </label>
            <input
              id="tpm-custom-tr"
              type="text"
              className="tpm-input"
              value={customTurkish}
              onChange={(e) => setCustomTurkish(e.target.value)}
              placeholder="Örn: kütüphane"
            />

            <button
              type="submit"
              className="tpm-primary-btn"
              disabled={saving || !customInput.trim()}
            >
              {saving ? (
                <>
                  <Loader2 size={17} className="animate-spin" />
                  Kaydediliyor...
                </>
              ) : (
                <>
                  <Plus size={18} />
                  Telaffuz Listesine Ekle
                </>
              )}
            </button>
          </form>
        </section>

        {/* Right: Active Teacher List */}
        <section className="tpm-card" aria-label="Aktif telaffuz listesi">
          <div className="tpm-card-head">
            <div>
              <h2 className="tpm-card-title">Telaffuz Testi Kelimeleri</h2>
              <p className="tpm-card-sub">
                Öğrenciler &ldquo;Öğretmenin Belirledikleri&rdquo; ve &ldquo;Tümü&rdquo; ekranında bu kelimeleri görür.
              </p>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span className="tpm-count-badge">{words.length} Kelime</span>
              {words.length > 0 && (
                <button
                  type="button"
                  className="tpm-ghost-btn"
                  onClick={handleClearAll}
                  disabled={saving}
                >
                  Temizle
                </button>
              )}
            </div>
          </div>

          {words.length === 0 ? (
            <div className="tpm-empty">
              Henüz özel telaffuz kelimesi eklenmedi. Sol taraftan kelime yazabilir
              veya aşağıdan ünite kelimelerini tek tıkla ekleyebilirsiniz.
            </div>
          ) : (
            <div className="tpm-assigned-list">
              {words.map((w) => (
                <div key={w.id} className="tpm-word-row">
                  <div className="tpm-word-info">
                    <span className="tpm-word-en">{w.english}</span>
                    <span className="tpm-word-meta">
                      {w.turkish || "Anlam girilmedi"} ·{" "}
                      {w.source === "unit"
                        ? w.unitLabel ?? "Ünite kelimesi"
                        : "Özel kelime"}
                    </span>
                  </div>
                  <div className="tpm-row-actions">
                    <button
                      type="button"
                      className="tpm-icon-btn"
                      onClick={() => speakPreview(w.english)}
                      aria-label={`${w.english} kelimesini dinle`}
                    >
                      <Volume2 size={16} />
                    </button>
                    <button
                      type="button"
                      className="tpm-icon-btn tpm-icon-btn--danger"
                      onClick={() => void handleRemove(w.english)}
                      disabled={busyKey === w.english.trim().toLowerCase()}
                      aria-label={`${w.english} kelimesini kaldır`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Bottom: 5 Units Picker */}
      <section className="tpm-card" aria-label="Ünite kelimelerinden ekle">
        <div className="tpm-card-head">
          <div>
            <h2 className="tpm-card-title">Ünite Kelimelerinden Ekle</h2>
            <p className="tpm-card-sub">
              5 aktif üniteden dilediğiniz kelimeleri &ldquo;Telaffuza Ekle&rdquo; butonuyla listeye dahil edin.
            </p>
          </div>
          <div style={{ position: "relative", minWidth: 210 }}>
            <Search
              size={15}
              style={{
                position: "absolute",
                left: 11,
                top: "50%",
                transform: "translateY(-50%)",
                color: "#6b6159",
              }}
            />
            <input
              type="text"
              className="tpm-input"
              style={{ paddingLeft: 34, minHeight: 40 }}
              placeholder="Kelime ara..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
        </div>

        <div className="tpm-unit-tabs" role="tablist" aria-label="Ünite seçimi">
          {UNIT_LESSONS.map((unit) => (
            <button
              key={unit.slug}
              type="button"
              role="tab"
              aria-selected={unit.slug === activeUnitSlug}
              className={`tpm-unit-tab${
                unit.slug === activeUnitSlug ? " tpm-unit-tab--active" : ""
              }`}
              onClick={() => setActiveUnitSlug(unit.slug)}
            >
              {unit.number}. {unit.titleTr}
            </button>
          ))}
        </div>

        <div className="tpm-unit-grid">
          {filteredUnitWords.map((item) => {
            const key = item.en.trim().toLowerCase();
            const isAdded = assignedKeySet.has(key);
            const isBusy = busyKey === key;
            return (
              <div
                key={item.id}
                className={`tpm-unit-word-card${
                  isAdded ? " tpm-unit-word-card--selected" : ""
                }`}
              >
                <div className="tpm-word-info">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 8,
                    }}
                  >
                    <span className="tpm-word-en">{item.en}</span>
                    <button
                      type="button"
                      className="tpm-icon-btn"
                      style={{ width: 32, height: 32 }}
                      onClick={() => speakPreview(item.en)}
                      aria-label={`${item.en} dinle`}
                    >
                      <Volume2 size={14} />
                    </button>
                  </div>
                  <span className="tpm-word-meta">{item.tr}</span>
                  {item.phonetic && (
                    <span className="tpm-word-meta" style={{ color: "#a94f26" }}>
                      {item.phonetic}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className={`tpm-toggle-btn${
                    isAdded ? " tpm-toggle-btn--active" : ""
                  }`}
                  onClick={() => void handleToggleUnitWord(item)}
                  disabled={isBusy}
                >
                  {isBusy ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : isAdded ? (
                    <Check size={15} />
                  ) : (
                    <Plus size={15} />
                  )}
                  {isAdded ? "Eklendi" : "Telaffuza Ekle"}
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
