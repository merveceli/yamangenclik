import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { UNIT_LESSONS } from "@/data/unitLessons";
import UnitLessonsHubClient, {
  type UnitLessonSummary,
} from "@/components/UnitLessonsHubClient";

export const dynamic = "force-dynamic";

export default async function StudentLessonsPage() {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  const dbWordCountByUnitNumber = new Map<number, number>();
  try {
    const admin = createSupabaseAdminClient();
    const [{ data: dbUnits }, { data: dbWords }] = await Promise.all([
      admin
        .from("units")
        .select("id, title, order_index")
        .eq("school_id", session.schoolId),
      admin
        .from("words")
        .select("unit_id")
        .eq("school_id", session.schoolId)
        .eq("status", "approved"),
    ]);

    const unitNumberById = new Map<string, number>();
    for (const u of dbUnits ?? []) {
      const lesson = UNIT_LESSONS.find(
        (l) =>
          u.order_index === l.number ||
          u.title.toLowerCase().includes(l.titleEn.toLowerCase()) ||
          u.title.toLowerCase().includes(l.titleTr.toLowerCase())
      );
      if (lesson) {
        unitNumberById.set(u.id, lesson.number);
      }
    }

    for (const w of dbWords ?? []) {
      if (!w.unit_id) continue;
      const num = unitNumberById.get(w.unit_id);
      if (!num) continue;
      dbWordCountByUnitNumber.set(
        num,
        (dbWordCountByUnitNumber.get(num) ?? 0) + 1
      );
    }
  } catch {
    // Gracefully show curated unit counts if DB query fails
  }

  const units: UnitLessonSummary[] = UNIT_LESSONS.map((lesson) => ({
    number: lesson.number,
    slug: lesson.slug,
    titleEn: lesson.titleEn,
    titleTr: lesson.titleTr,
    description: lesson.description,
    accentColor: lesson.accentColor,
    softBg: lesson.softBg,
    vocabTopics: lesson.vocabTopics,
    grammarTopicLabels: lesson.grammarTopicLabels,
    wordCount: Math.max(
      lesson.vocabulary.length,
      dbWordCountByUnitNumber.get(lesson.number) ?? 0
    ),
    quizCount: lesson.quiz.length,
    grammarCount: lesson.grammar.length,
  }));

  return <UnitLessonsHubClient units={units} />;
}
