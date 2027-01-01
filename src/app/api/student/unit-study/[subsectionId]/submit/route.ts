import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

interface AnswerEntry {
  wordId: string;
  isCorrect: boolean;
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ subsectionId: string }> }
) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const { subsectionId } = await context.params;
  let body: {
    answers?: AnswerEntry[];
    durationSec?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { data: sub } = await admin
    .from("unit_subsections")
    .select("id, school_id, is_published")
    .eq("id", subsectionId)
    .eq("school_id", session.schoolId)
    .eq("is_published", true)
    .maybeSingle();

  if (!sub) {
    return NextResponse.json(
      { error: "Bu alt bölüm bulunamadı veya yayınlanmamış." },
      { status: 404 }
    );
  }

  const validAnswers = (Array.isArray(body.answers) ? body.answers : [])
    .filter((a) => a && typeof a.wordId === "string" && a.wordId.trim())
    .map((a) => ({
      wordId: a.wordId.trim(),
      isCorrect: Boolean(a.isCorrect),
    }));

  if (validAnswers.length === 0) {
    return NextResponse.json(
      { error: "En az 1 cevap gönderilmelidir." },
      { status: 400 }
    );
  }

  // Verify submitted wordIds belong to THIS exact subsection
  const { data: subWords } = await admin
    .from("words")
    .select("id")
    .eq("school_id", session.schoolId)
    .eq("subsection_id", subsectionId)
    .eq("status", "approved");

  const allowedIds = new Set((subWords ?? []).map((w) => w.id));
  const checked = validAnswers.filter((a) => allowedIds.has(a.wordId));
  if (checked.length === 0) {
    return NextResponse.json({ error: "Geçerli cevap bulunamadı." }, { status: 400 });
  }

  const correctCount = checked.filter((a) => a.isCorrect).length;
  const wrongCount = checked.length - correctCount;
  const successRate = Math.round((correctCount / checked.length) * 100);
  const durationSec = Math.max(0, Math.min(3600, Math.round(Number(body.durationSec ?? 0))));
  const score = successRate;

  // Record in existing game_sessions table (game_mode = 'word_test')
  const { data: gs } = await admin
    .from("game_sessions")
    .insert({
      student_id: session.studentId,
      game_mode: "word_test",
      score,
      correct_count: correctCount,
      wrong_count: wrongCount,
      duration_sec: durationSec,
    })
    .select("id")
    .single();

  if (gs?.id) {
    await admin.from("game_answers").insert(
      checked.map((a) => ({
        session_id: gs.id,
        student_id: session.studentId,
        word_id: a.wordId,
        is_correct: a.isCorrect,
      }))
    );
  }

  // Update spaced repetition student_word_progress softly
  const nowIso = new Date().toISOString();
  for (const ans of checked) {
    const { data: existing } = await admin
      .from("student_word_progress")
      .select("id, mastery_level, correct_count, wrong_count, consecutive_correct")
      .eq("student_id", session.studentId)
      .eq("word_id", ans.wordId)
      .maybeSingle();

    if (existing) {
      const nextCorrect = Number(existing.correct_count ?? 0) + (ans.isCorrect ? 1 : 0);
      const nextWrong = Number(existing.wrong_count ?? 0) + (ans.isCorrect ? 0 : 1);
      const nextStreak = ans.isCorrect ? Number(existing.consecutive_correct ?? 0) + 1 : 0;
      const nextMastery = ans.isCorrect
        ? Math.min(5, Number(existing.mastery_level ?? 0) + 1)
        : Math.max(0, Number(existing.mastery_level ?? 0) - 1);
      await admin
        .from("student_word_progress")
        .update({
          mastery_level: nextMastery,
          correct_count: nextCorrect,
          wrong_count: nextWrong,
          consecutive_correct: nextStreak,
          needs_review: !ans.isCorrect,
          last_practiced_at: nowIso,
        })
        .eq("id", existing.id);
    } else {
      await admin.from("student_word_progress").insert({
        student_id: session.studentId,
        word_id: ans.wordId,
        mastery_level: ans.isCorrect ? 1 : 0,
        correct_count: ans.isCorrect ? 1 : 0,
        wrong_count: ans.isCorrect ? 0 : 1,
        consecutive_correct: ans.isCorrect ? 1 : 0,
        needs_review: !ans.isCorrect,
        first_learned_at: ans.isCorrect ? nowIso : null,
        last_practiced_at: nowIso,
      });
    }
  }

  // Softly reward XP & stars
  const pointsEarned = Math.min(150, correctCount * 10);
  const starsEarned = Math.min(5, Math.max(1, Math.floor(correctCount / 2)));
  if (pointsEarned > 0) {
    const { data: student } = await admin
      .from("students")
      .select("total_points, stars, mascot_xp")
      .eq("id", session.studentId)
      .maybeSingle();

    if (student) {
      const nextXp = Number(student.mascot_xp ?? 0) + pointsEarned;
      const nextLevel = Math.max(1, Math.floor(nextXp / 100) + 1);
      await admin
        .from("students")
        .update({
          total_points: Number(student.total_points ?? 0) + pointsEarned,
          stars: Number(student.stars ?? 0) + starsEarned,
          mascot_xp: nextXp,
          mascot_level: nextLevel,
        })
        .eq("id", session.studentId);
    }
  }

  return NextResponse.json({
    ok: true,
    correctCount,
    wrongCount,
    totalCount: checked.length,
    successRate,
    pointsEarned,
    starsEarned,
  });
}
