"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Sora, DM_Sans } from "next/font/google";
import {
  ArrowLeft,
  Flame,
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
import {
  useArcadeGameOnResult,
  useArcadeGameWords,
} from "@/components/games/ArcadeGameContext";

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
  progressPct?: number;
  combo?: number;
  xpBurst?: { key: number; label: string } | null;
  feedbackAnim?: "correct" | "wrong" | null;
  feedbackKey?: number;
  variant?: "dark" | "meadow";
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
  progressPct,
  combo = 0,
  xpBurst = null,
  feedbackAnim = null,
  feedbackKey = 0,
  variant = "dark",
  children,
}: GameShellProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const allGameWords = useArcadeGameWords();
  const onGameResult = useArcadeGameOnResult();
  const reportedRef = useRef<GameResult | null>(null);
  const [muted, setMuted] = useState(() => audio.isMuted());
  const [showHowTo, setShowHowTo] = useState(false);

  useEffect(() => {
    if (!result) {
      reportedRef.current = null;
      return;
    }
    if (reportedRef.current === result) return;
    reportedRef.current = result;
    onGameResult?.(result);
  }, [result, onGameResult]);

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

  const livesPct = Math.max(0, Math.min(100, Math.round((lives / Math.max(1, maxLives)) * 100)));
  const barPct = typeof progressPct === "number" ? Math.max(0, Math.min(100, progressPct)) : livesPct;
  const isMeadow = variant === "meadow";

  return (
    <div
      className={`${sora.variable} ${dmSans.variable} game-stage-viewport font-[family-name:var(--font-dm-sans)] text-[14px] flex flex-col game-touch-stage ${
        isMeadow
          ? "bg-gradient-to-b from-[#F7F1E2] via-[#E8F0DA] to-[#D4E3BD] text-[#3A2112]"
          : "bg-[#18181b] text-white"
      }`}
    >
      {/* Shared Top Bar */}
      <header
        className={`sticky top-0 z-30 backdrop-blur-md border-b ${
          isMeadow
            ? "bg-[#FFF8E8]/95 border-[#D8C19A] text-[#3A2112]"
            : "bg-[#18181b]/95 border-white/15"
        }`}
      >
        <div
          className={`max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-2 ${
            isMeadow ? "px-2 py-1.5 sm:px-3 sm:py-2" : "px-2.5 sm:px-3 py-2"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onPointerDown={onBack}
              aria-label="Geri dön"
              className={`game-touch-target flex items-center justify-center rounded-xl border active:scale-95 transition shrink-0 cursor-pointer ${
                isMeadow
                  ? "bg-[#F3E2C1] border-[#C9A070] text-[#4E2B17] hover:bg-[#E9CE9E]"
                  : "bg-white/10 border-white/20 hover:bg-[#FF7139]"
              }`}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h1 className="font-[family-name:var(--font-sora)] font-bold text-[clamp(0.85rem,3.4vw,1.15rem)] leading-tight break-words min-w-0">
              {title}
            </h1>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 sm:gap-2 max-w-full">
            {/* Combo badge */}
            {combo >= 2 && (
              <div
                aria-label={`Seri: ${combo}`}
                className={`flex items-center gap-1 border px-2 py-1 rounded-xl text-xs font-black tabular-nums ${
                  isMeadow
                    ? "bg-[#FFE5D6] border-[#D76F3E] text-[#9A3A18]"
                    : "bg-[#FF7139]/20 border-[#FF7139]/50 text-[#FFAE88]"
                }`}
              >
                <Flame className="w-3.5 h-3.5 fill-current text-[#E85D2F]" />
                {combo}x
              </div>
            )}

            {/* Lives */}
            <div
              aria-label={`Can: ${lives}`}
              className={`flex items-center gap-1 border px-2 sm:px-2.5 py-1.5 rounded-xl ${
                isMeadow
                  ? "bg-[#FFF3DA] border-[#D4B584]"
                  : "bg-white/10 border-white/15"
              }`}
            >
              {Array.from({ length: maxLives }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform ${
                    i < lives
                      ? "text-[#E25435] fill-[#E25435]"
                      : isMeadow
                        ? "text-[#C9B390]"
                        : "text-white/25"
                  }`}
                />
              ))}
            </div>

            {/* Score */}
            <div
              className={`border px-2.5 sm:px-3 py-1.5 rounded-xl font-[family-name:var(--font-sora)] text-xs sm:text-sm font-bold tabular-nums ${
                isMeadow
                  ? "bg-[#E6F4C8] border-[#7FA33D] text-[#2F4F12]"
                  : "bg-white/10 border-white/15 text-[#C5EF54]"
              }`}
            >
              {score}
            </div>

            {/* Timer */}
            <div
              className={`hidden sm:block border px-3 py-1.5 rounded-xl font-mono tabular-nums ${
                isMeadow
                  ? "bg-[#FFF3DA] border-[#D4B584] text-[#4E2B17]"
                  : "bg-white/10 border-white/15 text-slate-200"
              }`}
            >
              {formatTime(elapsedSec)}
            </div>

            {/* Audio toggle */}
            <button
              type="button"
              onPointerDown={toggleMute}
              aria-label={muted ? "Sesi aç" : "Sesi kapat"}
              className={`game-touch-target flex items-center justify-center rounded-xl border active:scale-95 transition cursor-pointer ${
                isMeadow
                  ? "bg-[#F3E2C1] border-[#C9A070] hover:bg-[#E9CE9E]"
                  : "bg-white/10 border-white/20 hover:bg-white/20"
              }`}
            >
              {muted ? (
                <VolumeX className={`w-5 h-5 ${isMeadow ? "text-[#8C6D4F]" : "text-slate-400"}`} />
              ) : (
                <Volume2 className={`w-5 h-5 ${isMeadow ? "text-[#4D7B19]" : "text-[#C5EF54]"}`} />
              )}
            </button>

            {/* How to play */}
            <button
              type="button"
              onPointerDown={() => setShowHowTo(true)}
              aria-label="Nasıl oynanır"
              className={`hidden sm:flex game-touch-target items-center justify-center rounded-xl border active:scale-95 transition cursor-pointer ${
                isMeadow
                  ? "bg-[#F3E2C1] border-[#C9A070] text-[#4E2B17] hover:bg-[#E9CE9E]"
                  : "bg-white/10 border-white/20 hover:bg-white/20"
              }`}
            >
              <HelpCircle className="w-5 h-5" />
            </button>

            {/* Pause */}
            {!result && (
              <button
                type="button"
                onPointerDown={onTogglePause}
                aria-label={paused ? "Devam et" : "Duraklat"}
                className={`game-touch-target flex items-center justify-center rounded-xl border active:scale-95 transition cursor-pointer ${
                  isMeadow
                    ? "bg-[#D96F3C] border-[#A34B22] hover:bg-[#c86131] text-white"
                    : "bg-[#FF7139] border-[#FF7139]/60 hover:bg-[#e55f2a] text-[#18181b]"
                }`}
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

        {/* Thin Progress / Lives Bar */}
        <div
          className={`h-1 w-full overflow-hidden ${isMeadow ? "bg-[#DECAA4]" : "bg-white/10"}`}
          aria-hidden="true"
        >
          <div
            className="h-full bg-gradient-to-r from-[#D96F3C] via-[#F2B84B] to-[#7AA33E] transition-[width] duration-300 ease-out"
            style={{ width: `${barPct}%` }}
          />
        </div>
      </header>

      {/* Main Stage */}
      <main
        className={`flex-1 max-w-4xl w-full mx-auto flex flex-col ${
          isMeadow ? "px-1.5 py-2 sm:p-3.5 pb-3" : "px-3 py-3 sm:p-4 pb-6"
        }`}
      >
        <div
          key={feedbackAnim ? `${feedbackAnim}-${feedbackKey}` : "stage"}
          className={`flex-1 flex flex-col relative ${
            isMeadow
              ? "bg-transparent border-0 p-0"
              : "rounded-3xl bg-[#202024] border border-white/15 p-3 sm:p-6"
          } ${
            feedbackAnim === "correct" && !isMeadow
              ? "game-pop-glow"
              : feedbackAnim === "wrong" && !isMeadow
                ? "game-shake"
                : ""
          }`}
        >
          {xpBurst && (
            <div
              key={xpBurst.key}
              aria-hidden="true"
              className="game-float-xp fixed sm:absolute top-16 left-1/2 z-30 rounded-full bg-[#C5EF54] text-[#202020] px-3.5 py-1 text-sm font-black shadow-lg"
            >
              {xpBurst.label}
            </div>
          )}

          {children}

          {/* Pause Overlay */}
          {paused && !result && (
            <div
              className={`absolute inset-0 z-20 rounded-3xl backdrop-blur-sm flex flex-col items-center justify-center gap-4 p-6 text-center ${
                isMeadow
                  ? "bg-[#F8F1E0]/92 text-[#3A2112]"
                  : "bg-[#18181b]/92 text-white"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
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
                className={`min-h-[48px] px-7 py-3 rounded-2xl font-bold active:scale-95 transition touch-manipulation cursor-pointer ${
                  isMeadow
                    ? "bg-[#D96F3C] text-white hover:bg-[#c86131]"
                    : "bg-[#FF7139] text-[#18181b] hover:bg-[#ff8555]"
                }`}
              >
                Devam et
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Shared Result Screen */}
      {result && reward && (
        <div className="game-result-backdrop" role="dialog" aria-modal="true" aria-labelledby="game-result-title">
          <div className="game-result-modal">
            <div className="game-result-header">
              <img
                src={
                  reward.stars >= 2
                    ? GAME_MASCOT_ASSETS.celebratingSrc
                    : GAME_MASCOT_ASSETS.happySrc
                }
                alt="Maskot baykuş"
                referrerPolicy="no-referrer"
                className="w-20 h-20 sm:w-24 sm:h-24 mx-auto object-contain"
              />
              <h2
                id="game-result-title"
                className="font-[family-name:var(--font-sora)] text-[clamp(1.25rem,4.5vw,1.5rem)] font-bold mt-1"
              >
                Oyun tamamlandı
              </h2>
            </div>

            <div className="game-result-body">
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <div className="rounded-2xl bg-white/8 border border-white/12 p-3">
                  <div className="text-xs text-slate-300">Doğru</div>
                  <div className="font-[family-name:var(--font-sora)] text-xl font-bold text-[#C5EF54]">
                    {result.correct}
                  </div>
                </div>
                <div className="rounded-2xl bg-white/8 border border-white/12 p-3">
                  <div className="text-xs text-slate-300">Yanlış</div>
                  <div className="font-[family-name:var(--font-sora)] text-xl font-bold text-[#FF7139]">
                    {result.wrong}
                  </div>
                </div>
                <div className="rounded-2xl bg-white/8 border border-white/12 p-3">
                  <div className="text-xs text-slate-300">Kazanılan XP</div>
                  <div className="font-[family-name:var(--font-sora)] text-xl font-bold text-white">
                    +{reward.xp}
                  </div>
                </div>
                <div className="rounded-2xl bg-white/8 border border-white/12 p-3 flex flex-col items-center justify-center">
                  <div className="text-xs text-slate-300">Yıldız</div>
                  <div className="flex items-center gap-1 mt-0.5">
                    <Star className="w-5 h-5 text-[#FF7139] fill-[#FF7139]" />
                    <span className="font-[family-name:var(--font-sora)] text-xl font-bold text-[#FF7139]">
                      {reward.stars}
                    </span>
                  </div>
                </div>
              </div>

              {wrongWordsList.length > 0 && (
                <div className="rounded-2xl bg-white/6 border border-white/14 p-3 text-left flex flex-col gap-2">
                  <div className="text-xs font-extrabold text-[#C5EF54]">
                    Zorlandığın Kelimeler
                  </div>
                  {wrongWordsList.map((w) => (
                    <div
                      key={w.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-black/25"
                    >
                      <div className="min-w-0">
                        <div className="game-text-safe font-extrabold text-white">
                          {w.en}
                        </div>
                        <div className="game-text-safe text-slate-300">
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
            </div>

            <div className="game-result-actions">
              {result.wrongItemIds.length > 0 && (
                <button
                  type="button"
                  onClick={onReplayWrong}
                  className="w-full min-h-[48px] py-2.5 px-4 rounded-2xl bg-[#C5EF54] border-2 border-[#C5EF54] text-[#18181b] font-extrabold hover:bg-[#b8e247] active:scale-[0.99] transition touch-manipulation cursor-pointer"
                >
                  Yanlışlarla tekrar oyna
                </button>
              )}
              <button
                type="button"
                onClick={onReplay}
                className="w-full min-h-[48px] py-2.5 px-4 rounded-2xl bg-[#FF7139] border-2 border-[#FF7139] text-[#18181b] font-extrabold hover:bg-[#ff8555] active:scale-[0.99] transition flex items-center justify-center gap-2 touch-manipulation cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Tekrar Oyna
              </button>
              <button
                type="button"
                onClick={onOtherGame}
                className="w-full min-h-[48px] py-2.5 px-4 rounded-2xl bg-white/10 border-2 border-white/20 text-white font-bold hover:bg-white/20 active:scale-[0.99] transition touch-manipulation cursor-pointer"
              >
                Oyuna / Oyunlara Geri Dön
              </button>
            </div>
          </div>
        </div>
      )}

      {/* How To Play 3-Step Modal */}
      {showHowTo && (
        <div className="fixed inset-0 z-50 bg-[#202020]/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div
            className={`w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden rounded-3xl border-4 ${
              isMeadow
                ? "bg-[#FFF8E8] border-[#C96F41] text-[#3A2112]"
                : "bg-[#202020] border-[#202020] text-white"
            }`}
          >
            <div className="p-5 pb-3 shrink-0">
              <h2 className="font-[family-name:var(--font-sora)] text-xl font-bold">
                Nasıl oynanır?
              </h2>
            </div>
            <ol className="px-5 pb-4 space-y-3 overflow-y-auto flex-1">
              {howToPlaySteps.map((step, idx) => (
                <li
                  key={idx}
                  className={`flex items-start gap-3 border-2 rounded-2xl p-3 ${
                    isMeadow
                      ? "bg-[#F6E8C8] border-[#D8BC8E]"
                      : "bg-[#202020] border-[#202020]"
                  }`}
                >
                  <span
                    className={`w-7 h-7 rounded-full font-bold flex items-center justify-center shrink-0 ${
                      isMeadow ? "bg-[#C96F41] text-white" : "bg-[#FF7139] text-white"
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span className={isMeadow ? "text-[#4E2B17] leading-snug" : "text-slate-100 leading-snug"}>
                    {step}
                  </span>
                </li>
              ))}
            </ol>
            <div className="p-4 pt-3 shrink-0 border-t border-black/10">
              <button
                type="button"
                onClick={() => setShowHowTo(false)}
                className={`w-full min-h-[44px] py-3 px-4 rounded-2xl border-2 font-bold cursor-pointer ${
                  isMeadow
                    ? "bg-[#7AA33E] border-[#4D701F] text-white hover:bg-[#6d9435]"
                    : "bg-[#C5EF54] border-[#202020] text-[#202020]"
                }`}
              >
                Anladım
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
