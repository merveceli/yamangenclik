import { notFound, redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  getUnitLessonBySlug,
  type UnitVocabItem,
} from "@/data/unitLessons";
import UnitLessonDetailClient from "@/components/UnitLessonDetailClient";

export const dynamic = "force-dynamic";

export default async function StudentUnitLessonDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  const { slug } = await params;
  const lesson = getUnitLessonBySlug(slug);
  if (!lesson) {
    notFound();
  }

  let extraDbWords: UnitVocabItem[] = [];
  try {
    const admin = createSupabaseAdminClient();
    const { data: units } = await admin
      .from("units")
      .select("id, title, order_index")
      .eq("school_id", session.schoolId);

    const matchedUnit = (units ?? []).find(
      (u) =>
        u.order_index === lesson.number ||
        u.title.toLowerCase().includes(lesson.titleEn.toLowerCase()) ||
        u.title.toLowerCase().includes(lesson.titleTr.toLowerCase())
    );

    if (matchedUnit) {
      const { data: wRows } = await admin
        .from("words")
        .select(
          "id, english, turkish, phonetic, example_sentence, example_sentence_tr, memory_tip"
        )
        .eq("school_id", session.schoolId)
        .eq("unit_id", matchedUnit.id)
        .eq("status", "approved")
        .order("created_at", { ascending: false });

      extraDbWords = (wRows ?? [])
        .filter((w) => w.english?.trim() && w.turkish?.trim())
        .map((w) => ({
          id: w.id,
          en: w.english.trim(),
          tr: w.turkish.trim(),
          topic:
            w.memory_tip?.startsWith("Konu:")
              ? w.memory_tip.replace(/^Konu:\s*/, "").trim()
              : lesson.titleTr,
          phonetic: w.phonetic ?? undefined,
          example: w.example_sentence ?? undefined,
          exampleTr: w.example_sentence_tr ?? undefined,
        }));
    }
  } catch {
    extraDbWords = [];
  }

  return <UnitLessonDetailClient lesson={lesson} extraDbWords={extraDbWords} />;
}
