import { redirect } from "next/navigation";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { UNIT_LESSONS } from "@/data/unitLessons";
import TeacherFlashcardsManager from "@/components/flashcards/TeacherFlashcardsManager";

export const dynamic = "force-dynamic";

export default async function TeacherFlashcardsPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; mode?: string }>;
}) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    redirect("/ogretmen/giris");
  }
  const params = await searchParams;
  const initialTopic =
    typeof params?.topic === "string" ? params.topic.trim().slice(0, 120) : "";
  const initialOpenEditor = params?.mode === "new";

  const admin = createSupabaseAdminClient();

  const [{ data: rawUnits }, { data: poolWords }, { data: classes }, { data: students }] =
    await Promise.all([
      admin
        .from("units")
        .select("id, title, order_index")
        .eq("school_id", teacher.school_id)
        .order("order_index", { ascending: true })
        .order("created_at", { ascending: true }),
      admin
        .from("words")
        .select(
          "id, unit_id, english, turkish, phonetic, example_sentence, example_sentence_tr, image_url, audio_url, units(title)"
        )
        .eq("school_id", teacher.school_id)
        .eq("status", "approved")
        .order("created_at", { ascending: false }),
      admin
        .from("classes")
        .select("id, name, label")
        .eq("school_id", teacher.school_id)
        .order("name", { ascending: true }),
      admin
        .from("students")
        .select("id, class_id, class_name, school_number, first_name, last_name")
        .eq("school_id", teacher.school_id)
        .eq("is_active", true)
        .order("class_name", { ascending: true })
        .order("school_number", { ascending: true }),
    ]);

  // Ensure all 5 active curriculum units exist in DB so teachers can always select them
  const existingUnits = [...(rawUnits ?? [])];
  const missingUnitsToInsert = UNIT_LESSONS.filter(
    (lesson) =>
      !existingUnits.some(
        (u) =>
          u.order_index === lesson.number ||
          u.title.toLowerCase().includes(lesson.titleEn.toLowerCase()) ||
          u.title.toLowerCase().includes(lesson.titleTr.toLowerCase())
      )
  ).map((lesson) => ({
    school_id: teacher.school_id,
    grade_level: 5,
    title: `${lesson.number}. Ünite: ${lesson.titleEn} (${lesson.titleTr})`,
    description: `${lesson.vocabTopics.join(", ")} · Grammar: ${lesson.grammarTopicLabels.join(", ")}`,
    order_index: lesson.number,
  }));

  if (missingUnitsToInsert.length > 0) {
    const { data: insertedUnits } = await admin
      .from("units")
      .insert(missingUnitsToInsert)
      .select("id, title, order_index");
    if (insertedUnits && insertedUnits.length > 0) {
      existingUnits.push(...insertedUnits);
      existingUnits.sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0));
    }
  }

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
      units={existingUnits.map((u) => ({
        id: u.id,
        title: u.title,
        orderIndex: u.order_index ?? 0,
      }))}
      poolWords={normalizedPoolWords}
      classes={classes ?? []}
      students={(students ?? []).map((s) => ({
        id: s.id,
        classId: s.class_id,
        className: s.class_name ?? "",
        schoolNumber: s.school_number,
        fullName: `${s.first_name} ${s.last_name}`,
      }))}
      initialTopic={initialTopic}
      initialOpenEditor={initialOpenEditor}
    />
  );
}
