import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { deriveClassInfo } from "@/lib/auth/student-credentials";

export default async function TeacherReportsPage() {
  const teacher = await getTeacherSession();
  if (!teacher) redirect("/ogretmen/giris");

  const supabase = await createSupabaseServerClient();
  const [{ data: classes }, { data: students }] = await Promise.all([
    supabase
      .from("classes")
      .select("id, name, label")
      .eq("school_id", teacher.school_id)
      .order("name", { ascending: true }),
    supabase
      .from("students")
      .select(
        "id, class_id, class_name, gender, school_number, first_name, last_name, total_points, stars, mascot_level"
      )
      .eq("school_id", teacher.school_id)
      .order("total_points", { ascending: false }),
  ]);

  const classMap = new Map(
    (classes ?? []).map((c) => [c.id, deriveClassInfo(c.name)])
  );

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <Link
            href="/ogretmen"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-[#202020]"
          >
            <ArrowLeft className="w-4 h-4" />
            Panele Dön
          </Link>
          <h1 className="text-xl font-extrabold text-slate-900">
            Sınıf &amp; Öğrenci Başarı Raporları
          </h1>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-100 font-extrabold text-slate-900">
            Öğrenci Performans Sıralaması ({(students ?? []).length} Öğrenci)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-slate-50 text-slate-600 font-bold text-xs uppercase">
                <tr>
                  <th className="px-6 py-3">Sınıf</th>
                  <th className="px-6 py-3">Cinsiyet</th>
                  <th className="px-6 py-3">Okul No</th>
                  <th className="px-6 py-3">Ad Soyad</th>
                  <th className="px-6 py-3">Puan</th>
                  <th className="px-6 py-3">Yıldız</th>
                  <th className="px-6 py-3">Maskot</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(students ?? []).map((s) => {
                  const fallback = classMap.get(s.class_id);
                  const info = deriveClassInfo(
                    s.class_name ?? fallback?.className,
                    s.gender ?? fallback?.gender
                  );
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3 font-extrabold text-[#202020]">
                        {info.className}
                      </td>
                      <td className="px-6 py-3 font-bold text-slate-700">
                        {info.gender}
                      </td>
                      <td className="px-6 py-3 font-bold text-slate-600">
                        {s.school_number}
                      </td>
                      <td className="px-6 py-3 font-bold text-slate-900">
                        {s.first_name} {s.last_name}
                      </td>
                      <td className="px-6 py-3 font-extrabold text-[#202020]">
                        {s.total_points}
                      </td>
                      <td className="px-6 py-3 font-bold text-amber-600">
                        {s.stars}
                      </td>
                      <td className="px-6 py-3 font-semibold text-slate-600">
                        Seviye {s.mascot_level}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </main>
  );
}
