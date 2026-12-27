"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Archive,
  ArrowLeft,
  BarChart3,
  Camera,
  Check,
  Copy,
  Edit3,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { UNIT_LESSONS } from "@/data/unitLessons";
import type {
  TeacherDeckCardInput,
  TeacherDeckSummary,
} from "@/lib/flashcards/types";
import "./TeacherFlashcards.css";

interface PoolWordOption {
  id: string;
  unitId: string | null;
  unitTitle: string | null;
  english: string;
  turkish: string;
  phonetic: string | null;
  exampleSentence: string | null;
  exampleSentenceTr: string | null;
  imageUrl: string | null;
  audioUrl: string | null;
}

interface UnitOption {
  id: string;
  title: string;
  orderIndex?: number;
}

interface ExtractedFlashcardPreview {
  english: string;
  turkish: string;
  phonetic?: string;
  example_sentence?: string;
  example_sentence_tr?: string;
  selected: boolean;
}

interface ClassOption {
  id: string;
  name: string;
  label: string | null;
}

interface StudentOption {
  id: string;
  classId: string;
  className: string;
  schoolNumber: string;
  fullName: string;
}

interface PerformanceData {
  deck: { id: string; title: string; isArchived: boolean; cardCount: number };
  summary: {
    assignedStudentCount: number;
    completedStudentCount: number;
    inProgressStudentCount: number;
    notStartedStudentCount: number;
    averageAccuracyPct: number;
  };
  hardestWords: Array<{
    english: string;
    turkish: string;
    reviewTotal: number;
    knownTotal: number;
    studentCount: number;
  }>;
  studentRows: Array<{
    studentId: string;
    fullName: string;
    className: string;
    schoolNumber: string;
    status: "completed" | "in_progress" | "not_started";
    sessionsCount: number;
    knownCount: number;
    reviewCount: number;
    accuracyPct: number;
    lastStudiedAt: string | null;
    completedAt: string | null;
    hardWords: Array<{
      english: string;
      turkish: string;
      reviewCount: number;
      knownCount: number;
      status: string;
    }>;
  }>;
}

function formatDate(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("tr-TR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

export default function TeacherFlashcardsManager({
  teacherName,
  units,
  poolWords,
  classes,
  students,
  initialTopic = "",
  initialOpenEditor = false,
}: {
  teacherName: string;
  units: UnitOption[];
  poolWords: PoolWordOption[];
  classes: ClassOption[];
  students: StudentOption[];
  initialTopic?: string;
  initialOpenEditor?: boolean;
}) {
  const router = useRouter();
  const photoInputRef = useRef<HTMLInputElement>(null);

  const [tab, setTab] = useState<"decks" | "editor" | "performance">(
    initialOpenEditor ? "editor" : "decks"
  );
  const [fetchedUnits, setFetchedUnits] = useState<UnitOption[] | null>(null);
  const unitList = fetchedUnits && fetchedUnits.length >= units.length ? fetchedUnits : units;
  const [decks, setDecks] = useState<TeacherDeckSummary[]>([]);
  const [loadingDecks, setLoadingDecks] = useState(true);
  const [showArchived, setShowArchived] = useState(false);
  const [message, setMessage] = useState<{ type: "ok" | "error"; text: string } | null>(null);

  // Deck editor state
  const [editingDeckId, setEditingDeckId] = useState<string | null>(null);
  const [title, setTitle] = useState(initialTopic);
  const [description, setDescription] = useState("");
  const [unitId, setUnitId] = useState("");
  const [topicLabel, setTopicLabel] = useState(initialTopic);
  const [cards, setCards] = useState<TeacherDeckCardInput[]>([]);
  const [addNewWordsToPool, setAddNewWordsToPool] = useState(false);
  const [poolSearch, setPoolSearch] = useState("");
  const [poolUnitFilter, setPoolUnitFilter] = useState("");
  const [savingDeck, setSavingDeck] = useState(false);
  const [findingImageIdx, setFindingImageIdx] = useState<number | null>(null);
  const [findingAllImages, setFindingAllImages] = useState(false);
  const [syncingUnits, setSyncingUnits] = useState(false);

  // AI Photo Scan state
  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiFiles, setAiFiles] = useState<File[]>([]);
  const [aiNote, setAiNote] = useState("");
  const [aiScanning, setAiScanning] = useState(false);
  const [aiPreviews, setAiPreviews] = useState<ExtractedFlashcardPreview[]>([]);

  // Assignment modal state
  const [assignDeck, setAssignDeck] = useState<TeacherDeckSummary | null>(null);
  const [targetType, setTargetType] = useState<"both_classes" | "class" | "student">(
    "both_classes"
  );
  const [selectedClassIds, setSelectedClassIds] = useState<string[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [assignInstructions, setAssignInstructions] = useState("");
  const [assignStartsAt, setAssignStartsAt] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [assignDueDate, setAssignDueDate] = useState("");
  const [assignActive, setAssignActive] = useState(true);
  const [savingAssign, setSavingAssign] = useState(false);

  // Performance state
  const [perfDeckId, setPerfDeckId] = useState<string>("");
  const [perfData, setPerfData] = useState<PerformanceData | null>(null);
  const [loadingPerf, setLoadingPerf] = useState(false);
  const [selectedStudentDetail, setSelectedStudentDetail] = useState<
    PerformanceData["studentRows"][number] | null
  >(null);

  const loadDecks = useCallback(async () => {
    setLoadingDecks(true);
    try {
      const res = await fetch("/api/teacher/flashcards/decks", {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Desteler yüklenemedi.");
      setDecks(json.decks ?? []);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Desteler yüklenemedi.",
      });
    } finally {
      setLoadingDecks(false);
    }
  }, []);

  useEffect(() => {
    loadDecks();
  }, [loadDecks]);

  const loadPerformance = useCallback(async (deckId: string) => {
    if (!deckId) {
      setPerfData(null);
      return;
    }
    setLoadingPerf(true);
    try {
      const res = await fetch(
        `/api/teacher/flashcards/decks/${deckId}/performance`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Performans verisi alınamadı.");
      setPerfData(json);
    } catch (err) {
      setMessage({
        type: "error",
        text:
          err instanceof Error ? err.message : "Performans verisi alınamadı.",
      });
    } finally {
      setLoadingPerf(false);
    }
  }, []);

  // Refresh units directly from DB when entering the editor tab
  useEffect(() => {
    if (tab !== "editor") return;
    let active = true;
    fetch("/api/teacher/units", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          json: {
            units?: Array<{ id: string; title: string; order_index?: number }>;
          } | null
        ) => {
          if (active && json?.units && json.units.length > 0) {
            setFetchedUnits(
              json.units.map((u) => ({
                id: u.id,
                title: u.title,
                orderIndex: u.order_index ?? 0,
              }))
            );
          }
        }
      )
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [tab]);

  // Word counts per unit (including uncategorized / general pool)
  const unitWordCounts = useMemo(() => {
    const map = new Map<string, number>();
    let general = 0;
    for (const w of poolWords) {
      if (w.unitId) {
        map.set(w.unitId, (map.get(w.unitId) ?? 0) + 1);
      } else {
        general += 1;
      }
    }
    return { byUnit: map, general };
  }, [poolWords]);

  // Matching curriculum lesson for the currently filtered unit (used if DB unit has 0 words)
  const matchedCurriculumLesson = useMemo(() => {
    if (!poolUnitFilter || poolUnitFilter === "__general__") return null;
    const selectedUnit = unitList.find((u) => u.id === poolUnitFilter);
    if (!selectedUnit) return null;
    return (
      UNIT_LESSONS.find(
        (lesson) =>
          (selectedUnit.orderIndex && selectedUnit.orderIndex === lesson.number) ||
          selectedUnit.title.toLowerCase().includes(lesson.titleEn.toLowerCase()) ||
          selectedUnit.title.toLowerCase().includes(lesson.titleTr.toLowerCase())
      ) ?? null
    );
  }, [poolUnitFilter, unitList]);

  const filteredPoolWords = useMemo(() => {
    const q = poolSearch.trim().toLocaleLowerCase("tr-TR");
    return poolWords.filter((w) => {
      if (poolUnitFilter === "__general__") {
        if (w.unitId) return false;
      } else if (poolUnitFilter) {
        if (w.unitId !== poolUnitFilter) return false;
      }
      if (!q) return true;
      return (
        w.english.toLocaleLowerCase("en-US").includes(q) ||
        w.turkish.toLocaleLowerCase("tr-TR").includes(q)
      );
    });
  }, [poolWords, poolSearch, poolUnitFilter]);

  const selectedWordIds = useMemo(
    () => new Set(cards.map((c) => c.wordId).filter(Boolean) as string[]),
    [cards]
  );

  function resetEditor() {
    setEditingDeckId(null);
    setTitle("");
    setDescription("");
    setUnitId("");
    setTopicLabel("");
    setCards([]);
    setAddNewWordsToPool(false);
    setPoolSearch("");
    setPoolUnitFilter("");
    setAiPanelOpen(false);
    setAiFiles([]);
    setAiNote("");
    setAiPreviews([]);
  }

  function handleSelectDeckUnit(nextUnitId: string) {
    setUnitId(nextUnitId);
    // Automatically filter the word list to the selected unit
    setPoolUnitFilter(nextUnitId);
    if (nextUnitId && !title.trim()) {
      const found = unitList.find((u) => u.id === nextUnitId);
      if (found) {
        setTitle(`${found.title} Kelimeleri`);
      }
    }
  }

  async function handleSyncCurriculumWords() {
    setSyncingUnits(true);
    setMessage(null);
    try {
      const res = await fetch("/api/teacher/units/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seedWords: true }),
      });
      const json = (await res.json()) as {
        error?: string;
        addedWordsCount?: number;
        units?: Array<{ id: string; title: string; order_index?: number }>;
      };
      if (!res.ok) throw new Error(json.error || "Üniteler eşitlenemedi.");
      if (Array.isArray(json.units)) {
        setFetchedUnits(
          json.units.map((u) => ({
            id: u.id,
            title: u.title,
            orderIndex: u.order_index ?? 0,
          }))
        );
      }
      setMessage({
        type: "ok",
        text:
          (json.addedWordsCount ?? 0) > 0
            ? `${json.addedWordsCount} müfredat kelimesi veritabanına aktarıldı.`
            : "Tüm 5 ünite ve müfredat kelimeleri zaten veritabanında güncel.",
      });
      router.refresh();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Üniteler eşitlenemedi.",
      });
    } finally {
      setSyncingUnits(false);
    }
  }

  function handleAddCurriculumLessonWords() {
    if (!matchedCurriculumLesson) return;
    const existingEnglish = new Set(
      cards.map((c) => c.english.trim().toLowerCase())
    );
    const additions: TeacherDeckCardInput[] = [];
    for (const item of matchedCurriculumLesson.vocabulary) {
      if (existingEnglish.has(item.en.trim().toLowerCase())) continue;
      additions.push({
        wordId: null,
        english: item.en,
        turkish: item.tr,
        phonetic: item.phonetic ?? "",
        exampleSentence: item.example ?? "",
        exampleSentenceTr: item.exampleTr ?? "",
        imageUrl: "",
      });
    }
    if (additions.length === 0) {
      setMessage({
        type: "ok",
        text: "Bu ünitenin tüm kelimeleri zaten destede ekli.",
      });
      return;
    }
    setCards((prev) => [...prev, ...additions]);
    setAddNewWordsToPool(true);
    setMessage({
      type: "ok",
      text: `${matchedCurriculumLesson.number}. Ünite'den ${additions.length} kelime desteye eklendi.`,
    });
  }

  // AI Photo Scan Handlers
  function handleAiFileSelection(fileList: FileList | null) {
    if (!fileList || fileList.length === 0) return;
    const incoming = Array.from(fileList);
    setAiFiles((prev) => {
      const merged = [...prev, ...incoming].slice(0, 5);
      if (prev.length + incoming.length > 5) {
        setMessage({
          type: "error",
          text: "Tek seferde en fazla 5 fotoğraf/PDF/Word dosyası yükleyebilirsiniz.",
        });
      }
      return merged;
    });
    if (photoInputRef.current) photoInputRef.current.value = "";
  }

  async function handleScanPhotos() {
    if (aiFiles.length === 0) {
      setMessage({
        type: "error",
        text: "Lütfen en az bir fotoğraf, PDF veya Word (.docx / .doc) dosyası seçin.",
      });
      return;
    }
    setAiScanning(true);
    setMessage(null);
    try {
      const fd = new FormData();
      for (const file of aiFiles) {
        fd.append("files", file);
      }
      if (aiNote.trim()) {
        fd.append("note", aiNote.trim());
      }
      const res = await fetch("/api/teacher/words/extract", {
        method: "POST",
        body: fd,
      });
      const json = (await res.json()) as {
        words?: Array<{
          english: string;
          turkish: string;
          phonetic?: string;
          example_sentence?: string;
          example_sentence_tr?: string;
        }>;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Dosya taranamadı.");
      }
      const extracted = Array.isArray(json.words) ? json.words : [];
      if (extracted.length === 0) {
        setMessage({
          type: "error",
          text: "Dosyada kelime bulunamadı. Daha net bir görsel veya metin içeren belge deneyin.",
        });
        return;
      }
      setAiPreviews(
        extracted.map((w) => ({
          english: w.english,
          turkish: w.turkish,
          phonetic: w.phonetic,
          example_sentence: w.example_sentence,
          example_sentence_tr: w.example_sentence_tr,
          selected: true,
        }))
      );
      setMessage({
        type: "ok",
        text: `${extracted.length} kelime dosyadan çıkarıldı! Kontrol edip desteye ekleyebilirsiniz.`,
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Dosya taranırken hata oluştu.",
      });
    } finally {
      setAiScanning(false);
    }
  }

  function handleAddScannedCardsToDeck() {
    const picked = aiPreviews.filter(
      (item) => item.selected && item.english.trim() && item.turkish.trim()
    );
    if (picked.length === 0) {
      setMessage({
        type: "error",
        text: "Eklemek için en az bir geçerli kelime seçin.",
      });
      return;
    }

    const existing = new Set(cards.map((c) => c.english.trim().toLowerCase()));
    const newCards: TeacherDeckCardInput[] = [];
    for (const item of picked) {
      const key = item.english.trim().toLowerCase();
      if (existing.has(key)) continue;
      existing.add(key);
      newCards.push({
        wordId: null,
        english: item.english.trim(),
        turkish: item.turkish.trim(),
        phonetic: item.phonetic ?? "",
        exampleSentence: item.example_sentence ?? "",
        exampleSentenceTr: item.example_sentence_tr ?? "",
        imageUrl: "",
      });
    }

    if (newCards.length === 0) {
      setMessage({
        type: "ok",
        text: "Seçili kelimelerin tamamı zaten destede bulunuyor.",
      });
      return;
    }

    setCards((prev) => [...prev, ...newCards]);
    if (!title.trim()) {
      const unitTitle = unitList.find((u) => u.id === unitId)?.title;
      setTitle(
        unitTitle
          ? `${unitTitle} — Fotoğraf Kartları`
          : `Fotoğraftan Oluşturulan Deste (${new Date().toLocaleDateString("tr-TR")})`
      );
    }
    setAddNewWordsToPool(true);
    setAiPreviews([]);
    setAiFiles([]);
    setAiNote("");
    setAiPanelOpen(false);
    setMessage({
      type: "ok",
      text: `${newCards.length} yeni flash kart desteye eklendi! "Desteyi Kaydet" diyerek kaydedebilirsiniz.`,
    });
  }

  async function openEditDeck(deckId: string) {
    setMessage(null);
    try {
      const res = await fetch(`/api/teacher/flashcards/decks/${deckId}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Deste yüklenemedi.");
      setEditingDeckId(json.deck.id);
      setTitle(json.deck.title || "");
      setDescription(json.deck.description || "");
      setUnitId(json.deck.unitId || "");
      setTopicLabel(json.deck.topicLabel || "");
      setCards(json.cards ?? []);
      setTab("editor");
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Deste yüklenemedi.",
      });
    }
  }

  function togglePoolWord(word: PoolWordOption) {
    if (selectedWordIds.has(word.id)) {
      setCards((prev) => prev.filter((c) => c.wordId !== word.id));
    } else {
      setCards((prev) => [
        ...prev,
        {
          wordId: word.id,
          english: word.english,
          turkish: word.turkish,
          phonetic: word.phonetic,
          exampleSentence: word.exampleSentence,
          exampleSentenceTr: word.exampleSentenceTr,
          imageUrl: word.imageUrl,
          audioUrl: word.audioUrl,
        },
      ]);
    }
  }

  function addBlankCard() {
    setCards((prev) => [
      ...prev,
      {
        wordId: null,
        english: "",
        turkish: "",
        phonetic: "",
        exampleSentence: "",
        exampleSentenceTr: "",
        imageUrl: "",
      },
    ]);
  }

  function updateCard(index: number, patch: Partial<TeacherDeckCardInput>) {
    setCards((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  function removeCard(index: number) {
    setCards((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleFindImageForCard(index: number, refresh = false) {
    const target = cards[index];
    if (!target || !target.english.trim()) {
      setMessage({
        type: "error",
        text: "Önce kartın İngilizce kelimesini girin.",
      });
      return;
    }

    setFindingImageIdx(index);
    setMessage(null);
    try {
      const res = await fetch("/api/teacher/flashcards/find-image", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          english: target.english,
          turkish: target.turkish || null,
          exampleSentence: target.exampleSentence || null,
          wordId: target.wordId ?? null,
          flashcardId: target.id ?? null,
          refresh,
        }),
      });
      const json = (await res.json()) as {
        imageUrl?: string | null;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || "Görsel aranamadı.");
      }
      if (!json.imageUrl) {
        setMessage({
          type: "error",
          text: `"${target.english}" için uygun görsel bulunamadı.`,
        });
        return;
      }
      updateCard(index, { imageUrl: json.imageUrl });
      setMessage({
        type: "ok",
        text: `"${target.english}" için AI görsel eklendi.`,
      });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Görsel bulunamadı.",
      });
    } finally {
      setFindingImageIdx(null);
    }
  }

  async function handleFindAllMissingImages() {
    const targets = cards
      .map((c, idx) => ({ c, idx }))
      .filter(({ c }) => c.english.trim() && !c.imageUrl?.trim());

    if (targets.length === 0) {
      setMessage({
        type: "ok",
        text: "Tüm kartlarda zaten görsel bulunuyor.",
      });
      return;
    }

    setFindingAllImages(true);
    setMessage(null);
    let foundCount = 0;

    for (const { c, idx } of targets) {
      try {
        const res = await fetch("/api/teacher/flashcards/find-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            english: c.english,
            turkish: c.turkish || null,
            exampleSentence: c.exampleSentence || null,
            wordId: c.wordId ?? null,
            flashcardId: c.id ?? null,
          }),
        });
        if (!res.ok) continue;
        const json = (await res.json()) as { imageUrl?: string | null };
        if (json.imageUrl) {
          foundCount += 1;
          updateCard(idx, { imageUrl: json.imageUrl });
        }
      } catch {
        // Continue with next card
      }
    }

    setFindingAllImages(false);
    setMessage({
      type: foundCount > 0 ? "ok" : "error",
      text:
        foundCount > 0
          ? `${foundCount} / ${targets.length} kart için AI ile görsel bulundu.`
          : "Eksik kartlar için uygun görsel bulunamadı.",
    });
  }

  async function handleSaveDeck() {
    setMessage(null);
    if (!title.trim()) {
      setMessage({ type: "error", text: "Lütfen deste adını girin." });
      return;
    }
    const validCards = cards.filter(
      (c) => c.english.trim() && c.turkish.trim()
    );
    if (validCards.length === 0) {
      setMessage({
        type: "error",
        text: "En az bir geçerli kart (İngilizce ve Türkçe) ekleyin.",
      });
      return;
    }

    setSavingDeck(true);
    try {
      const url = editingDeckId
        ? `/api/teacher/flashcards/decks/${editingDeckId}`
        : "/api/teacher/flashcards/decks";
      const method = editingDeckId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          unitId: unitId || null,
          topicLabel: topicLabel.trim() || null,
          cards: validCards,
          addNewWordsToPool: editingDeckId ? false : addNewWordsToPool,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Deste kaydedilemedi.");

      setMessage({
        type: "ok",
        text: editingDeckId
          ? "Deste başarıyla güncellendi."
          : "Yeni flash kart destesi oluşturuldu.",
      });
      resetEditor();
      setTab("decks");
      await loadDecks();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Deste kaydedilemedi.",
      });
    } finally {
      setSavingDeck(false);
    }
  }

  async function handleDuplicateDeck(deckId: string) {
    setMessage(null);
    const res = await fetch(
      `/api/teacher/flashcards/decks/${deckId}/duplicate`,
      { method: "POST" }
    );
    const json = await res.json();
    if (!res.ok) {
      setMessage({ type: "error", text: json.error || "Deste çoğaltılamadı." });
      return;
    }
    setMessage({ type: "ok", text: "Deste kopyalandı." });
    await loadDecks();
  }

  async function handleArchiveToggle(deck: TeacherDeckSummary) {
    setMessage(null);
    const res = await fetch(`/api/teacher/flashcards/decks/${deck.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived: !deck.isArchived }),
    });
    const json = await res.json();
    if (!res.ok) {
      setMessage({ type: "error", text: json.error || "İşlem başarısız." });
      return;
    }
    setMessage({
      type: "ok",
      text: deck.isArchived ? "Deste arşivden çıkarıldı." : "Deste arşivlendi.",
    });
    await loadDecks();
  }

  async function handleDeleteDeck(deck: TeacherDeckSummary) {
    if (
      !window.confirm(
        `"${deck.title}" destesini silmek istediğinize emin misiniz? Öğrenci çalışma kayıtları varsa geçmişi korumak için otomatik arşivlenecektir.`
      )
    ) {
      return;
    }
    setMessage(null);
    const res = await fetch(`/api/teacher/flashcards/decks/${deck.id}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (!res.ok) {
      setMessage({ type: "error", text: json.error || "Deste silinemedi." });
      return;
    }
    setMessage({
      type: "ok",
      text: json.archivedInstead
        ? json.message
        : "Deste başarıyla silindi.",
    });
    await loadDecks();
  }

  async function handleCreateAssignment() {
    if (!assignDeck) return;
    setSavingAssign(true);
    setMessage(null);
    try {
      const res = await fetch(
        `/api/teacher/flashcards/decks/${assignDeck.id}/assignments`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetType,
            targetClassIds: targetType === "class" ? selectedClassIds : [],
            targetStudentIds:
              targetType === "student" ? selectedStudentIds : [],
            instructions: assignInstructions.trim() || null,
            startsAt: assignStartsAt
              ? new Date(assignStartsAt).toISOString()
              : new Date().toISOString(),
            dueDate: assignDueDate
              ? new Date(`${assignDueDate}T23:59:59`).toISOString()
              : null,
            isActive: assignActive,
          }),
        }
      );
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Atama oluşturulamadı.");

      setMessage({
        type: "ok",
        text: `"${assignDeck.title}" destesi başarıyla atandı.`,
      });
      setAssignDeck(null);
      setAssignInstructions("");
      setAssignDueDate("");
      setSelectedClassIds([]);
      setSelectedStudentIds([]);
      await loadDecks();
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Atama oluşturulamadı.",
      });
    } finally {
      setSavingAssign(false);
    }
  }

  async function handleToggleAssignmentActive(
    assignmentId: string,
    nextActive: boolean
  ) {
    const res = await fetch(
      `/api/teacher/flashcards/assignments/${assignmentId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: nextActive }),
      }
    );
    if (res.ok) {
      await loadDecks();
    }
  }

  const visibleDecks = decks.filter((d) =>
    showArchived ? true : !d.isArchived
  );

  return (
    <div style={{ minHeight: "100vh", background: "#F6F3EA" }}>
      <header className="tfc-topbar">
        <div className="tfc-topbar-inner">
          <div>
            <Link href="/ogretmen" className="tfc-back-link">
              <ArrowLeft size={14} />
              Öğretmen Paneline Dön
            </Link>
            <h1 className="tfc-head-title">Flash Kart Yönetimi</h1>
            <p className="tfc-head-sub">
              {teacherName} · Deste oluştur, Ortak Kelime Havuzundan seç,
              sınıflara ata ve performansı takip et.
            </p>
          </div>
          <div className="tfc-topbar-actions">
            <button
              type="button"
              className="tfc-btn tfc-btn--ink"
              onClick={() => {
                if (tab !== "editor") {
                  resetEditor();
                  setTab("editor");
                }
                setAiPanelOpen(true);
              }}
            >
              <Camera size={15} />
              Fotoğraftan Otomatik Oluştur
            </button>
            <button
              type="button"
              className="tfc-btn tfc-btn--primary"
              onClick={() => {
                resetEditor();
                setTab("editor");
              }}
            >
              <Plus size={15} />
              Yeni Deste Oluştur
            </button>
          </div>
        </div>
      </header>

      <main className="tfc-page">
        <div className="tfc-tabs">
          <button
            type="button"
            className={`tfc-tab ${tab === "decks" ? "is-active" : ""}`}
            onClick={() => setTab("decks")}
          >
            <Layers size={15} />
            Desteler ({decks.filter((d) => !d.isArchived).length})
          </button>
          <button
            type="button"
            className={`tfc-tab ${tab === "editor" ? "is-active" : ""}`}
            onClick={() => setTab("editor")}
          >
            <Edit3 size={15} />
            {editingDeckId ? "Desteyi Düzenle" : "Deste Oluştur"}
          </button>
          <button
            type="button"
            className={`tfc-tab ${tab === "performance" ? "is-active" : ""}`}
            onClick={() => {
              setTab("performance");
              if (!perfDeckId && decks[0]) {
                setPerfDeckId(decks[0].id);
                loadPerformance(decks[0].id);
              }
            }}
          >
            <BarChart3 size={15} />
            Öğrenci Performansı
          </button>
        </div>

        {message && (
          <div
            className={`tfc-alert ${
              message.type === "error" ? "tfc-alert--error" : ""
            }`}
          >
            {message.text}
          </div>
        )}

        {/* TAB 1: DECK LIST */}
        {tab === "decks" && (
          <div className="tfc-card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <strong style={{ fontSize: "15px" }}>
                Kayıtlı Flash Kart Desteleri
              </strong>
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={showArchived}
                  onChange={(e) => setShowArchived(e.target.checked)}
                />
                Arşivlenenleri Göster
              </label>
            </div>

            {loadingDecks ? (
              <p style={{ fontSize: "14px", color: "#686159" }}>
                Desteler yükleniyor...
              </p>
            ) : visibleDecks.length === 0 ? (
              <p style={{ fontSize: "14px", color: "#686159" }}>
                Henüz bir flash kart destesi bulunmuyor. Sağ üstten &ldquo;Yeni
                Deste Oluştur&rdquo; butonuna tıklayarak başlayabilirsiniz.
              </p>
            ) : (
              <div className="tfc-grid">
                {visibleDecks.map((deck) => (
                  <article
                    key={deck.id}
                    className={`tfc-deck-item ${
                      deck.isArchived ? "tfc-deck-item--archived" : ""
                    }`}
                  >
                    <div className="tfc-deck-head">
                      <div>
                        <h2 className="tfc-deck-title">{deck.title}</h2>
                        {deck.description && (
                          <p className="tfc-deck-desc">{deck.description}</p>
                        )}
                      </div>
                      <span
                        className={`tfc-badge ${
                          deck.isArchived
                            ? "tfc-badge--archived"
                            : deck.activeAssignmentCount > 0
                            ? "tfc-badge--active"
                            : ""
                        }`}
                      >
                        {deck.isArchived
                          ? "Arşiv"
                          : deck.activeAssignmentCount > 0
                          ? "Atandı"
                          : "Taslak"}
                      </span>
                    </div>

                    <div className="tfc-meta-row">
                      <span>{deck.cardCount} kart</span>
                      <span>Ünite: {deck.unitTitle || "Genel"}</span>
                      <span>Oluşturan: {deck.teacherName}</span>
                    </div>

                    {deck.assignments.length > 0 && (
                      <div className="tfc-assign-list">
                        {deck.assignments.map((a) => (
                          <div key={a.id} className="tfc-assign-pill">
                            <span>
                              {a.targetLabels.join(", ")}
                              {a.dueDate ? ` · Son: ${formatDate(a.dueDate)}` : ""}
                            </span>
                            {deck.isOwner && (
                              <button
                                type="button"
                                className="tfc-btn"
                                onClick={() =>
                                  handleToggleAssignmentActive(a.id, !a.isActive)
                                }
                              >
                                {a.isActive ? "Aktif" : "Pasif"}
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="tfc-actions">
                      <button
                        type="button"
                        className="tfc-btn tfc-btn--primary"
                        onClick={() => {
                          setPerfDeckId(deck.id);
                          setTab("performance");
                          loadPerformance(deck.id);
                        }}
                      >
                        <BarChart3 size={14} />
                        Performans
                      </button>

                      {deck.isOwner && !deck.isArchived && (
                        <button
                          type="button"
                          className="tfc-btn tfc-btn--ink"
                          onClick={() => setAssignDeck(deck)}
                        >
                          <Send size={14} />
                          Ata
                        </button>
                      )}

                      {deck.isOwner && (
                        <button
                          type="button"
                          className="tfc-btn"
                          onClick={() => openEditDeck(deck.id)}
                        >
                          <Edit3 size={14} />
                          Düzenle
                        </button>
                      )}

                      <button
                        type="button"
                        className="tfc-btn"
                        onClick={() => handleDuplicateDeck(deck.id)}
                      >
                        <Copy size={14} />
                        Çoğalt
                      </button>

                      {deck.isOwner && (
                        <>
                          <button
                            type="button"
                            className="tfc-btn"
                            onClick={() => handleArchiveToggle(deck)}
                          >
                            <Archive size={14} />
                            {deck.isArchived ? "Çıkar" : "Arşivle"}
                          </button>
                          <button
                            type="button"
                            className="tfc-btn tfc-btn--danger"
                            onClick={() => handleDeleteDeck(deck)}
                          >
                            <Trash2 size={14} />
                            Sil
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CREATE / EDIT DECK */}
        {tab === "editor" && (
          <div className="tfc-card">
            {/* AI Photo Scan Box (Directly connected to /api/teacher/words/extract) */}
            <div className="tfc-ai-box" style={{ marginBottom: 0 }}>
              <div className="tfc-ai-header">
                <div className="tfc-ai-title">
                  <Camera size={18} className="tfc-ai-icon" />
                  <strong>Fotoğraf, PDF veya Word&apos;den Otomatik Flash Kart Oluştur (AI)</strong>
                </div>
                <button
                  type="button"
                  className={`tfc-btn ${aiPanelOpen ? "" : "tfc-btn--primary"}`}
                  onClick={() => setAiPanelOpen((prev) => !prev)}
                >
                  {aiPanelOpen ? (
                    <>
                      <X size={14} />
                      Kapat
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} />
                      Dosyadan Otomatik Oluştur
                    </>
                  )}
                </button>
              </div>

              {aiPanelOpen && (
                <div
                  className="tfc-ai-content"
                  onPaste={(e) => {
                    const pastedFiles: File[] = [];
                    for (const item of Array.from(e.clipboardData.items)) {
                      if (item.kind === "file") {
                        const f = item.getAsFile();
                        if (f) pastedFiles.push(f);
                      }
                    }
                    if (pastedFiles.length > 0) {
                      e.preventDefault();
                      setAiFiles((prev) => [...prev, ...pastedFiles].slice(0, 5));
                    }
                  }}
                >
                  <p className="tfc-ai-hint">
                    Ders kitabı, defter veya tahta fotoğrafı (JPG/PNG/WEBP), PDF ya da{" "}
                    <strong>Word (.docx / .doc)</strong> belgesi yükleyin (en fazla 5 dosya · Ctrl+V
                    ile ekran görüntüsü yapıştırabilirsiniz). Yapay zeka kelimeleri çıkarıp doğrudan
                    flash kart olarak desteye ekler.
                  </p>

                  <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" }}>
                    <label className="tfc-file-upload">
                      <input
                        ref={photoInputRef}
                        type="file"
                        accept="image/*,application/pdf,.docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword,.txt,.csv"
                        multiple
                        onChange={(e) => handleAiFileSelection(e.target.files)}
                      />
                      <span className="tfc-btn tfc-btn--ink">
                        <Upload size={14} />
                        Fotoğraf / PDF / Word Seç
                      </span>
                    </label>

                    <input
                      className="tfc-input"
                      style={{ flex: "1 1 220px", minWidth: "200px" }}
                      placeholder="İsteğe bağlı not (ör: Sadece koyu yazılı kelimeleri al)"
                      value={aiNote}
                      onChange={(e) => setAiNote(e.target.value)}
                    />

                    <button
                      type="button"
                      className="tfc-btn tfc-btn--primary"
                      disabled={aiScanning || aiFiles.length === 0}
                      onClick={handleScanPhotos}
                    >
                      {aiScanning ? (
                        <Loader2 size={14} className="tfc-spin" />
                      ) : (
                        <Sparkles size={14} />
                      )}
                      {aiScanning ? "Dosya Taranıyor..." : "Kelimeleri Çıkar"}
                    </button>
                  </div>

                  {aiFiles.length > 0 && (
                    <div className="tfc-ai-file-chips">
                      {aiFiles.map((f, idx) => (
                        <span key={`${f.name}-${idx}`} className="tfc-ai-file-chip">
                          {f.name}
                          <button
                            type="button"
                            aria-label={`${f.name} kaldır`}
                            onClick={() =>
                              setAiFiles((prev) => prev.filter((_, i) => i !== idx))
                            }
                          >
                            <X size={12} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {aiPreviews.length > 0 && (
                    <div className="tfc-ai-preview-wrap">
                      <div className="tfc-ai-preview-head">
                        <strong>
                          Çıkarılan Kelimeler ({aiPreviews.filter((p) => p.selected).length} /{" "}
                          {aiPreviews.length} seçili)
                        </strong>
                        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                          <button
                            type="button"
                            className="tfc-btn"
                            onClick={() => {
                              const allSelected = aiPreviews.every((p) => p.selected);
                              setAiPreviews((prev) =>
                                prev.map((p) => ({ ...p, selected: !allSelected }))
                              );
                            }}
                          >
                            <Check size={13} />
                            {aiPreviews.every((p) => p.selected)
                              ? "Seçimi Temizle"
                              : "Tümünü Seç"}
                          </button>
                          <button
                            type="button"
                            className="tfc-btn tfc-btn--primary"
                            onClick={handleAddScannedCardsToDeck}
                          >
                            <Plus size={14} />
                            Seçili Kelimeleri Flashcard Yap
                          </button>
                        </div>
                      </div>

                      <div className="tfc-ai-preview-list">
                        {aiPreviews.map((item, idx) => (
                          <div
                            key={`${item.english}-${idx}`}
                            className={`tfc-ai-preview-row ${item.selected ? "is-selected" : ""}`}
                          >
                            <input
                              type="checkbox"
                              checked={item.selected}
                              onChange={(e) =>
                                setAiPreviews((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, selected: e.target.checked } : row
                                  )
                                )
                              }
                            />
                            <input
                              className="tfc-input"
                              style={{ padding: "6px 9px", fontSize: "13px" }}
                              value={item.english}
                              placeholder="İngilizce"
                              onChange={(e) =>
                                setAiPreviews((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, english: e.target.value } : row
                                  )
                                )
                              }
                            />
                            <input
                              className="tfc-input"
                              style={{ padding: "6px 9px", fontSize: "13px" }}
                              value={item.turkish}
                              placeholder="Türkçe"
                              onChange={(e) =>
                                setAiPreviews((prev) =>
                                  prev.map((row, i) =>
                                    i === idx ? { ...row, turkish: e.target.value } : row
                                  )
                                )
                              }
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="tfc-form-grid">
              <div className="tfc-field">
                <label className="tfc-label">Deste Adı *</label>
                <input
                  className="tfc-input"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Örn: 1. Ünite School Life Kelimeleri"
                />
              </div>

              <div className="tfc-field">
                <label className="tfc-label">İlgili Ünite / Ders (Aktif {unitList.length} Ünite)</label>
                <select
                  className="tfc-select"
                  value={unitId}
                  onChange={(e) => handleSelectDeckUnit(e.target.value)}
                >
                  <option value="">Ünite seçin (opsiyonel)</option>
                  {unitList.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.title} ({unitWordCounts.byUnit.get(u.id) ?? 0} kelime)
                    </option>
                  ))}
                </select>
              </div>

              <div className="tfc-field">
                <label className="tfc-label">Özel Konu Etiketi</label>
                <input
                  className="tfc-input"
                  value={topicLabel}
                  onChange={(e) => setTopicLabel(e.target.value)}
                  placeholder="Örn: Sınav Tekrarı"
                />
              </div>

              <div className="tfc-field">
                <label className="tfc-label">Açıklama</label>
                <input
                  className="tfc-input"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Öğrencilere deste hakkında kısa bilgi"
                />
              </div>
            </div>

            {/* Pool & Active Unit word selector */}
            <div className="tfc-pool-box">
              <div className="tfc-pool-toolbar">
                <strong style={{ fontSize: "13px" }}>
                  Ünite / Ortak Kelime Havuzundan Seç ({filteredPoolWords.length} / {poolWords.length} kelime)
                </strong>
                <div className="tfc-pool-controls">
                  <select
                    className="tfc-select"
                    style={{ flex: "1 1 200px", maxWidth: "100%", padding: "10px 12px", fontSize: "13px", minHeight: "44px" }}
                    value={poolUnitFilter}
                    onChange={(e) => setPoolUnitFilter(e.target.value)}
                  >
                    <option value="">Tüm Üniteler &amp; Ortak Havuz ({poolWords.length})</option>
                    {unitList.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.title} ({unitWordCounts.byUnit.get(u.id) ?? 0})
                      </option>
                    ))}
                    <option value="__general__">
                      Sadece Ortak Havuz ({unitWordCounts.general})
                    </option>
                  </select>
                  <button
                    type="button"
                    className="tfc-btn"
                    disabled={syncingUnits}
                    onClick={handleSyncCurriculumWords}
                    title="5 aktif ünite ve müfredat kelimelerini veritabanına eşitle"
                  >
                    <RefreshCw size={13} className={syncingUnits ? "tfc-spin" : ""} />
                    {syncingUnits ? "Eşitleniyor..." : "Üniteleri Yenile"}
                  </button>
                  <div className="tfc-pool-search-wrap">
                    <Search
                      size={14}
                      style={{
                        position: "absolute",
                        left: "10px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        color: "#7c756d",
                      }}
                    />
                    <input
                      className="tfc-input"
                      style={{
                        width: "100%",
                        minHeight: "44px",
                        padding: "10px 12px 10px 30px",
                        fontSize: "13px",
                      }}
                      placeholder="Kelime ara..."
                      value={poolSearch}
                      onChange={(e) => setPoolSearch(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              {/* Clickable Unit Filter Chips */}
              <div className="tfc-unit-chips" role="tablist" aria-label="Aktif ünite seçimi">
                <button
                  type="button"
                  role="tab"
                  aria-selected={poolUnitFilter === ""}
                  className={`tfc-unit-chip ${poolUnitFilter === "" ? "is-active" : ""}`}
                  onClick={() => setPoolUnitFilter("")}
                >
                  Tümü ({poolWords.length})
                </button>
                {unitList.map((u) => {
                  const count = unitWordCounts.byUnit.get(u.id) ?? 0;
                  const active = poolUnitFilter === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={`tfc-unit-chip ${active ? "is-active" : ""}`}
                      onClick={() => {
                        setPoolUnitFilter(u.id);
                        if (!unitId) setUnitId(u.id);
                      }}
                    >
                      {u.title} ({count})
                    </button>
                  );
                })}
                <button
                  type="button"
                  role="tab"
                  aria-selected={poolUnitFilter === "__general__"}
                  className={`tfc-unit-chip ${poolUnitFilter === "__general__" ? "is-active" : ""}`}
                  onClick={() => setPoolUnitFilter("__general__")}
                >
                  Ortak Havuz ({unitWordCounts.general})
                </button>
              </div>

              {filteredPoolWords.length === 0 ? (
                <div className="tfc-pool-empty">
                  <p style={{ fontSize: "12.5px", color: "#686159", margin: 0 }}>
                    Bu ünitede eşleşen onaylı kelime bulunamadı.
                  </p>
                  <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                    {matchedCurriculumLesson && (
                      <button
                        type="button"
                        className="tfc-btn tfc-btn--primary"
                        onClick={handleAddCurriculumLessonWords}
                      >
                        <Plus size={14} />
                        {matchedCurriculumLesson.number}. Ünite Müfredat Kelimelerini Ekle ({matchedCurriculumLesson.vocabulary.length})
                      </button>
                    )}
                    <button
                      type="button"
                      className="tfc-btn tfc-btn--ink"
                      disabled={syncingUnits}
                      onClick={handleSyncCurriculumWords}
                    >
                      <RefreshCw size={13} className={syncingUnits ? "tfc-spin" : ""} />
                      5 Ünite Kelimelerini Havuza Aktar
                    </button>
                  </div>
                </div>
              ) : (
                <div className="tfc-pool-list">
                  {filteredPoolWords.map((w) => {
                    const checked = selectedWordIds.has(w.id);
                    return (
                      <label
                        key={w.id}
                        className={`tfc-pool-item ${
                          checked ? "is-selected" : ""
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePoolWord(w)}
                        />
                        <div>
                          <strong style={{ display: "block" }}>
                            {w.english}
                          </strong>
                          <span style={{ color: "#686159" }}>{w.turkish}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Review & edit cards */}
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <strong style={{ fontSize: "14px" }}>
                Destedeki Kartlar ({cards.length})
              </strong>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {cards.length > 0 && (
                  <button
                    type="button"
                    className="tfc-btn tfc-btn--primary"
                    disabled={findingAllImages || findingImageIdx !== null}
                    onClick={handleFindAllMissingImages}
                  >
                    {findingAllImages ? (
                      <Loader2 size={14} className="tfc-spin" />
                    ) : (
                      <Sparkles size={14} />
                    )}
                    {findingAllImages
                      ? "Görseller Bulunuyor..."
                      : "Eksik Görselleri AI ile Bul"}
                  </button>
                )}
                <button
                  type="button"
                  className="tfc-btn tfc-btn--ink"
                  onClick={addBlankCard}
                >
                  <Plus size={14} />
                  Yeni Kart Ekle
                </button>
              </div>
            </div>

            {cards.length === 0 ? (
              <p style={{ fontSize: "13px", color: "#686159" }}>
                Yukarıdaki Ortak Kelime Havuzundan kelime seçebilir veya
                &ldquo;Yeni Kart Ekle&rdquo; butonuyla özel kart oluşturabilirsiniz.
              </p>
            ) : (
              cards.map((card, idx) => (
                <div key={`${card.wordId ?? "new"}-${idx}`} className="tfc-card-editor">
                  <div className="tfc-card-editor-head">
                    <span>
                      Kart #{idx + 1}{" "}
                      {card.wordId ? "(Havuzdan Bağlı)" : "(Özel Kart)"}
                    </span>
                    <button
                      type="button"
                      className="tfc-btn tfc-btn--danger"
                      onClick={() => removeCard(idx)}
                    >
                      <Trash2 size={13} />
                      Kaldır
                    </button>
                  </div>

                  <div className="tfc-card-editor-grid">
                    <div className="tfc-field">
                      <label className="tfc-label">İngilizce Kelime *</label>
                      <input
                        className="tfc-input"
                        value={card.english}
                        onChange={(e) =>
                          updateCard(idx, { english: e.target.value })
                        }
                      />
                    </div>
                    <div className="tfc-field">
                      <label className="tfc-label">Türkçe Karşılığı *</label>
                      <input
                        className="tfc-input"
                        value={card.turkish}
                        onChange={(e) =>
                          updateCard(idx, { turkish: e.target.value })
                        }
                      />
                    </div>
                    <div className="tfc-field">
                      <label className="tfc-label">Fonetik Telaffuz</label>
                      <input
                        className="tfc-input"
                        value={card.phonetic ?? ""}
                        placeholder="/ˈæp.əl/"
                        onChange={(e) =>
                          updateCard(idx, { phonetic: e.target.value })
                        }
                      />
                    </div>
                    <div className="tfc-field">
                      <label className="tfc-label">Örnek İngilizce Cümle</label>
                      <input
                        className="tfc-input"
                        value={card.exampleSentence ?? ""}
                        onChange={(e) =>
                          updateCard(idx, { exampleSentence: e.target.value })
                        }
                      />
                    </div>
                    <div className="tfc-field">
                      <label className="tfc-label">Örnek Cümle Çevirisi</label>
                      <input
                        className="tfc-input"
                        value={card.exampleSentenceTr ?? ""}
                        onChange={(e) =>
                          updateCard(idx, { exampleSentenceTr: e.target.value })
                        }
                      />
                    </div>
                    <div className="tfc-field tfc-field--full">
                      <label className="tfc-label">
                        Ön Yüz Görseli (AI Otomatik Bulur veya Manuel URL)
                      </label>
                      <div className="tfc-img-row">
                        {card.imageUrl?.trim() ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={card.imageUrl}
                            alt={card.english || "Kart görseli"}
                            className="tfc-img-thumb"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="tfc-img-thumb tfc-img-thumb--empty">
                            Yok
                          </div>
                        )}
                        <input
                          className="tfc-input"
                          value={card.imageUrl ?? ""}
                          placeholder="Boş bırakırsanız AI öğrenci kartında otomatik bulur"
                          onChange={(e) =>
                            updateCard(idx, { imageUrl: e.target.value })
                          }
                        />
                        <button
                          type="button"
                          className="tfc-btn tfc-btn--primary"
                          disabled={
                            findingImageIdx === idx ||
                            findingAllImages ||
                            !card.english.trim()
                          }
                          onClick={() =>
                            handleFindImageForCard(
                              idx,
                              Boolean(card.imageUrl?.trim())
                            )
                          }
                        >
                          {findingImageIdx === idx ? (
                            <Loader2 size={14} className="tfc-spin" />
                          ) : (
                            <Sparkles size={14} />
                          )}
                          {card.imageUrl?.trim()
                            ? "Farklı Görsel"
                            : "AI Görsel Bul"}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}

            {!editingDeckId && (
              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "13px",
                  fontWeight: 600,
                }}
              >
                <input
                  type="checkbox"
                  checked={addNewWordsToPool}
                  onChange={(e) => setAddNewWordsToPool(e.target.checked)}
                />
                Yeni eklediğim özel kelimeleri Ortak Kelime Havuzuna da kaydet
              </label>
            )}

            <div className="tfc-save-row">
              <button
                type="button"
                className="tfc-btn tfc-btn--primary"
                disabled={savingDeck}
                onClick={handleSaveDeck}
              >
                {savingDeck
                  ? "Kaydediliyor..."
                  : editingDeckId
                  ? "Değişiklikleri Kaydet"
                  : "Desteyi Kaydet"}
              </button>
              <button
                type="button"
                className="tfc-btn"
                onClick={() => {
                  resetEditor();
                  setTab("decks");
                }}
              >
                İptal
              </button>
            </div>
          </div>
        )}

        {/* TAB 3: PERFORMANCE */}
        {tab === "performance" && (
          <div className="tfc-card">
            <div className="tfc-field" style={{ maxWidth: "380px" }}>
              <label className="tfc-label">Raporlanacak Deste</label>
              <select
                className="tfc-select"
                value={perfDeckId}
                onChange={(e) => {
                  setPerfDeckId(e.target.value);
                  loadPerformance(e.target.value);
                }}
              >
                <option value="">Deste seçin</option>
                {decks.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title} ({d.cardCount} kart)
                  </option>
                ))}
              </select>
            </div>

            {loadingPerf ? (
              <p style={{ fontSize: "14px", color: "#686159" }}>
                Performans verileri hesaplanıyor...
              </p>
            ) : !perfData ? (
              <p style={{ fontSize: "14px", color: "#686159" }}>
                İstatistikleri görmek için bir deste seçin.
              </p>
            ) : (
              <>
                <div className="tfc-kpi-grid">
                  <div className="tfc-kpi">
                    <strong>{perfData.summary.assignedStudentCount}</strong>
                    <span>Atanan Öğrenci</span>
                  </div>
                  <div className="tfc-kpi">
                    <strong>{perfData.summary.completedStudentCount}</strong>
                    <span>Tamamlayan</span>
                  </div>
                  <div className="tfc-kpi">
                    <strong>{perfData.summary.notStartedStudentCount}</strong>
                    <span>Henüz Başlamayan</span>
                  </div>
                  <div className="tfc-kpi">
                    <strong>%{perfData.summary.averageAccuracyPct}</strong>
                    <span>Ortalama Başarı</span>
                  </div>
                </div>

                {perfData.hardestWords.length > 0 && (
                  <div>
                    <strong
                      style={{
                        display: "block",
                        fontSize: "14px",
                        marginBottom: "8px",
                      }}
                    >
                      En Çok Zorlanılan Kelimeler
                    </strong>
                    <div className="tfc-hard-words">
                      {perfData.hardestWords.map((hw) => (
                        <span key={hw.english} className="tfc-hard-chip">
                          {hw.english} ({hw.turkish}) · {hw.reviewTotal} tekrar
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="tfc-table-wrap">
                  <table className="tfc-table">
                    <thead>
                      <tr>
                        <th>Öğrenci</th>
                        <th>Sınıf</th>
                        <th>Durum</th>
                        <th>Bildim / Tekrar</th>
                        <th>Başarı</th>
                        <th>Son Çalışma</th>
                        <th>Detay</th>
                      </tr>
                    </thead>
                    <tbody>
                      {perfData.studentRows.length === 0 ? (
                        <tr>
                          <td colSpan={7} style={{ color: "#686159" }}>
                            Bu desteye henüz öğrenci atanmamış veya çalışma
                            kaydı bulunmuyor.
                          </td>
                        </tr>
                      ) : (
                        perfData.studentRows.map((row) => (
                          <tr key={row.studentId}>
                            <td data-label="Öğrenci">
                              <strong>{row.fullName}</strong> ({row.schoolNumber})
                            </td>
                            <td data-label="Sınıf">{row.className}</td>
                            <td data-label="Durum">
                              <span
                                className={`tfc-badge ${
                                  row.status === "completed"
                                    ? "tfc-badge--active"
                                    : row.status === "in_progress"
                                    ? "tfc-badge--peach"
                                    : ""
                                }`}
                              >
                                {row.status === "completed"
                                  ? "Tamamlandı"
                                  : row.status === "in_progress"
                                  ? "Devam Ediyor"
                                  : "Başlamadı"}
                              </span>
                            </td>
                            <td data-label="Bildim / Tekrar">
                              {row.knownCount} / {row.reviewCount}
                            </td>
                            <td data-label="Başarı">%{row.accuracyPct}</td>
                            <td data-label="Son Çalışma">{formatDate(row.lastStudiedAt)}</td>
                            <td data-label="Detay">
                              <button
                                type="button"
                                className="tfc-btn"
                                onClick={() => setSelectedStudentDetail(row)}
                              >
                                İncele
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}
      </main>

      {/* ASSIGN DECK MODAL */}
      {assignDeck && (
        <div
          className="tfc-modal-backdrop"
          onClick={() => setAssignDeck(null)}
        >
          <div className="tfc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tfc-modal-header">
              <h2 className="tfc-deck-title">
                Desteyi Ata: {assignDeck.title}
              </h2>
              <button
                type="button"
                className="tfc-btn"
                aria-label="Kapat"
                onClick={() => setAssignDeck(null)}
              >
                <X size={15} />
              </button>
            </div>

            <div className="tfc-modal-body">
              <div className="tfc-field">
                <label className="tfc-label">Hedef Seçimi</label>
                <select
                  className="tfc-select"
                  value={targetType}
                  onChange={(e) =>
                    setTargetType(
                      e.target.value as "both_classes" | "class" | "student"
                    )
                  }
                >
                  <option value="both_classes">Her İki Sınıf (5A ve 5B)</option>
                  <option value="class">Belirli Sınıf(lar) (5A / 5B)</option>
                  <option value="student">Belirli Öğrenciler</option>
                </select>
              </div>

              {targetType === "class" && (
                <div className="tfc-field">
                  <label className="tfc-label">Sınıfları Seçin</label>
                  <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                    {classes.map((cls) => {
                      const checked = selectedClassIds.includes(cls.id);
                      return (
                        <label
                          key={cls.id}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "6px",
                            fontSize: "13px",
                            fontWeight: 700,
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedClassIds((prev) =>
                                checked
                                  ? prev.filter((id) => id !== cls.id)
                                  : [...prev, cls.id]
                              )
                            }
                          />
                          {cls.name} {cls.label ? `(${cls.label})` : ""}
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {targetType === "student" && (
                <div className="tfc-field">
                  <label className="tfc-label">
                    Öğrencileri Seçin ({selectedStudentIds.length})
                  </label>
                  <div className="tfc-student-picker">
                    {students.map((st) => {
                      const checked = selectedStudentIds.includes(st.id);
                      return (
                        <label
                          key={st.id}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            fontSize: "12px",
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedStudentIds((prev) =>
                                checked
                                  ? prev.filter((id) => id !== st.id)
                                  : [...prev, st.id]
                              )
                            }
                          />
                          <span>
                            {st.fullName} ({st.className})
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="tfc-form-grid">
                <div className="tfc-field">
                  <label className="tfc-label">Başlangıç Tarihi</label>
                  <input
                    type="date"
                    className="tfc-input"
                    value={assignStartsAt}
                    onChange={(e) => setAssignStartsAt(e.target.value)}
                  />
                </div>
                <div className="tfc-field">
                  <label className="tfc-label">Son Çalışma Tarihi (Ops.)</label>
                  <input
                    type="date"
                    className="tfc-input"
                    value={assignDueDate}
                    onChange={(e) => setAssignDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="tfc-field">
                <label className="tfc-label">
                  Öğrenciye Gösterilecek Açıklama
                </label>
                <textarea
                  className="tfc-textarea"
                  value={assignInstructions}
                  onChange={(e) => setAssignInstructions(e.target.value)}
                  placeholder="Örn: Cuma dersine kadar tüm kartları en az bir kez tekrar edin."
                />
              </div>

              <label
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  fontSize: "13px",
                  fontWeight: 700,
                }}
              >
                <input
                  type="checkbox"
                  checked={assignActive}
                  onChange={(e) => setAssignActive(e.target.checked)}
                />
                Atama hemen aktif olsun
              </label>
            </div>

            <div className="tfc-modal-footer">
              <button
                type="button"
                className="tfc-btn"
                onClick={() => setAssignDeck(null)}
              >
                Vazgeç
              </button>
              <button
                type="button"
                className="tfc-btn tfc-btn--primary"
                disabled={savingAssign}
                onClick={handleCreateAssignment}
              >
                {savingAssign ? "Atanıyor..." : "Desteyi Ata"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STUDENT DETAIL MODAL */}
      {selectedStudentDetail && (
        <div
          className="tfc-modal-backdrop"
          onClick={() => setSelectedStudentDetail(null)}
        >
          <div className="tfc-modal" onClick={(e) => e.stopPropagation()}>
            <div className="tfc-modal-header">
              <div>
                <h2 className="tfc-deck-title">
                  {selectedStudentDetail.fullName}
                </h2>
                <p className="tfc-deck-desc">
                  {selectedStudentDetail.className} · No:{" "}
                  {selectedStudentDetail.schoolNumber}
                </p>
              </div>
              <button
                type="button"
                className="tfc-btn"
                aria-label="Kapat"
                onClick={() => setSelectedStudentDetail(null)}
              >
                <X size={15} />
              </button>
            </div>

            <div className="tfc-modal-body">
              <div className="tfc-kpi-grid" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
                <div className="tfc-kpi">
                  <strong>{selectedStudentDetail.knownCount}</strong>
                  <span>Bildiği Kelime</span>
                </div>
                <div className="tfc-kpi">
                  <strong>{selectedStudentDetail.reviewCount}</strong>
                  <span>Tekrar Etmesi Gereken</span>
                </div>
                <div className="tfc-kpi">
                  <strong>{selectedStudentDetail.sessionsCount}</strong>
                  <span>Çalışma Sayısı</span>
                </div>
                <div className="tfc-kpi">
                  <strong style={{ fontSize: "16px" }}>
                    {formatDate(selectedStudentDetail.lastStudiedAt)}
                  </strong>
                  <span>Son Çalışma Tarihi</span>
                </div>
              </div>

              <div>
                <strong
                  style={{
                    display: "block",
                    fontSize: "13px",
                    marginBottom: "8px",
                  }}
                >
                  Zorlandığı Kelimeler
                </strong>
                {selectedStudentDetail.hardWords.length === 0 ? (
                  <p style={{ fontSize: "13px", color: "#686159", margin: 0 }}>
                    Tekrar gerektiren kelime kaydı bulunmuyor.
                  </p>
                ) : (
                  <div className="tfc-hard-words">
                    {selectedStudentDetail.hardWords.map((hw) => (
                      <span key={hw.english} className="tfc-hard-chip">
                        {hw.english} ({hw.turkish}) · {hw.reviewCount} tekrar
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="tfc-modal-footer">
              <button
                type="button"
                className="tfc-btn tfc-btn--ink"
                onClick={() => setSelectedStudentDetail(null)}
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
