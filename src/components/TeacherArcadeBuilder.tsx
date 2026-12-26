"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Gamepad2,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Share2,
  Sparkles,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { UNIT_LESSONS } from "@/data/unitLessons";
import {
  getGrammarQuestionsByUnit,
  getGrammarTopicsForUnit,
  parseGrammarBlankLines,
  type GrammarBlankQuestion,
} from "@/data/grammarQuestions";
import type { Difficulty, Word } from "@/games/types";
import {
  ARCADE_GAME_OPTIONS,
  buildWhatsAppShareUrl,
  type ArcadeGamePack,
  type ArcadeGameTargetSlug,
} from "@/lib/games/arcade-pack-shared";
import { getArcadeGameShareMeta } from "@/lib/games/share-meta";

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
type BuilderMode = "vocab" | "grammar_fill";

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

  // Builder mode (Vocabulary Arcade vs Grammar Fill-in-the-Blank)
  const [builderMode, setBuilderMode] = useState<BuilderMode>("vocab");

  // Shared builder form state
  const [title, setTitle] = useState("");
  const [gameSlug, setGameSlug] = useState<ArcadeGameTargetSlug>("all");
  const [unitSlug, setUnitSlug] = useState<string>(UNIT_LESSONS[0].slug);
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [targetClassIds, setTargetClassIds] = useState<string[]>([]);
  const [useAsDefault, setUseAsDefault] = useState(true);
  const [isPublished, setIsPublished] = useState(true);
  const [notes, setNotes] = useState("");

  // Vocab picker state
  const [selectedWords, setSelectedWords] = useState<Word[]>([]);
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

  // Grammar fill-in-the-blank state
  const [grammarUnitFilter, setGrammarUnitFilter] = useState<string>(
    UNIT_LESSONS[0].slug
  );
  const [grammarTopicFilter, setGrammarTopicFilter] = useState<string>("Tümü");
  const [selectedGrammarQuestions, setSelectedGrammarQuestions] = useState<
    GrammarBlankQuestion[]
  >([]);
  const [customSentence, setCustomSentence] = useState("");
  const [customAnswer, setCustomAnswer] = useState("");
  const [customDistractors, setCustomDistractors] = useState("");
  const [customExplanation, setCustomExplanation] = useState("");
  const [customTopicLabel, setCustomTopicLabel] = useState("");
  const [bulkGrammarText, setBulkGrammarText] = useState("");
  const [wordImporting, setWordImporting] = useState(false);

  // Save & list state
  const [saving, setSaving] = useState(false);
  const [formMessage, setFormMessage] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [packs, setPacks] = useState<ArcadeGamePack[]>(initialPacks);
  const [busyPackId, setBusyPackId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedPackId, setCopiedPackId] = useState<string | null>(null);
  const [lastCreatedPack, setLastCreatedPack] =
    useState<ArcadeGamePack | null>(null);

  const selectedEnSet = useMemo(
    () => new Set(selectedWords.map((w) => w.en.trim().toLowerCase())),
    [selectedWords]
  );

  const selectedGrammarIds = useMemo(
    () => new Set(selectedGrammarQuestions.map((q) => q.id)),
    [selectedGrammarQuestions]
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

  const availableGrammarTopics = useMemo(
    () => ["Tümü", ...getGrammarTopicsForUnit(grammarUnitFilter)],
    [grammarUnitFilter]
  );

  const filteredGrammarBank = useMemo(() => {
    const list = getGrammarQuestionsByUnit(grammarUnitFilter);
    if (grammarTopicFilter === "Tümü") return list;
    return list.filter((q) => q.grammarTopic === grammarTopicFilter);
  }, [grammarUnitFilter, grammarTopicFilter]);

  const classMap = useMemo(
    () =>
      new Map(initialClasses.map((c) => [c.id, c.label || c.name || "Sınıf"])),
    [initialClasses]
  );

  const getShareUrl = (packId: string) => {
    if (typeof window === "undefined") return `/oyun/${packId}`;
    return `${window.location.origin}/oyun/${packId}`;
  };

  const handleCopyLink = async (packId: string) => {
    const url = getShareUrl(packId);
    try {
      await navigator.clipboard.writeText(url);
      setCopiedPackId(packId);
      setTimeout(() => {
        setCopiedPackId((prev) => (prev === packId ? null : prev));
      }, 2200);
    } catch {
      // Fallback via temporary textarea
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopiedPackId(packId);
      setTimeout(() => {
        setCopiedPackId((prev) => (prev === packId ? null : prev));
      }, 2200);
    }
  };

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

  const addGrammarQuestions = (items: GrammarBlankQuestion[]) => {
    setSelectedGrammarQuestions((prev) => {
      const seen = new Set(prev.map((q) => q.id));
      const next = [...prev];
      for (const item of items) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        next.push(item);
      }
      return next;
    });
  };

  const toggleGrammarQuestion = (item: GrammarBlankQuestion) => {
    if (selectedGrammarIds.has(item.id)) {
      setSelectedGrammarQuestions((prev) =>
        prev.filter((q) => q.id !== item.id)
      );
    } else {
      addGrammarQuestions([item]);
    }
  };

  const handleAddCustomGrammar = () => {
    const sentenceRaw = customSentence.trim();
    const answer = customAnswer.trim();
    const distractors = customDistractors
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (!sentenceRaw || !answer) {
      setFormError(
        "Cümle (boşluk için ___ kullanın) ve doğru cevap zorunludur."
      );
      return;
    }
    const sentence = sentenceRaw.includes("___")
      ? sentenceRaw
      : sentenceRaw.includes("_")
        ? sentenceRaw.replace(/_+/, "___")
        : `${sentenceRaw} ___`;

    const options = Array.from(new Set([answer, ...distractors])).slice(0, 4);
    if (options.length < 2) {
      setFormError("En az 1 yanlış şık (çeldirici) girin. Örn: is, are, be");
      return;
    }

    setFormError(null);
    addGrammarQuestions([
      {
        id: `gq_manual_${Date.now()}`,
        unitSlug: unitSlug === "none" ? "general" : unitSlug,
        grammarTopic:
          customTopicLabel.trim() ||
          (grammarTopicFilter !== "Tümü" ? grammarTopicFilter : "Özel Grammar"),
        sentence,
        options,
        answer,
        explanation: customExplanation.trim(),
      },
    ]);

    setCustomSentence("");
    setCustomAnswer("");
    setCustomDistractors("");
    setCustomExplanation("");
  };

  const handleAddBulkGrammar = () => {
    const parsed = parseGrammarBlankLines(
      bulkGrammarText,
      unitSlug === "none" ? "general" : unitSlug,
      customTopicLabel.trim() ||
        (grammarTopicFilter !== "Tümü" ? grammarTopicFilter : "Özel Grammar")
    );
    if (parsed.length === 0) {
      setFormError(
        "Her satırı 'She ___ happy. | am, is, are, be | is | Açıklama' biçiminde yazın."
      );
      return;
    }
    setFormError(null);
    addGrammarQuestions(parsed);
    setBulkGrammarText("");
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
        parts.push(
          `${data.addedWordsCount ?? 0} hazır kelime havuza aktarıldı`
        );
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

  const handleWordImportVocab = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || wordImporting) return;

    setWordImporting(true);
    setFormError(null);
    setFormMessage(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/teacher/words/extract", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json().catch(() => ({}))) as {
        words?: Array<{ english?: string; turkish?: string }>;
        error?: string;
      };
      if (!res.ok) {
        setFormError(data.error ?? "Word dosyası okunamadı.");
        return;
      }
      const list = Array.isArray(data.words) ? data.words : [];
      const mapped: Word[] = list
        .filter((w) => String(w.english ?? "").trim())
        .map((w, idx) => ({
          id: `word_${Date.now()}_${idx}`,
          en: String(w.english ?? "").trim(),
          tr: String(w.turkish ?? "").trim(),
          category: "Word Dosyası",
        }));
      if (mapped.length === 0) {
        setFormError("Word dosyasında kelime bulunamadı.");
        return;
      }
      addWords(mapped);
      setFormMessage(`"${file.name}" içinden ${mapped.length} kelime eklendi.`);
    } catch {
      setFormError("Word dosyası yüklenirken bağlantı hatası oluştu.");
    } finally {
      setWordImporting(false);
    }
  };

  const handleWordImportGrammar = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || wordImporting) return;

    setWordImporting(true);
    setFormError(null);
    setFormMessage(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/teacher/files/extract-text", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json().catch(() => ({}))) as {
        text?: string;
        error?: string;
      };
      if (!res.ok) {
        setFormError(data.error ?? "Word dosyası okunamadı.");
        return;
      }
      const extracted = String(data.text ?? "").trim();
      if (!extracted) {
        setFormError("Word dosyasında okunabilir metin bulunamadı.");
        return;
      }
      setBulkGrammarText((prev) =>
        prev.trim() ? `${prev.trim()}\n${extracted}` : extracted
      );
      setFormMessage(
        `"${file.name}" içindeki metin toplu soru alanına aktarıldı.`
      );
    } catch {
      setFormError("Word dosyası yüklenirken bağlantı hatası oluştu.");
    } finally {
      setWordImporting(false);
    }
  };

  const handleSavePack = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormMessage(null);

    if (!title.trim()) {
      setFormError("Lütfen oyun için bir başlık yazın.");
      return;
    }

    const isGrammar = builderMode === "grammar_fill";
    if (isGrammar && selectedGrammarQuestions.length < 2) {
      setFormError(
        "Grammar boşluk doldurma oyunu için en az 2 soru eklemelisiniz."
      );
      return;
    }
    if (!isGrammar && selectedWords.length < 4) {
      setFormError("Bir kelime oyunu paketi için en az 4 kelime seçmelisiniz.");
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
          mode: builderMode,
          gameSlug: isGrammar ? "bosluk-doldurma" : gameSlug,
          unitSlug: unitSlug === "none" ? null : unitSlug,
          unitId: matchedDbUnit?.id ?? null,
          difficulty,
          useAsDefault: isGrammar ? false : useAsDefault,
          isPublished,
          targetClassIds,
          notes: notes.trim(),
          words: isGrammar ? [] : selectedWords,
          grammarQuestions: isGrammar ? selectedGrammarQuestions : undefined,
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

      setLastCreatedPack(data.pack);
      setFormMessage(
        isGrammar
          ? `"${data.pack.title}" (${data.pack.payload.grammarQuestions?.length ?? 0} soru) oluşturuldu! Hemen WhatsApp'tan paylaşabilirsiniz.`
          : `"${data.pack.title}" (${data.pack.payload.words.length} kelime) oluşturuldu! Hemen WhatsApp'tan paylaşabilirsiniz.`
      );
      setTitle("");
      setNotes("");
      if (isGrammar) setSelectedGrammarQuestions([]);
      else setSelectedWords([]);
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
        if (lastCreatedPack?.id === id) setLastCreatedPack(null);
      }
    } finally {
      setBusyPackId(null);
    }
  };

  const syncedUnitNumbers = new Set(dbUnits.map((u) => u.order_index));
  const vocabGameOptions = ARCADE_GAME_OPTIONS.filter(
    (o) => o.slug !== "bosluk-doldurma"
  );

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
              Oyun Hazırla (Kelime &amp; Grammar)
            </h1>
            <p className="text-xs text-white/70 font-medium">
              Kelime oyunları veya grammar boşluk doldurma oyunları hazırlayın,
              linkini kopyalayıp WhatsApp&apos;tan paylaşın.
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
                200&apos;den fazla hazır müfredat kelimesini ortak havuza
                aktarabilirsiniz.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 shrink-0">
              <button
                type="button"
                disabled={syncing}
                onClick={() => handleSyncUnits(false)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-[#202020] hover:bg-[#F6F3EA] disabled:opacity-60 text-xs font-black transition-colors"
              >
                <RefreshCw
                  className={`w-4 h-4 ${syncing ? "animate-spin" : ""}`}
                />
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
              const exists = Boolean(
                matched || syncedUnitNumbers.has(lesson.number)
              );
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
                    {matched?.wordCount ?? 0} DB kelime ·{" "}
                    {lesson.vocabulary.length} hazır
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
            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-2 p-1 rounded-2xl bg-[#F6F3EA] border border-[#DDD7C8]">
              <button
                type="button"
                onClick={() => {
                  setBuilderMode("vocab");
                  setFormError(null);
                }}
                className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition-colors flex items-center justify-center gap-2 ${
                  builderMode === "vocab"
                    ? "bg-[#202020] text-[#F6F3EA]"
                    : "text-[#6E6759] hover:text-[#202020]"
                }`}
              >
                <Gamepad2 className="w-4 h-4" />
                Kelime Oyunları
              </button>
              <button
                type="button"
                onClick={() => {
                  setBuilderMode("grammar_fill");
                  setFormError(null);
                }}
                className={`py-2.5 px-3 rounded-xl text-xs sm:text-sm font-black transition-colors flex items-center justify-center gap-2 ${
                  builderMode === "grammar_fill"
                    ? "bg-[#FF7139] text-white"
                    : "text-[#6E6759] hover:text-[#202020]"
                }`}
              >
                <Sparkles className="w-4 h-4" />
                Grammar Boşluk Doldurma
              </button>
            </div>

            <div className="space-y-0.5">
              <h2 className="text-lg font-black text-[#202020]">
                {builderMode === "grammar_fill"
                  ? "Yeni Grammar Boşluk Doldurma Oyunu"
                  : "Yeni Kelime Oyunu Paketi Hazırla"}
              </h2>
              <p className="text-xs font-semibold text-[#6E6759]">
                {builderMode === "grammar_fill"
                  ? "5 ünitenin grammar sorularından seçin veya kendi cümlelerinizi ekleyin; kaydedince WhatsApp linki hazır olur."
                  : "Öğrencilerin mobil oyunlarda göreceği kelimeleri seçin; kaydedince WhatsApp linki hazır olur."}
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
                  placeholder={
                    builderMode === "grammar_fill"
                      ? "Örn: 1. Ünite am/is/are Boşluk Doldurma"
                      : "Örn: 5A Haftalık School Life Tekrarı"
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F6F3EA] border border-[#DDD7C8] text-sm font-semibold focus:outline-none focus:border-[#202020]"
                />
              </div>

              {builderMode === "vocab" && (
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
                    {vocabGameOptions.map((opt) => (
                      <option key={opt.slug} value={opt.slug}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div
                className={`space-y-1 ${builderMode === "grammar_fill" ? "sm:col-span-2" : ""}`}
              >
                <label className="text-xs font-black text-[#202020]">
                  İlgili Ünite
                </label>
                <select
                  value={unitSlug}
                  onChange={(e) => {
                    setUnitSlug(e.target.value);
                    if (builderMode === "grammar_fill" && e.target.value !== "none") {
                      setGrammarUnitFilter(e.target.value);
                      setGrammarTopicFilter("Tümü");
                    }
                  }}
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
                  Kısa Not (WhatsApp&apos;tan açanlar görür)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Örn: Cuma gününe kadar en az 1 kez çözün."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#F6F3EA] border border-[#DDD7C8] text-xs font-medium focus:outline-none focus:border-[#202020]"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-4 pt-1">
              {builderMode === "vocab" && (
                <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#202020] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useAsDefault}
                    onChange={(e) => setUseAsDefault(e.target.checked)}
                    className="w-4 h-4 accent-[#FF7139]"
                  />
                  Bu sınıfın mobil oyunlarında varsayılan yap
                </label>
              )}

              <label className="inline-flex items-center gap-2 text-xs font-extrabold text-[#202020] cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPublished}
                  onChange={(e) => setIsPublished(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
                Hemen yayınla (WhatsApp linki aktif olsun)
              </label>
            </div>

            {/* ── VOCAB WORD PICKER ── */}
            {builderMode === "vocab" ? (
              <>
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
                          Henüz bu filtrede onaylı havuz kelimesi yok. Üstten
                          hazır kelimeleri havuza aktarabilir veya 1–5. Ünite
                          sekmesinden seçebilirsiniz.
                        </p>
                      ) : (
                        <div className="max-h-56 overflow-y-auto grid sm:grid-cols-2 gap-1.5 pr-1">
                          {filteredPoolWords.map((w) => {
                            const picked = selectedEnSet.has(
                              w.en.toLowerCase()
                            );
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
                                  <span className="text-[#6E6759]">
                                    — {w.tr}
                                  </span>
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
                          placeholder={
                            "library - kütüphane\nscience - fen bilimleri\nrainy - yağmurlu"
                          }
                          className="w-full px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-medium focus:outline-none focus:border-[#202020]"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={handleAddBulk}
                            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FF7139] text-white text-xs font-black cursor-pointer"
                          >
                            Listeden Kelimeleri Ekle
                          </button>
                          <label className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#202020] text-[#202020] hover:bg-[#F6F3EA] text-xs font-black cursor-pointer leading-snug text-center">
                            {wordImporting ? (
                              <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                            ) : (
                              <Upload className="w-4 h-4 shrink-0" />
                            )}
                            {wordImporting
                              ? "Word Okunuyor..."
                              : "Word'den Ekle (.docx / .doc)"}
                            <input
                              type="file"
                              accept=".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
                              disabled={wordImporting}
                              onChange={handleWordImportVocab}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                {/* SELECTED WORDS */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#202020]">
                      Seçilen Kelimeler ({selectedWords.length} — en az 4
                      gerekli)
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
              </>
            ) : (
              /* ── GRAMMAR FILL-IN-THE-BLANK PICKER ── */
              <>
                <div className="rounded-2xl bg-[#F6F3EA] border border-[#DDD7C8] p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-black text-[#202020]">
                      Hazır Grammar Sorularından Seç
                    </span>
                    <button
                      type="button"
                      onClick={() => addGrammarQuestions(filteredGrammarBank)}
                      className="px-3 py-1.5 rounded-xl bg-[#FF7139] text-white text-xs font-black"
                    >
                      Tümünü Ekle ({filteredGrammarBank.length})
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <select
                      value={grammarUnitFilter}
                      onChange={(e) => {
                        setGrammarUnitFilter(e.target.value);
                        setGrammarTopicFilter("Tümü");
                      }}
                      className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-bold"
                    >
                      <option value="all">Tüm Üniteler (1–5)</option>
                      {UNIT_LESSONS.map((u) => (
                        <option key={u.slug} value={u.slug}>
                          {u.number}. Ünite: {u.titleEn} ({u.titleTr})
                        </option>
                      ))}
                    </select>
                    <select
                      value={grammarTopicFilter}
                      onChange={(e) => setGrammarTopicFilter(e.target.value)}
                      className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-bold"
                    >
                      {availableGrammarTopics.map((topic) => (
                        <option key={topic} value={topic}>
                          {topic}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                    {filteredGrammarBank.map((q) => {
                      const picked = selectedGrammarIds.has(q.id);
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => toggleGrammarQuestion(q)}
                          className={`w-full text-left px-3 py-2.5 rounded-xl border text-xs flex items-start justify-between gap-2 transition-colors ${
                            picked
                              ? "bg-emerald-50 border-emerald-500 text-emerald-950"
                              : "bg-white border-[#DDD7C8] text-[#202020] hover:border-[#202020]"
                          }`}
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-black">{q.sentence}</div>
                            <div className="text-[11px] font-semibold text-[#6E6759]">
                              {q.grammarTopic} · Cevap:{" "}
                              <strong className="text-emerald-700">
                                {q.answer}
                              </strong>
                            </div>
                          </div>
                          {picked ? (
                            <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <Plus className="w-4 h-4 text-[#8A8374] shrink-0 mt-0.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Add custom grammar blank question */}
                <div className="rounded-2xl bg-[#FFF8F4] border border-[#FF7139]/35 p-4 space-y-2.5">
                  <div className="text-xs font-black text-[#202020]">
                    Kendi Boşluk Doldurma Sorunu Ekle
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={customSentence}
                      onChange={(e) => setCustomSentence(e.target.value)}
                      placeholder="Cümle (ör: She ___ from Türkiye.)"
                      className="sm:col-span-2 px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-medium"
                    />
                    <input
                      type="text"
                      value={customAnswer}
                      onChange={(e) => setCustomAnswer(e.target.value)}
                      placeholder="Doğru cevap (ör: is)"
                      className="px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-medium"
                    />
                    <input
                      type="text"
                      value={customDistractors}
                      onChange={(e) => setCustomDistractors(e.target.value)}
                      placeholder="Yanlış şıklar virgülle (ör: am, are, be)"
                      className="px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-medium"
                    />
                    <input
                      type="text"
                      value={customTopicLabel}
                      onChange={(e) => setCustomTopicLabel(e.target.value)}
                      placeholder="Grammar konusu (isteğe bağlı)"
                      className="px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-medium"
                    />
                    <input
                      type="text"
                      value={customExplanation}
                      onChange={(e) => setCustomExplanation(e.target.value)}
                      placeholder="Türkçe açıklama (isteğe bağlı)"
                      className="px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-medium"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCustomGrammar}
                    className="px-3.5 py-2 rounded-xl bg-[#202020] text-[#F6F3EA] text-xs font-black"
                  >
                    + Soruyu Listeye Ekle
                  </button>

                  <div className="pt-2 border-t border-[#FF7139]/20 space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-[#6E6759]">
                      Toplu Soru Yapıştır (Cümle | şık1, şık2, şık3 | doğru |
                      açıklama)
                    </label>
                    <textarea
                      rows={3}
                      value={bulkGrammarText}
                      onChange={(e) => setBulkGrammarText(e.target.value)}
                      placeholder={
                        "He ___ football every day. | play, plays, playing | plays | Tekil öznede -s gelir."
                      }
                      className="w-full px-3 py-2 rounded-xl bg-white border border-[#DDD7C8] text-xs font-medium"
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleAddBulkGrammar}
                        className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FF7139] text-white text-xs font-black cursor-pointer"
                      >
                        Toplu Soruları Ekle
                      </button>
                      <label className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 rounded-xl bg-white border border-[#202020] text-[#202020] hover:bg-[#F6F3EA] text-xs font-black cursor-pointer leading-snug text-center">
                        {wordImporting ? (
                          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                        ) : (
                          <Upload className="w-4 h-4 shrink-0" />
                        )}
                        {wordImporting
                          ? "Word Okunuyor..."
                          : "Word'den Soru Al (.docx / .doc)"}
                        <input
                          type="file"
                          accept=".docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,.txt,.csv"
                          disabled={wordImporting}
                          onChange={handleWordImportGrammar}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                {/* Selected grammar questions */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-[#202020]">
                      Seçilen Grammar Soruları (
                      {selectedGrammarQuestions.length} — en az 2 gerekli)
                    </span>
                    {selectedGrammarQuestions.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedGrammarQuestions([])}
                        className="text-xs font-bold text-rose-600 hover:underline"
                      >
                        Tümünü Temizle
                      </button>
                    )}
                  </div>

                  {selectedGrammarQuestions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-[#C9C2B3] px-4 py-4 text-center text-xs font-semibold text-[#6E6759]">
                      Yukarıdan soru seçin veya kendi cümlenizi ekleyin.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {selectedGrammarQuestions.map((q, idx) => (
                        <div
                          key={q.id}
                          className="rounded-xl bg-[#202020] text-[#F6F3EA] px-3 py-2 text-xs flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0 truncate">
                            <span className="text-[#C5EF54] font-black mr-1.5">
                              {idx + 1}.
                            </span>
                            <span className="font-bold">{q.sentence}</span>{" "}
                            <span className="text-white/60">({q.answer})</span>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedGrammarQuestions((prev) =>
                                prev.filter((item) => item.id !== q.id)
                              )
                            }
                            aria-label="Soruyu kaldır"
                            className="text-white/70 hover:text-[#FF7139] shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {formError && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-bold text-rose-700">
                {formError}
              </div>
            )}

            {formMessage && (
              <div className="rounded-2xl bg-emerald-50 border-2 border-emerald-400 p-4 space-y-2.5">
                <div className="text-xs font-black text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {formMessage}
                </div>
                {lastCreatedPack && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyLink(lastCreatedPack.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#202020] text-[#F6F3EA] text-xs font-black"
                    >
                      {copiedPackId === lastCreatedPack.id ? (
                        <Check className="w-3.5 h-3.5 text-[#C5EF54]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedPackId === lastCreatedPack.id
                        ? "Link Kopyalandı!"
                        : "Linki Kopyala"}
                    </button>
                    <a
                      href={(() => {
                        const shareMeta = getArcadeGameShareMeta(lastCreatedPack);
                        return buildWhatsAppShareUrl(
                          lastCreatedPack.title,
                          getShareUrl(lastCreatedPack.id),
                          shareMeta.isGrammar,
                          shareMeta
                        );
                      })()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#25D366] hover:bg-[#1fb959] text-white text-xs font-black"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      WhatsApp&apos;tan Paylaş
                    </a>
                  </div>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3.5 rounded-2xl bg-[#FF7139] hover:bg-[#eb612a] disabled:opacity-60 text-white text-sm font-black transition-colors"
            >
              {saving
                ? "Kaydediliyor..."
                : builderMode === "grammar_fill"
                  ? "Grammar Oyununu Kaydet ve Paylaşım Linki Üret"
                  : "Oyun Paketini Kaydet ve Paylaşım Linki Üret"}
            </button>
          </form>

          {/* RIGHT: SAVED PACKS WITH WHATSAPP SHARE */}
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
                  Soldan kelime veya grammar boşluk doldurma oyunu oluşturup
                  WhatsApp&apos;tan paylaşabilirsiniz.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {packs.map((pack) => {
                  const isGrammar =
                    pack.payload.mode === "grammar_fill" ||
                    pack.payload.gameSlug === "bosluk-doldurma";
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
                  const shareUrl = getShareUrl(pack.id);
                  const shareMeta = getArcadeGameShareMeta(pack);
                  const whatsappUrl = buildWhatsAppShareUrl(
                    pack.title,
                    shareUrl,
                    isGrammar,
                    shareMeta
                  );

                  return (
                    <article
                      key={pack.id}
                      className="rounded-3xl bg-white border-2 border-[#DDD7C8] p-4 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`text-[10px] font-black px-2 py-0.5 rounded-lg ${
                                isGrammar
                                  ? "bg-[#FF7139] text-white"
                                  : "bg-[#202020] text-[#C5EF54]"
                              }`}
                            >
                              {isGrammar ? "Grammar" : "Kelime"}
                            </span>
                            {pack.payload.useAsDefault && !isGrammar && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-lg bg-[#FFF1EA] text-[#D44E18] border border-[#FF7139]/40">
                                <Star className="w-3 h-3 fill-current" />
                                Varsayılan
                              </span>
                            )}
                          </div>
                          <h3 className="text-sm font-black text-[#202020] break-words">
                            {pack.title}
                          </h3>
                          <p className="text-xs font-semibold text-[#6E6759]">
                            {getGameLabel(pack.payload.gameSlug)} ·{" "}
                            {isGrammar
                              ? `${pack.payload.grammarQuestions?.length ?? pack.questionCount} soru`
                              : `${pack.payload.words.length} kelime`}{" "}
                            · {DIFFICULTY_LABELS[pack.payload.difficulty]}
                          </p>
                        </div>
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-lg shrink-0 ${
                            pack.isPublished
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {pack.isPublished ? "Yayında" : "Taslak"}
                        </span>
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

                      {/* Share Bar (WhatsApp + Copy Link + Open) */}
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#ECE6D8]">
                        <a
                          href={whatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#1fb959] text-white text-[11px] font-black transition-colors"
                        >
                          <Share2 className="w-3.5 h-3.5" />
                          WhatsApp&apos;ta Paylaş
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(pack.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#202020] text-[#F6F3EA] text-[11px] font-black"
                        >
                          {copiedPackId === pack.id ? (
                            <Check className="w-3.5 h-3.5 text-[#C5EF54]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedPackId === pack.id
                            ? "Kopyalandı!"
                            : "Linki Kopyala"}
                        </button>
                        <a
                          href={`/oyun/${pack.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#F6F3EA] border border-[#DDD7C8] text-[#202020] text-[11px] font-bold"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Aç
                        </a>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F4EFE4]">
                        {!isGrammar && (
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
                        )}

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
