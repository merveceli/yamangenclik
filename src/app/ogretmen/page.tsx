import Link from "next/link";
import { redirect } from "next/navigation";
import { Users, BookText, Radio, ClipboardCheck, ArrowRight } from "lucide-react";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import TeacherLogoutButton from "@/components/TeacherLogoutButton";

export const dynamic = "force-dynamic";

export default async function TeacherDashboardPage() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    redirect("/ogretmen/giris");
  }

  const supabase = await createSupabaseServerClient();
  const { data: classes } = await supabase
    .from("classes")
    .select("id, name, label")
    .eq("school_id", teacher.school_id)
    .order("name", { ascending: true });

  const { data: students } = await supabase
    .from("students")
    .select("id, class_id, total_points")
    .eq("school_id", teacher.school_id);

  const classStats = (classes ?? []).map((cls) => {
    const clsStudents = (students ?? []).filter((s) => s.class_id === cls.id);
    const totalPoints = clsStudents.reduce((sum, s) => sum + s.total_points, 0);
    return {
      ...cls,
      studentCount: clsStudents.length,
      totalPoints,
    };
  });

  return (
    <main className="min-h-screen bg-[#F6F3EA]">
      <header className="bg-[#202020] text-[#F6F3EA] border-b border-[#202020] px-6 py-5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">
              Öğretmen Yönetim Paneli
            </h1>
            <p className="text-sm text-slate-500 font-medium">
              Hoş geldiniz, <strong>{teacher.full_name}</strong>
            </p>
          </div>
          <TeacherLogoutButton />
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Class Summary */}
        <section className="grid sm:grid-cols-2 gap-5">
          {classStats.map((cls) => (
            <div
              key={cls.id}
              className="bg-white rounded-[18px] p-6 border border-[#DDE2D6] shadow-[var(--shadow-card)] flex items-center justify-between"
            >
              <div>
                <span className="inline-block px-3 py-1 rounded-xl bg-[#FFFDF7] text-[#202020] font-extrabold text-sm mb-2">
                  {cls.name} {cls.label ? `· ${cls.label}` : ""}
                </span>
                <div className="text-2xl font-black text-slate-900">
                  {cls.studentCount} Öğrenci
                </div>
                <div className="text-sm text-slate-500 font-semibold mt-1">
                  Toplam Sınıf Puanı: {cls.totalPoints}
                </div>
              </div>
              <Link
                href={`/ogretmen/siniflar?classId=${cls.id}`}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#FFFDF7] hover:bg-[#FFFDF7] text-white text-sm font-bold transition"
              >
                Yönet
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ))}
        </section>

        {/* Modules Navigation */}
        <section className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link
            href="/ogretmen/siniflar"
            className="bg-white rounded-[18px] p-6 border border-[#C9D0F0] hover:border-[#7B61FF] shadow-[var(--shadow-card)] transition group"
          >
            <Users className="w-8 h-8 text-[#202020] mb-3" />
            <h2 className="font-extrabold text-slate-900 group-hover:text-[#202020]">
              Sınıf &amp; Öğrenci Yönetimi
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Excel/CSV ile toplu öğrenci yükle, 5-A ve 5-B listelerini düzenle.
            </p>
          </Link>

          <Link
            href="/ogretmen/kelimeler"
            className="bg-white rounded-[18px] p-6 border border-[#D8D1F3] hover:border-[#7B61FF] shadow-[var(--shadow-card)] transition group"
          >
            <BookText className="w-8 h-8 text-[#202020] mb-3" />
            <h2 className="font-extrabold text-slate-900 group-hover:text-[#202020]">
              Ortak Kelime Havuzu &amp; AI
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Toplu kelime girişi, Gemini AI anlam/fonetik üretimi ve onay kuyruğu.
            </p>
          </Link>

          <Link
            href="/ogretmen/etkinlikler"
            className="bg-white rounded-[18px] p-6 border border-[#C9DFD5] hover:border-[#177A53] shadow-[var(--shadow-card)] transition group"
          >
            <ClipboardCheck className="w-8 h-8 text-emerald-600 mb-3" />
            <h2 className="font-extrabold text-slate-900 group-hover:text-emerald-700">
              Etkinlikler &amp; Sınavlar
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Ödev, kelime testi, sınav oluşturma ve otomatik değerlendirme.
            </p>
          </Link>

          <div className="bg-white/70 rounded-[18px] p-6 border border-[#DDE2D6] opacity-75">
            <Radio className="w-8 h-8 text-rose-500 mb-3" />
            <h2 className="font-extrabold text-slate-900">
              Canlı Sınıf Yarışması
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Faz 6&apos;da eklenecek: Katılım kodu ile gerçek zamanlı quiz.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
