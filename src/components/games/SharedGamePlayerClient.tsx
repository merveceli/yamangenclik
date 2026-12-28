"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, Gamepad2, Share2 } from "lucide-react";
import type { Difficulty, Word } from "@/games/types";
import {
  buildWhatsAppShareUrl,
  type ArcadeGamePack,
} from "@/lib/games/arcade-pack-shared";
import { getArcadeGameShareMeta } from "@/lib/games/share-meta";
import { ArcadeGameWordsProvider } from "@/components/games/ArcadeGameContext";
import GrammarFillGame from "@/components/games/GrammarFillGame";

const BalonPatlatGame = dynamic(
  () => import("@/games/balon-patlat/BalonPatlatGame"),
  { ssr: false }
);
const KostebekYakalaGame = dynamic(
  () => import("@/games/kostebek-yakala/KostebekYakalaGame"),
  { ssr: false }
);
const LabirentAvcisiGame = dynamic(
  () => import("@/games/labirent-avcisi/LabirentAvcisiGame"),
  { ssr: false }
);
const UcakYolculuguGame = dynamic(
  () => import("@/games/ucak-yolculugu/UcakYolculuguGame"),
  { ssr: false }
);
const HafizaKartlariGame = dynamic(
  () => import("@/games/hafiza-kartlari/HafizaKartlariGame"),
  { ssr: false }
);
const KacisOdasiGame = dynamic(
  () => import("@/games/kacis-odasi/KacisOdasiGame"),
  { ssr: false }
);
const KisaCevapGame = dynamic(
  () => import("@/games/kisa-cevap/KisaCevapGame"),
  { ssr: false }
);

type VocabSlug =
  | "balon-patlat"
<<<<<<< HEAD
  | "kostebek-yakala"
=======
  | "hafiza-kartlari"
  | "kacis-odasi"
  | "kisa-cevap"
  | "matching"
  | "quiz_marathon"
>>>>>>> 7c8cf1bfa0c5f6d0d272343ae9a6b6a5bf585db3
  | "labirent-avcisi"
  | "ucak-yolculugu"
  | "hafiza-kartlari";

const VOCAB_MODES: Array<{ slug: VocabSlug; label: string }> = [
  { slug: "balon-patlat", label: "Balon Patlat" },
<<<<<<< HEAD
  { slug: "kostebek-yakala", label: "Köstebek" },
=======
  { slug: "hafiza-kartlari", label: "Hafıza" },
  { slug: "kacis-odasi", label: "Kaçış Odası" },
  { slug: "kisa-cevap", label: "Kısa Cevap" },
  { slug: "matching", label: "Eşleştirme" },
  { slug: "quiz_marathon", label: "Quiz" },
>>>>>>> 7c8cf1bfa0c5f6d0d272343ae9a6b6a5bf585db3
  { slug: "labirent-avcisi", label: "Labirent" },
  { slug: "ucak-yolculugu", label: "Uçak" },
  { slug: "hafiza-kartlari", label: "Hafıza" },
];

export default function SharedGamePlayerClient({
  pack,
  distractors = [],
  shareUrl,
}: {
  pack: ArcadeGamePack;
  distractors?: Word[];
  shareUrl: string;
}) {
  const isGrammar =
    pack.payload.mode === "grammar_fill" ||
    pack.payload.gameSlug === "bosluk-doldurma";

  const initialVocabSlug: VocabSlug =
    pack.payload.gameSlug !== "all" &&
    pack.payload.gameSlug !== "bosluk-doldurma"
      ? pack.payload.gameSlug
      : "balon-patlat";

  const [activeSlug, setActiveSlug] = useState<VocabSlug>(initialVocabSlug);
  const [difficulty, setDifficulty] = useState<Difficulty>(
    pack.payload.difficulty
  );

  const shareMeta = getArcadeGameShareMeta(pack);
  const whatsappUrl = buildWhatsAppShareUrl(
    pack.title,
    shareUrl,
    isGrammar,
    shareMeta
  );

  return (
    <div className="min-h-screen bg-[#F6F3EA] text-[#202020] pb-14">
      {/* Branded Public Header */}
      <header className="bg-[#202020] text-[#F6F3EA] border-b border-black px-4 py-3.5">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/images/school/logo.png"
              alt="Yaman Dede İmam Hatip Ortaokulu"
              referrerPolicy="no-referrer"
              className="w-9 h-9 rounded-xl bg-white object-contain p-0.5"
            />
            <div>
              <div className="text-sm font-black text-white leading-tight">
                Yaman Gençlik
              </div>
              <div className="text-[11px] font-bold text-[#C5EF54]">
                English Studio · Paylaşılan Oyun
              </div>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#25D366] hover:bg-[#1fb959] text-white text-xs font-black transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              WhatsApp
            </a>
            <Link
              href="/oyunlar"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Tüm Oyunlar
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-6 space-y-4">
        {isGrammar ? (
          <GrammarFillGame
            title={pack.title}
            questions={pack.payload.grammarQuestions ?? []}
            notes={pack.payload.notes}
            shareUrl={shareUrl}
            backHref="/oyunlar"
            backLabel="Tüm Oyunlar"
            persistScore={false}
          />
        ) : (
          <ArcadeGameWordsProvider words={pack.payload.words}>
            <div className="space-y-3 game-touch-stage">
              <div className="rounded-2xl bg-white border-2 border-[#DDD7C8] p-3 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#FF7139]">
                    <Gamepad2 className="w-3.5 h-3.5" />
                    Öğretmenin Paylaştığı Oyun · {pack.payload.words.length} kelime
                  </div>
                  <h1 className="text-lg font-black text-[#202020]">
                    {pack.title}
                  </h1>
                  {pack.payload.notes && (
                    <p className="text-xs font-semibold text-[#6E6759]">
                      {pack.payload.notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: "easy", label: "Kolay" },
                      { id: "medium", label: "Orta" },
                      { id: "hard", label: "Zor" },
                    ] as const
                  ).map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        setDifficulty(d.id);
                      }}
                      className={`min-h-[48px] min-w-[48px] px-3 py-2 rounded-xl text-xs font-black border transition-colors touch-manipulation cursor-pointer ${
                        difficulty === d.id
                          ? "bg-[#202020] text-[#C5EF54] border-[#202020]"
                          : "bg-[#F6F3EA] text-[#202020] border-[#DDD7C8]"
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Game Mode Switcher */}
              <div className="flex flex-wrap gap-2">
                {VOCAB_MODES.map((m) => (
                  <button
                    key={m.slug}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      setActiveSlug(m.slug);
                    }}
                    className={`min-h-[48px] px-3.5 py-2 rounded-xl text-xs font-black border transition-colors touch-manipulation cursor-pointer ${
                      activeSlug === m.slug
                        ? "bg-[#FF7139] border-[#FF7139] text-white"
                        : "bg-white border-[#DDD7C8] text-[#202020] hover:border-[#202020]"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {activeSlug === "balon-patlat" && (
                <BalonPatlatGame
                  key={`shared-balon-${difficulty}`}
                  words={pack.payload.words}
                  distractors={distractors}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("hafiza-kartlari")}
                />
              )}
              {activeSlug === "kostebek-yakala" && (
                <KostebekYakalaGame
                  key={`shared-kostebek-${difficulty}`}
                  words={pack.payload.words}
                  distractors={distractors}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("balon-patlat")}
                />
              )}
              {activeSlug === "labirent-avcisi" && (
                <LabirentAvcisiGame
                  key={`shared-labirent-${difficulty}`}
                  words={pack.payload.words}
                  distractors={distractors}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("ucak-yolculugu")}
                />
              )}
              {activeSlug === "ucak-yolculugu" && (
                <UcakYolculuguGame
                  key={`shared-ucak-${difficulty}`}
                  words={pack.payload.words}
                  distractors={distractors}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("balon-patlat")}
                />
              )}
              {activeSlug === "hafiza-kartlari" && (
                <HafizaKartlariGame
                  key={`shared-hafiza-${difficulty}`}
                  words={pack.payload.words}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("balon-patlat")}
                />
              )}
              {activeSlug === "kacis-odasi" && (
                <KacisOdasiGame
                  key={`shared-kacis-${difficulty}`}
                  words={pack.payload.words}
                  distractors={effectiveDistractors}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("hafiza-kartlari")}
                />
              )}
              {activeSlug === "kisa-cevap" && (
                <KisaCevapGame
                  key={`shared-kisacevap-${difficulty}`}
                  words={pack.payload.words}
                  difficulty={difficulty}
                  onBack={() => window.history.back()}
                  onOtherGame={() => setActiveSlug("balon-patlat")}
                />
              )}
            </div>
          </ArcadeGameWordsProvider>
        )}
      </main>
    </div>
  );
}
