import { cookies } from "next/headers";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { deriveClassInfo } from "@/lib/auth/student-class";
import {
  STUDENT_COOKIE_NAME,
  signStudentSessionToken,
  verifyStudentSessionToken,
  type StudentSessionPayload,
} from "@/lib/auth/student-session-edge";

export {
  STUDENT_COOKIE_NAME,
  signStudentSessionToken,
  verifyStudentSessionToken,
  type StudentSessionPayload,
};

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
        "id, school_id, class_id, school_number, first_name, last_name, class_name, gender, is_active, classes!inner(id, name, is_active)"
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

    const { className, gender } = deriveClassInfo(
      student.class_name ?? classRecord.name,
      student.gender
    );

    return {
      ...payload,
      schoolNumber: student.school_number,
      firstName: student.first_name,
      lastName: student.last_name,
      className,
      gender,
    };
  } catch {
    return null;
  }
}
