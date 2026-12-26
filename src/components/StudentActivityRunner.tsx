"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Volume2, CheckCircle2, Trophy, ArrowLeft } from "lucide-react";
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

  if (result) {
    return (
      <div className="max-w-lg mx-auto bg-white rounded-3xl p-8 text-center border border-[#DDD7C8] shadow-lg space-y-5">
        <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
          <Trophy className="w-9 h-9" />
        </div>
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
      </div>
    );
  }

  const answeredCount = questions.filter((q) => Boolean(answers[q.id]?.trim())).length;
  const progressPct =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;

  return (
    <form onSubmit={handleSubmit} className="game-touch-stage game-stage-viewport max-w-2xl mx-auto space-y-4 sm:space-y-5">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-xl font-black text-slate-900">{title}</h1>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-extrabold text-slate-600">
              {answeredCount} / {questions.length}
            </span>
            <Link
              href="/etkinlikler"
              className="inline-flex min-h-[48px] items-center px-2 text-sm font-extrabold text-slate-500 hover:text-[#202020] touch-manipulation"
            >
              Vazgeç
            </Link>
          </div>
        </div>
        <div
          className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5DFD0]"
          role="progressbar"
          aria-valuenow={progressPct}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#FF7139] to-[#C5EF54] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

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

          <div className="pt-1">
            <AddToNotebookButton
              word={q.prompt}
              unit={title}
              compact
            />
          </div>
        </div>
      ))}

      <button
        type="submit"
        disabled={submitting}
        className="min-h-[56px] w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black text-base shadow-md inline-flex items-center justify-center gap-2 cursor-pointer touch-manipulation active:scale-[0.99] transition"
      >
        <CheckCircle2 className="w-5 h-5" />
        {submitting ? "Gönderiliyor..." : "Sınavı Bitir ve Gönder"}
      </button>
    </form>
  );
}
