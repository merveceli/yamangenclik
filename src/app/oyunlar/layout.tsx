import Link from "next/link";
import { ArrowLeft, Gamepad2, LogIn } from "lucide-react";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { deriveClassInfo } from "@/lib/auth/student-credentials";
import { getStudentNotificationFeed } from "@/lib/notifications";
import { getActiveLiveCompetitionForSchool } from "@/lib/live-competition";
import { isValidAvatarValue } from "@/lib/avatars";
import StudentShell from "@/components/StudentShell";

export const dynamic = "force-dynamic";

function GuestGamesShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F6F3EA] text-[#202020] flex flex-col">
      <header className="sticky top-0 z-30 h-[61px] bg-[#202020] text-[#F6F3EA] border-b border-white/10">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/"
              className="flex items-center gap-2.5 shrink-0 hover:opacity-90 transition-opacity"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/school/logo.png"
                alt="EngTeach"
                className="w-8 h-8 object-contain rounded-lg bg-white/10 p-1"
              />
              <span className="font-extrabold text-base tracking-tight text-white">
                ENG<span className="text-[#FF7139]">.</span>Teach
              </span>
            </Link>
            <span className="hidden sm:inline-block h-5 w-px bg-white/20" aria-hidden="true" />
            <Link
              href="/oyunlar"
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#C5EF54] hover:underline truncate"
            >
              <Gamepad2 size={16} />
              Oyunlar
            </Link>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/oyunlar"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-white/80 hover:text-white hover:bg-white/10 transition-colors"
            >
              <ArrowLeft size={14} />
              Tüm Oyunlar
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FF7139] text-[#202020] hover:bg-[#ff8554] text-xs font-black transition-colors"
            >
              <LogIn size={14} />
              Giriş Yap
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>
    </div>
  );
}

export default async function OyunlarLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getStudentSession();
  if (!session) {
    return <GuestGamesShell>{children}</GuestGamesShell>;
  }

  try {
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
      return <GuestGamesShell>{children}</GuestGamesShell>;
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
  } catch {
    return <GuestGamesShell>{children}</GuestGamesShell>;
  }
}
