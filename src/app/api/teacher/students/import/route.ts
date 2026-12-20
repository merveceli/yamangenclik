import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hashStudentPin, validateStudentPin } from "@/lib/auth/student-credentials";

interface ImportRow {
  schoolNumber: string;
  firstName: string;
  lastName: string;
  pin: string;
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: { classId?: string; students?: ImportRow[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const classId = body.classId?.trim();
  const rows = Array.isArray(body.students) ? body.students : [];

  if (!classId || rows.length === 0) {
    return NextResponse.json(
      { error: "Sınıf seçilmeli ve en az 1 öğrenci satırı gönderilmelidir." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();

  // Verify class belongs to teacher's school
  const { data: cls } = await supabase
    .from("classes")
    .select("id, school_id")
    .eq("id", classId)
    .eq("school_id", teacher.school_id)
    .single();

  if (!cls) {
    return NextResponse.json(
      { error: "Seçilen sınıf bulunamadı." },
      { status: 404 }
    );
  }

  const cleaned = rows
    .map((r) => {
      const schoolNumber = String(r.schoolNumber ?? "").trim();
      const firstName = String(r.firstName ?? "").trim();
      const lastName = String(r.lastName ?? "").trim();
      const pin = String(r.pin ?? "").trim();
      if (
        !schoolNumber ||
        !firstName ||
        !lastName ||
        !validateStudentPin(pin)
      ) {
        return null;
      }
      return {
        school_id: teacher.school_id,
        class_id: classId,
        school_number: schoolNumber,
        first_name: firstName,
        last_name: lastName,
        login_pin_hash: hashStudentPin(pin),
        is_active: true,
      };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  if (cleaned.length === 0) {
    return NextResponse.json(
      {
        error:
          "Geçerli öğrenci satırı bulunamadı (Okul No, Ad ve Soyad zorunludur).",
      },
      { status: 400 }
    );
  }

  const { data, error } = await supabase
    .from("students")
    .upsert(cleaned, { onConflict: "class_id,school_number" })
    .select("id");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    count: data?.length ?? cleaned.length,
  });
}
