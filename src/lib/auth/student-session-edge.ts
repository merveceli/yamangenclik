import { SignJWT, jwtVerify } from "jose";
import { deriveClassInfo } from "@/lib/auth/student-class";

export const STUDENT_COOKIE_NAME = "elp_student_session";

export interface StudentSessionPayload {
  studentId: string;
  schoolId: string;
  classId: string;
  className: string; // '5A' | '5B'
  gender: string; // 'Kız' | 'Erkek'
  schoolNumber: string;
  firstName: string;
  lastName: string;
  sessionId?: string;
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
    const { className, gender } = deriveClassInfo(
      String(payload.className ?? ""),
      String(payload.gender ?? "")
    );
    return {
      studentId: payload.studentId,
      schoolId: String(payload.schoolId ?? ""),
      classId: payload.classId,
      className,
      gender,
      schoolNumber: payload.schoolNumber,
      firstName: String(payload.firstName ?? ""),
      lastName: String(payload.lastName ?? ""),
      sessionId:
        typeof payload.sessionId === "string" ? payload.sessionId : undefined,
    };
  } catch {
    return null;
  }
}
