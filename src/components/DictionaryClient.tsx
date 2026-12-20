"use client";

import { useMemo, useState } from "react";
import { BookOpen, Search, Volume2, Sparkles } from "lucide-react";
import {
  curriculumData,
  MEB_THEMES,
  THEME_LABELS_TR,
} from "@/data/curriculum";
import { useLearningEngine } from "@/hooks/useLearningEngine";

export default function DictionaryClient() {
  const { speak } = useLearningEngine();
  const [selectedTheme, setSelectedTheme] = useState<string>("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return curriculumData.filter((item) => {
      if (selectedTheme !== "all" && item.theme !== selectedTheme) {
        return false;
      }
      if (!q) return true;
      return (
        item.word.toLowerCase().includes(q) ||
        item.turkishMeaning.toLowerCase().includes(q) ||
        item.turkishPronunciation.toLowerCase().includes(q) ||
        item.englishDefinition.toLowerCase().includes(q)
      );
    });
  }, [query, selectedTheme]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="mb-1 inline-flex items-center gap-1.5 rounded-full bg-[#FFFDF7] px-3 py-1 text-[11px] font-black uppercase tracking-wide text-[#202020]">
            Sabit Müfredat Havuzu • MEB 5. Sınıf
          </div>
          <h1 className="flex items-center gap-2 text-2xl font-black text-slate-900">
            <BookOpen className="h-6 w-6 text-[#202020]" />
            İngilizce Kütüphane
          </h1>
          <p className="text-sm font-semibold text-slate-500">
            Tüm ünitelerin sabit müfredat kelimeleri, okunuşları ve sesli
            telaffuzları.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 self-start rounded-2xl bg-[#FFFDF7] px-3.5 py-2 text-xs font-black text-[#202020]">
          <Sparkles className="h-4 w-4" />
          {filtered.length} / {curriculumData.length} Kelime
        </span>
      </div>

      {/* Arama ve Ünite Filtresi */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="İngilizce veya Türkçe kelime ara... (ör. library, kütüphane)"
            className="w-full rounded-xl border border-slate-200 py-2.5 pl-10 pr-4 text-sm font-semibold text-slate-900 placeholder:font-normal placeholder:text-slate-400 focus:border-[#DDD7C8] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedTheme("all")}
            className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
              selectedTheme === "all"
                ? "bg-[#FFFDF7] text-white shadow-sm"
                : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            Tüm Üniteler
          </button>
          {MEB_THEMES.map((theme) => (
            <button
              key={theme}
              type="button"
              onClick={() => setSelectedTheme(theme)}
              className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                selectedTheme === theme
                  ? "bg-[#FFFDF7] text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {THEME_LABELS_TR[theme]}
            </button>
          ))}
        </div>
      </div>

      {/* Kelime Kartları */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm font-semibold text-slate-500">
          Aradığın kelime bulunamadı. Farklı bir kelime veya ünite deneyebilirsin.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((item) => {
            const fullSentence = item.contextSentence.replace(
              /_{3,}/g,
              item.word
            );
            return (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-3xl border border-[#DDD7C8] bg-white p-5 shadow-sm transition hover:border-[#DDD7C8]"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="inline-block rounded-lg bg-[#FFFDF7] px-2.5 py-0.5 text-[11px] font-black text-[#202020]">
                        {THEME_LABELS_TR[item.theme]}
                      </span>
                      <h2 className="mt-1.5 text-xl font-black text-slate-900">
                        {item.word}
                      </h2>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-bold">
                        <span className="rounded-md bg-amber-50 px-2 py-0.5 text-amber-800">
                          Okunuş: {item.turkishPronunciation}
                        </span>
                        <span className="text-slate-400">{item.phonetic}</span>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => speak(item.word, 1)}
                        title="Normal hızda dinle"
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#FFFDF7] px-3 py-2 text-xs font-extrabold text-white shadow-sm hover:bg-[#FFFDF7]"
                      >
                        <Volume2 className="h-4 w-4" />
                        Dinle
                      </button>
                      <button
                        type="button"
                        onClick={() => speak(item.word, 0.72)}
                        title="Yavaş dinle"
                        className="inline-flex cursor-pointer items-center rounded-xl bg-[#FFFDF7] px-2.5 py-2 text-xs font-extrabold text-[#202020] hover:bg-[#FFFDF7]"
                      >
                        0.75x
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-emerald-50 px-3.5 py-2.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-700">
                      Türkçe Anlamı
                    </div>
                    <div className="text-base font-black text-emerald-950">
                      {item.turkishMeaning}
                    </div>
                  </div>

                  <p className="text-xs font-semibold text-slate-600">
                    <span className="font-extrabold text-slate-800">
                      İngilizce Açıklama:
                    </span>{" "}
                    {item.englishDefinition}
                  </p>

                  <div className="flex items-center justify-between gap-2 rounded-2xl bg-slate-50 px-3.5 py-2.5">
                    <p className="text-xs font-bold text-slate-700">
                      &ldquo;{fullSentence}&rdquo;
                    </p>
                    <button
                      type="button"
                      onClick={() => speak(fullSentence, 0.95)}
                      title="Örnek cümleyi dinle"
                      className="shrink-0 cursor-pointer rounded-lg bg-white p-1.5 text-slate-600 shadow-sm hover:text-[#202020]"
                    >
                      <Volume2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <p className="text-[11px] font-semibold text-[#202020]">
                  💡 {item.grammarNote}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
