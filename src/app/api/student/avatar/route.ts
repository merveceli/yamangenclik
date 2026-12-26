import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { isValidAvatarValue } from "@/lib/avatars";

export async function POST(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  let body: { avatarUrl?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  if (!isValidAvatarValue(body.avatarUrl)) {
    return NextResponse.json(
      { error: "Lütfen geçerli bir avatar seç veya daha küçük bir fotoğraf yükle." },
      { status: 400 }
    );
  }

  const cleanAvatar = body.avatarUrl.trim();
  const admin = createSupabaseAdminClient();

  const { data: student, error: fetchError } = await admin
    .from("students")
    .select("preferences")
    .eq("id", session.studentId)
    .single();

  if (fetchError || !student) {
    return NextResponse.json({ error: "Öğrenci bulunamadı." }, { status: 404 });
  }

  const existingPrefs =
    student.preferences && typeof student.preferences === "object"
      ? (student.preferences as Record<string, unknown>)
      : {};

  const nextPreferences = {
    ...existingPrefs,
    avatarUrl: cleanAvatar,
  };

  const { error: updateError } = await admin
    .from("students")
    .update({ preferences: nextPreferences })
    .eq("id", session.studentId);

  if (updateError) {
    return NextResponse.json(
      { error: "Profil resmi kaydedilemedi. Lütfen tekrar dene." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, avatarUrl: cleanAvatar });
}
