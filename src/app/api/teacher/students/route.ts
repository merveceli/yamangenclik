import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { hashStudentPin, validateStudentPin } from "@/lib/auth/student-credentials";

export async function GET(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const classId = request.nextUrl.searchParams.get("classId");
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("students")
    .select(
      "id, class_id, school_number, first_name, last_name, total_points, stars, mascot_level, is_active, classes(name, label)"
    )
    .eq("school_id", teacher.school_id)
    .order("school_number", { ascending: true });

  if (classId) {
    query = query.eq("class_id", classId);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ students: data ?? [] });
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    classId?: string;
    schoolNumber?: string;
    firstName?: string;
    lastName?: string;
    pin?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const classId = body.classId?.trim();
  const schoolNumber = body.schoolNumber?.trim();
  const firstName = body.firstName?.trim();
  const lastName = body.lastName?.trim();
  const pin = body.pin?.trim();

  if (!classId || !schoolNumber || !firstName || !lastName || !pin) {
    return NextResponse.json(
      { error: "Tüm alanlar zorunludur." },
      { status: 400 }
    );
  }

  if (!validateStudentPin(pin)) {
    return NextResponse.json(
      { error: "PIN 4-6 rakamdan oluşmalıdır." },
      { status: 400 }
    );
  }

  let loginPinHash: string;
  try {
    loginPinHash = hashStudentPin(pin);
  } catch {
    return NextResponse.json({ error: "PIN oluşturulamadı." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data: cls } = await supabase
    .from("classes")
    .select("id")
    .eq("id", classId)
    .eq("school_id", teacher.school_id)
    .single();

  if (!cls) {
    return NextResponse.json(
      { error: "Seçilen sınıf öğretmen okuluna ait değil." },
      { status: 404 }
    );
  }

  const { data, error } = await supabase
    .from("students")
    .upsert(
      {
        school_id: teacher.school_id,
        class_id: classId,
        school_number: schoolNumber,
        first_name: firstName,
        last_name: lastName,
        login_pin_hash: loginPinHash,
        is_active: true,
      },
      { onConflict: "class_id,school_number" }
    )
    .select("id, class_id, school_number, first_name, last_name")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, student: data });
}
