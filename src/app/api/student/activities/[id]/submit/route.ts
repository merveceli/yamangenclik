import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const { id: activityId } = await context.params;
  let body: { answers?: Record<string, string> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const answers = body.answers ?? {};
  const admin = createSupabaseAdminClient();

  const { data: questions } = await admin
    .from("activity_questions")
    .select("id, correct_answer")
    .eq("activity_id", activityId);

  if (!questions || questions.length === 0) {
    return NextResponse.json({ error: "Sorular bulunamadı." }, { status: 404 });
  }

  let correctCount = 0;
  for (const q of questions) {
    const given = String(answers[q.id] ?? "").trim().toLowerCase();
    const expected = q.correct_answer.trim().toLowerCase();
    if (given && given === expected) {
      correctCount++;
    }
  }

  const wrongCount = questions.length - correctCount;
  const score = Math.round((correctCount / questions.length) * 100);

  const { error } = await admin.from("activity_submissions").upsert(
    {
      activity_id: activityId,
      student_id: session.studentId,
      score,
      correct_count: correctCount,
      wrong_count: wrongCount,
      answers_json: answers,
      completed_at: new Date().toISOString(),
    },
    { onConflict: "activity_id,student_id" }
  );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // Reward student points
  const pointsEarned = correctCount * 10;
  const { data: student } = await admin
    .from("students")
    .select("total_points, stars")
    .eq("id", session.studentId)
    .single();

  if (student) {
    await admin
      .from("students")
      .update({
        total_points: student.total_points + pointsEarned,
        stars: student.stars + Math.max(1, Math.floor(correctCount / 2)),
      })
      .eq("id", session.studentId);
  }

  return NextResponse.json({
    ok: true,
    score,
    correctCount,
    wrongCount,
    pointsEarned,
  });
}
