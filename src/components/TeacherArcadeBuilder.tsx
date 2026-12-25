"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Gamepad2,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
  X,
} from "lucide-react";
import { UNIT_LESSONS } from "@/data/unitLessons";
import type { Difficulty, Word } from "@/games/types";
import {
  ARCADE_GAME_OPTIONS,
  type ArcadeGamePack,
  type ArcadeGameTargetSlug,
} from "@/lib/games/arcade-pack-shared";

export interface BuilderClassItem {
  id: string;
  name: string;
  label: string | null;
}

export interface BuilderDbUnit {
  id: string;
  title: string;
  order_index: number;
  wordCount: number;
}

export interface BuilderDbWord {
  id: string;
  en: string;
  tr: string;
  unitId: string | null;
  unitTitle: string;
}

type WordSourceTab = "unit" | "pool" | "custom";

function parseBulkLines(raw: string): Word[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out: Word[] = [];
  const seen = new Set<string>();

  lines.forEach((line, idx) => {
    const parts = line.split(/\s*(?:[-–—:=;\t]|,(?=\s*\S))\s*/);
    if (parts.length < 2) return;
    const en = parts[0].trim();
    const tr = parts.slice(1).join(" ").trim();
    if (!en || !tr) return;
    const key = en.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push({
      id: `paste_${Date.now()}_${idx}`,
      en,
      tr,
      category: "Özel Liste",
    });
  });

  return out;
}

function getGameLabel(slug: ArcadeGameTargetSlug): string {
  return (
    ARCADE_GAME_OPTIONS.find((opt) => opt.slug === slug)?.label ??
    "Tüm Mobil Oyunlar"
  );
}

const DIFFICULTY_LABELS: Record<Difficulty, string> = {
  easy: "Kolay",
  medium: "Orta",
  hard: "Zor",
};

export default function TeacherArcadeBuilder({
  initialClasses,
  initialUnits,
  initialDbWords,
  initialPacks,
}: {
  initialClasses: BuilderClassItem[];
  initialUnits: BuilderDbUnit[];
  initialDbWords: BuilderDbWord[];
  initialPacks: ArcadeGamePack[];
}) {
  // Sync state
  const [dbUnits, setDbUnits] = useState<BuilderDbUnit[]>(initialUnits);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Builder form state
  const [title, setTitle] = useState("");
  const [gameSlug, setGameSlug] = useState<ArcadeGameTargetSlug>("all");
  const [unitSlug, setUnitSlug] = useState<string>(UNIT_LESSONS[0].slug);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [targetClassIds, setTargetClassIds] = useState<string[]>([]);
  const [useAsDefault, setUseAsDefault] = useState(true);
  const [isPublished, setIsPublished] = useState(true);
  const [notes, setNotes] = useState("");
  const [selectedWords, setSelectedWords] = useState<Word[]>([]);

  // Word picker state
  const [sourceTab, setSourceTab] = useState<WordSourceTab>("unit");
  const [pickerUnitSlug, setPickerUnitSlug] = useState<string>(
    UNIT_LESSONS[0].slug
  );
  const [pickerSubTopic, setPickerSubTopic] = useState<string>("Tümü");
  const [poolSearch, setPoolSearch] = useState("");
  const [poolUnitFilter, setPoolUnitFilter] = useState<string>("all");
  const [singleEn, setSingleEn] = useState("");
  const [singleTr, setSingleTr] = useState("");
  const [bulkText, setBulkText] = useState("");

  // Save & list state
  const [saving, setSaving] = useState(false);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [packs, setPacks] = useState<ArcadeGamePack[]>(initialPacks);
  const [busyPackId, setBusyPackId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const selectedEnSet = useMemo(
    () => new Set(selectedWords.map((w) => w.en.trim().toLowerCase())),
    [selectedWords]
  );

  const activePickerLesson = useMemo(
    () =>
      UNIT_LESSONS.find((u) => u.slug === pickerUnitSlug) ?? UNIT_LESSONS[0],
    [pickerUnitSlug]
  );

  const pickerTopics = useMemo(
    () => ["Tümü", ...activePickerLesson.vocabTopics],
    [activePickerLesson]
  );

  const filteredUnitVocab = useMemo(() => {
    return activePickerLesson.vocabulary.filter(
      (w) => pickerSubTopic === "Tümü" || w.topic === pickerSubTopic
    );
  }, [activePickerLesson, pickerSubTopic]);

  const filteredPoolWords = useMemo(() => {
    const q = poolSearch.trim().toLowerCase();
    return initialDbWords.filter((w) => {
      if (poolUnitFilter !== "all" && w.unitId !== poolUnitFilter) return false;
      if (!q) return true;
      return (
        w.en.toLowerCase().includes(q) ||
        w.tr.toLowerCase().includes(q) ||
        w.unitTitle.toLowerCase().includes(q)
      );
    });
  }, [initialDbWords, poolSearch, poolUnitFilter]);

  const classMap = useMemo(
    () =>
      new Map(
        initialClasses.map((c) => [c.id, c.label || c.name || "Sınıf"])
      ),
    [initialClasses]
  );

  const addWords = (items: Word[]) => {
    setSelectedWords((prev) => {
      const seen = new Set(prev.map((w) => w.en.trim().toLowerCase()));
      const next = [...prev];
      for (const item of items) {
        const key = item.en.trim().toLowerCase();
        if (!key || !item.tr.trim() || seen.has(key)) continue;
        seen.add(key);
        next.push(item);
      }
      return next;
    });
  };

  const toggleWord = (item: Word) => {
    const key = item.en.trim().toLowerCase();
    if (selectedEnSet.has(key)) {
      setSelectedWords((prev) =>
        prev.filter((w) => w.en.trim().toLowerCase() !== key)
      );
    } else {
      addWords([item]);
    }
  };

  const removeWord = (en: string) => {
    const key = en.trim().toLowerCase();
    setSelectedWords((prev) =>
      prev.filter((w) => w.en.trim().toLowerCase() !== key)
    );
  };

  const toggleClassId = (id: string) => {
    setTargetClassIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleSyncUnits = async (seedWords: boolean) => {
    setSyncing(true);
    setSyncError(null);
    setSyncMessage(null);
    try {
      const res = await fetch("/api/teacher/units/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seedWords }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        createdUnitsCount?: number;
        addedWordsCount?: number;
        units?: Array<{ id: string; title: string; order_index: number }>;
      };
      if (!res.ok) {
        setSyncError(data.error ?? "Üniteler senkronize edilemedi.");
        return;
      }

      if (Array.isArray(data.units)) {
        const prevCounts = new Map(dbUnits.map((u) => [u.id, u.wordCount]));
        setDbUnits(
          data.units.map((u) => ({
            id: u.id,
            title: u.title,
            order_index: u.order_index,
            wordCount: prevCounts.get(u.id) ?? 0,
          }))
        );
      }

      const parts: string[] = [];
      if ((data.createdUnitsCount ?? 0) > 0) {
        parts.push(`${data.createdUnitsCount} yeni ünite oluşturuldu`);
      } else {
        parts.push("5 ünite zaten mevcut");
      }
      if (seedWords) {
        parts.push(`${data.addedWordsCount ?? 0} hazır kelime havuza aktarıldı`);
      }
      setSyncMessage(parts.join(" · ") + ".");
    } catch {
      setSyncError("Sunucuya ulaşılamadı. Tekrar deneyin.");
    } finally {
      setSyncing(false);
    }
  };

  const handleAddSingle = () => {
    const en = singleEn.trim();
    const tr = singleTr.trim();
    if (!en || !tr) return;
    addWords([
      {
        id: `manual_${Date.now()}`,
        en,
        tr,
        category: "Özel Liste",
      },
    ]);
    setSingleEn("");
    setSingleTr("");
  };

  const handleAddBulk = () => {
    const parsed = parseBulkLines(bulkText);
    if (parsed.length === 0) {
      setFormError("Her satıra 'apple - elma' formatında kelime yazın.");
      return;
    }
    setFormError(null);
    addWords(parsed);
    setBulkText("");
  };

  const handleSavePack = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormMessage(null);

    if (!title.trim()) {
      setFormError("Lütfen oyun için bir başlık yazın.");
      return;
    }
    if (selectedWords.length < 4) {
      setFormError("Bir oyun paketi için en az 4 kelime seçmelisiniz.");
      return;
    }

    const matchedLesson = UNIT_LESSONS.find((u) => u.slug === unitSlug);
    const matchedDbUnit = matchedLesson
      ? dbUnits.find(
          (u) =>
            u.order_index === matchedLesson.number ||
            u.title.toLowerCase().includes(matchedLesson.titleEn.toLowerCase())
        )
      : undefined;

    setSaving(true);
    try {
      const res = await fetch("/api/teacher/games", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          gameSlug,
          unitSlug: unitSlug === "none" ? null : unitSlug,
          unitId: matchedDbUnit?.id ?? null,
          difficulty,
          useAsDefault,
          isPublished,
          targetClassIds,
          notes: notes.trim(),
          words: selectedWords,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        pack?: ArcadeGamePack;
      };
      if (!res.ok || !data.pack) {
        setFormError(data.error ?? "Oyun kaydedilemedi.");
        return;
      }

      setPacks((prev) => {
        const nextList = prev.map((p) => {
          if (
            data.pack?.payload.useAsDefault &&
            p.payload.useAsDefault &&
            p.payload.gameSlug === data.pack.payload.gameSlug
          ) {
            return { ...p, payload: { ...p.payload, useAsDefault: false } };
          }
          return p;
        });
        return [data.pack!, ...nextList];
      });

      setFormMessage(
        `"${data.pack.title}" kaydedildi ve ${data.pack.payload.words.length} kelimeyle hazır!`
      );
      setTitle("");
      setNotes("");
      setSelectedWords([]);
    } catch {
      setFormError("Bağlantı hatası. Tekrar deneyin.");
    } finally {
      setSaving(false);
    }
  };

  const handlePatchPack = async (
    pack: ArcadeGamePack,
    updates: { isPublished?: boolean; useAsDefault?: boolean }
  ) => {
    setBusyPackId(pack.id);
    try {
      const res = await fetch("/api/teacher/games", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pack.id, ...updates }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        pack?: ArcadeGamePack;
      };
      if (res.ok && data.pack) {
        setPacks((prev) =>
          prev.map((p) => {
            if (p.id === data.pack!.id) return data.pack!;
            if (
              updates.useAsDefault &&
              p.payload.useAsDefault &&
              p.payload.gameSlug === data.pack!.payload.gameSlug
            ) {
              return { ...p, payload: { ...p.payload, useAsDefault: false } };
            }
            return p;
          })
        );
      }
    } finally {
      setBusyPackId(null);
    }
  };

  const handleDeletePack = async (id: string) => {
    setBusyPackId(id);
    try {
      const res = await fetch(`/api/teacher/games?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setPacks((prev) => prev.filter((p) => p.id !== id));
        setConfirmDeleteId(null);
      }
    } finally {
      setBusyPackId(null);
    }
  };

  const syncedUnitNumbers = new Set(dbUnits.map((u) => u.order_index));

  return (
    <main className="min-h-screen bg-[#F6F3EA] text-[#202020] pb-16">
      <header className="bg-[#202020] text-[#F6F3EA] px-6 py-5 border-b border-black">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              href="/ogretmen"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#C5EF54] hover:underline"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Öğretmen Paneline Dön
            </Link>
            <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2.5">
              <Gamepad2 className="w-6 h-6 text-[#FF7139]" />
              Oyun Hazırla (Arcade Planet)
            </h1>
            <p className="text-xs text-white/70 font-medium">
              Mobil oyunlardaki kelimeleri sen belirle, 5 üniteyi tek tıkla
              senkronize et ve sınıflara özel oyun görevleri yayınla.
            </p>
          </div>
          <Link
            href="/ogretmen/kelimeler"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/15"
          >
            <Layers className="w-4 h-4" />
            Kelime Havuzunu Yönet
          </Link>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* 1. UNIT SYNC BANNER */}
        <section className="rounded-3xl bg-[#202020] text-[#F6F3EA] p-5 sm:p-6 border-2 border-[#202020] shadow-[6px_6px_0_rgba(255,113,57,0.3)] space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#C5EF54]">
                <Sparkles className="w-4 h-4" />
                5. Sınıf Resmi Ünite Kurulumu
              </div>
              <h2 className="text-lg font-black text-white">
                Veritabanı Ünite Durumu ({dbUnits.length} ünite kayıtlı)
              </h2>
              <p className="text-xs text-white/75 font-medium max-w-2xl">
                School Life, Classroom Life, Personal Life, Family Life ve Life
                in the Neighbourhood ünitelerini tek tıkla oluşturabilir veya
                200&apos;den fazla hazır müfredat kelimesini onaylı olarak ortak
                havuza aktarabilirsiniz.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 shrink-0">
              <button
                type="button"
                disabled={syncing}
                onClick={() => handleSyncUnits(false)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#202020] hover:bg-[#F6F3EA] disabled:opacity-60 text-xs font-black transition-colors"
              >
                <RefreshCw className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`} />
                5 Üniteyi Oluştur
              </button>
              <button
                type="button"
                disabled={syncing}
                onClick={() => handleSyncUnits(true)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF7139] hover:bg-[#eb612a] disabled:opacity-60 text-[#202020] text-xs font-black transition-colors"
              >
                <Plus className="w-4 h-4" />
                5 Ünite + Hazır Kelimeleri Havuza Aktar
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
            {UNIT_LESSONS.map((lesson) => {
              const matched = dbUnits.find(
                (u) =>
                  u.order_index === lesson.number ||
                  u.title.toLowerCase().includes(lesson.titleEn.toLowerCase())
              );
              const exists = Boolean(matched || syncedUnitNumbers.has(lesson.number));
              return (
                <div
                  key={lesson.slug}
                  className="rounded-2xl bg-white/10 border border-white/15 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-black text-[#C5EF54]">
                      {lesson.number}. Ünite
                    </span>
                    <span
                      className={`text-[10px] font-black px-2 py-0.5 rounded-lg ${
                        exists
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-amber-500/20 text-amber-200"
                      }`}
                    >
                      {exists ? "Hazır" : "Eksik"}
                    </span>
                  </div>
                  <div className="text-xs font-extrabold text-white truncate">
                    {lesson.titleEn}
                  </div>
                  <div className="text-[11px] text-white/65">
                    {matched?.wordCount ?? 0} DB kelime · {lesson.vocabulary.length} hazır
                  </div>
                </div>
              );
            })}
          </div>

          {syncMessage && (
            <div className="rounded-xl bg-emerald-500/20 border border-emerald-400/40 px-4 py-2.5 text-xs font-bold text-emerald-100 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {syncMessage}
            </div>
          )}
          {syncError && (
            <div className="rounded-xl bg-rose-500/20 border border-rose-400/40 px-4 py-2.5 text-xs font-bold text-rose-100">
              {syncError}
            </div>
          )}
        </section>

        {/* 2. BUILDER GRID */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: CREATE GAME FORM */}
          <form
            onSubmit={handleSavePack}
            className="lg:col-span-7 bg-white rounded-3xl border-2 border-[#DDD7C8] p-5 sm:p-6 space-y-5 shadow-sm"
          >
            <div className="space-y-0.5">
              <h2 className="text-lg font-black text-[#202020]">
                Yeni Oyun Paketi Hazırla
              </h2>
              <p className="text-xs font-semibold text-[#6E6759]">
                Öğrencilerin mobil oyunlarda göreceği kelimeleri aşağıdan
                oluşturun.
              </p>
            </div>

            <div className="grid sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-black text-[#202020]">
                  Oyun Başlığı *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Örn: 5A Haftalık School Life Tekrarı"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F3EA] border border-[#DDD7C8] text-sm font-semibold focus:outline-none focus:border-[#202020]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black text-[#202020]">
                  Oyun Türü
                </label>
                <select
                  value={gameSlug}
                  onChange={(e) =>
                    setGameSlug(e.target.value as ArcadeGameTargetSlug)
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F3EA] border border-[#DDD7C8] text-sm font-semibold focus:outline-none focus:border-[#202020]"
                >
                  {ARCADE_GAME_OPTIONS.map((opt) => (
                    <option key={opt.slug} value={opt.slug}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black text-[#202020]">
                  İlgili Ünite
                </label>
                <select
                  value={unitSlug}
                  onChange={(e) => setUnitSlug(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F3EA] border border-[#DDD7C8] text-sm font-semibold focus:outline-none focus:border-[#202020]"
                >
                  <option value="none">Genel / Karışık</option>
                  {UNIT_LESSONS.map((u) => (
                    <option key={u.slug} value={u.slug}>
                      {u.number}. Ünite: {u.titleEn} ({u.titleTr})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black text-[#202020]">
                  Varsayılan Zorluk
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(["easy", "medium", "hard"] as Difficulty[]).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`py-2 rounded-xl text-xs font-black border transition-colors ${
                        difficulty === d
                          ? "bg-[#202020] border-[#202020] text-[#F6F3EA]"
                          : "bg-[#F6F3EA] border-[#DDD7C8] text-[#6E6759]"
                      }`}
                    >
                      {DIFFICULTY_LABELS[d]}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-black text-[#202020]">
                  Hedef Sınıflar (boşsa tümü)
                </label>
                <div className="flex flex-wrap gap-2 pt-0.5">
                  {initialClasses.length === 0 ? (
                    <span className="text-xs text-[#6E6759] font-semibold py-1.5">
                      Tüm öğrenciler
                    </span>
                  ) : (
                    initialClasses.map((cls) => {
                      const active = targetClassIds.includes(cls.id);
                      return (
                        <button
                          key={cls.id}
                          type="button"
                          onClick={() => toggleClassId(cls.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors ${
                            active
                              ? "bg-[#FF7139] border-[#FF7139] text-white"
                              : "bg-[#F6F3EA] border-[#DDD7C8] text-[#202020]"
                          }`}
                        >
                          {cls.label || cls.name}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              <div className="sm:col-span-2 space-y-1">
                <label className="text-xs font-black text-[#202020]">
                  Kısa Not (İsteğe bağlı)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Örn: Cuma gününe kadar en az 1 kez oynayın."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F6F3EA] border border-[#DDD7C8] text-xs font-medium focus:outline-none focus:border-[#202020]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#202020] cursor-pointer">
                <input
                  type="checkbox"
                  checked={useAsDefault}
                  onChange={(e) => setUseAsDefault(e.target.checked)}
                  className="w-4 h-4 accent-[#FF7139]"
                />
                Bu sınıfın mobil oyunlarında varsayılan yap
              </label>

              <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#202020] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
                Hemen yayınla
              </label>
            </div>

            {/* WORD PICKER */}
            <div className="rounded-2xl bg-[#F6F3EA] border border-[#DDD7C8] p-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "unit", label: "1–5. Ünite Hazır Kelimeleri" },
                    {
                      id: "pool",
                      label: `Okul Havuzu (${initialDbWords.length})`,
                    },
                    { id: "custom", label: "Kendi Kelimelerini Ekle" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSourceTab(tab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-colors ${
                      sourceTab === tab.id
                        ? "bg-[#202020] border-[#202020] text-[#F6F3EA]"
                        : "bg-white border-[#DDD7C8] text-[#6E6759] hover:text-[#202020]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {sourceTab === "unit" && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    <select
                      value={pickerUnitSlug}
                      onChange={(e) => {
                        setPickerUnitSlug(e.target.value);
                        setPickerSubTopic("Tümü");
                      }}
                      className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-bold"
                    >
                      {UNIT_LESSONS.map((u) => (
                        <option key={u.slug} value={u.slug}>
                          {u.number}. Ünite: {u.titleEn} ({u.titleTr})
                        </option>
                      ))}
                    </select>
                    <select
                      value={pickerSubTopic}
                      onChange={(e) => setPickerSubTopic(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-bold"
                    >
                      {pickerTopics.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() =>
                        addWords(
                          filteredUnitVocab.map((w) => ({
                            id: w.id,
                            en: w.en,
                            tr: w.tr,
                            category: w.topic,
                          }))
                        )
                      }
                      className="px-3 py-2 rounded-xl bg-[#FF7139] text-white text-xs font-black shrink-0"
                    >
                      Tümünü Ekle ({filteredUnitVocab.length})
                    </button>
                  </div>

                  <div className="max-h-56 overflow-y-auto grid sm:grid-cols-2 gap-1.5 pr-1">
                    {filteredUnitVocab.map((w) => {
                      const picked = selectedEnSet.has(w.en.toLowerCase());
                      return (
                        <button
                          key={w.id}
                          type="button"
                          onClick={() =>
                            toggleWord({
                              id: w.id,
                              en: w.en,
                              tr: w.tr,
                              category: w.topic,
                            })
                          }
                          className={`text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition-colors ${
                            picked
                              ? "bg-emerald-50 border-emerald-500 text-emerald-950"
                              : "bg-white border-[#DDD7C8] text-[#202020] hover:border-[#202020]"
                          }`}
                        >
                          <div className="min-w-0 truncate">
                            <strong className="font-black">{w.en}</strong>{" "}
                            <span className="text-[#6E6759]">— {w.tr}</span>
                          </div>
                          {picked ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : (
                            <Plus className="w-3.5 h-3.5 text-[#8A8374] shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {sourceTab === "pool" && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    <div className="relative flex-1 min-w-[160px]">
                      <Search className="w-3.5 h-3.5 text-[#6E6759] absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={poolSearch}
                        onChange={(e) => setPoolSearch(e.target.value)}
                        placeholder="Havuzda ara..."
                        className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-medium"
                      />
                    </div>
                    <select
                      value={poolUnitFilter}
                      onChange={(e) => setPoolUnitFilter(e.target.value)}
                      className="px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-bold"
                    >
                      <option value="all">Tüm Üniteler</option>
                      {dbUnits.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.title}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={filteredPoolWords.length === 0}
                      onClick={() =>
                        addWords(
                          filteredPoolWords.map((w) => ({
                            id: w.id,
                            en: w.en,
                            tr: w.tr,
                            category: w.unitTitle,
                          }))
                        )
                      }
                      className="px-3 py-2 rounded-xl bg-[#FF7139] text-white text-xs font-black disabled:opacity-50"
                    >
                      Tümünü Ekle ({filteredPoolWords.length})
                    </button>
                  </div>

                  {filteredPoolWords.length === 0 ? (
                    <p className="text-xs font-semibold text-[#6E6759] py-4 text-center">
                      Henüz bu filtrede onaylı havuz kelimesi yok. Üstten hazır
                      kelimeleri havuza aktarabilir veya 1–5. Ünite sekmesinden
                      seçebilirsiniz.
                    </p>
                  ) : (
                    <div className="max-h-56 overflow-y-auto grid sm:grid-cols-2 gap-1.5 pr-1">
                      {filteredPoolWords.map((w) => {
                        const picked = selectedEnSet.has(w.en.toLowerCase());
                        return (
                          <button
                            key={w.id}
                            type="button"
                            onClick={() =>
                              toggleWord({
                                id: w.id,
                                en: w.en,
                                tr: w.tr,
                                category: w.unitTitle,
                              })
                            }
                            className={`text-left px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 transition-colors ${
                              picked
                                ? "bg-emerald-50 border-emerald-500 text-emerald-950"
                                : "bg-white border-[#DDD7C8] text-[#202020] hover:border-[#202020]"
                            }`}
                          >
                            <div className="min-w-0 truncate">
                              <strong className="font-black">{w.en}</strong>{" "}
                              <span className="text-[#6E6759]">— {w.tr}</span>
                            </div>
                            {picked ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            ) : (
                              <Plus className="w-3.5 h-3.5 text-[#8A8374] shrink-0" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {sourceTab === "custom" && (
                <div className="space-y-3">
                  <div className="grid sm:grid-cols-5 gap-2">
                    <input
                      type="text"
                      value={singleEn}
                      onChange={(e) => setSingleEn(e.target.value)}
                      placeholder="İngilizce (ör: apple)"
                      className="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-medium"
                    />
                    <input
                      type="text"
                      value={singleTr}
                      onChange={(e) => setSingleTr(e.target.value)}
                      placeholder="Türkçe (ör: elma)"
                      className="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-medium"
                    />
                    <button
                      type="button"
                      onClick={handleAddSingle}
                      className="px-3 py-2 rounded-xl bg-[#202020] text-[#F6F3EA] text-xs font-black"
                    >
                      Ekle
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[11px] font-black text-[#6E6759] uppercase tracking-wider">
                      Toplu Yapıştır (Her satıra: kelime - anlam)
                    </label>
                    <textarea
                      rows={4}
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                      placeholder={"library - kütüphane\nscience - fen bilimleri\nrainy - yağmurlu"}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-medium focus:outline-none focus:border-[#202020]"
                    />
                    <button
                      type="button"
                      onClick={handleAddBulk}
                      className="px-3.5 py-2 rounded-xl bg-[#FF7139] text-white text-xs font-black"
                    >
                      Listeden Kelimeleri Ekle
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* SELECTED WORDS */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-[#202020]">
                  Seçilen Kelimeler ({selectedWords.length} — en az 4 gerekli)
                </span>
                {selectedWords.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedWords([])}
                    className="text-xs font-bold text-rose-600 hover:underline"
                  >
                    Tümünü Temizle
                  </button>
                )}
              </div>

              {selectedWords.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#C9C2B3] px-4 py-4 text-center text-xs font-semibold text-[#6E6759]">
                  Yukarıdan kelime seçtiğinizde burada görünecek.
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto p-1">
                  {selectedWords.map((w) => (
                    <span
                      key={w.en}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#202020] text-[#F6F3EA] text-xs font-bold"
                    >
                      <span>{w.en}</span>
                      <span className="text-white/60">({w.tr})</span>
                      <button
                        type="button"
                        onClick={() => removeWord(w.en)}
                        aria-label={`${w.en} kelimesini kaldır`}
                        className="text-white/70 hover:text-[#FF7139]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {formError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-700">
                {formError}
              </div>
            )}
            {formMessage && (
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-700 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {formMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3.5 rounded-2xl bg-[#FF7139] hover:bg-[#eb612a] disabled:opacity-60 text-white text-sm font-black transition-colors"
            >
              {saving ? "Kaydediliyor..." : "Oyun Paketini Kaydet ve Yayınla"}
            </button>
          </form>

          {/* RIGHT: SAVED PACKS */}
          <section className="lg:col-span-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-black text-[#202020]">
                Hazırladığım Oyunlar ({packs.length})
              </h2>
            </div>

            {packs.length === 0 ? (
              <div className="rounded-3xl bg-white border border-[#DDD7C8] p-8 text-center space-y-2">
                <Gamepad2 className="w-8 h-8 text-[#8A8374] mx-auto" />
                <p className="text-sm font-black text-[#202020]">
                  Henüz özel oyun paketi oluşturmadınız.
                </p>
                <p className="text-xs font-semibold text-[#6E6759]">
                  Soldaki formdan ünite veya özel kelimelerle ilk oyununuzu
                  hazırlayabilirsiniz.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {packs.map((pack) => {
                  const unitMeta = UNIT_LESSONS.find(
                    (u) => u.slug === pack.payload.unitSlug
                  );
                  const classLabels =
                    pack.targetClassIds.length === 0
                      ? "Tüm Sınıflar"
                      : pack.targetClassIds
                          .map((id) => classMap.get(id) ?? "Sınıf")
                          .join(", ");
                  const busy = busyPackId === pack.id;

                  return (
                    <article
                      key={pack.id}
                      className="rounded-3xl bg-white border-2 border-[#DDD7C8] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <h3 className="text-sm font-black text-[#202020] break-words">
                            {pack.title}
                          </h3>
                          <p className="text-xs font-semibold text-[#6E6759]">
                            {getGameLabel(pack.payload.gameSlug)} ·{" "}
                            {pack.payload.words.length} kelime ·{" "}
                            {DIFFICULTY_LABELS[pack.payload.difficulty]}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 shrink-0">
                          {pack.payload.useAsDefault && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-lg bg-[#FFF1EA] text-[#D44E18] border border-[#FF7139]/40">
                              <Star className="w-3 h-3 fill-current" />
                              Varsayılan
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-black px-2 py-0.5 rounded-lg ${
                              pack.isPublished
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {pack.isPublished ? "Yayında" : "Taslak"}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[#6E6759]">
                        <span>Sınıf: {classLabels}</span>
                        {unitMeta && (
                          <>
                            <span>·</span>
                            <span>
                              {unitMeta.number}. Ünite ({unitMeta.titleTr})
                            </span>
                          </>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#ECE6D8]">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handlePatchPack(pack, {
                              useAsDefault: !pack.payload.useAsDefault,
                            })
                          }
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-black border transition-colors ${
                            pack.payload.useAsDefault
                              ? "bg-[#202020] border-[#202020] text-[#C5EF54]"
                              : "bg-[#F6F3EA] border-[#DDD7C8] text-[#202020]"
                          }`}
                        >
                          <Star className="w-3 h-3" />
                          {pack.payload.useAsDefault
                            ? "Varsayılanı Kaldır"
                            : "Varsayılan Yap"}
                        </button>

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            handlePatchPack(pack, {
                              isPublished: !pack.isPublished,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-black bg-[#F6F3EA] border border-[#DDD7C8] text-[#202020]"
                        >
                          {pack.isPublished ? (
                            <EyeOff className="w-3 h-3" />
                          ) : (
                            <Eye className="w-3 h-3" />
                          )}
                          {pack.isPublished ? "Gizle" : "Yayınla"}
                        </button>

                        {confirmDeleteId === pack.id ? (
                          <div className="inline-flex items-center gap-1 ml-auto">
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleDeletePack(pack.id)}
                              className="px-2.5 py-1.5 rounded-xl text-[11px] font-black bg-rose-600 text-white"
                            >
                              Sil
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1.5 rounded-xl text-[11px] font-bold bg-[#F6F3EA] text-[#202020]"
                            >
                              Vazgeç
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setConfirmDeleteId(pack.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-black text-rose-600 hover:bg-rose-50 ml-auto"
                          >
                            <Trash2 className="w-3 h-3" />
                            Sil
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
