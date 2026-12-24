import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import TeacherStudentImport from "@/components/TeacherStudentImport";

export const dynamic = "force-dynamic";

export default async function TeacherClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ classId?: string }>;
}) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    redirect("/ogretmen/giris");
  }

  const params = await searchParams;
  const supabase = await createSupabaseServerClient();

  const { data: classes } = await supabase
    .from("classes")
    .select("id, name, label")
    .eq("school_id", teacher.school_id)
    .order("name", { ascending: true });

  const { data: students } = await supabase
    .from("students")
    .select(
      "id, class_id, class_name, gender, school_number, first_name, last_name, total_points, stars"
    )
    .eq("school_id", teacher.school_id)
    .order("school_number", { ascending: true });

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <Link
            href="/ogretmen"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-[#202020] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Panele Dön
          </Link>
          <h1 className="text-xl font-extrabold text-slate-900">
            Sınıf ve Öğrenci Yönetimi
          </h1>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8">
        <TeacherStudentImport
          classes={classes ?? []}
          initialStudents={students ?? []}
          initialClassId={params.classId ?? ""}
        />
      </div>
    </main>
  );
}
