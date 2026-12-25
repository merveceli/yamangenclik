"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BookOpenText,
  CheckCircle2,
  Gamepad2,
  HelpCircle,
  Layers,
  Lightbulb,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  XCircle,
} from "lucide-react";
import { playWordPronunciation } from "@/lib/audio/client";
import AddToNotebookButton from "@/components/AddToNotebookButton";
import type { UnitLesson, UnitVocabItem } from "@/data/unitLessons";

type LessonTab = "grammar" | "vocab" | "quiz" | "games";

const COMPLETED_KEY = "yg_completed_units_v1";

const GAME_LINKS = [
  {
    slug: "balon-patlat",
    title: "Balon Patlat",
    desc: "Doğru çeviri balonunu hızlıca patlat.",
    image: "/images/games/01-balloon-pop.png",
  },
  {
    slug: "kostebek-yakala",
    title: "Köstebek Yakala",
    desc: "Bu ünitenin hedef kelimelerini yakala.",
    image: "/images/games/02-whack-a-mole.png",
  },
  {
    slug: "labirent-avcisi",
    title: "Labirent Avcısı",
    desc: "Doğru kelime kapısına ulaşarak puan topla.",
    image: "/images/games/03-maze-chase.png",
  },
  {
    slug: "ucak-yolculugu",
    title: "Uçak Yolculuğu",
    desc: "Bulutlardaki doğru cevabın içinden uç.",
    image: "/images/games/04-airplane.png",
  },
  {
    slug: "hafiza-kartlari",
    title: "Hafıza Kartları",
    desc: "İngilizce ve Türkçe eşleri bul.",
    image: "/images/games/05-memory-cards.png",
  },
];

export default function UnitLessonDetailClient({
  lesson,
  extraDbWords = [],
}: {
  lesson: UnitLesson;
  extraDbWords?: UnitVocabItem[];
}) {
  const [activeTab, setActiveTab] = useState<LessonTab>("grammar");
  const [selectedTopic, setSelectedTopic] = useState<string>("Tümü");
  const [searchQuery, setSearchQuery] = useState("");
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [completed, setCompleted] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(COMPLETED_KEY);
      if (raw) {
        const list = JSON.parse(raw);
        if (Array.isArray(list) && list.includes(lesson.slug)) {
          queueMicrotask(() => setCompleted(true));
        }
      }
    } catch {
      // Ignore storage errors
    }
  }, [lesson.slug]);

  const toggleCompleted = (forceComplete?: boolean) => {
    const nextValue = forceComplete ?? !completed;
    setCompleted(nextValue);
    try {
      const raw = localStorage.getItem(COMPLETED_KEY);
      const list = raw ? (JSON.parse(raw) as string[]) : [];
      const set = new Set(Array.isArray(list) ? list : []);
      if (nextValue) set.add(lesson.slug);
      else set.delete(lesson.slug);
      localStorage.setItem(COMPLETED_KEY, JSON.stringify(Array.from(set)));
    } catch {
      // Ignore storage errors
    }
  };

  const allWords = useMemo(() => {
    const seen = new Set<string>();
    const combined: UnitVocabItem[] = [];
    for (const w of [...extraDbWords, ...lesson.vocabulary]) {
      const key = w.en.trim().toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      combined.push(w);
    }
    return combined;
  }, [extraDbWords, lesson.vocabulary]);

  const topics = useMemo(() => {
    const unique = new Set<string>();
    for (const w of allWords) {
      if (w.topic) unique.add(w.topic);
    }
    return ["Tümü", ...Array.from(unique)];
  }, [allWords]);

  const filteredWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allWords.filter((w) => {
      if (selectedTopic !== "Tümü" && w.topic !== selectedTopic) return false;
      if (!q) return true;
      return (
        w.en.toLowerCase().includes(q) ||
        w.tr.toLowerCase().includes(q) ||
        w.topic.toLowerCase().includes(q)
      );
    });
  }, [allWords, selectedTopic, searchQuery]);

  const quizStats = useMemo(() => {
    const total = lesson.quiz.length;
    let answered = 0;
    let correct = 0;
    for (const q of lesson.quiz) {
      if (typeof answers[q.id] === "number") {
        answered += 1;
        if (answers[q.id] === q.answerIndex) correct += 1;
      }
    }
    return { total, answered, correct };
  }, [lesson.quiz, answers]);

  return (
    <div className="space-y-6 pb-16">
      {/* Back link */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dersler"
          className="inline-flex items-center gap-2 text-xs font-extrabold text-[#6E6759] hover:text-[#202020] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Tüm Ünitelere Dön
        </Link>

        <button
          type="button"
          onClick={() => toggleCompleted()}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black border transition-colors ${
            completed
              ? "bg-emerald-600 border-emerald-600 text-white"
              : "bg-white border-[#DDD7C8] text-[#202020] hover:border-[#202020]"
          }`}
        >
          <CheckCircle2 className="w-4 h-4" />
          {completed ? "Ünite Tamamlandı" : "Üniteyi Tamamlandı İşaretle"}
        </button>
      </div>

      {/* Hero Header */}
      <section className="rounded-3xl bg-[#202020] text-[#F6F3EA] p-6 sm:p-8 border-2 border-[#202020] overflow-hidden relative">
        <div
          className="absolute top-0 left-0 right-0 h-2"
          style={{ backgroundColor: lesson.accentColor }}
        />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span
              className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider px-2.5 py-1 rounded-lg text-white"
              style={{ backgroundColor: lesson.accentColor }}
            >
              {lesson.number}. Ünite
            </span>
            <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight">
              {lesson.titleEn}{" "}
              <span className="text-white/60 font-bold text-xl sm:text-2xl">
                · {lesson.titleTr}
              </span>
            </h1>
            <p className="text-sm text-white/75 font-medium leading-relaxed">
              {lesson.description}
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              href={`/oyunlar/balon-patlat?unit=${lesson.slug}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF7139] hover:bg-[#eb612a] text-[#202020] text-xs font-black transition-colors"
            >
              <Gamepad2 className="w-4 h-4" />
              Bu Üniteyle Oyna
            </Link>
            <button
              type="button"
              onClick={() => setActiveTab("quiz")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C5EF54] hover:bg-[#b5df44] text-[#202020] text-xs font-black transition-colors"
            >
              <HelpCircle className="w-4 h-4" />
              Mini Test ({lesson.quiz.length})
            </button>
          </div>
        </div>
      </section>

      {/* Tabs */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Ünite bölümleri"
      >
        {(
          [
            {
              id: "grammar",
              label: `Konu Anlatımı (${lesson.grammar.length})`,
              icon: BookOpenText,
            },
            {
              id: "vocab",
              label: `Kelimeler (${allWords.length})`,
              icon: Sparkles,
            },
            {
              id: "quiz",
              label: `Mini Test (${lesson.quiz.length})`,
              icon: HelpCircle,
            },
            {
              id: "games",
              label: "Oyunlar & Kartlar",
              icon: Gamepad2,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-black shrink-0 border-2 transition-colors ${
                active
                  ? "bg-[#202020] border-[#202020] text-[#F6F3EA]"
                  : "bg-white border-[#DDD7C8] text-[#6E6759] hover:text-[#202020] hover:border-[#202020]"
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: KONU ANLATIMI */}
      {activeTab === "grammar" && (
        <div className="space-y-5">
          {lesson.grammar.map((topic, idx) => (
            <article
              key={topic.id}
              className="rounded-3xl bg-[#FFFDF7] border-2 border-[#DDD7C8] p-6 sm:p-7 space-y-5 shadow-sm"
            >
              <div className="flex items-start gap-3">
                <span
                  className="w-9 h-9 rounded-xl flex items-center justify-center font-black text-white shrink-0"
                  style={{ backgroundColor: lesson.accentColor }}
                >
                  {idx + 1}
                </span>
                <div>
                  <h2 className="text-xl font-black text-[#202020]">
                    {topic.title}
                  </h2>
                  <p className="text-sm font-bold text-[#6E6759]">
                    {topic.titleTr}
                  </p>
                </div>
              </div>

              <p className="text-sm sm:text-[15px] text-[#3B3730] font-medium leading-relaxed">
                {topic.summary}
              </p>

              {topic.formula && (
                <div
                  className="rounded-2xl border-2 px-4 py-3 font-mono text-xs sm:text-sm font-bold text-[#202020]"
                  style={{
                    backgroundColor: lesson.softBg,
                    borderColor: `${lesson.accentColor}55`,
                  }}
                >
                  <span className="font-sans text-[11px] font-black uppercase tracking-wider text-[#6E6759] block mb-1">
                    Kalıp / Formül
                  </span>
                  {topic.formula}
                </div>
              )}

              {topic.table && (
                <div className="overflow-x-auto rounded-2xl border border-[#DDD7C8] bg-white">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="bg-[#F6F3EA] border-b border-[#DDD7C8]">
                        {topic.table.headers.map((h) => (
                          <th
                            key={h}
                            className="px-4 py-3 font-black text-[#202020] whitespace-nowrap"
                          >
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {topic.table.rows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className="border-b last:border-b-0 border-[#ECE6D8]"
                        >
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`px-4 py-2.5 ${
                                cIdx === 0
                                  ? "font-extrabold text-[#202020]"
                                  : "font-medium text-[#4A453C]"
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="space-y-2.5">
                <h3 className="text-xs font-black uppercase tracking-wider text-[#6E6759]">
                  Örnek Cümleler (İngilizce Dinlemek İçin Dokun)
                </h3>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {topic.examples.map((ex, eIdx) => (
                    <div
                      key={eIdx}
                      className="rounded-2xl bg-white border border-[#DDD7C8] px-4 py-3 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-sm font-extrabold text-[#202020]">
                          {ex.en}
                        </div>
                        <div className="text-xs font-semibold text-[#6E6759]">
                          {ex.tr}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => playWordPronunciation(ex.en)}
                        aria-label={`${ex.en} cümlesini dinle`}
                        className="w-8 h-8 rounded-xl bg-[#F6F3EA] hover:bg-[#FF7139] hover:text-white text-[#202020] flex items-center justify-center shrink-0 transition-colors"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {topic.tip && (
                <div className="rounded-2xl bg-[#FFF8E6] border border-[#EED28A] px-4 py-3 flex items-start gap-2.5 text-xs sm:text-sm font-semibold text-[#5A471A]">
                  <Lightbulb className="w-4 h-4 text-[#C58A00] shrink-0 mt-0.5" />
                  <span>
                    <strong className="font-black">İpucu:</strong> {topic.tip}
                  </span>
                </div>
              )}
            </article>
          ))}
        </div>
      )}

      {/* TAB 2: KELİMELER */}
      {activeTab === "vocab" && (
        <div className="space-y-4">
          <div className="rounded-3xl bg-[#FFFDF7] border border-[#DDD7C8] p-4 sm:p-5 space-y-3">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#6E6759] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="İngilizce veya Türkçe kelime ara..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#DDD7C8] text-sm font-medium text-[#202020] focus:outline-none focus:border-[#202020]"
                />
              </div>
              <div className="text-xs font-extrabold text-[#6E6759] flex items-center px-2">
                {filteredWords.length} kelime gösteriliyor
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              {topics.map((topic) => {
                const active = selectedTopic === topic;
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => setSelectedTopic(topic)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-extrabold border transition-colors ${
                      active
                        ? "bg-[#202020] border-[#202020] text-[#F6F3EA]"
                        : "bg-white border-[#DDD7C8] text-[#6E6759] hover:text-[#202020]"
                    }`}
                  >
                    {topic}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredWords.map((word) => (
              <div
                key={word.id}
                className="rounded-2xl bg-white border border-[#DDD7C8] p-4 flex flex-col justify-between gap-3 hover:border-[#202020] transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-base font-black text-[#202020] break-words">
                        {word.en}
                      </div>
                      {word.phonetic && (
                        <div className="text-xs font-semibold text-[#8A8374]">
                          {word.phonetic}
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => playWordPronunciation(word.en)}
                      aria-label={`${word.en} kelimesini dinle`}
                      className="w-9 h-9 rounded-xl bg-[#F6F3EA] hover:bg-[#FF7139] hover:text-white text-[#202020] flex items-center justify-center shrink-0 transition-colors"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="text-sm font-bold text-[#F26E35]">
                    {word.tr}
                  </div>
                  <div className="text-[11px] font-bold text-[#6E6759]">
                    Konu: {word.topic}
                  </div>

                  {word.example && (
                    <div className="pt-1.5 border-t border-[#F0EAE0] text-xs space-y-0.5">
                      <div className="font-semibold text-[#202020]">
                        {word.example}
                      </div>
                      {word.exampleTr && (
                        <div className="text-[#6E6759]">{word.exampleTr}</div>
                      )}
                    </div>
                  )}
                </div>

                <AddToNotebookButton
                  word={word.en}
                  meaning={word.tr}
                  unit={`${lesson.number}. Ünite: ${lesson.titleTr}`}
                  example={word.example ?? null}
                  compact
                  label="Defterime Ekle"
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: MINI TEST */}
      {activeTab === "quiz" && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#FFFDF7] border border-[#DDD7C8] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-sm font-black text-[#202020]">
                {lesson.titleTr} Mini Testi
              </div>
              <div className="text-xs font-semibold text-[#6E6759]">
                Cevaplanan: {quizStats.answered}/{quizStats.total} · Doğru:{" "}
                {quizStats.correct}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {quizStats.answered === quizStats.total && (
                <button
                  type="button"
                  onClick={() => toggleCompleted(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-black"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Üniteyi Tamamla
                </button>
              )}
              <button
                type="button"
                onClick={() => setAnswers({})}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#DDD7C8] text-[#202020] text-xs font-extrabold hover:border-[#202020]"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Testi Sıfırla
              </button>
            </div>
          </div>

          <div className="space-y-4">
            {lesson.quiz.map((q, idx) => {
              const selected = answers[q.id];
              const isAnswered = typeof selected === "number";
              const isCorrect = selected === q.answerIndex;

              return (
                <article
                  key={q.id}
                  className="rounded-3xl bg-white border-2 border-[#DDD7C8] p-5 sm:p-6 space-y-4"
                >
                  <h3 className="text-sm sm:text-base font-black text-[#202020]">
                    <span className="text-[#F26E35] mr-2">{idx + 1}.</span>
                    {q.question}
                  </h3>

                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, oIdx) => {
                      const chosen = selected === oIdx;
                      const correctOpt = oIdx === q.answerIndex;
                      let btnClass =
                        "bg-[#F6F3EA] border-[#DDD7C8] text-[#202020] hover:border-[#202020]";
                      if (isAnswered) {
                        if (correctOpt) {
                          btnClass =
                            "bg-emerald-50 border-emerald-500 text-emerald-900";
                        } else if (chosen && !correctOpt) {
                          btnClass =
                            "bg-rose-50 border-rose-500 text-rose-900";
                        } else {
                          btnClass =
                            "bg-[#F6F3EA] border-[#E8E2D5] text-[#8A8374]";
                        }
                      }

                      return (
                        <button
                          key={opt}
                          type="button"
                          disabled={isAnswered}
                          onClick={() =>
                            setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))
                          }
                          className={`text-left px-4 py-3 rounded-2xl border-2 text-sm font-bold flex items-center justify-between gap-2 transition-colors ${btnClass}`}
                        >
                          <span>{opt}</span>
                          {isAnswered && correctOpt && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                          )}
                          {isAnswered && chosen && !correctOpt && (
                            <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {isAnswered && (
                    <div
                      className={`rounded-2xl px-4 py-3 text-xs sm:text-sm font-semibold border ${
                        isCorrect
                          ? "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                          : "bg-amber-50 border-amber-200 text-amber-900"
                      }`}
                    >
                      <strong className="font-black">
                        {isCorrect ? "Doğru! " : "Açıklama: "}
                      </strong>
                      {q.explanation}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: OYUNLAR & KARTLAR */}
      {activeTab === "games" && (
        <div className="space-y-5">
          <div className="rounded-3xl bg-[#FFFDF7] border border-[#DDD7C8] p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-lg font-black text-[#202020]">
                {lesson.number}. Ünite Oyunları ({allWords.length} kelime hazır)
              </h2>
              <p className="text-xs sm:text-sm font-semibold text-[#6E6759]">
                Aşağıdaki oyunlardan herhangi birini açtığında doğrudan bu
                ünitenin kelimeleriyle oynarsın.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`/oyunlar/bosluk-doldurma?unit=${lesson.slug}`}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF7139] hover:bg-[#eb612a] text-white text-xs font-black transition-colors"
              >
                <Sparkles className="w-4 h-4" />
                Grammar Boşluk Doldurma
              </Link>
              <Link
                href="/flash-kartlar"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#202020] text-[#F6F3EA] text-xs font-black"
              >
                <Layers className="w-4 h-4 text-[#C5EF54]" />
                Flash Kartları Aç
              </Link>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {GAME_LINKS.map((g) => (
              <Link
                key={g.slug}
                href={`/oyunlar/${g.slug}?unit=${lesson.slug}`}
                className="group rounded-3xl bg-[#202020] border-2 border-[#202020] hover:border-[#FF7139] overflow-hidden flex flex-col justify-between transition-colors"
              >
                <div className="aspect-[16/10] bg-[#161616] overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={g.image}
                    alt={g.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-4 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-white">
                      {g.title}
                    </h3>
                    <p className="text-xs font-medium text-white/70">
                      {g.desc}
                    </p>
                  </div>
                  <span className="w-10 h-10 rounded-xl bg-[#FF7139] text-[#202020] flex items-center justify-center shrink-0">
                    <Play className="w-4 h-4 fill-current" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
