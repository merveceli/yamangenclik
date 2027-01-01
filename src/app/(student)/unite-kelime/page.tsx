import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import UnitWordStudyClient from "@/components/UnitWordStudyClient";

export const dynamic = "force-dynamic";

export default async function StudentUnitWordStudyPage() {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }
  return <UnitWordStudyClient />;
}
