import { NextResponse } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { isArcadePackDescription } from "@/lib/games/arcade-packs";
import { isPronunciationPackDescription } from "@/lib/pronunciation-pack";

export async function GET() {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const [{ data: activities }, { data: submissions }] = await Promise.all([
    admin
      .from("activities")
      .select(
        "id, title, description, type, target_class_ids, time_limit_sec, question_count, created_at"
      )
      .eq("school_id", session.schoolId)
      .eq("is_published", true)
      .order("created_at", { ascending: false }),
    admin
      .from("activity_submissions")
      .select("activity_id, score, correct_count, wrong_count, completed_at")
      .eq("student_id", session.studentId),
  ]);

  const subMap = new Map(
    (submissions ?? []).map((s) => [s.activity_id, s])
  );

  const visible = (activities ?? [])
    .filter(
      (a) =>
        !isArcadePackDescription(a.description) &&
        !isPronunciationPackDescription(a.description) &&
        (a.target_class_ids.length === 0 ||
          a.target_class_ids.includes(session.classId))
    )
    .map((a) => ({
      ...a,
      submission: subMap.get(a.id) ?? null,
    }));

  return NextResponse.json({ activities: visible });
}
