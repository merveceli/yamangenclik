import Link from "next/link";
import { redirect } from "next/navigation";
import { Users, BookText, Radio, ClipboardCheck, ArrowRight, Layers, Sparkles, Camera, Gamepad2, BarChart3, Mic } from "lucide-react";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseAdminClient, createSupabaseServerClient } from "@/lib/supabase/server";
import { deriveClassInfo } from "@/lib/auth/student-credentials";
import TeacherLogoutButton from "@/components/TeacherLogoutButton";
import TeacherSessionsPanel, {
  type StudentSessionRecord,
} from "@/components/TeacherSessionsPanel";
import TeacherTributeNote from "@/components/TeacherTributeNote";
import PWAInstallButton from "@/components/PWAInstallButton";

export const dynamic = "force-dynamic";

export default async function TeacherDashboardPage() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    redirect("/ogretmen/giris");
  }

  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  const [
    { data: classes },
    { data: students },
    { data: sessionRows, error: sessionsError },
  ] = await Promise.all([
    supabase
      .from("classes")
      .select("id, name, label")
      .eq("school_id", teacher.school_id)
      .order("name", { ascending: true }),
    supabase
      .from("students")
      .select("id, class_id, class_name, gender, total_points")
      .eq("school_id", teacher.school_id),
    // Haftanın 7 gününü (Pazartesi–Pazar, Cumartesi ve Pazar dahil) kapsayan sorgu
    admin
      .from("student_sessions")
      .select(
        "id, school_id, student_id, student_no, full_name, class_name, gender, login_at, logout_at"
      )
      .order("login_at", { ascending: false })
      .limit(2000),
  ]);

  const schoolStudentIds = new Set((students ?? []).map((s) => s.id));
  const sessions: StudentSessionRecord[] = (sessionRows ?? [])
    .filter(
      (row) =>
        row.school_id === teacher.school_id ||
        schoolStudentIds.has(row.student_id)
    )
    .map((row) => ({
      id: row.id,
      student_id: row.student_id,
      student_no: row.student_no,
      full_name: row.full_name,
      class_name: row.class_name,
      gender: row.gender,
      login_at: row.login_at,
      logout_at: row.logout_at,
    }));

  const rosterTotals = (students ?? []).reduce(
    (acc, s) => {
      const info = deriveClassInfo(s.class_name, s.gender);
      if (info.className === "5A") acc.total5A += 1;
      else if (info.className === "5B") acc.total5B += 1;
      return acc;
    },
    { total5A: 0, total5B: 0 }
  );

  const classStats = (classes ?? []).map((cls) => {
    const clsStudents = (students ?? []).filter((s) => s.class_id === cls.id);
    const totalPoints = clsStudents.reduce((sum, s) => sum + s.total_points, 0);
    const info = deriveClassInfo(cls.name, clsStudents[0]?.gender);
    return {
      ...cls,
      classCode: info.className,
      gender: info.gender,
      studentCount: clsStudents.length,
      totalPoints,
    };
  });

  return (
    <main className="min-h-screen bg-[#F6F3EA]">
      <header className="bg-[#202020] text-[#F6F3EA] border-b border-[#202020] px-6 py-5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div>
            <h1 className="text-xl font-extrabold text-[#F6F3EA]">
              Öğretmen Yönetim Paneli
            </h1>
            <p className="text-sm text-[#F6F3EA]/75 font-medium">
              Hoş geldiniz, <strong className="text-[#F6F3EA]">{teacher.full_name}</strong>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <PWAInstallButton variant="light" />
            <TeacherLogoutButton />
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
        {/* Vefa Notu — Hasan Kılınç */}
        <TeacherTributeNote />

        {/* AI Teacher Studio Quick Launch Banner */}
        <section className="rounded-[20px] bg-[#202020] text-[#F6F3EA] p-6 border-2 border-[#202020] shadow-[6px_6px_0_rgba(255,113,57,0.35)] flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[#C5EF54]">
              <Sparkles className="w-4 h-4" />
              Yeni Yapay Zeka Araçları
            </div>
            <h2 className="text-xl font-black text-white">
              Fotoğraftan kelime, sınav ve hikaye üretin — tek tek yazmayın!
            </h2>
            <p className="text-xs text-white/75 font-medium max-w-2xl">
              Ders kitabı veya defter fotoğrafı yükleyin, yoklama listesinden
              öğrenci aktarın, yazdırılabilir A4 çalışma kağıdı ve sınıf analiz
              raporu oluşturun.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5 shrink-0">
            <Link
              href="/ogretmen/kelimeler"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#FF7139] hover:bg-[#eb612a] text-[#202020] text-xs font-black transition"
            >
              <Camera className="w-4 h-4" />
              Fotoğraftan Kelime Tara
            </Link>
            <Link
              href="/ogretmen/yapay-zeka"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#C5EF54] hover:bg-[#b5df44] text-[#202020] text-xs font-black transition"
            >
              <Sparkles className="w-4 h-4" />
              AI Stüdyosunu Aç
            </Link>
          </div>
        </section>

        {/* Class Summary & Student Session Logs (Vanilla CSS) */}
        <TeacherSessionsPanel
          sessions={sessions}
          roster={rosterTotals}
          loadError={sessionsError?.message ?? null}
        />

        {/* Class Summary */}
        <section className="grid sm:grid-cols-2 gap-5">
          {classStats.map((cls) => (
            <div
              key={cls.id}
              className="bg-white rounded-[18px] p-6 border border-[#DDE2D6] shadow-[var(--shadow-card)] flex items-center justify-between"
            >
              <div>
                <span className="inline-block px-3 py-1 rounded-xl bg-[#F6F3EA] text-[#202020] font-extrabold text-sm mb-2">
                  {cls.classCode} · {cls.gender} Sınıfı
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
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-[#202020] hover:bg-[#333333] text-[#F6F3EA] text-sm font-bold transition"
              >
                Yönet
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          ))}
        </section>

        {/* Modules Navigation */}
        <section className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link
            href="/ogretmen/yapay-zeka"
            className="bg-[#202020] rounded-[18px] p-6 border-2 border-[#202020] hover:border-[#FF7139] shadow-[var(--shadow-card)] transition group"
          >
            <Sparkles className="w-8 h-8 text-[#C5EF54] mb-3" />
            <h2 className="font-extrabold text-white group-hover:text-[#C5EF54]">
              Yapay Zeka Stüdyosu
            </h2>
            <p className="text-xs text-white/75 mt-1">
              Fotoğraftan A4 sınav/çalışma kağıdı, hikaye/diyalog üretici ve
              akıllı sınıf analizi.
            </p>
          </Link>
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
            href="/ogretmen/flash-kartlar"
            className="bg-white rounded-[18px] p-6 border border-[#F2D5BE] hover:border-[#F26E35] shadow-[var(--shadow-card)] transition group"
          >
            <Layers className="w-8 h-8 text-[#F26E35] mb-3" />
            <h2 className="font-extrabold text-slate-900 group-hover:text-[#F26E35]">
              Flash Kart Yönetimi
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Deste oluştur, havuzdan kelime seç, 5A/5B sınıflarına ata ve
              performansı takip et.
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

          <Link
            href="/ogretmen/oyunlar"
            className="bg-[#FFF1EA] rounded-[18px] p-6 border-2 border-[#FF7139] hover:bg-[#ffe7da] shadow-[var(--shadow-card)] transition group"
          >
            <Gamepad2 className="w-8 h-8 text-[#D44E18] mb-3" />
            <h2 className="font-extrabold text-slate-900 group-hover:text-[#D44E18]">
              Oyun Hazırla (Kelime &amp; Grammar)
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Kelime ve grammar boşluk doldurma oyunları oluştur, linki
              WhatsApp&apos;tan paylaş ve 5 üniteyi tek tıkla kur.
            </p>
          </Link>

          <Link
            href="/ogretmen/telaffuz"
            className="bg-[#F3FCE0] rounded-[18px] p-6 border-2 border-[#65A30D] hover:bg-[#e9f8c8] shadow-[var(--shadow-card)] transition group"
          >
            <Mic className="w-8 h-8 text-[#3F6212] mb-3" />
            <h2 className="font-extrabold text-slate-900 group-hover:text-[#3F6212]">
              Telaffuz Testi Kelimeleri
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              Özel kelime ekle veya 5 üniteden kelime seçerek öğrencilerin
              mikrofonlu telaffuz listesini belirle.
            </p>
          </Link>

          <Link
            href="/ogretmen/canli"
            className="bg-white rounded-[18px] p-6 border border-[#DDE2D6] hover:border-[#FF7139] shadow-[var(--shadow-card)] transition group"
          >
            <Radio className="w-8 h-8 text-rose-500 mb-3" />
            <h2 className="font-extrabold text-slate-900 group-hover:text-rose-600">
              Canlı Sınıf Yarışması
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Akıllı tahta uyumlu takım yarışması, süre sayacı ve anlık skor tablosu başlat.
            </p>
          </Link>

          <Link
            href="/ogretmen/raporlar"
            className="bg-white rounded-[18px] p-6 border border-[#DDE2D6] hover:border-[#202020] shadow-[var(--shadow-card)] transition group"
          >
            <BarChart3 className="w-8 h-8 text-[#202020] mb-3" />
            <h2 className="font-extrabold text-slate-900 group-hover:text-[#202020]">
              Sınıf &amp; Öğrenci Raporları
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Öğrenci puan sıralaması, yıldızlar ve maskot seviyelerini tek tabloda incele.
            </p>
          </Link>
        </section>
      </div>
    </main>
  );
}
