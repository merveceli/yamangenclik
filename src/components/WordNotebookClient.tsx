"use client";

import { useState } from "react";
import {
  Volume2,
  Star,
  Search,
  AlertTriangle,
  CheckCircle2,
  BookmarkCheck,
  RotateCcw,
} from "lucide-react";

export interface NotebookWord {
  id: string;
  english: string;
  turkish: string;
  phonetic: string | null;
  example_sentence: string | null;
  example_sentence_tr: string | null;
  memory_tip: string | null;
  audio_url: string | null;
  progress: {
    mastery_level: number;
    correct_count: number;
    wrong_count: number;
    is_favorite: boolean;
    needs_review: boolean;
  } | null;
}

function playAudio(english: string, audioUrl: string | null) {
  if (audioUrl) {
    const a = new Audio(audioUrl);
    a.play().catch(() => {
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

export default function WordNotebookClient({
  initialItems,
}: {
  initialItems: NotebookWord[];
}) {
  const [items, setItems] = useState<NotebookWord[]>(initialItems);
  const [filter, setFilter] = useState<
    "all" | "learned" | "needs_review" | "favorites"
  >("all");
  const [query, setQuery] = useState("");

  async function toggleFavorite(wordId: string, current: boolean) {
    setItems((prev) =>
      prev.map((item) =>
        item.id === wordId
          ? {
              ...item,
              progress: {
                mastery_level: item.progress?.mastery_level ?? 0,
                correct_count: item.progress?.correct_count ?? 0,
                wrong_count: item.progress?.wrong_count ?? 0,
                needs_review: item.progress?.needs_review ?? false,
                is_favorite: !current,
              },
            }
          : item
      )
    );

    await fetch("/api/student/notebook", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wordId, isFavorite: !current }),
    });
  }

  async function toggleNeedsReview(wordId: string, current: boolean) {
    setItems((prev) =>
      prev.map((item) =>
        item.id === wordId
          ? {
              ...item,
              progress: {
                mastery_level: item.progress?.mastery_level ?? 0,
                correct_count: item.progress?.correct_count ?? 0,
                wrong_count: item.progress?.wrong_count ?? 0,
                is_favorite: item.progress?.is_favorite ?? false,
                needs_review: !current,
              },
            }
          : item
      )
    );

    await fetch("/api/student/notebook", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ wordId, needsReview: !current }),
    });
  }

  const personalItems = items.filter((w) => {
    const p = w.progress;
    if (!p) return false;
    return (
      p.is_favorite ||
      p.needs_review ||
      p.mastery_level >= 1 ||
      p.correct_count > 0 ||
      p.wrong_count > 0
    );
  });

  const filtered = personalItems.filter((w) => {
    const q = query.trim().toLowerCase();
    if (
      q &&
      !w.english.toLowerCase().includes(q) &&
      !w.turkish.toLowerCase().includes(q)
    ) {
      return false;
    }
    if (filter === "learned") return (w.progress?.mastery_level ?? 0) >= 1;
    if (filter === "needs_review") return Boolean(w.progress?.needs_review);
    if (filter === "favorites") return Boolean(w.progress?.is_favorite);
    return true;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-black uppercase tracking-wide text-amber-800">
            <BookmarkCheck className="h-3.5 w-3.5" />
            Kişisel Alanın • İlerleme &amp; Favoriler
          </div>
          <h1 className="text-2xl font-black text-slate-900">
            Kişisel Kelime Defterim
          </h1>
          <p className="text-sm text-slate-500 font-semibold">
            Yalnızca favorilediğin, &ldquo;tekrar et&rdquo; olarak işaretlediğin veya
            çalıştığın kelimeler burada toplanır.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Kelime ara..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border border-[#DDD7C8] focus:border-[#DDD7C8] focus:outline-none text-sm font-semibold"
          />
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: "all", label: `Defterimdekiler (${personalItems.length})` },
          {
            key: "favorites",
            label: `Favoriler (${
              personalItems.filter((i) => i.progress?.is_favorite).length
            })`,
          },
          {
            key: "needs_review",
            label: `Tekrar Et (${
              personalItems.filter((i) => i.progress?.needs_review).length
            })`,
          },
          {
            key: "learned",
            label: `Öğrendiklerim (${
              personalItems.filter((i) => (i.progress?.mastery_level ?? 0) >= 1)
                .length
            })`,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() =>
              setFilter(
                tab.key as "all" | "learned" | "needs_review" | "favorites"
              )
            }
            className={`px-4 py-2 rounded-2xl text-xs font-extrabold transition cursor-pointer ${
              filter === tab.key
                ? "bg-amber-500 text-white shadow-sm"
                : "bg-white text-slate-600 border border-amber-200 hover:border-amber-400"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-amber-50/50 rounded-3xl p-10 text-center border border-amber-200 text-slate-500 font-bold space-y-1">
          <div>
            {personalItems.length === 0
              ? "Kişisel kelime defterin henüz boş."
              : "Bu filtrede kelime bulunamadı."}
          </div>
          {personalItems.length === 0 && (
            <div className="text-xs font-semibold text-slate-400">
              Alıştırmalarda çalıştığın, favorilediğin veya tekrar etmek istediğin kelimeler burada listelenir.
            </div>
          )}
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((w) => {
            const isFav = Boolean(w.progress?.is_favorite);
            const needsRev = Boolean(w.progress?.needs_review);
            const mastery = w.progress?.mastery_level ?? 0;

            return (
              <div
                key={w.id}
                className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm flex flex-col justify-between gap-3 hover:border-slate-300 transition"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => playAudio(w.english, w.audio_url)}
                        className="w-10 h-10 rounded-2xl bg-[#FFFDF7] hover:bg-[#FFFDF7] text-[#202020] flex items-center justify-center shrink-0 cursor-pointer"
                        title="Telaffuzu dinle"
                      >
                        <Volume2 className="w-5 h-5" />
                      </button>
                      <div>
                        <h3 className="font-black text-lg text-slate-900 leading-tight">
                          {w.english}
                        </h3>
                        {w.phonetic && (
                          <div className="text-xs text-slate-400 font-mono">
                            {w.phonetic}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(w.id, isFav)}
                      className="p-1.5 rounded-xl hover:bg-amber-50 cursor-pointer"
                      title="Favorilere ekle"
                    >
                      <Star
                        className={`w-5 h-5 ${
                          isFav
                            ? "fill-amber-400 text-amber-500"
                            : "text-slate-300"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="text-base font-extrabold text-[#202020]">
                    {w.turkish}
                  </div>

                  {w.example_sentence && (
                    <div className="text-xs bg-slate-50 rounded-2xl p-3 space-y-0.5">
                      <div className="font-bold text-slate-700">
                        {w.example_sentence}
                      </div>
                      {w.example_sentence_tr && (
                        <div className="text-slate-400">
                          {w.example_sentence_tr}
                        </div>
                      )}
                    </div>
                  )}

                  {w.memory_tip && (
                    <div className="text-xs bg-[#FFFDF7] text-[#202020] rounded-2xl p-3 font-semibold">
                      💡 {w.memory_tip}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs font-bold gap-2">
                  <div className="flex items-center gap-2">
                    {needsRev ? (
                      <span className="inline-flex items-center gap-1 text-rose-600">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Tekrar Et
                      </span>
                    ) : mastery > 0 ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Seviye {mastery}/5
                      </span>
                    ) : (
                      <span className="text-slate-400">Yeni Kelime</span>
                    )}
                    {(w.progress?.correct_count || w.progress?.wrong_count) ? (
                      <span className="text-[11px] text-slate-400 font-semibold">
                        ({w.progress?.correct_count ?? 0}✓ / {w.progress?.wrong_count ?? 0}✗)
                      </span>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    onClick={() => toggleNeedsReview(w.id, needsRev)}
                    className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 text-[11px] font-extrabold transition cursor-pointer ${
                      needsRev
                        ? "bg-rose-100 text-rose-700 hover:bg-rose-200"
                        : "bg-slate-100 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                    }`}
                    title="Tekrar et olarak işaretle"
                  >
                    <RotateCcw className="w-3 h-3" />
                    {needsRev ? "Tekrarda" : "Tekrar Et"}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
