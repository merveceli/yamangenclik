import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { deriveClassInfo } from "@/lib/auth/student-credentials";
import { DEFAULT_PREFERENCES, type StudentPreferences } from "@/lib/preferences";
import { isValidAvatarValue } from "@/lib/avatars";
import SettingsClient from "@/components/SettingsClient";

export const dynamic = "force-dynamic";

export default async function AyarlarPage() {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  const admin = createSupabaseAdminClient();
  const { data: student } = await admin
    .from("students")
    .select("first_name, last_name, class_name, gender, school_number, preferences")
    .eq("id", session.studentId)
    .single();

  const { className, gender } = deriveClassInfo(
    student?.class_name ?? session.className,
    student?.gender ?? session.gender
  );

  const rawPrefs =
    student?.preferences && typeof student.preferences === "object"
      ? (student.preferences as Partial<StudentPreferences>)
      : {};

  const validAvatar = isValidAvatarValue(rawPrefs.avatarUrl)
    ? rawPrefs.avatarUrl
    : null;

  const initialPreferences: StudentPreferences = {
    soundEffects:
      typeof rawPrefs.soundEffects === "boolean"
        ? rawPrefs.soundEffects
        : DEFAULT_PREFERENCES.soundEffects,
    ttsSpeed: rawPrefs.ttsSpeed === "slow" ? "slow" : "normal",
    theme:
      rawPrefs.theme === "soft" || rawPrefs.theme === "contrast"
        ? rawPrefs.theme
        : "cream",
    fontSize:
      rawPrefs.fontSize === "large" || rawPrefs.fontSize === "xlarge"
        ? rawPrefs.fontSize
        : "normal",
    ...(validAvatar ? { avatarUrl: validAvatar } : {}),
  };

  return (
    <SettingsClient
      studentName={`${student?.first_name ?? session.firstName} ${
        student?.last_name ?? session.lastName
      }`}
      gender={gender}
      classNameLabel={`${className} · ${gender}`}
      schoolNumber={student?.school_number ?? session.schoolNumber}
      initialPreferences={initialPreferences}
    />
  );
}
