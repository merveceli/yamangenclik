import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  deriveClassInfo,
  hashStudentPin,
  validateStudentPin,
} from "@/lib/auth/student-credentials";

export async function GET(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const classId = request.nextUrl.searchParams.get("classId");
  const gender = request.nextUrl.searchParams.get("gender");
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("students")
    .select(
      "id, class_id, class_name, gender, school_number, first_name, last_name, total_points, stars, mascot_level, is_active, classes(name, label)"
    )
    .eq("school_id", teacher.school_id)
    .order("school_number", { ascending: true });

  if (classId) {
    query = query.eq("class_id", classId);
  }
  if (gender === "Kız" || gender === "Erkek") {
    query = query.eq("gender", gender);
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
    className?: string;
    gender?: string;
    pin?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const classId = body.classId?.trim();
  const schoolNumber = body.schoolNumber?.trim();
  const firstName = body.firstName?.trim().toLocaleUpperCase("tr-TR");
  const lastName = body.lastName?.trim().toLocaleUpperCase("tr-TR");
  const pin = body.pin?.trim();

  if (!classId || !schoolNumber || !firstName || !lastName) {
    return NextResponse.json(
      { error: "Sınıf, okul numarası, ad ve soyad zorunludur." },
      { status: 400 }
    );
  }

  if (pin && !validateStudentPin(pin)) {
    return NextResponse.json(
      { error: "PIN girilecekse 4-6 rakamdan oluşmalıdır." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: cls } = await supabase
    .from("classes")
    .select("id, name")
    .eq("id", classId)
    .eq("school_id", teacher.school_id)
    .single();

  if (!cls) {
    return NextResponse.json(
      { error: "Seçilen sınıf öğretmen okuluna ait değil." },
      { status: 404 }
    );
  }

  const { className, gender } = deriveClassInfo(
    body.className ?? cls.name,
    body.gender
  );

  const payload: Record<string, unknown> = {
    school_id: teacher.school_id,
    class_id: classId,
    class_name: className,
    gender,
    school_number: schoolNumber,
    first_name: firstName,
    last_name: lastName,
    is_active: true,
  };

  if (pin) {
    payload.login_pin_hash = hashStudentPin(pin);
  }

  const { data, error } = await supabase
    .from("students")
    .upsert(payload, { onConflict: "class_id,school_number" })
    .select("id, class_id, class_name, gender, school_number, first_name, last_name")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, student: data });
}
