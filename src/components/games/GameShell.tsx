"use client";

import { useEffect, useMemo, useState } from "react";
import { Sora, DM_Sans } from "next/font/google";
import {
  ArrowLeft,
  Heart,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  Star,
  Volume2,
  VolumeX,
} from "lucide-react";
import { GAME_MASCOT_ASSETS, type GameResult } from "@/games/types";
import { calcReward } from "@/games/utils";
import { createGameAudio } from "@/games/audio";
import AddToNotebookButton from "@/components/AddToNotebookButton";
import { useArcadeGameWords } from "@/components/games/ArcadeGameContext";

const sora = Sora({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-sora",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
});

export interface GameShellProps {
  title: string;
  score: number;
  lives: number;
  maxLives?: number;
  elapsedSec: number;
  paused: boolean;
  onTogglePause: () => void;
  onBack: () => void;
  howToPlaySteps: [string, string, string];
  result: GameResult | null;
  onReplay: () => void;
  onReplayWrong: () => void;
  onOtherGame: () => void;
  children: React.ReactNode;
}

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function GameShell({
  title,
  score,
  lives,
  maxLives = 3,
  elapsedSec,
  paused,
  onTogglePause,
  onBack,
  howToPlaySteps,
  result,
  onReplay,
  onReplayWrong,
  onOtherGame,
  children,
}: GameShellProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const allGameWords = useArcadeGameWords();
  const [muted, setMuted] = useState(() => audio.isMuted());
  const [showHowTo, setShowHowTo] = useState(false);

  const wrongWordsList = useMemo(() => {
    if (!result || result.wrongItemIds.length === 0) return [];
    const uniqueIds = Array.from(new Set(result.wrongItemIds));
    return uniqueIds
      .map((id) => allGameWords.find((w) => w.id === id))
      .filter((w): w is NonNullable<typeof w> => Boolean(w));
  }, [result, allGameWords]);

  // Auto-pause when tab is hidden
  useEffect(() => {
    const onVisChange = () => {
      if (document.hidden && !paused && !result) {
        onTogglePause();
      }
    };
    document.addEventListener("visibilitychange", onVisChange);
    return () => document.removeEventListener("visibilitychange", onVisChange);
  }, [paused, result, onTogglePause]);

  const toggleMute = () => {
    const next = !muted;
    audio.setMuted(next);
    setMuted(next);
  };

  const reward = result ? calcReward(result) : null;

  return (
    <div
      className={`${sora.variable} ${dmSans.variable} min-h-[100dvh] bg-[#18181b] text-white font-[family-name:var(--font-dm-sans)] text-[14px] flex flex-col overflow-x-clip`}
    >
      {/* Shared Top Bar */}
      <header className="sticky top-0 z-30 bg-[#18181b]/95 backdrop-blur-md border-b border-white/15 px-3 py-2">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Geri dön"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 border border-white/20 hover:bg-[#FF7139] active:scale-95 transition touch-manipulation shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="font-[family-name:var(--font-sora)] text-sm sm:text-lg font-bold truncate">
              {title}
            </h1>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Lives */}
            <div
              aria-label={`Can: ${lives}`}
              className="flex items-center gap-1 bg-white/10 border border-white/15 px-2 sm:px-2.5 py-1.5 rounded-xl"
            >
              {Array.from({ length: maxLives }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${
                    i < lives
                      ? "text-[#FF7139] fill-[#FF7139]"
                      : "text-white/25"
                  }`}
                />
              ))}
            </div>

            {/* Score */}
            <div className="bg-white/10 border border-white/15 px-2.5 sm:px-3 py-1.5 rounded-xl font-[family-name:var(--font-sora)] text-xs sm:text-sm font-bold text-[#C5EF54] tabular-nums">
              {score}
            </div>

            {/* Timer */}
            <div className="hidden sm:block bg-white/10 border border-white/15 px-3 py-1.5 rounded-xl font-mono text-slate-200 tabular-nums">
              {formatTime(elapsedSec)}
            </div>

            {/* Audio toggle */}
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? "Sesi aç" : "Sesi kapat"}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-white/10 border border-white/20 hover:bg-white/20 active:scale-95 transition touch-manipulation"
            >
              {muted ? (
                <VolumeX className="w-5 h-5 text-slate-400" />
              ) : (
                <Volume2 className="w-5 h-5 text-[#C5EF54]" />
              )}
            </button>

            {/* How to play */}
            <button
              type="button"
              onClick={() => setShowHowTo(true)}
              aria-label="Nasıl oynanır"
              className="hidden xs:flex sm:flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white/10 border border-white/20 hover:bg-white/20 active:scale-95 transition touch-manipulation"
            >
              <HelpCircle className="w-5 h-5" />
            </button>

            {/* Pause */}
            {!result && (
              <button
                type="button"
                onClick={onTogglePause}
                aria-label={paused ? "Devam et" : "Duraklat"}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-[#FF7139] border border-[#FF7139]/60 hover:bg-[#e55f2a] active:scale-95 transition touch-manipulation text-[#18181b]"
              >
                {paused ? (
                  <Play className="w-5 h-5 fill-current" />
                ) : (
                  <Pause className="w-5 h-5 fill-current" />
                )}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Stage */}
      <main className="flex-1 max-w-4xl w-full mx-auto px-3 py-3 sm:p-4 pb-24 sm:pb-6 flex flex-col">
        <div className="flex-1 rounded-3xl bg-[#202024] border border-white/15 p-3 sm:p-6 relative">
          {children}

          {/* Pause Overlay */}
          {paused && !result && (
            <div className="absolute inset-0 z-20 rounded-3xl bg-[#18181b]/92 backdrop-blur-sm flex flex-col items-center justify-center gap-4 p-6 text-center">
              <img
                src={GAME_MASCOT_ASSETS.thinkingSrc}
                alt="Düşünen baykuş"
                referrerPolicy="no-referrer"
                className="w-28 h-28 object-contain"
              />
              <h2 className="font-[family-name:var(--font-sora)] text-2xl font-bold">
                Oyun duraklatıldı
              </h2>
              <button
                type="button"
                onClick={onTogglePause}
                className="min-h-[48px] px-7 py-3 rounded-2xl bg-[#FF7139] font-bold text-[#18181b] hover:bg-[#ff8555] active:scale-95 transition touch-manipulation"
              >
                Devam et
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Shared Result Screen */}
      {result && reward && (
        <div className="fixed inset-0 z-40 bg-[#202020]/92 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#202020] border-4 border-[#202020] p-6 text-center space-y-5">
            <img
              src={
                reward.stars >= 2
                  ? GAME_MASCOT_ASSETS.celebratingSrc
                  : GAME_MASCOT_ASSETS.happySrc
              }
              alt="Maskot baykuş"
              referrerPolicy="no-referrer"
              className="w-28 h-28 mx-auto object-contain"
            />

            <h2 className="font-[family-name:var(--font-sora)] text-2xl font-bold">
              Oyun tamamlandı
            </h2>

            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#202020] border-2 border-[#202020] p-3">
                <div className="text-xs text-slate-300">Doğru</div>
                <div className="font-[family-name:var(--font-sora)] text-xl font-bold text-[#C5EF54]">
                  {result.correct}
                </div>
              </div>
              <div className="rounded-2xl bg-[#202020] border-2 border-[#202020] p-3">
                <div className="text-xs text-slate-300">Yanlış</div>
                <div className="font-[family-name:var(--font-sora)] text-xl font-bold text-[#FF7139]">
                  {result.wrong}
                </div>
              </div>
              <div className="rounded-2xl bg-[#202020] border-2 border-[#202020] p-3">
                <div className="text-xs text-slate-300">Kazanılan XP</div>
                <div className="font-[family-name:var(--font-sora)] text-xl font-bold text-white">
                  +{reward.xp}
                </div>
              </div>
              <div className="rounded-2xl bg-[#202020] border-2 border-[#202020] p-3 flex flex-col items-center justify-center">
                <div className="text-xs text-slate-300">Yıldız</div>
                <div className="flex items-center gap-1 mt-0.5">
                  <Star className="w-5 h-5 text-[#FF7139] fill-[#FF7139]" />
                  <span className="font-[family-name:var(--font-sora)] text-xl font-bold text-[#FF7139]">
                    {reward.stars}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              {wrongWordsList.length > 0 && (
                <div
                  style={{
                    backgroundColor: "rgba(255, 255, 255, 0.06)",
                    border: "1px solid rgba(255, 255, 255, 0.14)",
                    borderRadius: "14px",
                    padding: "12px",
                    textAlign: "left",
                    maxHeight: "190px",
                    overflowY: "auto",
                    display: "flex",
                    flexDirection: "column",
                    gap: "8px",
                  }}
                >
                  <div
                    style={{
                      fontSize: "12px",
                      fontWeight: 800,
                      color: "#C5EF54",
                    }}
                  >
                    Zorlandığın Kelimeler
                  </div>
                  {wrongWordsList.map((w) => (
                    <div
                      key={w.id}
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "8px",
                        padding: "8px 10px",
                        borderRadius: "10px",
                        backgroundColor: "rgba(0, 0, 0, 0.25)",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 800, fontSize: "13px", color: "#fff" }}>
                          {w.en}
                        </div>
                        <div style={{ fontSize: "11.5px", color: "#cbd5e1" }}>
                          {w.tr}
                        </div>
                      </div>
                      <AddToNotebookButton
                        word={w.en}
                        meaning={w.tr}
                        unit={w.category}
                        variant="dark"
                        compact
                      />
                    </div>
                  ))}
                </div>
              )}

              {result.wrongItemIds.length > 0 && (
                <button
                  type="button"
                  onClick={onReplayWrong}
                  className="w-full min-h-[44px] py-3 rounded-2xl bg-[#FF7139] border-2 border-[#202020] text-[#202020] font-bold hover:bg-[#F2A73B]"
                >
                  Yanlışlarla tekrar oyna
                </button>
              )}
              <button
                type="button"
                onClick={onReplay}
                className="w-full min-h-[44px] py-3 rounded-2xl bg-[#FF7139] border-2 border-[#202020] text-white font-semibold hover:bg-[#5B4BD6] flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                Tekrar oyna
              </button>
              <button
                type="button"
                onClick={onOtherGame}
                className="w-full min-h-[44px] py-3 rounded-2xl bg-[#202020] border-2 border-[#202020] text-slate-200 font-semibold hover:bg-[#D95727]"
              >
                Başka oyunla oyna
              </button>
            </div>
          </div>
        </div>
      )}

      {/* How To Play 3-Step Modal */}
      {showHowTo && (
        <div className="fixed inset-0 z-50 bg-[#202020]/85 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-[#202020] border-4 border-[#202020] p-6 space-y-4">
            <h2 className="font-[family-name:var(--font-sora)] text-xl font-bold">
              Nasıl oynanır?
            </h2>
            <ol className="space-y-3">
              {howToPlaySteps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3 bg-[#202020] border-2 border-[#202020] rounded-2xl p-3"
                >
                  <span className="w-7 h-7 rounded-full bg-[#FF7139] text-white font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <span className="text-slate-100 leading-snug">{step}</span>
                </li>
              ))}
            </ol>
            <button
              type="button"
              onClick={() => setShowHowTo(false)}
              className="w-full min-h-[44px] py-3 rounded-2xl bg-[#C5EF54] border-2 border-[#202020] text-[#202020] font-bold"
            >
              Anladım
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
