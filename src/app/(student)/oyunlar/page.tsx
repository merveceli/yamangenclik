import GamesHubClient from "@/components/games/GamesHubClient";
import { getStudentSession } from "@/lib/auth/student-session";
import { listPublishedArcadePacksForStudent } from "@/lib/games/arcade-packs";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function GamesHubPage() {
  const session = await getStudentSession();
  const teacherPacks = session
    ? await listPublishedArcadePacksForStudent(
        session.schoolId,
        session.classId
      )
    : [];

  let studentLevel = 1;
  let unlearnedWordsCount = 0;

  if (session) {
    try {
      const admin = createSupabaseAdminClient();
      const [studentRes, reviewRes] = await Promise.all([
        admin
          .from("students")
          .select("mascot_level")
          .eq("id", session.studentId)
          .maybeSingle(),
        admin
          .from("student_word_progress")
          .select("word_id", { count: "exact", head: true })
          .eq("student_id", session.studentId)
          .eq("needs_review", true),
      ]);
      studentLevel = Number(studentRes.data?.mascot_level ?? 1);
      unlearnedWordsCount = Number(reviewRes.count ?? 0);
    } catch {
      studentLevel = 1;
      unlearnedWordsCount = 0;
    }
  }

  return (
    <GamesHubClient
      studentLevel={studentLevel}
      unlearnedWordsCount={unlearnedWordsCount}
      teacherPacks={teacherPacks}
    />
  );
}
