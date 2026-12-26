import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { deriveClassInfo } from "@/lib/auth/student-credentials";
import { isArcadePackDescription } from "@/lib/games/arcade-packs";
import { isPronunciationPackDescription } from "@/lib/pronunciation-pack";
import TeacherReportsClient, {
  type TeacherReportRow,
} from "@/components/TeacherReportsClient";

export const dynamic = "force-dynamic";

export default async function TeacherReportsPage() {
  const teacher = await getTeacherSession();
  if (!teacher) redirect("/ogretmen/giris");

  const admin = createSupabaseAdminClient();
  const [
    { data: classes },
    { data: students },
    { data: activities },
    { data: submissions },
    { data: flashcardSessions },
    { data: studentSessions },
  ] = await Promise.all([
    admin
      .from("classes")
      .select("id, name, label")
      .eq("school_id", teacher.school_id)
      .order("name", { ascending: true }),
    admin
      .from("students")
      .select(
        "id, class_id, class_name, gender, school_number, first_name, last_name, total_points, stars, mascot_level"
      )
      .eq("school_id", teacher.school_id)
      .order("total_points", { ascending: false }),
    admin
      .from("activities")
      .select("id, description, type, target_class_ids, is_published")
      .eq("school_id", teacher.school_id)
      .eq("is_published", true),
    admin
      .from("activity_submissions")
      .select("activity_id, student_id"),
    admin
      .from("flashcard_sessions")
      .select("student_id, deck_id, status, completed_at")
      .eq("school_id", teacher.school_id),
    admin
      .from("student_sessions")
      .select("school_id, student_id, login_at")
      .order("login_at", { ascending: false })
      .limit(5000),
  ]);

  const classMap = new Map(
    (classes ?? []).map((c) => [c.id, deriveClassInfo(c.name)])
  );

  // Exclude arcade packs & pronunciation packs so only real homeworks/exams/study count
  const realActivities = (activities ?? []).filter(
    (a) =>
      !isArcadePackDescription(a.description) &&
      !isPronunciationPackDescription(a.description)
  );
  const realActivityIds = new Set(realActivities.map((a) => a.id));

  // Count distinct completed real homeworks/activities per student
  const hwByStudent = new Map<string, Set<string>>();
  for (const sub of submissions ?? []) {
    if (!realActivityIds.has(sub.activity_id)) continue;
    let set = hwByStudent.get(sub.student_id);
    if (!set) {
      set = new Set<string>();
      hwByStudent.set(sub.student_id, set);
    }
    set.add(sub.activity_id);
  }

  // Count distinct completed flashcard decks per student
  const flashcardDoneByStudent = new Map<string, Set<string>>();
  for (const fs of flashcardSessions ?? []) {
    if (fs.status !== "completed" && !fs.completed_at) continue;
    if (!fs.deck_id) continue;
    let set = flashcardDoneByStudent.get(fs.student_id);
    if (!set) {
      set = new Set<string>();
      flashcardDoneByStudent.set(fs.student_id, set);
    }
    set.add(fs.deck_id);
  }

  // Count total login / participation sessions & latest login timestamp per student
  const schoolStudentIds = new Set((students ?? []).map((s) => s.id));
  const loginCountByStudent = new Map<string, number>();
  const lastLoginByStudent = new Map<string, string>();
  for (const sess of studentSessions ?? []) {
    if (sess.school_id !== teacher.school_id && !schoolStudentIds.has(sess.student_id)) {
      continue;
    }
    loginCountByStudent.set(
      sess.student_id,
      (loginCountByStudent.get(sess.student_id) ?? 0) + 1
    );
    const prevLast = lastLoginByStudent.get(sess.student_id);
    if (!prevLast || sess.login_at > prevLast) {
      lastLoginByStudent.set(sess.student_id, sess.login_at);
    }
  }

  const rows: TeacherReportRow[] = (students ?? []).map((s) => {
    const fallback = classMap.get(s.class_id);
    const info = deriveClassInfo(
      s.class_name ?? fallback?.className,
      s.gender ?? fallback?.gender
    );
    const assignedForClass = realActivities.filter((a) => {
      const targets = Array.isArray(a.target_class_ids) ? a.target_class_ids : [];
      return targets.length === 0 || targets.includes(s.class_id);
    }).length;

    return {
      id: s.id,
      className: info.className,
      gender: info.gender,
      schoolNumber: s.school_number,
      fullName: `${s.first_name} ${s.last_name}`.trim(),
      totalPoints: s.total_points,
      stars: s.stars,
      mascotLevel: s.mascot_level,
      completedHomeworkCount: hwByStudent.get(s.id)?.size ?? 0,
      totalAssignedHomeworkCount: assignedForClass,
      completedFlashcardCount: flashcardDoneByStudent.get(s.id)?.size ?? 0,
      totalLoginCount: loginCountByStudent.get(s.id) ?? 0,
      lastLoginAt: lastLoginByStudent.get(s.id) ?? null,
    };
  });

  return (
    <main className="min-h-screen bg-[#F6F3EA]">
      <header className="bg-[#202020] text-[#F6F3EA] border-b border-[#202020] px-6 py-5">
        <div className="max-w-6xl mx-auto flex items-center gap-4 flex-wrap">
          <Link
            href="/ogretmen"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#F6F3EA]/80 hover:text-[#C5EF54] transition"
          >
            <ArrowLeft className="w-4 h-4" />
            Panele Dön
          </Link>
          <h1 className="text-xl font-extrabold text-[#F6F3EA]">
            Sınıf &amp; Öğrenci Başarı Raporları (5A / 5B)
          </h1>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8">
        <TeacherReportsClient rows={rows} />
      </div>
    </main>
  );
}
