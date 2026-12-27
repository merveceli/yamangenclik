import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, Sparkles } from "lucide-react";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import TeacherAiStudio from "@/components/TeacherAiStudio";

export const dynamic = "force-dynamic";

export default async function TeacherAiStudioPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; tab?: string }>;
}) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    redirect("/ogretmen/giris");
  }
  const params = await searchParams;
  const initialTopic =
    typeof params?.topic === "string" ? params.topic.trim().slice(0, 160) : "";
  const rawTab = params?.tab;
  const initialTab =
    rawTab === "story" || rawTab === "insights" ? rawTab : "worksheet";

  const supabase = await createSupabaseServerClient();
  const { data: units } = await supabase
    .from("units")
    .select("id, title")
    .eq("school_id", teacher.school_id)
    .order("order_index", { ascending: true });

  return (
    <main className="min-h-screen bg-[#F6F3EA]">
      <header className="bg-[#202020] text-[#F6F3EA] px-6 py-4 print:hidden">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <Link
              href="/ogretmen"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#C5EF54] hover:underline"
            >
              <ArrowLeft className="w-4 h-4" />
              Panele Dön
            </Link>
            <h1 className="text-xl font-black flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-[#FF7139]" />
              Yapay Zeka Stüdyosu
            </h1>
          </div>
          <Link
            href="/ogretmen/kelimeler"
            className="px-3.5 py-2 rounded-xl bg-[#FF7139] text-[#202020] text-xs font-black"
          >
            Fotoğraftan Kelime Tara
          </Link>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8">
        <TeacherAiStudio
          units={units ?? []}
          initialTopic={initialTopic}
          initialTab={initialTab}
        />
      </div>
    </main>
  );
}
