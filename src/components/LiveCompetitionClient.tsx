"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Maximize2,
  MessageCircle,
  Minimize2,
  Minus,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  SkipForward,
  Trophy,
  Users,
  Volume2,
  VolumeX,
  XCircle,
} from "lucide-react";
import {
  playWordPronunciation,
  stopAllPronunciation,
  warmUpSpeechSynthesis,
} from "@/lib/audio/client";

export interface CompetitionWord {
  id: string;
  english: string;
  turkish: string;
  unitId: string;
  unitTitle: string;
  phonetic?: string | null;
}

export interface CompetitionUnit {
  id: string;
  title: string;
  wordCount: number;
}

interface TeamState {
  id: string;
  name: string;
  color: string;
  score: number;
  correct: number;
  wrong: number;
  streak: number;
  bestStreak: number;
}

interface QuestionItem {
  word: CompetitionWord;
  direction: "en_to_tr" | "tr_to_en";
  prompt: string;
  correctAnswer: string;
  options: string[];
  teamIndex: number;
}

interface MissedRecord {
  word: CompetitionWord;
  teamName: string;
  selected: string | null;
  reason: "wrong" | "timeout";
}

const TEAM_COLORS = ["#F26E35", "#177A53", "#2563EB", "#7C3AED"];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function playTone(
  type: "correct" | "wrong" | "tick" | "finish",
  enabled: boolean
): void {
  if (!enabled || typeof window === "undefined") return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    const now = ctx.currentTime;
    if (type === "correct") {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.08);
      osc.frequency.setValueAtTime(783.99, now + 0.16);
      gain.gain.setValueAtTime(0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.start(now);
      osc.stop(now + 0.35);
    } else if (type === "wrong") {
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(220, now);
      osc.frequency.linearRampToValueAtTime(150, now + 0.24);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
      osc.start(now);
      osc.stop(now + 0.28);
    } else if (type === "tick") {
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.start(now);
      osc.stop(now + 0.08);
    } else {
      osc.type = "triangle";
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.setValueAtTime(659.25, now + 0.1);
      osc.frequency.setValueAtTime(783.99, now + 0.2);
      osc.frequency.setValueAtTime(1046.5, now + 0.32);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.start(now);
      osc.stop(now + 0.62);
    }
  } catch {
    // Ignore audio context autoplay limits
  }
}

export default function LiveCompetitionClient({
  initialTeams,
  units,
  words,
  usingFallback,
}: {
  initialTeams: string[];
  units: CompetitionUnit[];
  words: CompetitionWord[];
  usingFallback: boolean;
}) {
  const rootRef = useRef<HTMLDivElement>(null);

  const [stage, setStage] = useState<"setup" | "playing" | "finished">("setup");
  const [teamNames, setTeamNames] = useState<string[]>(() => {
    const clean = initialTeams
      .map((n) => n.trim())
      .filter(Boolean)
      .slice(0, 4);
    if (clean.length >= 2) return clean;
    return ["5A", "5B"];
  });
  const [selectedUnitId, setSelectedUnitId] = useState<string>("all");
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [secondsPerQuestion, setSecondsPerQuestion] = useState<number>(15);
  const [directionMode, setDirectionMode] = useState<
    "en_to_tr" | "tr_to_en" | "mixed"
  >("en_to_tr");
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [setupError, setSetupError] = useState<string | null>(null);

  const [teams, setTeams] = useState<TeamState[]>([]);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [qIndex, setQIndex] = useState<number>(0);
  const [timeLeft, setTimeLeft] = useState<number>(15);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<boolean>(false);
  const [lastPointsDelta, setLastPointsDelta] = useState<number | null>(null);
  const [missed, setMissed] = useState<MissedRecord[]>([]);

  const [activeLiveSession, setActiveLiveSession] = useState<{
    id: string;
    joinCode: string;
    title: string;
    unitTitle: string | null;
    teamNames: string[];
  } | null>(null);
  const [liveSyncStatus, setLiveSyncStatus] = useState<string | null>(null);

  const selectedUnitTitle = useMemo(() => {
    if (selectedUnitId === "all") return "Tüm Üniteler";
    return units.find((u) => u.id === selectedUnitId)?.title ?? "Tüm Üniteler";
  }, [selectedUnitId, units]);

  const whatsappAnnouncementUrl = useMemo(() => {
    if (!activeLiveSession) return "";
    const origin =
      typeof window !== "undefined" ? window.location.origin : "";
    const joinUrl = `${origin}/canli?kod=${encodeURIComponent(
      activeLiveSession.joinCode
    )}`;
    const teamsText =
      activeLiveSession.teamNames.length > 0
        ? activeLiveSession.teamNames.join(" vs ")
        : teamNames.filter(Boolean).join(" vs ");
    const unitText = activeLiveSession.unitTitle || selectedUnitTitle;
    const text = [
      "Canlı Sınıf Yarışması Başladı!",
      `Konu: ${unitText}`,
      teamsText ? `Takımlar: ${teamsText}` : "",
      `Katılım Kodu: ${activeLiveSession.joinCode}`,
      "",
      `Hemen katıl: ${joinUrl}`,
    ]
      .filter(Boolean)
      .join("\n");
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  }, [activeLiveSession, teamNames, selectedUnitTitle]);

  const deactivateLiveSession = useCallback(async (sessionId?: string) => {
    try {
      await fetch("/api/teacher/live/status", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sessionId: sessionId || undefined,
          isActive: false,
        }),
      });
      setActiveLiveSession(null);
      setLiveSyncStatus(null);
    } catch {
      // Keep UI responsive even if network drops
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    fetch("/api/teacher/live/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { activeSession?: typeof activeLiveSession } | null) => {
        if (mounted && json?.activeSession) {
          setActiveLiveSession(json.activeSession);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const poolForSelectedUnit = useMemo(() => {
    if (selectedUnitId === "all") return words;
    const filtered = words.filter((w) => w.unitId === selectedUnitId);
    return filtered;
  }, [words, selectedUnitId]);

  const currentQuestion = questions[qIndex] ?? null;
  const activeTeam = currentQuestion
    ? teams[currentQuestion.teamIndex] ?? teams[0]
    : null;

  useEffect(() => {
    warmUpSpeechSynthesis();
    return () => stopAllPronunciation();
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const toggleFullscreen = useCallback(() => {
    if (typeof document === "undefined") return;
    if (!document.fullscreenElement && rootRef.current?.requestFullscreen) {
      rootRef.current.requestFullscreen().catch(() => {});
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const handleRevealTimeout = useCallback(() => {
    if (!currentQuestion || revealed) return;
    setRevealed(true);
    setSelectedOption(null);
    setLastPointsDelta(0);
    playTone("wrong", soundEnabled);

    setTeams((prev) =>
      prev.map((team, idx) =>
        idx === currentQuestion.teamIndex
          ? { ...team, wrong: team.wrong + 1, streak: 0 }
          : team
      )
    );
    setMissed((prev) => [
      ...prev,
      {
        word: currentQuestion.word,
        teamName: teams[currentQuestion.teamIndex]?.name ?? "Takım",
        selected: null,
        reason: "timeout",
      },
    ]);
  }, [currentQuestion, revealed, soundEnabled, teams]);

  // Countdown timer
  useEffect(() => {
    if (stage !== "playing" || revealed || isPaused) return;
    if (timeLeft <= 0) {
      const id = window.setTimeout(() => handleRevealTimeout(), 0);
      return () => window.clearTimeout(id);
    }

    const timer = window.setTimeout(() => {
      const next = timeLeft - 1;
      setTimeLeft(next);
      if (next > 0 && next <= 5) {
        playTone("tick", soundEnabled);
      }
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [stage, revealed, isPaused, timeLeft, handleRevealTimeout, soundEnabled]);

  const handleSelectOption = useCallback(
    (option: string) => {
      if (stage !== "playing" || !currentQuestion || revealed) return;
      stopAllPronunciation();
      setSelectedOption(option);
      setRevealed(true);

      const isCorrect = option === currentQuestion.correctAnswer;
      if (isCorrect) {
        playTone("correct", soundEnabled);
        const speedBonus = Math.round(
          (Math.max(0, timeLeft) / Math.max(1, secondsPerQuestion)) * 50
        );
        const currentTeam = teams[currentQuestion.teamIndex];
        const nextStreak = (currentTeam?.streak ?? 0) + 1;
        const streakBonus = Math.min(60, Math.max(0, (nextStreak - 1) * 20));
        const earned = 100 + speedBonus + streakBonus;
        setLastPointsDelta(earned);

        setTeams((prev) =>
          prev.map((team, idx) =>
            idx === currentQuestion.teamIndex
              ? {
                  ...team,
                  score: team.score + earned,
                  correct: team.correct + 1,
                  streak: nextStreak,
                  bestStreak: Math.max(team.bestStreak, nextStreak),
                }
              : team
          )
        );
      } else {
        playTone("wrong", soundEnabled);
        setLastPointsDelta(0);
        setTeams((prev) =>
          prev.map((team, idx) =>
            idx === currentQuestion.teamIndex
              ? { ...team, wrong: team.wrong + 1, streak: 0 }
              : team
          )
        );
        setMissed((prev) => [
          ...prev,
          {
            word: currentQuestion.word,
            teamName: teams[currentQuestion.teamIndex]?.name ?? "Takım",
            selected: option,
            reason: "wrong",
          },
        ]);
      }
    },
    [
      stage,
      currentQuestion,
      revealed,
      soundEnabled,
      timeLeft,
      secondsPerQuestion,
      teams,
    ]
  );

  const handleNextQuestion = useCallback(() => {
    stopAllPronunciation();
    if (qIndex + 1 >= questions.length) {
      setStage("finished");
      playTone("finish", soundEnabled);
      if (activeLiveSession?.id) {
        void deactivateLiveSession(activeLiveSession.id);
      }
      return;
    }
    setQIndex((prev) => prev + 1);
    setTimeLeft(secondsPerQuestion);
    setIsPaused(false);
    setSelectedOption(null);
    setRevealed(false);
    setLastPointsDelta(null);
  }, [
    qIndex,
    questions.length,
    secondsPerQuestion,
    soundEnabled,
    activeLiveSession,
    deactivateLiveSession,
  ]);

  // Keyboard shortcuts for smartboard / teacher laptop (1-4 or A-D, Enter/Space next)
  useEffect(() => {
    if (stage !== "playing") return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (!revealed && currentQuestion) {
        const keyMap: Record<string, number> = {
          "1": 0,
          "2": 1,
          "3": 2,
          "4": 3,
          a: 0,
          b: 1,
          c: 2,
          d: 3,
        };
        const idx = keyMap[e.key.toLowerCase()];
        if (idx !== undefined && currentQuestion.options[idx]) {
          e.preventDefault();
          handleSelectOption(currentQuestion.options[idx]);
        }
      } else if (revealed && (e.key === "Enter" || e.key === " ")) {
        e.preventDefault();
        handleNextQuestion();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [stage, revealed, currentQuestion, handleSelectOption, handleNextQuestion]);

  function startCompetition() {
    setSetupError(null);
    const cleanedNames = teamNames.map((t) => t.trim()).filter(Boolean);
    if (cleanedNames.length < 2) {
      setSetupError("En az 2 takım adı girmelisiniz.");
      return;
    }

    const basePool =
      poolForSelectedUnit.length >= 4 ? poolForSelectedUnit : words;
    if (basePool.length < 4) {
      setSetupError("Yarışma başlatmak için en az 4 kelime gerekiyor.");
      return;
    }

    const nextTeams: TeamState[] = cleanedNames.map((name, idx) => ({
      id: `team-${idx}`,
      name,
      color: TEAM_COLORS[idx % TEAM_COLORS.length],
      score: 0,
      correct: 0,
      wrong: 0,
      streak: 0,
      bestStreak: 0,
    }));

    const pickedWords = shuffle(basePool).slice(
      0,
      Math.min(questionCount, basePool.length)
    );

    const distractorSource = words.length >= 4 ? words : basePool;

    const generated: QuestionItem[] = pickedWords.map((word, idx) => {
      const direction: "en_to_tr" | "tr_to_en" =
        directionMode === "mixed"
          ? idx % 2 === 0
            ? "en_to_tr"
            : "tr_to_en"
          : directionMode;

      const prompt = direction === "en_to_tr" ? word.english : word.turkish;
      const correctAnswer =
        direction === "en_to_tr" ? word.turkish : word.english;

      const candidateDistractors = shuffle(
        distractorSource
          .filter((w) => w.id !== word.id)
          .map((w) => (direction === "en_to_tr" ? w.turkish : w.english))
          .filter(
            (val) =>
              val.trim().toLowerCase() !== correctAnswer.trim().toLowerCase()
          )
      );

      const uniqueDistractors: string[] = [];
      for (const item of candidateDistractors) {
        if (
          !uniqueDistractors.some(
            (u) => u.trim().toLowerCase() === item.trim().toLowerCase()
          )
        ) {
          uniqueDistractors.push(item);
        }
        if (uniqueDistractors.length === 3) break;
      }

      const options = shuffle([correctAnswer, ...uniqueDistractors]);
      return {
        word,
        direction,
        prompt,
        correctAnswer,
        options,
        teamIndex: idx % nextTeams.length,
      };
    });

    setTeams(nextTeams);
    setQuestions(generated);
    setQIndex(0);
    setTimeLeft(secondsPerQuestion);
    setIsPaused(false);
    setSelectedOption(null);
    setRevealed(false);
    setLastPointsDelta(null);
    setMissed([]);
    setStage("playing");

    // Broadcast active competition status (is_active = true) to students via Supabase
    setLiveSyncStatus("Öğrencilere canlı bildirim gönderiliyor...");
    fetch("/api/teacher/live/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: `Canlı Sınıf Yarışması (${selectedUnitTitle})`,
        unitTitle: selectedUnitTitle,
        teamNames: cleanedNames,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { session?: typeof activeLiveSession } | null) => {
        if (json?.session) {
          setActiveLiveSession(json.session);
          setLiveSyncStatus("Öğrencilerde canlı bildirim bandı aktif!");
        } else {
          setLiveSyncStatus(null);
        }
      })
      .catch(() => {
        setLiveSyncStatus(null);
      });
  }

  function adjustTeamScore(teamId: string, delta: number) {
    setTeams((prev) =>
      prev.map((team) =>
        team.id === teamId
          ? { ...team, score: Math.max(0, team.score + delta) }
          : team
      )
    );
  }

  function addTeam() {
    if (teamNames.length >= 4) return;
    setTeamNames((prev) => [...prev, `Takım ${prev.length + 1}`]);
  }

  function removeTeam(index: number) {
    if (teamNames.length <= 2) return;
    setTeamNames((prev) => prev.filter((_, i) => i !== index));
  }

  const rankedTeams = useMemo(
    () => [...teams].sort((a, b) => b.score - a.score || b.correct - a.correct),
    [teams]
  );

  // SETUP SCREEN
  if (stage === "setup") {
    return (
      <div ref={rootRef} className="max-w-5xl mx-auto p-4 sm:p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/ogretmen"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7C8] bg-white px-3.5 py-2 text-xs font-extrabold text-[#202020] hover:bg-[#F5F1E8] transition"
            >
              <ArrowLeft className="w-4 h-4" />
              Öğretmen Paneli
            </Link>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-[#202020] inline-flex items-center gap-2">
                <Radio className="w-6 h-6 text-[#F26E35]" />
                Canlı Sınıf Yarışması
              </h1>
              <p className="text-xs sm:text-sm font-semibold text-[#6E6759]">
                Akıllı tahta ve projeksiyon için takım bazlı hızlı kelime yarışması.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7C8] bg-white px-3.5 py-2 text-xs font-extrabold text-[#202020] hover:bg-[#F5F1E8] cursor-pointer"
          >
            {soundEnabled ? (
              <>
                <Volume2 className="w-4 h-4 text-emerald-600" />
                Sesler Açık
              </>
            ) : (
              <>
                <VolumeX className="w-4 h-4 text-slate-400" />
                Sesler Kapalı
              </>
            )}
          </button>
        </div>

        {activeLiveSession && (
          <div className="rounded-2xl bg-[#ECFDF5] border-2 border-[#16A34A] px-5 py-4 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#15803D]">
                <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] animate-pulse" />
                Aktif Canlı Yarışma Yayında · Kod: {activeLiveSession.joinCode}
              </div>
              <p className="text-xs font-semibold text-[#166534]">
                Öğrenci panellerinde &ldquo;Hoca canlı sınıf yarışması başlattı! Hemen Katıl&rdquo; bandı gösteriliyor.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={whatsappAnnouncementUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#1EB958] text-white px-4 py-2 text-xs font-black transition"
              >
                <MessageCircle className="w-4 h-4" />
                WhatsApp&apos;tan Duyur
              </a>
              <button
                type="button"
                onClick={() => void deactivateLiveSession(activeLiveSession.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DC2626] bg-white hover:bg-[#FEF2F2] text-[#B91C1C] px-3.5 py-2 text-xs font-extrabold cursor-pointer"
              >
                Yarışmayı Bitir
              </button>
            </div>
          </div>
        )}

        {usingFallback && (
          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs font-bold text-amber-900">
            Kelime havuzunda henüz yeterli onaylı kelime bulunmadığı için yarışma müfredat kelimeleriyle hazırlandı.
          </div>
        )}

        <div className="grid lg:grid-cols-2 gap-5">
          {/* Teams Setup */}
          <section className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-black text-[#202020] inline-flex items-center gap-2">
                <Users className="w-5 h-5 text-[#F26E35]" />
                Takımlar ({teamNames.length}/4)
              </h2>
              {teamNames.length < 4 && (
                <button
                  type="button"
                  onClick={addTeam}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#F3EEE2] hover:bg-[#E7E0CE] px-3 py-1.5 text-xs font-extrabold text-[#202020] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Takım Ekle
                </button>
              )}
            </div>

            <div className="space-y-3">
              {teamNames.map((name, idx) => (
                <div key={idx} className="flex items-center gap-2.5">
                  <span
                    className="w-4 h-10 rounded-full shrink-0"
                    style={{ backgroundColor: TEAM_COLORS[idx % TEAM_COLORS.length] }}
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={name}
                    maxLength={24}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTeamNames((prev) =>
                        prev.map((item, i) => (i === idx ? val : item))
                      );
                    }}
                    placeholder={`Takım ${idx + 1}`}
                    className="flex-1 rounded-xl border border-[#DDD7C8] bg-[#FFFDF7] px-3.5 py-2.5 text-sm font-extrabold text-[#202020] focus:outline-none focus:border-[#202020]"
                  />
                  {teamNames.length > 2 && (
                    <button
                      type="button"
                      onClick={() => removeTeam(idx)}
                      aria-label="Takımı kaldır"
                      className="p-2.5 rounded-xl border border-[#E5DFD0] text-slate-500 hover:text-rose-600 hover:border-rose-200 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <p className="text-xs font-semibold text-[#6E6759]">
              Sorular sırayla takımlara döner. İstediğiniz zaman öğretmene özel +5 / -5 puan butonlarıyla manuel puan ekleyebilirsiniz.
            </p>
          </section>

          {/* Competition Settings */}
          <section className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm space-y-5">
            <h2 className="font-black text-[#202020]">Yarışma Ayarları</h2>

            <div className="space-y-1.5">
              <label
                htmlFor="live-unit-select"
                className="block text-xs font-extrabold text-[#6E6759]"
              >
                Ünite / Kelime Kaynağı
              </label>
              <select
                id="live-unit-select"
                value={selectedUnitId}
                onChange={(e) => setSelectedUnitId(e.target.value)}
                className="w-full rounded-xl border border-[#DDD7C8] bg-[#FFFDF7] px-3.5 py-2.5 text-sm font-bold text-[#202020]"
              >
                <option value="all">Tüm Kelimeler ({words.length} kelime)</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title} ({u.wordCount} kelime)
                  </option>
                ))}
              </select>
              {selectedUnitId !== "all" && poolForSelectedUnit.length < 4 && (
                <p className="text-[11px] font-bold text-amber-700">
                  Bu ünitede 4’ten az kelime var; başlatılınca tüm havuz kullanılır.
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="block text-xs font-extrabold text-[#6E6759]">
                  Soru Sayısı
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {[5, 10, 15, 20].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => setQuestionCount(cnt)}
                      className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                        questionCount === cnt
                          ? "bg-[#202020] text-[#FFFDF7]"
                          : "bg-[#F3EEE2] text-[#5C564A] hover:bg-[#E7E0CE]"
                      }`}
                    >
                      {cnt}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-extrabold text-[#6E6759]">
                  Süre (Saniye)
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {[10, 15, 20, 30].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setSecondsPerQuestion(sec)}
                      className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                        secondsPerQuestion === sec
                          ? "bg-[#202020] text-[#FFFDF7]"
                          : "bg-[#F3EEE2] text-[#5C564A] hover:bg-[#E7E0CE]"
                      }`}
                    >
                      {sec}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-extrabold text-[#6E6759]">
                Soru Yönü
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: "en_to_tr", label: "EN → TR" },
                    { id: "tr_to_en", label: "TR → EN" },
                    { id: "mixed", label: "Karışık" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDirectionMode(opt.id)}
                    className={`py-2.5 rounded-xl text-xs font-extrabold cursor-pointer transition ${
                      directionMode === opt.id
                        ? "bg-[#F26E35] text-white"
                        : "bg-[#F3EEE2] text-[#5C564A] hover:bg-[#E7E0CE]"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>

        {setupError && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-bold text-rose-700">
            {setupError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 bg-[#202020] text-[#FFFDF7] rounded-3xl p-5 sm:p-6">
          <div>
            <div className="text-sm font-black">Tahtaya yansıtmaya hazır</div>
            <div className="text-xs font-semibold text-white/70">
              Klavye kısayolları: 1-4 veya A-D ile şık seç · Enter / Space ile sonraki soru.
            </div>
          </div>
          <button
            type="button"
            onClick={startCompetition}
            className="inline-flex items-center gap-2 rounded-2xl bg-[#F26E35] hover:bg-[#E05E26] text-white font-black text-base px-7 py-3.5 cursor-pointer transition shadow-lg"
          >
            <Play className="w-5 h-5 fill-current" />
            Yarışmayı Başlat
          </button>
        </div>
      </div>
    );
  }

  // FINISHED / PODIUM SCREEN
  if (stage === "finished") {
    const winner = rankedTeams[0];
    return (
      <div
        ref={rootRef}
        className="min-h-[100dvh] bg-[#14171F] text-white p-4 sm:p-8 flex flex-col justify-between gap-6"
      >
        <div className="max-w-5xl w-full mx-auto space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setStage("setup")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-white/15 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              Ayarlara Dön
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3.5 py-2 text-xs font-extrabold text-white hover:bg-white/15 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
              {isFullscreen ? "Tam Ekrandan Çık" : "Tam Ekran"}
            </button>
          </div>

          <div className="rounded-3xl bg-white/5 border border-white/10 p-6 sm:p-8 text-center space-y-3">
            <div className="w-16 h-16 rounded-2xl mx-auto bg-amber-400/20 border border-amber-300/40 flex items-center justify-center text-amber-300">
              <Trophy className="w-9 h-9" />
            </div>
            <p className="text-xs font-extrabold uppercase tracking-widest text-amber-300">
              Yarışma Tamamlandı
            </p>
            <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
              Kazanan: {winner?.name ?? "—"}
            </h1>
            <p className="text-sm font-semibold text-white/75">
              {winner?.score ?? 0} puan · {winner?.correct ?? 0} doğru cevap · En iyi seri: {winner?.bestStreak ?? 0}
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {rankedTeams.map((team, idx) => (
              <div
                key={team.id}
                className="rounded-2xl p-5 border border-white/15 bg-white/5 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-white/65">
                    {idx + 1}. Sıra
                  </span>
                  {idx === 0 && <Award className="w-5 h-5 text-amber-300" />}
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: team.color }}
                  />
                  <h2 className="font-black text-lg truncate">{team.name}</h2>
                </div>
                <div className="text-3xl font-black text-white">
                  {team.score}
                  <span className="text-xs font-bold text-white/60 ml-1">
                    puan
                  </span>
                </div>
                <div className="text-xs font-semibold text-white/70">
                  {team.correct} doğru · {team.wrong} yanlış · Seri: {team.bestStreak}
                </div>
              </div>
            ))}
          </div>

          {missed.length > 0 && (
            <div className="rounded-3xl bg-white/5 border border-white/10 p-5 sm:p-6 space-y-3">
              <h3 className="font-black text-base text-white">
                Tekrar Edilecek Kelimeler ({missed.length})
              </h3>
              <div className="grid sm:grid-cols-2 gap-2.5">
                {missed.map((m, idx) => (
                  <div
                    key={`${m.word.id}-${idx}`}
                    className="flex items-center justify-between gap-3 rounded-xl bg-white/5 border border-white/10 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="font-extrabold text-sm text-white truncate">
                        {m.word.english} — {m.word.turkish}
                      </div>
                      <div className="text-[11px] font-semibold text-white/60">
                        {m.teamName} · {m.reason === "timeout" ? "Süre doldu" : `Seçilen: ${m.selected}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => playWordPronunciation(m.word.english)}
                      aria-label={`${m.word.english} dinle`}
                      className="p-2 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer shrink-0"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={startCompetition}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#F26E35] hover:bg-[#E05E26] px-6 py-3.5 text-sm font-black text-white cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Aynı Ayarla Tekrar Oyna
            </button>
            <button
              type="button"
              onClick={() => setStage("setup")}
              className="inline-flex items-center gap-2 rounded-2xl bg-white/10 border border-white/20 hover:bg-white/15 px-6 py-3.5 text-sm font-black text-white cursor-pointer"
            >
              Yeni Yarışma Kur
            </button>
          </div>
        </div>
      </div>
    );
  }

  // PLAYING ARENA (Smartboard / Projector Ready)
  const timerPct = Math.max(
    0,
    Math.min(100, Math.round((timeLeft / Math.max(1, secondsPerQuestion)) * 100))
  );
  const timerUrgent = timeLeft <= 5;
  const OPTION_LETTERS = ["A", "B", "C", "D"];

  return (
    <div
      ref={rootRef}
      className="min-h-[100dvh] bg-[#14171F] text-white p-3 sm:p-6 flex flex-col gap-4"
    >
      {/* Top Controls */}
      <div className="max-w-6xl w-full mx-auto flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              stopAllPronunciation();
              if (activeLiveSession?.id) {
                void deactivateLiveSession(activeLiveSession.id);
              }
              setStage("setup");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-xs font-extrabold hover:bg-white/15 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Çık &amp; Bitir
          </button>
          <span className="text-xs sm:text-sm font-extrabold text-white/80">
            Soru {qIndex + 1} / {questions.length}
          </span>
          {activeLiveSession && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-3 py-1 text-[11px] font-black text-emerald-300">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              CANLI · Kod: {activeLiveSession.joinCode}
            </span>
          )}
          {liveSyncStatus && !activeLiveSession && (
            <span className="text-[11px] font-bold text-amber-300">
              {liveSyncStatus}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeLiveSession && (
            <a
              href={whatsappAnnouncementUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] hover:bg-[#1EB958] text-white px-3.5 py-2 text-xs font-black transition shadow-md"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp&apos;tan Duyur
            </a>
          )}
          <button
            type="button"
            onClick={() => setIsPaused((prev) => !prev)}
            disabled={revealed}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 px-3 py-2 text-xs font-extrabold hover:bg-white/15 disabled:opacity-40 cursor-pointer"
          >
            {isPaused ? (
              <>
                <Play className="w-4 h-4" />
                Devam
              </>
            ) : (
              <>
                <Pause className="w-4 h-4" />
                Duraklat
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-label={soundEnabled ? "Sesi kapat" : "Sesi aç"}
            className="p-2 rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-emerald-300" />
            ) : (
              <VolumeX className="w-4 h-4 text-white/60" />
            )}
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label="Tam ekran"
            className="p-2 rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4" />
            ) : (
              <Maximize2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Team Scoreboard */}
      <div className="max-w-6xl w-full mx-auto grid grid-cols-2 md:grid-cols-4 gap-2.5">
        {teams.map((team, idx) => {
          const isTurn = currentQuestion?.teamIndex === idx;
          return (
            <div
              key={team.id}
              className={`rounded-2xl p-3 sm:p-3.5 border transition ${
                isTurn
                  ? "bg-white/12 border-white shadow-lg"
                  : "bg-white/5 border-white/10 opacity-85"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: team.color }}
                  />
                  <span className="font-black text-sm truncate">
                    {team.name}
                  </span>
                </div>
                {isTurn && (
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-300 shrink-0">
                    Sıra
                  </span>
                )}
              </div>

              <div className="mt-1.5 flex items-end justify-between gap-2">
                <div>
                  <span className="text-2xl sm:text-3xl font-black tabular-nums">
                    {team.score}
                  </span>
                  {team.streak >= 2 && (
                    <span className="ml-2 text-[11px] font-extrabold text-amber-300">
                      {team.streak}x seri
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => adjustTeamScore(team.id, -5)}
                    aria-label={`${team.name} -5 puan`}
                    className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-xs font-black flex items-center justify-center cursor-pointer"
                  >
                    -
                  </button>
                  <button
                    type="button"
                    onClick={() => adjustTeamScore(team.id, 5)}
                    aria-label={`${team.name} +5 puan`}
                    className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 text-xs font-black flex items-center justify-center cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Question Stage */}
      {currentQuestion && (
        <div className="max-w-5xl w-full mx-auto flex-1 flex flex-col justify-center gap-4">
          {/* Timer bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="text-white/75">
                {activeTeam ? `${activeTeam.name} cevaplıyor` : ""} ·{" "}
                {currentQuestion.direction === "en_to_tr"
                  ? "Türkçe anlamını bul"
                  : "İngilizcesini bul"}
              </span>
              <span
                className={`text-lg font-black tabular-nums ${
                  timerUrgent && !revealed ? "text-rose-400" : "text-white"
                }`}
              >
                {timeLeft} sn
              </span>
            </div>
            <div className="h-3 rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full transition-all duration-300 rounded-full ${
                  timerUrgent ? "bg-rose-500" : "bg-[#F26E35]"
                }`}
                style={{ width: `${timerPct}%` }}
              />
            </div>
          </div>

          {/* Prompt Card */}
          <div className="rounded-3xl bg-white/5 border border-white/15 px-6 py-8 sm:py-12 text-center space-y-3">
            <div className="text-xs font-bold uppercase tracking-widest text-white/60">
              {currentQuestion.word.unitTitle}
            </div>
            <div className="text-4xl sm:text-6xl font-black tracking-tight text-white break-words">
              {currentQuestion.prompt}
            </div>
            {currentQuestion.direction === "en_to_tr" && (
              <button
                type="button"
                onClick={() => playWordPronunciation(currentQuestion.word.english)}
                className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-white/20 hover:bg-white/20 px-4 py-2 text-xs font-extrabold text-white cursor-pointer"
              >
                <Volume2 className="w-4 h-4" />
                Telaffuzu Dinle
              </button>
            )}
          </div>

          {/* Options Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            {currentQuestion.options.map((opt, idx) => {
              const isCorrectOpt = opt === currentQuestion.correctAnswer;
              const isPicked = selectedOption === opt;

              let optClass =
                "bg-white/8 hover:bg-white/15 border-white/15 text-white";
              if (revealed) {
                if (isCorrectOpt) {
                  optClass =
                    "bg-emerald-600 border-emerald-400 text-white shadow-lg";
                } else if (isPicked && !isCorrectOpt) {
                  optClass = "bg-rose-600/90 border-rose-400 text-white";
                } else {
                  optClass = "bg-white/5 border-white/10 text-white/45";
                }
              }

              return (
                <button
                  key={`${opt}-${idx}`}
                  type="button"
                  disabled={revealed}
                  onClick={() => handleSelectOption(opt)}
                  className={`min-h-[78px] sm:min-h-[92px] rounded-2xl border-2 px-5 py-4 flex items-center gap-4 text-left transition cursor-pointer touch-manipulation disabled:cursor-default ${optClass}`}
                >
                  <span className="w-10 h-10 rounded-xl bg-black/25 flex items-center justify-center font-black text-base shrink-0">
                    {OPTION_LETTERS[idx]}
                  </span>
                  <span className="font-black text-lg sm:text-2xl flex-1 leading-tight">
                    {opt}
                  </span>
                  {revealed && isCorrectOpt && (
                    <CheckCircle2 className="w-7 h-7 shrink-0" />
                  )}
                  {revealed && isPicked && !isCorrectOpt && (
                    <XCircle className="w-7 h-7 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Reveal Feedback & Next */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="text-sm font-extrabold">
              {revealed ? (
                lastPointsDelta && lastPointsDelta > 0 ? (
                  <span className="text-emerald-300">
                    Harika! {activeTeam?.name} +{lastPointsDelta} puan kazandı.
                  </span>
                ) : selectedOption === null ? (
                  <span className="text-amber-300">
                    Süre doldu! Doğru cevap: {currentQuestion.correctAnswer}
                  </span>
                ) : (
                  <span className="text-rose-300">
                    Yanlış cevap. Doğrusu: {currentQuestion.correctAnswer}
                  </span>
                )
              ) : (
                <span className="text-white/55 text-xs">
                  {isPaused ? "Oyun duraklatıldı." : "Doğru seçeneğe dokunun (1-4)."}
                </span>
              )}
            </div>

            {revealed ? (
              <button
                type="button"
                onClick={handleNextQuestion}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#F26E35] hover:bg-[#E05E26] px-6 py-3 text-sm font-black text-white cursor-pointer"
              >
                {qIndex + 1 >= questions.length
                  ? "Sonuçları Gör"
                  : "Sonraki Soru"}
                <SkipForward className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={handleRevealTimeout}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 border border-white/15 hover:bg-white/15 px-4 py-2.5 text-xs font-extrabold text-white/85 cursor-pointer"
              >
                <SkipForward className="w-3.5 h-3.5" />
                Cevabı Göster
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
