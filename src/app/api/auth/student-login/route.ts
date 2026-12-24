import { NextResponse, type NextRequest } from "next/server";
import {
  createSupabaseAdminClient,
  isSupabaseConfigured,
} from "@/lib/supabase/server";
import {
  STUDENT_COOKIE_NAME,
  signStudentSessionToken,
} from "@/lib/auth/student-session";
import {
  deriveClassInfo,
  normalizeStudentName,
} from "@/lib/auth/student-credentials";

const MAX_ATTEMPTS = 15;
const LOCK_MINUTES = 5;

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "local";
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json(
      { error: "Sunucu veritabanı ayarları henüz tamamlanmamış." },
      { status: 503 }
    );
  }

  let body: {
    fullName?: string;
    firstName?: string;
    lastName?: string;
    schoolNumber?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Geçersiz istek formatı." },
      { status: 400 }
    );
  }

  const schoolNumber = String(body.schoolNumber ?? "").trim();
  const rawFullName = body.fullName
    ? String(body.fullName)
    : `${body.firstName ?? ""} ${body.lastName ?? ""}`;
  const normalizedInputName = normalizeStudentName(rawFullName);

  if (!schoolNumber || !normalizedInputName) {
    return NextResponse.json(
      { error: "Okul numarası ve ad soyad alanları zorunludur." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const ip = getClientIp(request);

  // Rate limit check
  const { data: attemptRow } = await admin
    .from("login_attempts")
    .select("attempt_count, locked_until")
    .eq("ip_address", ip)
    .maybeSingle();

  if (
    attemptRow?.locked_until &&
    new Date(attemptRow.locked_until).getTime() > Date.now()
  ) {
    return NextResponse.json(
      {
        error:
          "Çok fazla hatalı deneme yapıldı. Lütfen birkaç dakika bekleyip tekrar dene.",
      },
      { status: 429 }
    );
  }

  // Match strictly against real Supabase `students` table using Turkish-aware uppercase normalization
  const { data: candidates, error } = await admin
    .from("students")
    .select(
      "id, school_id, class_id, school_number, first_name, last_name, class_name, gender, total_points, stars, is_active, classes!inner(id, name, is_active)"
    )
    .eq("school_number", schoolNumber)
    .eq("is_active", true);

  const student = (candidates ?? []).find((candidate) => {
    const classRecord = Array.isArray(candidate.classes)
      ? candidate.classes[0]
      : candidate.classes;
    if (!classRecord?.is_active) return false;

    const candidateFullName = normalizeStudentName(
      `${candidate.first_name} ${candidate.last_name}`
    );
    return candidateFullName === normalizedInputName;
  });

  if (error || !student) {
    const nextCount = (attemptRow?.attempt_count ?? 0) + 1;
    const lockedUntil =
      nextCount >= MAX_ATTEMPTS
        ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000).toISOString()
        : null;

    await admin.from("login_attempts").upsert(
      {
        ip_address: ip,
        school_number: schoolNumber,
        attempt_count: nextCount,
        locked_until: lockedUntil,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "ip_address" }
    );

    return NextResponse.json(
      { error: "Okul numarası veya ad soyad eşleşmedi. Tekrar kontrol et." },
      { status: 401 }
    );
  }

  // Clear rate limit on success
  if (attemptRow) {
    await admin.from("login_attempts").delete().eq("ip_address", ip);
  }

  const classRecord = Array.isArray(student.classes)
    ? student.classes[0]
    : student.classes;

  const { className, gender } = deriveClassInfo(
    student.class_name ?? classRecord?.name,
    student.gender
  );

  // Record a new session row in public.student_sessions
  let sessionId: string | undefined;
  try {
    const fullName = `${student.first_name} ${student.last_name}`.trim();
    const { data: sessionRow, error: sessionError } = await admin
      .from("student_sessions")
      .insert({
        school_id: student.school_id,
        student_id: student.id,
        student_no: student.school_number,
        full_name: fullName,
        class_name: className,
        gender,
        login_at: new Date().toISOString(),
        logout_at: null,
      })
      .select("id")
      .single();

    if (sessionError) {
      console.error("student_sessions insert error:", sessionError.message);
    } else {
      sessionId = sessionRow?.id;
    }
  } catch (err) {
    console.error("student_sessions insert exception:", err);
  }

  const token = await signStudentSessionToken({
    studentId: student.id,
    schoolId: student.school_id,
    classId: student.class_id,
    className,
    gender,
    schoolNumber: student.school_number,
    firstName: student.first_name,
    lastName: student.last_name,
    sessionId,
  });

  const response = NextResponse.json({
    ok: true,
    student: {
      id: student.id,
      schoolNumber: student.school_number,
      firstName: student.first_name,
      lastName: student.last_name,
      className,
      gender,
      totalPoints: student.total_points,
      stars: student.stars,
    },
  });

  response.cookies.set(STUDENT_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}
