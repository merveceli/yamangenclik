import { redirect } from "next/navigation";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import TeacherQuickPublish from "@/components/TeacherQuickPublish";

export const dynamic = "force-dynamic";

export default async function TeacherQuickPublishPage() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    redirect("/ogretmen/giris");
  }
  return <TeacherQuickPublish />;
}
