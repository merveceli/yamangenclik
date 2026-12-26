import Link from "next/link";
import { Radio, ArrowRight, Gamepad2, LogIn, Users } from "lucide-react";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { getStudentSession } from "@/lib/auth/student-session";
import { getActiveLiveCompetitionForSchool } from "@/lib/live-competition";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function LiveEntryPage({
  searchParams,
}: {
  searchParams: Promise<{ kod?: string }>;
}) {
  const teacher = await getTeacherSession();
  if (teacher) {
    redirect("/ogretmen/canli");
  }

  const student = await getStudentSession();
  const params = await searchParams;
  const activeSession = student
    ? await getActiveLiveCompetitionForSchool(student.schoolId)
    : null;
  const displayCode = params.kod?.trim().toUpperCase() || activeSession?.joinCode || "";

  return (
    <main className="min-h-[100dvh] bg-[#F6F3EA] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-[#DDD7C8] p-7 text-center space-y-5 shadow-sm">
        <div
          className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center ${
            activeSession
              ? "bg-[#FF7139] text-white shadow-lg"
              : "bg-[#FFF0E8] text-[#F26E35]"
          }`}
        >
          <Radio className="w-7 h-7" />
        </div>

        {activeSession ? (
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-red-600 text-white px-3 py-1 text-[11px] font-black uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
              Canlı Yarışma Aktif
            </div>
            <h1 className="text-2xl font-black text-[#202020]">
              {activeSession.title}
            </h1>
            <p className="text-sm font-semibold text-[#6E6759]">
              Hoca canlı sınıf yarışmasını başlattı! Akıllı tahtadan takımını takip edip yarışmaya eşlik edebilirsin.
            </p>

            {displayCode && (
              <div className="rounded-2xl bg-[#202020] text-[#C5EF54] py-3 px-4">
                <span className="block text-[11px] font-bold uppercase tracking-widest text-white/70">
                  Katılım Kodu
                </span>
                <span className="text-2xl font-black tracking-widest">
                  {displayCode}
                </span>
              </div>
            )}

            {activeSession.teamNames.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <Users className="w-4 h-4 text-[#6E6759]" />
                {activeSession.teamNames.map((team) => (
                  <span
                    key={team}
                    className="rounded-full bg-[#F6F3EA] border border-[#DDD7C8] px-3 py-1 text-xs font-extrabold text-[#202020]"
                  >
                    {team}
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            <h1 className="text-2xl font-black text-[#202020]">
              Canlı Sınıf Yarışması
            </h1>
            <p className="text-sm font-semibold text-[#6E6759]">
              {displayCode
                ? `${displayCode} kodlu yarışma henüz başlamadı veya sona erdi.`
                : "Canlı sınıf yarışması öğretmen panelinden başlatılır ve akıllı tahtadan takım halinde oynanır."}
            </p>
          </div>
        )}

        <div className="space-y-2.5">
          {student ? (
            <Link
              href="/panel"
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F26E35] hover:bg-[#E05E26] text-white font-extrabold text-sm py-3 px-4 transition"
            >
              Öğrenci Paneline Dön
              <ArrowRight className="w-4 h-4" />
            </Link>
          ) : (
            <Link
              href="/ogretmen/giris"
              className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F26E35] hover:bg-[#E05E26] text-white font-extrabold text-sm py-3 px-4 transition"
            >
              <LogIn className="w-4 h-4" />
              Öğretmen Girişi ile Başlat
            </Link>
          )}

          <Link
            href={student ? "/oyunlar" : "/"}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#DDD7C8] bg-[#FFFDF7] hover:bg-[#F3EEE2] text-[#202020] font-extrabold text-sm py-3 px-4 transition"
          >
            <Gamepad2 className="w-4 h-4" />
            {student ? "Oyunlara Git" : "Öğrenci Girişi"}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </main>
  );
}
