import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

interface StoredAttempt {
  attempt: number;
  score: number;
  correctCount: number;
  wrongCount: number;
  durationSec: number;
  completedAt: string;
}

interface StoredSubmissionPayload {
  attemptCount?: number;
  lastDurationSec?: number;
  bestScore?: number;
  gameSlug?: string;
  attempts?: StoredAttempt[];
}

export async function POST(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ skipped: true, reason: "unauthenticated" });
  }

  let body: {
    activityId?: string;
    gameSlug?: string;
    score?: number;
    correctCount?: number;
    wrongCount?: number;
    durationSec?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const activityId = body.activityId?.trim();
  if (!activityId) {
    return NextResponse.json(
      { error: "Oyun ID gerekli." },
      { status: 400 }
    );
  }

  const correctCount = Math.max(0, Math.min(500, Math.round(Number(body.correctCount ?? 0))));
  const wrongCount = Math.max(0, Math.min(500, Math.round(Number(body.wrongCount ?? 0))));
  const durationSec = Math.max(0, Math.min(3600, Math.round(Number(body.durationSec ?? 0))));
  const rawScore = Number(body.score ?? correctCount * 10);
  const score = Math.max(0, Math.min(100000, Math.round(Number.isFinite(rawScore) ? rawScore : 0)));

  const admin = createSupabaseAdminClient();
  const { data: activity, error: actErr } = await admin
    .from("activities")
    .select("id, school_id, type, is_published")
    .eq("id", activityId)
    .eq("school_id", session.schoolId)
    .eq("type", "game")
    .eq("is_published", true)
    .maybeSingle();

  if (actErr || !activity) {
    return NextResponse.json(
      { error: "Oyun ödevi bulunamadı." },
      { status: 404 }
    );
  }

  const { data: existing } = await admin
    .from("activity_submissions")
    .select("id, score, correct_count, wrong_count, answers_json")
    .eq("activity_id", activityId)
    .eq("student_id", session.studentId)
    .maybeSingle();

  const prevMeta = (existing?.answers_json ?? {}) as StoredSubmissionPayload;
  const prevAttempts = Array.isArray(prevMeta.attempts) ? prevMeta.attempts : [];
  const nextAttemptNumber = Number(prevMeta.attemptCount ?? prevAttempts.length) + 1;
  const nowIso = new Date().toISOString();

  const newAttempt: StoredAttempt = {
    attempt: nextAttemptNumber,
    score,
    correctCount,
    wrongCount,
    durationSec,
    completedAt: nowIso,
  };

  const nextBestScore = Math.max(
    score,
    Number(existing?.score ?? 0),
    Number(prevMeta.bestScore ?? 0)
  );

  const answersJson: StoredSubmissionPayload = {
    attemptCount: nextAttemptNumber,
    lastDurationSec: durationSec,
    bestScore: nextBestScore,
    gameSlug: typeof body.gameSlug === "string" ? body.gameSlug.slice(0, 64) : undefined,
    attempts: [...prevAttempts.slice(-24), newAttempt],
  };

  const { error: upsertErr } = await admin
    .from("activity_submissions")
    .upsert(
      {
        activity_id: activityId,
        student_id: session.studentId,
        score,
        correct_count: correctCount,
        wrong_count: wrongCount,
        answers_json: answersJson,
        completed_at: nowIso,
      },
      { onConflict: "activity_id,student_id" }
    );

  if (upsertErr) {
    return NextResponse.json({ error: upsertErr.message }, { status: 500 });
  }

  // Reward XP & stars softly (cap per-submission XP so repeated spam doesn't break leaderboard)
  const xpEarned = Math.min(200, Math.max(0, correctCount * 10));
  const starsEarned = Math.min(5, Math.max(1, Math.floor(correctCount / 2)));

  if (xpEarned > 0) {
    const { data: student } = await admin
      .from("students")
      .select("total_points, stars, mascot_xp")
      .eq("id", session.studentId)
      .maybeSingle();

    if (student) {
      const nextXp = Number(student.mascot_xp ?? 0) + xpEarned;
      const nextLevel = Math.max(1, Math.floor(nextXp / 100) + 1);
      await admin
        .from("students")
        .update({
          total_points: Number(student.total_points ?? 0) + xpEarned,
          stars: Number(student.stars ?? 0) + starsEarned,
          mascot_xp: nextXp,
          mascot_level: nextLevel,
        })
        .eq("id", session.studentId);
    }
  }

  return NextResponse.json({
    ok: true,
    attemptCount: nextAttemptNumber,
    bestScore: nextBestScore,
    xpEarned,
    starsEarned,
  });
}
