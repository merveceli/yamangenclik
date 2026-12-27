import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import TeacherVocabularyManager from "@/components/TeacherVocabularyManager";

export default async function TeacherVocabularyPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string }>;
}) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    redirect("/ogretmen/giris");
  }
  const params = await searchParams;
  const initialTopic =
    typeof params?.topic === "string" ? params.topic.trim().slice(0, 120) : "";

  const supabase = await createSupabaseServerClient();

  const [{ data: units }, { data: words }] = await Promise.all([
    supabase
      .from("units")
      .select("id, title, order_index")
      .eq("school_id", teacher.school_id)
      .order("order_index", { ascending: true }),
    supabase
      .from("words")
      .select(
        "id, unit_id, english, turkish, phonetic, example_sentence, example_sentence_tr, memory_tip, audio_url, difficulty, status"
      )
      .eq("school_id", teacher.school_id)
      .order("created_at", { ascending: false }),
  ]);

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
            Ortak Kelime Havuzu &amp; AI Yönetimi
          </h1>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8">
        <TeacherVocabularyManager
          initialUnits={units ?? []}
          initialWords={words ?? []}
          initialTopic={initialTopic}
        />
      </div>
    </main>
  );
}
