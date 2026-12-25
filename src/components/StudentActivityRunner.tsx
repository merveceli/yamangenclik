"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Volume2, CheckCircle2, Trophy, ArrowLeft } from "lucide-react";
import AddToNotebookButton from "@/components/AddToNotebookButton";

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
          className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#202020] hover:bg-[#333333] text-[#F6F3EA] font-extrabold text-sm transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Etkinliklere Dön
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black text-slate-900">{title}</h1>
        <Link
          href="/etkinlikler"
          className="text-sm font-extrabold text-slate-500 hover:text-[#202020]"
        >
          Vazgeç
        </Link>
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
                onClick={() => speak(q.prompt)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FFFDF7] text-[#202020] text-xs font-extrabold cursor-pointer"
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
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, [q.id]: opt }))
                    }
                    className={`p-3.5 rounded-2xl border-2 text-left font-bold text-sm transition cursor-pointer ${
                      selected
                        ? "border-[#DDD7C8] bg-[#FFFDF7] text-[#202020]"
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
              className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 focus:border-[#DDD7C8] focus:outline-none font-bold text-sm"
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
        className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-500 to-teal-600 text-white font-black text-base shadow-md inline-flex items-center justify-center gap-2 cursor-pointer"
      >
        <CheckCircle2 className="w-5 h-5" />
        {submitting ? "Gönderiliyor..." : "Sınavı Bitir ve Gönder"}
      </button>
    </form>
  );
}
