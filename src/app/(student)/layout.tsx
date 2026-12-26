import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { deriveClassInfo } from "@/lib/auth/student-credentials";
import { getStudentNotificationFeed } from "@/lib/notifications";
import { getActiveLiveCompetitionForSchool } from "@/lib/live-competition";
import { isValidAvatarValue } from "@/lib/avatars";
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
  const [
    { data: student },
    initialNotificationFeed,
    initialActiveLiveSession,
  ] = await Promise.all([
    admin
      .from("students")
      .select(
        "id, school_number, first_name, last_name, class_name, gender, total_points, stars, preferences"
      )
      .eq("id", session.studentId)
      .single(),
    getStudentNotificationFeed(
      session.schoolId,
      session.studentId,
      session.classId
    ),
    getActiveLiveCompetitionForSchool(session.schoolId),
  ]);

  if (!student) {
    redirect("/");
  }

  const { className, gender } = deriveClassInfo(
    student.class_name ?? session.className,
    student.gender ?? session.gender
  );

  const rawAvatar =
    student.preferences &&
    typeof student.preferences === "object" &&
    "avatarUrl" in student.preferences
      ? (student.preferences as { avatarUrl?: unknown }).avatarUrl
      : null;
  const initialAvatarUrl = isValidAvatarValue(rawAvatar) ? rawAvatar : null;

  return (
    <StudentShell
      studentId={student.id}
      schoolId={session.schoolId}
      schoolNumber={student.school_number}
      firstName={student.first_name}
      lastName={student.last_name}
      className={className}
      gender={gender}
      totalPoints={student.total_points}
      stars={student.stars}
      initialAvatarUrl={initialAvatarUrl}
      initialPoolNotification={initialNotificationFeed.poolNotification}
      initialNotificationFeed={initialNotificationFeed}
      initialActiveLiveSession={initialActiveLiveSession}
    >
      {children}
    </StudentShell>
  );
}
