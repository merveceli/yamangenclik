import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import StudentFlashcardsHub from "@/components/flashcards/StudentFlashcardsHub";

export const dynamic = "force-dynamic";

export default async function StudentFlashcardsPage() {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  return <StudentFlashcardsHub />;
}
