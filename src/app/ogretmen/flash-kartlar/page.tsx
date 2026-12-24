import { redirect } from "next/navigation";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import TeacherFlashcardsManager from "@/components/flashcards/TeacherFlashcardsManager";

export const dynamic = "force-dynamic";

export default async function TeacherFlashcardsPage() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    redirect("/ogretmen/giris");
  }

  const supabase = await createSupabaseServerClient();

  const [{ data: units }, { data: poolWords }, { data: classes }, { data: students }] =
    await Promise.all([
      supabase
        .from("units")
        .select("id, title")
        .eq("school_id", teacher.school_id)
        .order("order_index", { ascending: true }),
      supabase
        .from("words")
        .select(
          "id, unit_id, english, turkish, phonetic, example_sentence, example_sentence_tr, image_url, audio_url, units(title)"
        )
        .eq("school_id", teacher.school_id)
        .eq("status", "approved")
        .order("created_at", { ascending: false }),
      supabase
        .from("classes")
        .select("id, name, label")
        .eq("school_id", teacher.school_id)
        .order("name", { ascending: true }),
      supabase
        .from("students")
        .select("id, class_id, class_name, school_number, first_name, last_name")
        .eq("school_id", teacher.school_id)
        .eq("is_active", true)
        .order("class_name", { ascending: true })
        .order("school_number", { ascending: true }),
    ]);

  const normalizedPoolWords = (poolWords ?? []).map((w) => {
    const unitRel = Array.isArray(w.units) ? w.units[0] : w.units;
    return {
      id: w.id,
      unitId: w.unit_id,
      unitTitle: unitRel?.title ?? null,
      english: w.english,
      turkish: w.turkish,
      phonetic: w.phonetic,
      exampleSentence: w.example_sentence,
      exampleSentenceTr: w.example_sentence_tr,
      imageUrl: w.image_url,
      audioUrl: w.audio_url,
    };
  });

  return (
    <TeacherFlashcardsManager
      teacherName={teacher.full_name}
      units={units ?? []}
      poolWords={normalizedPoolWords}
      classes={classes ?? []}
      students={(students ?? []).map((s) => ({
        id: s.id,
        classId: s.class_id,
        className: s.class_name ?? "",
        schoolNumber: s.school_number,
        fullName: `${s.first_name} ${s.last_name}`,
      }))}
    />
  );
}
