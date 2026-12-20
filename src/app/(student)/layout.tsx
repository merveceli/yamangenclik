import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import StudentShell from "@/components/StudentShell";

export default async function StudentLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getStudentSession();
  if (!session) {
    return (
      <StudentShell
        firstName="Aylin (Önizleme)"
        className="5-A"
        totalPoints={520}
      >
        {children}
      </StudentShell>
    );
  }

  const admin = createSupabaseAdminClient();
  const { data: student } = await admin
    .from("students")
    .select("first_name, total_points, stars")
    .eq("id", session.studentId)
    .single();

  if (!student) {
    redirect("/");
  }

  return (
    <StudentShell
      firstName={student.first_name}
      className={session.className}
      totalPoints={student.total_points}
    >
      {children}
    </StudentShell>
  );
}
