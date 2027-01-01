import { redirect } from "next/navigation";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import TeacherMixedQuizBuilder from "@/components/TeacherMixedQuizBuilder";

export const dynamic = "force-dynamic";

export default async function TeacherKarmaQuizPage() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    redirect("/ogretmen/giris");
  }

  return <TeacherMixedQuizBuilder />;
}
