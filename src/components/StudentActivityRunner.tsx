"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Volume2,
  CheckCircle2,
  Trophy,
  ArrowLeft,
  RotateCcw,
} from "lucide-react";
import AddToNotebookButton from "@/components/AddToNotebookButton";
import { playFinishSfx, playTapSfx } from "@/games/audio";

export interface ActivityQuestionItem {
  id: string;
  question_type: string;
  prompt: string;
  options_json: string[] | null;
}

function speak(text: string) {
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "en-US";
    window.speechSynthesis.speak(u);
  }
}

export default function StudentActivityRunner({
  activityId,
  title,
  questions,
}: {
  activityId: string;
  title: string;
  questions: ActivityQuestionItem[];
}) {
  const router = useRouter();
  const [level, setLevel] = useState(1);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [poppedKey, setPoppedKey] = useState<{ id: string; tick: number } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    score: number;
    correctCount: number;
    wrongCount: number;
    pointsEarned: number;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/student/activities/${activityId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers }),
      });
      if (res.ok) {
        const data = await res.json();
        playFinishSfx();
        setResult(data);
        router.refresh();
      }
    } finally {
      setSubmitting(false);
    }
  }

  function handleRetry(nextLevel?: number) {
    playTapSfx();
    if (typeof nextLevel === "number") setLevel(nextLevel);
    setAnswers({});
    setResult(null);
  }

  if (result) {
    return (
      <div className="game-stage-viewport items-center justify-center p-3 bg-gradient-to-b from-[#FFFDF7] via-[#F7F1E3] to-[#EAF1DF]">
        <div className="game-result-modal mx-auto">
          <div className="game-result-header">
            <div className="w-16 h-16 rounded-2xl bg-[#FFE9A6] border-2 border-[#D99E28] text-[#7A4D00] flex items-center justify-center mx-auto shadow-[0_4px_0_rgba(180,126,20,0.2)]">
              <Trophy className="w-9 h-9" />
            </div>
            <h2 className="text-2xl font-extrabold text-[#342213] mt-2">
              Harika İş! Test Tamamlandı
            </h2>
            <p className="text-xs font-bold text-[#7A5D3B] mt-0.5">
              Seviye {level} · {title}
            </p>
          </div>

          <div className="game-result-body">
            <div className="text-4xl font-black text-[#342213]">
              {result.score} / 100
            </div>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-2xl bg-[#EEF8D6] border-2 border-[#A6CA5B] p-2.5">
                <div className="text-lg font-extrabold text-[#2F520E]">
                  {result.correctCount}
                </div>
                <div className="text-[11px] font-bold text-[#496A16]">Doğru</div>
              </div>
              <div className="rounded-2xl bg-[#FFEAE0] border-2 border-[#EB9A76] p-2.5">
                <div className="text-lg font-extrabold text-[#C2410C]">
                  {result.wrongCount}
                </div>
                <div className="text-[11px] font-bold text-[#943B16]">Yanlış</div>
              </div>
              <div className="rounded-2xl bg-[#FFF6DC] border-2 border-[#E5C163] p-2.5">
                <div className="text-lg font-extrabold text-[#613F00]">
                  +{result.pointsEarned}
                </div>
                <div className="text-[11px] font-bold text-[#7A5400]">Puan</div>
              </div>
            </div>
          </div>

          <div className="game-result-actions">
            <button
              type="button"
              onPointerDown={() => handleRetry(level + 1)}
              className="game-btn-3d w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-2xl bg-[#76AC36] border-2 border-[#4B751B] text-white font-extrabold text-sm cursor-pointer shadow-[0_4px_0_#3F6415]"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              Sonraki Seviye / Yeni Tur
            </button>
            {result.wrongCount > 0 && (
              <button
                type="button"
                onPointerDown={() => handleRetry()}
                className="game-btn-3d w-full px-5 py-2.5 rounded-2xl bg-[#FF823F] border-2 border-[#C85316] text-white font-extrabold text-sm cursor-pointer shadow-[0_4px_0_#A9420E]"
              >
                Yanlışlarımla Tekrar Oyna
              </button>
            )}
            <Link
              href="/oyunlar"
              className="game-btn-3d w-full inline-flex items-center justify-center px-5 py-2.5 rounded-2xl bg-[#FFFDF7] border-2 border-[#CBB189] text-[#47301C] font-bold text-sm shadow-[0_3px_0_#B89C70]"
            >
              Farklı Oyun Seç
            </Link>
          </div>
        </div>
<<<<<<< HEAD
        <h2 className="text-2xl font-black text-slate-900">
          Etkinlik Tamamlandı!
        </h2>
        <div className="text-4xl font-black text-[#202020]">
          {result.score} / 100
        </div>
        <p className="text-sm font-bold text-slate-600">
          {result.correctCount} doğru · {result.wrongCount} yanlış · +
          {result.pointsEarned} Puan
        </p>
        <Link
          href="/etkinlikler"
          className="inline-flex min-h-[48px] items-center gap-2 px-6 py-3 rounded-2xl bg-[#202020] hover:bg-[#333333] text-[#F6F3EA] font-extrabold text-sm transition touch-manipulation"
        >
          <ArrowLeft className="w-4 h-4" />
          Etkinliklere Dön
        </Link>
=======
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e
      </div>
    );
  }

  const answeredCount = questions.filter((q) => Boolean(answers[q.id]?.trim())).length;
  const progressPct =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  return (
<<<<<<< HEAD
    <form onSubmit={handleSubmit} className="game-touch-stage game-stage-viewport max-w-2xl mx-auto space-y-4 sm:space-y-5">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-black text-slate-900">{title}</h1>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-extrabold text-slate-600">
              {answeredCount} / {questions.length}
            </span>
=======
    <form
      onSubmit={handleSubmit}
      className="game-stage-viewport game-touch-stage max-w-2xl mx-auto p-2.5 sm:p-5 gap-3 bg-gradient-to-b from-[#FFFDF7] via-[#F7F1E3] to-[#EAF1DF] sm:rounded-3xl sm:border-2 sm:border-[#DDCEB2]"
    >
      <div className="shrink-0 space-y-2 rounded-2xl bg-[#FFF9ED] border-2 border-[#DAC49D] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e
            <Link
              href="/etkinlikler"
              className="game-touch-target inline-flex items-center justify-center rounded-xl bg-white border-2 border-[#D4B88C] px-2.5 text-[#47301C]"
              aria-label="Etkinliklere dön"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <h1 className="game-text-safe font-extrabold text-[#342213]">
              {title}
            </h1>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="rounded-lg bg-[#FFE7B0] border border-[#D4982F] px-2 py-0.5 text-[10px] font-extrabold text-[#633D00]">
              Seviye {level}
            </span>
            <span className="text-xs font-extrabold text-[#5E4224]">
              {answeredCount} / {questions.length}
            </span>
          </div>
        </div>
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-[#E3D5BC]"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#FF823F] via-[#F4B942] to-[#74B43A] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

<<<<<<< HEAD
      {questions.map((q, idx) => (
        <div
          key={q.id}
          className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#202020] uppercase">
              Soru {idx + 1} / {questions.length}
            </span>
            {q.question_type === "listening" && (
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  speak(q.prompt);
                }}
                className="inline-flex min-h-[48px] items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FFFDF7] border border-[#DDD7C8] text-[#202020] text-xs font-extrabold cursor-pointer touch-manipulation"
              >
                <Volume2 className="w-4 h-4" />
                Dinle
              </button>
            )}
          </div>

          <div className="font-black text-lg text-slate-900">
            {q.question_type === "listening"
              ? "Sesli kelimeyi dinleyip doğru anlamı seçin:"
              : q.prompt}
          </div>

          {q.options_json && Array.isArray(q.options_json) ? (
            <div className="grid sm:grid-cols-2 gap-2.5">
              {q.options_json.map((opt) => {
                const selected = answers[q.id] === opt;
                const isJustPopped = poppedKey?.id === `${q.id}:${opt}`;
                const popClass = isJustPopped
                  ? poppedKey.tick % 2 === 0
                    ? "game-pop-glow-a"
                    : "game-pop-glow-b"
                  : "";
                return (
                  <button
                    key={opt}
                    type="button"
                    onPointerDown={(e) => {
                      e.preventDefault();
                      playTapSfx();
                      setAnswers((prev) => ({ ...prev, [q.id]: opt }));
                      setPoppedKey((prev) => ({
                        id: `${q.id}:${opt}`,
                        tick: (prev?.tick ?? 0) + 1,
                      }));
                    }}
                    className={`min-h-[48px] p-3.5 rounded-2xl border-2 text-left font-bold text-sm transition cursor-pointer touch-manipulation select-none active:scale-[0.98] ${popClass} ${
                      selected
                        ? "border-[#202020] bg-[#FFFDF7] text-[#202020]"
                        : "border-slate-200 hover:border-[#DDD7C8] text-slate-700"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          ) : (
            <input
              type="text"
              placeholder="Cevabını yaz..."
              value={answers[q.id] ?? ""}
              onChange={(e) =>
                setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
              }
              className="min-h-[48px] w-full px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-[#DDD7C8] focus:outline-none font-bold text-sm"
            />
          )}
=======
      <div className="flex-1 min-h-0 overflow-y-auto space-y-3 pb-2">
        {questions.map((q, idx) => (
          <div
            key={q.id}
            className="bg-[#FFFDF8] rounded-3xl p-4 sm:p-5 border-2 border-[#DDCEB2] shadow-[0_5px_0_rgba(164,134,88,0.12)] space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-xl bg-[#E9F4D4] border border-[#9DC065] px-2.5 py-1 text-[11px] font-extrabold text-[#2F5511]">
                Soru {idx + 1} / {questions.length}
              </span>
              {q.question_type === "listening" && (
                <button
                  type="button"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    speak(q.prompt);
                  }}
                  className="game-btn-3d inline-flex min-h-[42px] items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FF823F] border-2 border-[#C85316] text-white text-xs font-extrabold cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  Dinle
                </button>
              )}
            </div>
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e

            <div className="game-prompt-safe font-extrabold text-[#322214]">
              {q.question_type === "listening"
                ? "Sesli kelimeyi dinleyip doğru anlamı seçin:"
                : q.prompt}
            </div>

            {q.options_json && Array.isArray(q.options_json) ? (
              <div className="grid sm:grid-cols-2 gap-2.5">
                {q.options_json.map((opt) => {
                  const selected = answers[q.id] === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        playTapSfx();
                        setAnswers((prev) => ({ ...prev, [q.id]: opt }));
                      }}
                      className={`game-btn-3d game-text-safe p-3 rounded-2xl border-2 text-left font-extrabold text-sm cursor-pointer ${
                        selected
                          ? "border-[#4B751B] bg-[#EAF6D2] text-[#284D11] shadow-[0_3px_0_#588524]"
                          : "border-[#D6C19B] bg-white text-[#352414] shadow-[0_3px_0_#C4AC82] hover:border-[#D97A3A]"
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>
            ) : (
              <input
                type="text"
                placeholder="Cevabını yaz..."
                value={answers[q.id] ?? ""}
                onChange={(e) =>
                  setAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                }
                className="w-full min-h-[48px] px-4 py-3 rounded-2xl bg-white border-2 border-[#D4BF99] focus:border-[#76AC36] focus:outline-none font-bold text-sm text-[#342213]"
              />
            )}

            <div>
              <AddToNotebookButton word={q.prompt} unit={title} compact />
            </div>
          </div>
        ))}
      </div>

<<<<<<< HEAD
      <button
        type="submit"
        disabled={submitting}
        className="min-h-[56px] w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black text-base shadow-md inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation active:scale-[0.99] transition"
      >
        <CheckCircle2 className="w-5 h-5" />
        {submitting ? "Gönderiliyor..." : "Sınavı Bitir ve Gönder"}
      </button>
=======
      <div className="shrink-0 pt-1">
        <button
          type="submit"
          disabled={submitting}
          className="game-btn-3d w-full py-3.5 rounded-2xl bg-[#76AC36] border-2 border-[#4B751B] text-white font-extrabold text-base shadow-[0_4px_0_#3F6415] inline-flex items-center justify-center gap-2 cursor-pointer"
        >
          <CheckCircle2 className="w-5 h-5" />
          {submitting ? "Gönderiliyor..." : "Testi Bitir ve Gönder"}
        </button>
      </div>
>>>>>>> e17ad3f289b75e1b1468e9fca1e56db95f8d441e
    </form>
  );
}
