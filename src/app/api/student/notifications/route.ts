import { NextResponse } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { getStudentUnreadPoolNotification } from "@/lib/notifications";

export async function GET() {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const notification = await getStudentUnreadPoolNotification(
    session.schoolId,
    session.studentId
  );

  return NextResponse.json({ notification });
}
