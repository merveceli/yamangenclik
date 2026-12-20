"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PlusCircle, CheckCircle2, AlertCircle, Users } from "lucide-react";

interface ClassItem {
  id: string;
  name: string;
}

interface UnitItem {
  id: string;
  title: string;
}

interface ActivityItem {
  id: string;
  title: string;
  type: string;
  question_count: number;
  created_at: string;
  activity_submissions: Array<{ id: string; score: number }>;
}

export default function TeacherActivitiesManager({
  classes,
  units,
  initialActivities,
}: {
  classes: ClassItem[];
  units: UnitItem[];
  initialActivities: ActivityItem[];
}) {
  const router = useRouter();
  const [activities, setActivities] =
    useState<ActivityItem[]>(initialActivities);
  const [title, setTitle] = useState("");
  const [type, setType] = useState<"exam" | "homework" | "study" | "game">(
    "exam"
  );
  const [questionType, setQuestionType] = useState<
    "mcq" | "listening" | "fill_blank"
  >("mcq");
  const [unitId, setUnitId] = useState("");
  const [questionCount, setQuestionCount] = useState(10);
  const [targetClassIds, setTargetClassIds] = useState<string[]>(
    classes.map((c) => c.id)
  );
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "ok" | "err"; text: string } | null>(
    null
  );

  function toggleClass(id: string) {
    setTargetClassIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/teacher/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          type,
          questionType,
          unitId: unitId || null,
          questionCount,
          targetClassIds,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg({ type: "err", text: data.error ?? "Oluşturulamadı." });
        return;
      }
      setTitle("");
      setMsg({
        type: "ok",
        text: "Etkinlik/Sınav oluşturuldu ve öğrencilere yayınlandı!",
      });
      const listRes = await fetch("/api/teacher/activities");
      if (listRes.ok) {
        const listData = await listRes.json();
        setActivities(listData.activities ?? []);
      }
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {msg && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-bold flex items-center gap-2 ${
            msg.type === "ok"
              ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
              : "bg-rose-50 border border-rose-200 text-rose-800"
          }`}
        >
          {msg.type === "ok" ? (
            <CheckCircle2 className="w-5 h-5" />
          ) : (
            <AlertCircle className="w-5 h-5" />
          )}
          {msg.text}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4"
      >
        <div className="flex items-center gap-2 font-extrabold text-slate-900">
          <PlusCircle className="w-5 h-5 text-[#202020]" />
          Yeni Ödev / Sınav Oluştur
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            placeholder="Başlık (Örn: Unit 1 Kelime Sınavı)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold"
          />

          <select
            value={type}
            onChange={(e) =>
              setType(e.target.value as "exam" | "homework" | "study" | "game")
            }
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
          >
            <option value="exam">Sınav / Değerlendirme</option>
            <option value="homework">Ev Ödevi</option>
            <option value="study">Kelime Çalışması</option>
          </select>

          <select
            value={questionType}
            onChange={(e) =>
              setQuestionType(
                e.target.value as "mcq" | "listening" | "fill_blank"
              )
            }
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
          >
            <option value="mcq">Çoktan Seçmeli</option>
            <option value="listening">Dinleme Sorusu</option>
            <option value="fill_blank">Boşluk Doldurma</option>
          </select>

          <select
            value={unitId}
            onChange={(e) => setUnitId(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
          >
            <option value="">Tüm Üniteler</option>
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.title}
              </option>
            ))}
          </select>

          <input
            type="number"
            min={3}
            max={30}
            value={questionCount}
            onChange={(e) => setQuestionCount(Number(e.target.value))}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-bold"
            placeholder="Soru Sayısı"
          />

          <div className="sm:col-span-2 flex items-center gap-3">
            <span className="text-xs font-bold text-slate-500">Sınıflar:</span>
            {classes.map((c) => (
              <label
                key={c.id}
                className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-700 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={targetClassIds.includes(c.id)}
                  onChange={() => toggleClass(c.id)}
                />
                {c.name}
              </label>
            ))}
          </div>
        </div>

        <button
          type="submit"
          disabled={busy}
          className="px-6 py-3 rounded-2xl bg-[#FFFDF7] hover:bg-[#FFFDF7] disabled:opacity-50 text-white font-extrabold text-sm cursor-pointer"
        >
          {busy ? "Oluşturuluyor..." : "Oluştur ve Yayınla"}
        </button>
      </form>

      {/* Activities List */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 font-extrabold text-slate-900">
          Yayınlanan Etkinlikler &amp; Sınavlar ({activities.length})
        </div>
        <div className="divide-y divide-slate-100">
          {activities.length === 0 ? (
            <div className="px-6 py-8 text-center text-slate-400 font-medium text-sm">
              Henüz etkinlik oluşturulmadı.
            </div>
          ) : (
            activities.map((a) => {
              const subs = a.activity_submissions ?? [];
              const avg =
                subs.length > 0
                  ? Math.round(
                      subs.reduce((s, x) => s + x.score, 0) / subs.length
                    )
                  : 0;
              return (
                <div
                  key={a.id}
                  className="px-6 py-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <div className="font-extrabold text-slate-900">
                      {a.title}
                    </div>
                    <div className="text-xs text-slate-500 font-semibold">
                      {a.question_count} Soru · Tür: {a.type}
                    </div>
                  </div>
                  <div className="flex items-center gap-4 text-xs font-extrabold">
                    <span className="inline-flex items-center gap-1 text-[#202020] bg-[#FFFDF7] px-3 py-1.5 rounded-xl">
                      <Users className="w-3.5 h-3.5" />
                      {subs.length} Katılım
                    </span>
                    {subs.length > 0 && (
                      <span className="text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl">
                        Ortalama: {avg}/100
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
