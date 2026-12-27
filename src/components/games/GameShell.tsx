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

export type GameShellVariant =
  | "dark"
  | "meadow"
  | "sky"
  | "wood"
  | "garden"
  | "cream";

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
  level?: number;
  xpBurst?: { key: number; label: string } | null;
  feedbackAnim?: "correct" | "wrong" | null;
  feedbackKey?: number;
  variant?: GameShellVariant;
  children: React.ReactNode;
}

const VARIANT_STYLES: Record<
  GameShellVariant,
  {
    root: string;
    header: string;
    btn: string;
    pill: string;
    scorePill: string;
    levelPill: string;
    pauseBtn: string;
    barTrack: string;
    stage: string;
    pauseBg: string;
    iconColor: string;
    soundOnColor: string;
    modalBorder: string;
    modalBg: string;
    stepBg: string;
    stepNum: string;
    modalText: string;
    modalBtn: string;
    isLight: boolean;
  }
> = {
  meadow: {
    root: "bg-gradient-to-b from-[#F7F1E2] via-[#E8F0DA] to-[#D4E3BD] text-[#3A2112]",
    header: "bg-[#FFF8E8]/95 border-[#D8C19A] text-[#3A2112]",
    btn: "bg-[#F3E2C1] border-[#C9A070] text-[#4E2B17] hover:bg-[#E9CE9E]",
    pill: "bg-[#FFF3DA] border-[#D4B584] text-[#4E2B17]",
    scorePill: "bg-[#E6F4C8] border-[#7FA33D] text-[#2F4F12]",
    levelPill: "bg-[#FFE7B3] border-[#D29A33] text-[#6B4200]",
    pauseBtn: "bg-[#D96F3C] border-[#A34B22] hover:bg-[#c86131] text-white",
    barTrack: "bg-[#DECAA4]",
    stage: "bg-transparent border-0 p-0",
    pauseBg: "bg-[#F8F1E0]/92 text-[#3A2112]",
    iconColor: "text-[#8C6D4F]",
    soundOnColor: "text-[#4D7B19]",
    modalBorder: "border-[#C96F41]",
    modalBg: "bg-[#FFF8E8] text-[#3A2112]",
    stepBg: "bg-[#F6E8C8] border-[#D8BC8E]",
    stepNum: "bg-[#C96F41] text-white",
    modalText: "text-[#4E2B17]",
    modalBtn: "bg-[#7AA33E] border-[#4D701F] text-white hover:bg-[#6d9435]",
    isLight: true,
  },
  sky: {
    root: "bg-gradient-to-b from-[#74C6F7] via-[#C8ECFF] to-[#FFF6E0] text-[#1D3B55]",
    header: "bg-[#FFFDF5]/95 border-[#9FD0EE] text-[#1D3B55]",
    btn: "bg-[#E8F6FF] border-[#8EC6EA] text-[#1D3B55] hover:bg-[#D4EEFF]",
    pill: "bg-[#F2FAFF] border-[#9FD0EE] text-[#1D3B55]",
    scorePill: "bg-[#E3F5C8] border-[#76AA39] text-[#2D5211]",
    levelPill: "bg-[#FFE8A3] border-[#DFA024] text-[#6B4600]",
    pauseBtn: "bg-[#FF7A3D] border-[#C9521C] hover:bg-[#ef6b2d] text-white",
    barTrack: "bg-[#B7DFF7]",
    stage: "bg-transparent border-0 p-0",
    pauseBg: "bg-[#F2FAFF]/92 text-[#1D3B55]",
    iconColor: "text-[#5E829E]",
    soundOnColor: "text-[#2E7D32]",
    modalBorder: "border-[#4EA3DF]",
    modalBg: "bg-[#FFFDF6] text-[#1D3B55]",
    stepBg: "bg-[#EAF6FF] border-[#B6DCF4]",
    stepNum: "bg-[#FF7A3D] text-white",
    modalText: "text-[#264865]",
    modalBtn: "bg-[#4EA3DF] border-[#2C7DB6] text-white hover:bg-[#3f95d1]",
    isLight: true,
  },
  garden: {
    root: "bg-gradient-to-b from-[#EFF7DF] via-[#DCECC0] to-[#C6E19C] text-[#244019]",
    header: "bg-[#FFFBF0]/95 border-[#BDD49A] text-[#244019]",
    btn: "bg-[#F2F7E2] border-[#9CC06A] text-[#2B4E1C] hover:bg-[#E4F0C8]",
    pill: "bg-[#F9F6E6] border-[#B8CE93] text-[#2B4E1C]",
    scorePill: "bg-[#FFEAB5] border-[#D39E32] text-[#5B3D00]",
    levelPill: "bg-[#E4F5C2] border-[#78A638] text-[#294A11]",
    pauseBtn: "bg-[#E06834] border-[#AE461A] hover:bg-[#cf5a28] text-white",
    barTrack: "bg-[#C7DC9F]",
    stage: "bg-transparent border-0 p-0",
    pauseBg: "bg-[#F4F8E8]/92 text-[#244019]",
    iconColor: "text-[#6E8B5B]",
    soundOnColor: "text-[#3D7A1E]",
    modalBorder: "border-[#669B34]",
    modalBg: "bg-[#FFFDF4] text-[#244019]",
    stepBg: "bg-[#EFF6DF] border-[#C1D899]",
    stepNum: "bg-[#E06834] text-white",
    modalText: "text-[#2D4E1E]",
    modalBtn: "bg-[#669B34] border-[#436E1C] text-white hover:bg-[#588a2b]",
    isLight: true,
  },
  wood: {
    root: "game-table-wood text-[#3B2514]",
    header: "bg-[#FFF9ED]/95 border-[#D7B98A] text-[#3B2514]",
    btn: "bg-[#F4E4C7] border-[#C59E69] text-[#4C2F18] hover:bg-[#EBD3A9]",
    pill: "bg-[#FFF4DF] border-[#D4B381] text-[#4C2F18]",
    scorePill: "bg-[#E3F3C6] border-[#7CA638] text-[#2C4E12]",
    levelPill: "bg-[#FFE4B5] border-[#CF8F34] text-[#663E00]",
    pauseBtn: "bg-[#D96934] border-[#A3451A] hover:bg-[#c85b28] text-white",
    barTrack: "bg-[#DFC69C]",
    stage: "bg-transparent border-0 p-0",
    pauseBg: "bg-[#FAF1DF]/92 text-[#3B2514]",
    iconColor: "text-[#8A6B4A]",
    soundOnColor: "text-[#4D7B19]",
    modalBorder: "border-[#B87D42]",
    modalBg: "bg-[#FFF9ED] text-[#3B2514]",
    stepBg: "bg-[#F6E8CC] border-[#D9BC8E]",
    stepNum: "bg-[#D96934] text-white",
    modalText: "text-[#4C2F18]",
    modalBtn: "bg-[#7AA33E] border-[#4D701F] text-white hover:bg-[#6d9435]",
    isLight: true,
  },
  cream: {
    root: "bg-gradient-to-b from-[#FFFDF7] via-[#F7F1E3] to-[#ECE2CD] text-[#312317]",
    header: "bg-[#FFFDF7]/95 border-[#DDD1BA] text-[#312317]",
    btn: "bg-[#F4EBDA] border-[#C9B38D] text-[#3B2A1A] hover:bg-[#EADDC3]",
    pill: "bg-[#FAF4E8] border-[#D8C7A8] text-[#3B2A1A]",
    scorePill: "bg-[#E5F4C8] border-[#7AA53B] text-[#2B4E12]",
    levelPill: "bg-[#FFE5B4] border-[#D49732] text-[#663E00]",
    pauseBtn: "bg-[#E26932] border-[#AD4618] hover:bg-[#d25b26] text-white",
    barTrack: "bg-[#DFD2BA]",
    stage: "bg-white/75 rounded-3xl border-2 border-[#E1D3B9] p-3 sm:p-5 shadow-[0_8px_0_rgba(164,132,88,0.14)]",
    pauseBg: "bg-[#FCF7EC]/92 text-[#312317]",
    iconColor: "text-[#806A52]",
    soundOnColor: "text-[#4B7A1B]",
    modalBorder: "border-[#D9783B]",
    modalBg: "bg-[#FFFDF7] text-[#312317]",
    stepBg: "bg-[#F6EDE0] border-[#DECAA9]",
    stepNum: "bg-[#E26932] text-white",
    modalText: "text-[#42301F]",
    modalBtn: "bg-[#7AA33E] border-[#4D701F] text-white hover:bg-[#6d9435]",
    isLight: true,
  },
  dark: {
    // Softened warm-cream fallback so no game displays a flat black box
    root: "bg-gradient-to-b from-[#FFFDF7] via-[#F7F1E3] to-[#ECE2CD] text-[#312317]",
    header: "bg-[#FFFDF7]/95 border-[#DDD1BA] text-[#312317]",
    btn: "bg-[#F4EBDA] border-[#C9B38D] text-[#3B2A1A] hover:bg-[#EADDC3]",
    pill: "bg-[#FAF4E8] border-[#D8C7A8] text-[#3B2A1A]",
    scorePill: "bg-[#E5F4C8] border-[#7AA53B] text-[#2B4E12]",
    levelPill: "bg-[#FFE5B4] border-[#D49732] text-[#663E00]",
    pauseBtn: "bg-[#E26932] border-[#AD4618] hover:bg-[#d25b26] text-white",
    barTrack: "bg-[#DFD2BA]",
    stage: "bg-white/80 rounded-3xl border-2 border-[#E1D3B9] p-3 sm:p-5 shadow-[0_8px_0_rgba(164,132,88,0.14)]",
    pauseBg: "bg-[#FCF7EC]/92 text-[#312317]",
    iconColor: "text-[#806A52]",
    soundOnColor: "text-[#4B7A1B]",
    modalBorder: "border-[#D9783B]",
    modalBg: "bg-[#FFFDF7] text-[#312317]",
    stepBg: "bg-[#F6EDE0] border-[#DECAA9]",
    stepNum: "bg-[#E26932] text-white",
    modalText: "text-[#42301F]",
    modalBtn: "bg-[#7AA33E] border-[#4D701F] text-white hover:bg-[#6d9435]",
    isLight: true,
  },
};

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
  level = 1,
  xpBurst = null,
  feedbackAnim = null,
  feedbackKey = 0,
  variant = "cream",
  children,
}: GameShellProps) {
  const audio = useMemo(() => createGameAudio(), []);
  const allGameWords = useArcadeGameWords();
  const onGameResult = useArcadeGameOnResult();
  const reportedRef = useRef<GameResult | null>(null);
  const [muted, setMuted] = useState(() => audio.isMuted());
  const [showHowTo, setShowHowTo] = useState(false);

  const theme = VARIANT_STYLES[variant] ?? VARIANT_STYLES.cream;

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
  const livesPct = Math.max(
    0,
    Math.min(100, Math.round((lives / Math.max(1, maxLives)) * 100))
  );
  const barPct =
    typeof progressPct === "number"
      ? Math.max(0, Math.min(100, progressPct))
      : livesPct;

  return (
    <div
      className={`${sora.variable} ${dmSans.variable} game-stage-viewport font-[family-name:var(--font-dm-sans)] text-[14px] flex flex-col game-touch-stage ${theme.root}`}
    >
      {/* Shared Warm Top Bar */}
      <header className={`shrink-0 sticky top-0 z-30 backdrop-blur-md border-b-2 ${theme.header}`}>
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 px-2 py-1.5 sm:px-3 sm:py-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <button
              type="button"
              onPointerDown={onBack}
              aria-label="Geri dön"
              className={`game-touch-target flex items-center justify-center rounded-xl border-2 active:scale-95 transition shrink-0 cursor-pointer shadow-[0_2px_0_rgba(80,50,20,0.12)] ${theme.btn}`}
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h1 className="font-[family-name:var(--font-sora)] font-extrabold text-[clamp(0.88rem,3.3vw,1.15rem)] leading-tight break-words min-w-0">
                {title}
              </h1>
              {level >= 1 && (
                <span
                  className={`inline-flex items-center border-2 px-2 py-0.5 rounded-lg text-[11px] font-extrabold leading-none ${theme.levelPill}`}
                >
                  Seviye {level}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1.5 max-w-full">
            {combo >= 2 && (
              <div
                aria-label={`Seri: ${combo}`}
                className="flex items-center gap-1 border-2 bg-[#FFE5D6] border-[#D76F3E] text-[#9A3A18] px-2 py-1 rounded-xl text-xs font-black tabular-nums shadow-[0_2px_0_rgba(160,60,20,0.15)]"
              >
                <Flame className="w-3.5 h-3.5 fill-current text-[#E85D2F]" />
                {combo}x
              </div>
            )}

            <div
              aria-label={`Can: ${lives}`}
              className={`flex items-center gap-0.5 sm:gap-1 border-2 px-2 py-1 rounded-xl ${theme.pill}`}
            >
              {Array.from({ length: maxLives }).map((_, i) => (
                <Heart
                  key={i}
                  className={`w-3.5 h-3.5 sm:w-4 sm:h-4 transition-transform ${
                    i < lives
                      ? "text-[#E25435] fill-[#E25435] scale-100"
                      : "text-[#C9B79B] scale-90"
                  }`}
                />
              ))}
            </div>

            <div
              className={`border-2 px-2.5 py-1 rounded-xl font-[family-name:var(--font-sora)] text-xs sm:text-sm font-extrabold tabular-nums ${theme.scorePill}`}
            >
              {score}
            </div>

            <div
              className={`hidden sm:block border-2 px-2.5 py-1 rounded-xl font-mono text-xs sm:text-sm font-bold tabular-nums ${theme.pill}`}
            >
              {formatTime(elapsedSec)}
            </div>

            <button
              type="button"
              onPointerDown={toggleMute}
              aria-label={muted ? "Sesi aç" : "Sesi kapat"}
              className={`game-touch-target flex items-center justify-center rounded-xl border-2 active:scale-95 transition cursor-pointer ${theme.btn}`}
            >
              {muted ? (
                <VolumeX className={`w-5 h-5 ${theme.iconColor}`} />
              ) : (
                <Volume2 className={`w-5 h-5 ${theme.soundOnColor}`} />
              )}
            </button>

            <button
              type="button"
              onPointerDown={() => setShowHowTo(true)}
              aria-label="Nasıl oynanır"
              className={`hidden sm:flex game-touch-target items-center justify-center rounded-xl border-2 active:scale-95 transition cursor-pointer ${theme.btn}`}
            >
              <HelpCircle className="w-5 h-5" />
            </button>

            {!result && (
              <button
                type="button"
                onPointerDown={onTogglePause}
                aria-label={paused ? "Devam et" : "Duraklat"}
                className={`game-touch-target flex items-center justify-center rounded-xl border-2 active:scale-95 transition cursor-pointer shadow-[0_3px_0_rgba(120,45,10,0.2)] ${theme.pauseBtn}`}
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

        {/* Progress / Lives Strip */}
        <div
          className={`h-1.5 w-full overflow-hidden ${theme.barTrack}`}
          aria-hidden="true"
        >
          <div
            className="h-full bg-gradient-to-r from-[#FF7A3D] via-[#F4B942] to-[#74B43A] transition-[width] duration-300 ease-out"
            style={{ width: `${barPct}%` }}
          />
        </div>
      </header>

      {/* Main Stage */}
      <main className="flex-1 min-h-0 max-w-4xl w-full mx-auto flex flex-col px-2 py-2 sm:p-3.5 overflow-hidden">
        <div
          key={feedbackAnim ? `${feedbackAnim}-${feedbackKey}` : "stage"}
          className={`flex-1 min-h-0 flex flex-col relative overflow-hidden ${theme.stage} ${
            feedbackAnim === "correct"
              ? "game-pop-glow"
              : feedbackAnim === "wrong"
                ? "game-shake"
                : ""
          }`}
        >
          {xpBurst && (
            <div
              key={xpBurst.key}
              aria-hidden="true"
              className="game-float-xp fixed sm:absolute top-16 left-1/2 z-30 rounded-full bg-[#FFE066] border-2 border-[#C48E15] text-[#4E3100] px-3.5 py-1 text-sm font-black shadow-lg"
            >
              {xpBurst.label}
            </div>
          )}

          {children}

          {/* Pause Overlay */}
          {paused && !result && (
            <div
              className={`absolute inset-0 z-20 rounded-3xl backdrop-blur-sm flex flex-col items-center justify-center gap-4 p-6 text-center ${theme.pauseBg}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={GAME_MASCOT_ASSETS.thinkingSrc}
                alt="Düşünen baykuş"
                referrerPolicy="no-referrer"
                className="w-24 h-24 sm:w-28 sm:h-28 object-contain"
              />
              <h2 className="font-[family-name:var(--font-sora)] text-2xl font-extrabold">
                Oyun duraklatıldı
              </h2>
              <button
                type="button"
                onPointerDown={onTogglePause}
                className={`min-h-[48px] px-7 py-3 rounded-2xl border-2 font-extrabold active:scale-95 transition touch-manipulation cursor-pointer shadow-[0_4px_0_rgba(120,45,10,0.2)] ${theme.pauseBtn}`}
              >
                Devam et
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Shared Warm Result Screen */}
      {result && reward && (
        <div
          className="game-result-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="game-result-title"
        >
          <div className="game-result-modal">
            <div className="game-result-header">
              {/* eslint-disable-next-line @next/next/no-img-element */}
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
                className="font-[family-name:var(--font-sora)] text-[clamp(1.25rem,4.5vw,1.5rem)] font-extrabold mt-1 text-[#342213]"
              >
                Harika İş! Tur Tamamlandı
              </h2>
              <p className="text-xs font-bold text-[#7A5D3B] mt-0.5">
                Seviye {level} tamamlandı · Sıradaki tura geçebilirsin
              </p>
            </div>

            <div className="game-result-body">
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl bg-[#EEF8D6] border-2 border-[#A6CA5B] p-2.5">
                  <div className="text-[11px] font-bold text-[#496A16]">Doğru</div>
                  <div className="font-[family-name:var(--font-sora)] text-xl font-extrabold text-[#2F520E]">
                    {result.correct}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#FFEAE0] border-2 border-[#EB9A76] p-2.5">
                  <div className="text-[11px] font-bold text-[#943B16]">Yanlış</div>
                  <div className="font-[family-name:var(--font-sora)] text-xl font-extrabold text-[#C2410C]">
                    {result.wrong}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#FFF6DC] border-2 border-[#E5C163] p-2.5">
                  <div className="text-[11px] font-bold text-[#7A5400]">Kazanılan XP</div>
                  <div className="font-[family-name:var(--font-sora)] text-xl font-extrabold text-[#613F00]">
                    +{reward.xp}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#EAF5FF] border-2 border-[#94C4E9] p-2.5 flex flex-col items-center justify-center">
                  <div className="text-[11px] font-bold text-[#215984]">Yıldız</div>
                  <div className="flex items-center gap-1 mt-0.5">
                    <Star className="w-5 h-5 text-[#F59E0B] fill-[#F59E0B]" />
                    <span className="font-[family-name:var(--font-sora)] text-xl font-extrabold text-[#9A5800]">
                      {reward.stars}
                    </span>
                  </div>
                </div>
              </div>

              {wrongWordsList.length > 0 && (
                <div className="rounded-2xl bg-[#FFF9ED] border-2 border-[#E2C899] p-3 text-left flex flex-col gap-2">
                  <div className="text-xs font-extrabold text-[#8A4F19]">
                    Zorlandığın Kelimeler
                  </div>
                  {wrongWordsList.map((w) => (
                    <div
                      key={w.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-white border border-[#E6D3B0]"
                    >
                      <div className="min-w-0">
                        <div className="game-text-safe font-extrabold text-[#312113]">
                          {w.en}
                        </div>
                        <div className="game-text-safe text-[#6D553B]">
                          {w.tr}
                        </div>
                      </div>
                      <AddToNotebookButton
                        word={w.en}
                        meaning={w.tr}
                        unit={w.category}
                        variant="light"
                        compact
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="game-result-actions">
              <button
                type="button"
                onPointerDown={onReplay}
                className="game-btn-3d w-full py-2.5 px-4 rounded-2xl bg-[#76AC36] border-2 border-[#4B751B] text-white font-extrabold hover:bg-[#699a2e] flex items-center justify-center gap-2 cursor-pointer shadow-[0_4px_0_#3F6415]"
              >
                <RotateCcw className="w-4 h-4 shrink-0" />
                Sonraki Seviye / Yeni Tur
              </button>
              {result.wrongItemIds.length > 0 && (
                <button
                  type="button"
                  onPointerDown={onReplayWrong}
                  className="game-btn-3d w-full py-2.5 px-4 rounded-2xl bg-[#FF823F] border-2 border-[#C85316] text-white font-extrabold hover:bg-[#f07431] cursor-pointer shadow-[0_4px_0_#A9420E]"
                >
                  Yanlışlarımla Tekrar Oyna
                </button>
              )}
              <button
                type="button"
                onPointerDown={onOtherGame}
                className="game-btn-3d w-full py-2.5 px-4 rounded-2xl bg-[#FFFDF7] border-2 border-[#CBB189] text-[#47301C] font-bold hover:bg-[#F5EBD6] cursor-pointer shadow-[0_3px_0_#B89C70]"
              >
                Farklı Oyun Seç
              </button>
            </div>
          </div>
        </div>
      )}

      {/* How To Play 3-Step Modal */}
      {showHowTo && (
        <div className="fixed inset-0 z-50 bg-[#322214]/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
          <div
            className={`w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden rounded-3xl border-4 shadow-2xl ${theme.modalBg} ${theme.modalBorder}`}
          >
            <div className="p-5 pb-3 shrink-0">
              <h2 className="font-[family-name:var(--font-sora)] text-xl font-extrabold">
                Nasıl oynanır?
              </h2>
            </div>
            <ol className="px-5 pb-4 space-y-3 overflow-y-auto flex-1">
              {howToPlaySteps.map((step, idx) => (
                <li
                  key={idx}
                  className={`flex items-start gap-3 border-2 rounded-2xl p-3 ${theme.stepBg}`}
                >
                  <span
                    className={`w-7 h-7 rounded-full font-extrabold flex items-center justify-center shrink-0 ${theme.stepNum}`}
                  >
                    {idx + 1}
                  </span>
                  <span className={`leading-snug font-medium ${theme.modalText}`}>
                    {step}
                  </span>
                </li>
              ))}
            </ol>
            <div className="p-4 pt-3 shrink-0 border-t border-black/10">
              <button
                type="button"
                onPointerDown={() => setShowHowTo(false)}
                className={`game-btn-3d w-full py-3 px-4 rounded-2xl border-2 font-extrabold cursor-pointer ${theme.modalBtn}`}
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
