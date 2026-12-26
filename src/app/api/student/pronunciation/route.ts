import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  evaluatePronunciation,
  PRONUNCIATION_XP_REWARD,
} from "@/lib/pronunciation";

const MAX_TEXT_LENGTH = 80;

export async function POST(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  let body: {
    word?: unknown;
    spokenText?: unknown;
    alternatives?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const targetWord = typeof body.word === "string" ? body.word.trim() : "";
  if (!targetWord || targetWord.length > MAX_TEXT_LENGTH) {
    return NextResponse.json(
      { error: "Geçerli bir hedef kelime gönderilmelidir." },
      { status: 400 }
    );
  }

  const candidates: string[] = [];
  if (typeof body.spokenText === "string" && body.spokenText.trim()) {
    candidates.push(body.spokenText.trim().slice(0, MAX_TEXT_LENGTH));
  }
  if (Array.isArray(body.alternatives)) {
    for (const item of body.alternatives.slice(0, 5)) {
      if (typeof item === "string" && item.trim()) {
        candidates.push(item.trim().slice(0, MAX_TEXT_LENGTH));
      }
    }
  }

  const evaluation = evaluatePronunciation(targetWord, candidates);
  let totalPoints: number | null = null;
  let awardedXp = 0;

  if (evaluation.status === "exact") {
    const admin = createSupabaseAdminClient();
    const { data: student, error: fetchError } = await admin
      .from("students")
      .select("total_points, mascot_xp, mascot_level, daily_word_goal")
      .eq("id", session.studentId)
      .single();

    if (fetchError || !student) {
      return NextResponse.json(
        { error: "Öğrenci puanı güncellenemedi." },
        { status: 500 }
      );
    }

    awardedXp = PRONUNCIATION_XP_REWARD;
    const nextPoints = Number(student.total_points ?? 0) + awardedXp;
    const nextMascotXp = Number(student.mascot_xp ?? 0) + awardedXp;
    const nextLevel = Math.max(1, Math.floor(nextMascotXp / 100) + 1);

    const { error: updateError } = await admin
      .from("students")
      .update({
        total_points: nextPoints,
        mascot_xp: nextMascotXp,
        mascot_level: nextLevel,
      })
      .eq("id", session.studentId);

    if (updateError) {
      return NextResponse.json(
        { error: "XP kaydedilemedi." },
        { status: 500 }
      );
    }

    totalPoints = nextPoints;

    const today = new Date().toISOString().slice(0, 10);
    const { data: daily } = await admin
      .from("daily_progress")
      .select("words_practiced")
      .eq("student_id", session.studentId)
      .eq("progress_date", today)
      .maybeSingle();

    const nextPracticed = Number(daily?.words_practiced ?? 0) + 1;
    await admin.from("daily_progress").upsert(
      {
        student_id: session.studentId,
        progress_date: today,
        words_practiced: nextPracticed,
        goal_completed: nextPracticed >= Number(student.daily_word_goal ?? 5),
      },
      { onConflict: "student_id,progress_date" }
    );
  }

  return NextResponse.json({
    ok: true,
    status: evaluation.status,
    spokenText: evaluation.normalizedSpoken || evaluation.spokenText,
    similarity: evaluation.similarity,
    xpEarned: awardedXp,
    totalPoints,
    feedback: evaluation.feedback,
  });
}
