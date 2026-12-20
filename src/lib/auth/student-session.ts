import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export const STUDENT_COOKIE_NAME = "elp_student_session";

export interface StudentSessionPayload {
  studentId: string;
  schoolId: string;
  classId: string;
  className: string;
  schoolNumber: string;
  firstName: string;
}

function getSecretKey(): Uint8Array {
  const secret =
    process.env.STUDENT_SESSION_SECRET ||
    "dev-only-insecure-secret-change-in-production";
  return new TextEncoder().encode(secret);
}

export async function signStudentSessionToken(
  payload: StudentSessionPayload
): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSecretKey());
}

export async function verifyStudentSessionToken(
  token: string
): Promise<StudentSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (
      typeof payload.studentId !== "string" ||
      typeof payload.classId !== "string" ||
      typeof payload.schoolNumber !== "string"
    ) {
      return null;
    }
    return {
      studentId: payload.studentId,
      schoolId: String(payload.schoolId ?? ""),
      classId: payload.classId,
      className: String(payload.className ?? ""),
      schoolNumber: payload.schoolNumber,
      firstName: String(payload.firstName ?? ""),
    };
  } catch {
    return null;
  }
}

export async function getStudentSession(): Promise<StudentSessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(STUDENT_COOKIE_NAME)?.value;
  if (!token) return null;
  const payload = await verifyStudentSessionToken(token);
  if (!payload) return null;

  try {
    const admin = createSupabaseAdminClient();
    const { data: student } = await admin
      .from("students")
      .select(
        "id, school_id, class_id, school_number, first_name, is_active, classes!inner(id, name, is_active)"
      )
      .eq("id", payload.studentId)
      .eq("school_id", payload.schoolId)
      .eq("class_id", payload.classId)
      .eq("is_active", true)
      .maybeSingle();

    if (!student) return null;
    const classRecord = Array.isArray(student.classes)
      ? student.classes[0]
      : student.classes;
    if (!classRecord?.is_active) return null;

    return {
      ...payload,
      schoolNumber: student.school_number,
      firstName: student.first_name,
      className: classRecord.name,
    };
  } catch {
    return null;
  }
}
