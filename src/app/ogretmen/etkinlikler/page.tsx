import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BarChart3 } from "lucide-react";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import TeacherActivitiesManager from "@/components/TeacherActivitiesManager";

export default async function TeacherActivitiesPage() {
  const teacher = await getTeacherSession();
  if (!teacher) redirect("/ogretmen/giris");

  const supabase = await createSupabaseServerClient();
  const [{ data: classes }, { data: units }, { data: activities }] =
    await Promise.all([
      supabase
        .from("classes")
        .select("id, name")
        .eq("school_id", teacher.school_id)
        .order("name", { ascending: true }),
      supabase
        .from("units")
        .select("id, title")
        .eq("school_id", teacher.school_id)
        .order("order_index", { ascending: true }),
      supabase
        .from("activities")
        .select(
          "id, title, type, question_count, created_at, activity_submissions(id, score)"
        )
        .eq("school_id", teacher.school_id)
        .order("created_at", { ascending: false }),
    ]);

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <Link
              href="/ogretmen"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-[#202020]"
            >
              <ArrowLeft className="w-4 h-4" />
              Panele Dön
            </Link>
            <h1 className="text-xl font-extrabold text-slate-900">
              Etkinlikler, Ödevler &amp; Sınavlar
            </h1>
          </div>
          <Link
            href="/ogretmen/raporlar"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFFDF7] text-[#202020] text-xs font-extrabold"
          >
            <BarChart3 className="w-4 h-4" />
            Sınıf Raporları
          </Link>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8">
        <TeacherActivitiesManager
          classes={classes ?? []}
          units={units ?? []}
          initialActivities={activities ?? []}
        />
      </div>
    </main>
  );
}
