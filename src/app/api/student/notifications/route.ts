import { NextResponse } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { getStudentNotificationFeed } from "@/lib/notifications";

export async function GET() {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const feed = await getStudentNotificationFeed(
    session.schoolId,
    session.studentId,
    session.classId
  );

  return NextResponse.json({
    notification: feed.poolNotification,
    feed,
  });
}
