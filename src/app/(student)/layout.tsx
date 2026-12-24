import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { deriveClassInfo } from "@/lib/auth/student-credentials";
import { getStudentUnreadPoolNotification } from "@/lib/notifications";
import StudentShell from "@/components/StudentShell";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  const admin = createSupabaseAdminClient();
  const [{ data: student }, initialPoolNotification] = await Promise.all([
    admin
      .from("students")
      .select(
        "id, school_number, first_name, last_name, class_name, gender, total_points, stars"
      )
      .eq("id", session.studentId)
      .single(),
    getStudentUnreadPoolNotification(session.schoolId, session.studentId),
  ]);

  if (!student) {
    redirect("/");
  }

  const { className, gender } = deriveClassInfo(
    student.class_name ?? session.className,
    student.gender ?? session.gender
  );

  return (
    <StudentShell
      studentId={student.id}
      schoolNumber={student.school_number}
      firstName={student.first_name}
      lastName={student.last_name}
      className={className}
      gender={gender}
      totalPoints={student.total_points}
      stars={student.stars}
      initialPoolNotification={initialPoolNotification}
    >
      {children}
    </StudentShell>
  );
}
