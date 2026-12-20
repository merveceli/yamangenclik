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
  normalizeStudentName,
  verifyStudentPin,
} from "@/lib/auth/student-credentials";

const MAX_ATTEMPTS = 10;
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
    firstName?: string;
    lastName?: string;
    schoolNumber?: string;
    pin?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Geçersiz istek formatı." },
      { status: 400 }
    );
  }

  const firstName = body.firstName?.trim();
  const lastName = body.lastName?.trim();
  const schoolNumber = body.schoolNumber?.trim();
  const pin = body.pin?.trim();

  if (!firstName || !lastName || !schoolNumber || !pin) {
    return NextResponse.json(
      { error: "Ad, soyad, okul numarası ve PIN zorunludur." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();
  const ip = getClientIp(request);

  // Check rate limit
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

  // Find candidate by school number, then enforce exact name and PIN server-side.
  const { data: candidates, error } = await admin
    .from("students")
    .select(
      "id, school_id, class_id, school_number, first_name, last_name, login_pin_hash, is_active, classes!inner(id, name, is_active)"
    )
    .eq("school_number", schoolNumber)
    .eq("is_active", true);

  const normalizedFirstName = normalizeStudentName(firstName);
  const normalizedLastName = normalizeStudentName(lastName);
  const student = (candidates ?? []).find((candidate) => {
    const classRecord = Array.isArray(candidate.classes)
      ? candidate.classes[0]
      : candidate.classes;
    return (
      classRecord?.is_active &&
      normalizeStudentName(candidate.first_name) === normalizedFirstName &&
      normalizeStudentName(candidate.last_name) === normalizedLastName &&
      verifyStudentPin(pin, candidate.login_pin_hash)
    );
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
      { error: "Bu sınıfta bu okul numarasına ait öğrenci bulunamadı." },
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

  const token = await signStudentSessionToken({
    studentId: student.id,
    schoolId: student.school_id,
    classId: student.class_id,
    className: classRecord?.name ?? "",
    schoolNumber: student.school_number,
    firstName: student.first_name,
  });

  const response = NextResponse.json({
    ok: true,
    student: {
      firstName: student.first_name,
      className: classRecord?.name ?? "",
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
