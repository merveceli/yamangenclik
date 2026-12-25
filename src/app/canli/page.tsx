import Link from "next/link";
import { Radio, ArrowRight, Gamepad2, LogIn } from "lucide-react";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { getStudentSession } from "@/lib/auth/student-session";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function LiveEntryPage() {
  const teacher = await getTeacherSession();
  if (teacher) {
    redirect("/ogretmen/canli");
  }

  const student = await getStudentSession();

  return (
    <main className="min-h-[100dvh] bg-[#F6F3EA] flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl border border-[#DDD7C8] p-7 text-center space-y-5 shadow-sm">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFF0E8] text-[#F26E35] flex items-center justify-center">
          <Radio className="w-7 h-7" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-black text-[#202020]">
            Canlı Sınıf Yarışması
          </h1>
          <p className="text-sm font-semibold text-[#6E6759]">
            Canlı sınıf yarışması öğretmen panelinden başlatılır ve akıllı tahtadan takım halinde oynanır.
          </p>
        </div>

        <div className="space-y-2.5">
          <Link
            href="/ogretmen/giris"
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F26E35] hover:bg-[#E05E26] text-white font-extrabold text-sm py-3 px-4 transition"
          >
            <LogIn className="w-4 h-4" />
            Öğretmen Girişi ile Başlat
          </Link>

          <Link
            href={student ? "/oyunlar" : "/"}
            className="w-full inline-flex items-center justify-center gap-2 rounded-2xl border border-[#DDD7C8] bg-[#FFFDF7] hover:bg-[#F3EEE2] text-[#202020] font-extrabold text-sm py-3 px-4 transition"
          >
            <Gamepad2 className="w-4 h-4" />
            {student ? "Oyunlara Dön" : "Öğrenci Girişi"}
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </main>
  );
}
