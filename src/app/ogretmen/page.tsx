import { redirect } from "next/navigation";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import { deriveClassInfo } from "@/lib/auth/student-credentials";
import {
  parseArcadePackRow,
  type ArcadeGamePack,
} from "@/lib/games/arcade-pack-shared";
import type { StudentSessionRecord } from "@/components/TeacherSessionsPanel";
import TeacherDashboardTabs, {
  type DashboardClassStat,
} from "@/components/TeacherDashboardTabs";

export const dynamic = "force-dynamic";

export default async function TeacherDashboardPage() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    redirect("/ogretmen/giris");
  }

  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  const [
    { data: classes },
    { data: students },
    { data: sessionRows, error: sessionsError },
    { data: gameRows },
  ] = await Promise.all([
    supabase
      .from("classes")
      .select("id, name, label")
      .eq("school_id", teacher.school_id)
      .order("name", { ascending: true }),
    supabase
      .from("students")
      .select("id, class_id, class_name, gender, total_points")
      .eq("school_id", teacher.school_id),
    // Haftanın 7 gününü (Pazartesi–Pazar, Cumartesi ve Pazar dahil) kapsayan sorgu
    admin
      .from("student_sessions")
      .select(
        "id, school_id, student_id, student_no, full_name, class_name, gender, login_at, logout_at"
      )
      .order("login_at", { ascending: false })
      .limit(2000),
    supabase
      .from("activities")
      .select(
        "id, title, description, type, target_class_ids, question_count, is_published, created_at, due_date, time_limit_sec"
      )
      .eq("school_id", teacher.school_id)
      .eq("type", "game")
      .order("created_at", { ascending: false }),
  ]);

  const initialPacks: ArcadeGamePack[] = (gameRows ?? [])
    .map(parseArcadePackRow)
    .filter((p): p is ArcadeGamePack => Boolean(p));

  const submissionCounts: Record<string, number> = {};
  if (initialPacks.length > 0) {
    const ids = initialPacks.map((p) => p.id);
    const { data: subs } = await supabase
      .from("activity_submissions")
      .select("activity_id")
      .in("activity_id", ids);
    for (const s of subs ?? []) {
      const aid = String(s.activity_id ?? "");
      if (aid) submissionCounts[aid] = (submissionCounts[aid] ?? 0) + 1;
    }
  }

  const schoolStudentIds = new Set((students ?? []).map((s) => s.id));
  const sessions: StudentSessionRecord[] = (sessionRows ?? [])
    .filter(
      (row) =>
        row.school_id === teacher.school_id ||
        schoolStudentIds.has(row.student_id)
    )
    .map((row) => ({
      id: row.id,
      student_id: row.student_id,
      student_no: row.student_no,
      full_name: row.full_name,
      class_name: row.class_name,
      gender: row.gender,
      login_at: row.login_at,
      logout_at: row.logout_at,
    }));

  const rosterTotals = (students ?? []).reduce(
    (acc, s) => {
      const info = deriveClassInfo(s.class_name, s.gender);
      if (info.className === "5A") acc.total5A += 1;
      else if (info.className === "5B") acc.total5B += 1;
      return acc;
    },
    { total5A: 0, total5B: 0 }
  );

  const classStats: DashboardClassStat[] = (classes ?? []).map((cls) => {
    const clsStudents = (students ?? []).filter((s) => s.class_id === cls.id);
    const totalPoints = clsStudents.reduce((sum, s) => sum + s.total_points, 0);
    const info = deriveClassInfo(cls.name, clsStudents[0]?.gender);
    return {
      id: cls.id,
      name: cls.name,
      classCode: info.className,
      gender: info.gender,
      studentCount: clsStudents.length,
      totalPoints,
    };
  });

  return (
    <TeacherDashboardTabs
      teacherName={teacher.full_name}
      classStats={classStats}
      sessions={sessions}
      rosterTotals={rosterTotals}
      loadError={sessionsError?.message ?? null}
      initialPacks={initialPacks}
      initialSubmissionCounts={submissionCounts}
    />
  );
}
