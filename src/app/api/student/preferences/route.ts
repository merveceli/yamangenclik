import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { isValidAvatarValue } from "@/lib/avatars";

interface PrefsPayload {
  soundEffects?: boolean;
  ttsSpeed?: "slow" | "normal";
  theme?: "cream" | "soft" | "contrast";
  fontSize?: "normal" | "large" | "xlarge";
  avatarUrl?: string | null;
}

function sanitizePrefs(
  raw: PrefsPayload | null | undefined,
  existingAvatarUrl?: string | null
) {
  const nextAvatar =
    raw?.avatarUrl !== undefined
      ? isValidAvatarValue(raw.avatarUrl)
        ? raw.avatarUrl.trim()
        : null
      : existingAvatarUrl && isValidAvatarValue(existingAvatarUrl)
        ? existingAvatarUrl.trim()
        : null;

  return {
    soundEffects:
      typeof raw?.soundEffects === "boolean" ? raw.soundEffects : true,
    ttsSpeed: raw?.ttsSpeed === "slow" ? "slow" : "normal",
    theme:
      raw?.theme === "soft" || raw?.theme === "contrast" ? raw.theme : "cream",
    fontSize:
      raw?.fontSize === "large" || raw?.fontSize === "xlarge"
        ? raw.fontSize
        : "normal",
    ...(nextAvatar ? { avatarUrl: nextAvatar } : {}),
  };
}

export async function GET() {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const { data: student } = await admin
    .from("students")
    .select("preferences")
    .eq("id", session.studentId)
    .single();

  const existing = (student?.preferences as PrefsPayload | null) ?? null;

  return NextResponse.json({
    preferences: sanitizePrefs(existing, existing?.avatarUrl ?? null),
  });
}

export async function POST(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  let body: { preferences?: PrefsPayload };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: current } = await admin
    .from("students")
    .select("preferences")
    .eq("id", session.studentId)
    .single();

  const existing = (current?.preferences as PrefsPayload | null) ?? null;
  const preferences = sanitizePrefs(
    body.preferences,
    existing?.avatarUrl ?? null
  );

  const { error } = await admin
    .from("students")
    .update({ preferences })
    .eq("id", session.studentId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, preferences });
}
