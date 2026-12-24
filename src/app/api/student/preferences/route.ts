import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

interface PrefsPayload {
  soundEffects?: boolean;
  ttsSpeed?: "slow" | "normal";
  theme?: "cream" | "soft" | "contrast";
  fontSize?: "normal" | "large" | "xlarge";
}

function sanitizePrefs(raw: PrefsPayload | null | undefined) {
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

  return NextResponse.json({
    preferences: sanitizePrefs(student?.preferences as PrefsPayload | null),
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

  const preferences = sanitizePrefs(body.preferences);

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("students")
    .update({ preferences })
    .eq("id", session.studentId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, preferences });
}
