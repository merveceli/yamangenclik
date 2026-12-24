import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { markStudentNotificationsRead } from "@/lib/notifications";

export async function POST(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  let body: { notificationIds?: string[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const ids = Array.isArray(body.notificationIds) ? body.notificationIds : [];
  if (ids.length === 0) {
    return NextResponse.json({ ok: true });
  }

  const result = await markStudentNotificationsRead(session.studentId, ids);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.error ?? "Bildirim okundu işaretlenemedi." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
