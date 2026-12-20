import Link from "next/link";
import { ClipboardCheck, CheckCircle2, Clock, ArrowRight } from "lucide-react";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

const TYPE_LABEL: Record<string, string> = {
  study: "Kelime Çalışması",
  game: "Oyun Etkinliği",
  homework: "Ev Ödevi",
  exam: "Sınav",
};

export default async function StudentActivitiesPage() {
  const session = await getStudentSession();
  if (!session) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-black text-slate-900">Etkinlikler &amp; Ödevler</h1>
          <p className="text-sm text-slate-500 font-semibold">
            Öğretmeninin atadığı kelime çalışmaları, ödevler ve sınavlar burada görünür.
          </p>
        </div>
        <div className="bg-[#FFFDF7] rounded-[14px] border border-[#202020] p-10 text-center space-y-3">
          <ClipboardCheck className="w-10 h-10 text-[#202020] mx-auto" />
          <p className="font-bold text-slate-700">
            Şu anda misafir modundasın. Kendi oyunlarını ve sözlüğünü hemen kullanabilirsin!
          </p>
          <Link
            href="/oyunlar"
            className="inline-flex items-center gap-2 rounded-2xl bg-[#FFFDF7] px-5 py-2.5 text-sm font-extrabold text-white hover:bg-[#FFFDF7]"
          >
            Oyunlara Geç
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const admin = createSupabaseAdminClient();
  const [{ data: activities }, { data: submissions }] = await Promise.all([
    admin
      .from("activities")
      .select("id, title, description, type, target_class_ids, question_count")
      .eq("school_id", session.schoolId)
      .eq("is_published", true)
      .order("created_at", { ascending: false }),
    admin
      .from("activity_submissions")
      .select("activity_id, score")
      .eq("student_id", session.studentId),
  ]);

  const subMap = new Map(
    (submissions ?? []).map((s) => [s.activity_id, s.score])
  );

  const visible = (activities ?? []).filter(
    (a) =>
      a.target_class_ids.length === 0 ||
      a.target_class_ids.includes(session.classId)
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-black text-slate-900">
          Etkinliklerim &amp; Sınavlar
        </h1>
        <p className="text-sm text-slate-500 font-semibold">
          Öğretmeninin senin için hazırladığı ödev ve kelime sınavları.
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="bg-white rounded-3xl p-10 text-center border border-[#DDD7C8] text-slate-400 font-bold">
          Şu an atanmış bir etkinlik veya sınav bulunmuyor.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {visible.map((act) => {
            const score = subMap.get(act.id);
            const done = score !== undefined;
            return (
              <div
                key={act.id}
                className="bg-white rounded-3xl p-6 border border-[#DDD7C8] shadow-sm flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="px-3 py-1 rounded-xl bg-[#FFFDF7] text-[#202020] text-xs font-extrabold">
                      {TYPE_LABEL[act.type] ?? act.type}
                    </span>
                    <span className="text-xs font-bold text-slate-400 inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {act.question_count} Soru
                    </span>
                  </div>
                  <h2 className="font-black text-lg text-slate-900">
                    {act.title}
                  </h2>
                  {act.description && (
                    <p className="text-xs text-slate-500 font-medium">
                      {act.description}
                    </p>
                  )}
                </div>

                {done ? (
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <span className="inline-flex items-center gap-1.5 text-sm font-extrabold text-emerald-600">
                      <CheckCircle2 className="w-4 h-4" />
                      Tamamlandı · Puan: {score}/100
                    </span>
                  </div>
                ) : (
                  <Link
                    href={`/etkinlikler/${act.id}`}
                    className="inline-flex items-center justify-center gap-2 w-full py-3 rounded-2xl bg-gradient-to-r from-[#202020] to-[#202020] text-white font-extrabold text-sm shadow-sm hover:opacity-95 transition"
                  >
                    <ClipboardCheck className="w-4 h-4" />
                    Başla
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
