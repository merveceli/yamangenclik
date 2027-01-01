"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpenText,
  CheckCircle2,
  Gamepad2,
  GraduationCap,
  Layers,
} from "lucide-react";
import type { UnitLesson } from "@/data/unitLessons";

const COMPLETED_KEY = "yg_completed_units_v1";

export interface UnitLessonSummary {
  number: UnitLesson["number"];
  slug: UnitLesson["slug"];
  titleEn: string;
  titleTr: string;
  description: string;
  accentColor: string;
  softBg: string;
  vocabTopics: string[];
  grammarTopicLabels: string[];
  wordCount: number;
  quizCount: number;
  grammarCount: number;
}

export default function UnitLessonsHubClient({
  units,
}: {
  units: UnitLessonSummary[];
}) {
  const [completedSlugs, setCompletedSlugs] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(COMPLETED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          queueMicrotask(() => setCompletedSlugs(parsed));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const completedCount = units.filter((u) =>
    completedSlugs.includes(u.slug)
  ).length;
  const progressPct =
    units.length > 0 ? Math.round((completedCount / units.length) * 100) : 0;

  return (
    <div className="space-y-6 pb-12">
      {/* Header Banner */}
      <section className="rounded-3xl bg-[#202020] text-[#F6F3EA] p-6 sm:p-8 border-2 border-[#202020] shadow-[6px_6px_0_rgba(255,113,57,0.28)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#C5EF54]">
              <GraduationCap className="w-4 h-4" />
              5. Sınıf İngilizce Müfredatı · Konu Anlatımı
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              Ünite Dersleri &amp; Dil Bilgisi
            </h1>
            <p className="text-sm text-white/75 font-medium">
              Her ünitede Türkçe açıklamalı konu anlatımı, sesli kelimeler, mini
              test ve doğrudan ünite kelimeleriyle oynanan mobil oyunlar seni
              bekliyor.
            </p>
          </div>

          <div className="shrink-0 bg-white/10 border border-white/15 rounded-2xl p-4 min-w-[200px] space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-white/80">
              <span>Ünite İlerlemen</span>
              <span className="text-[#C5EF54]">
                {completedCount}/{units.length}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#C5EF54] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <p className="text-[11px] font-semibold text-white/70">
              {completedCount === units.length
                ? "Harika! Tüm üniteleri tamamladın."
                : "Bir ünite seçip mini testi çözerek tamamla."}
            </p>
          </div>
        </div>
      </section>

      {/* Units Grid */}
      <Link
        href="/unite-kelime"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl bg-[#C5EF54] border-2 border-[#202020] p-5 sm:p-6 shadow-[4px_4px_0_rgba(32,32,32,0.12)] hover:-translate-y-0.5 transition-all"
      >
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#202020]">
            <Layers className="w-4 h-4" />
            Ünite &amp; Alt Bölüm Çalışması
          </div>
          <h2 className="text-lg sm:text-xl font-black text-[#202020]">
            Ünite Kelime Çalışmaları (1A, 1B, 1C…)
          </h2>
          <p className="text-sm font-semibold text-[#202020]/80">
            Öğretmeninin yayınladığı alt bölümleri seç, kelimeleri incele ve sadece o bölüme ait quizi çöz.
          </p>
        </div>
        <span className="inline-flex items-center justify-center gap-2 shrink-0 rounded-2xl bg-[#202020] text-[#F6F3EA] px-5 py-3 text-sm font-black">
          Bölümleri Aç <ArrowRight className="w-4 h-4" />
        </span>
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {units.map((unit) => {
          const isDone = completedSlugs.includes(unit.slug);
          return (
            <article
              key={unit.slug}
              className="group rounded-3xl bg-[#FFFDF7] border-2 border-[#DDD7C8] hover:border-[#202020] overflow-hidden flex flex-col justify-between transition-all shadow-sm hover:shadow-[4px_4px_0_rgba(32,32,32,0.12)]"
            >
              <div>
                <div
                  className="h-2 w-full"
                  style={{ backgroundColor: unit.accentColor }}
                />

                <div className="p-6 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span
                        className="w-11 h-11 rounded-2xl flex items-center justify-center font-black text-lg text-white shrink-0"
                        style={{ backgroundColor: unit.accentColor }}
                      >
                        {unit.number}
                      </span>
                      <div>
                        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#6E6759]">
                          {unit.number}. Ünite
                        </div>
                        <h2 className="text-xl font-black text-[#202020] leading-tight">
                          {unit.titleEn}
                        </h2>
                        <div className="text-sm font-bold text-[#6E6759]">
                          {unit.titleTr}
                        </div>
                      </div>
                    </div>

                    {isDone && (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-xl shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Tamamlandı
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-[#4F4A41] font-medium leading-relaxed">
                    {unit.description}
                  </p>

                  {/* Vocab sub-topics */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#6E6759]">
                      Kelime Konuları
                    </div>
                    <p className="text-xs font-bold text-[#202020] leading-relaxed">
                      {unit.vocabTopics.join(" · ")}
                    </p>
                  </div>

                  {/* Grammar labels */}
                  <div className="space-y-1.5">
                    <div className="text-[11px] font-black uppercase tracking-wider text-[#6E6759]">
                      Grammar Konuları
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {unit.grammarTopicLabels.map((label) => (
                        <span
                          key={label}
                          className="text-xs font-bold px-2.5 py-1 rounded-xl border border-[#DDD7C8]"
                          style={{
                            backgroundColor: unit.softBg,
                            color: "#202020",
                          }}
                        >
                          {label}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <div className="px-6 py-4 bg-[#F6F3EA] border-t border-[#DDD7C8] space-y-3">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-bold text-[#6E6759]">
                  <span>{unit.grammarCount} konu anlatımı</span>
                  <span>·</span>
                  <span>{unit.wordCount} kelime</span>
                  <span>·</span>
                  <span>{unit.quizCount} mini test sorusu</span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/dersler/${unit.slug}`}
                    className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#202020] hover:bg-[#353535] text-[#F6F3EA] text-xs font-black transition-colors"
                  >
                    <BookOpenText className="w-4 h-4" />
                    Konuyu Çalış
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <Link
                    href={`/oyunlar/balon-patlat?unit=${unit.slug}`}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#FFF1EA] border border-[#DDD7C8] text-[#202020] text-xs font-extrabold transition-colors"
                  >
                    <Gamepad2 className="w-4 h-4 text-[#FF7139]" />
                    Oyun
                  </Link>
                  <Link
                    href="/flash-kartlar"
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white hover:bg-[#F3EEE2] border border-[#DDD7C8] text-[#202020] text-xs font-extrabold transition-colors"
                  >
                    <Layers className="w-4 h-4 text-[#6E6759]" />
                    Kartlar
                  </Link>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
