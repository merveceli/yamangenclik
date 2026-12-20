import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();

  const [{ data: words }, { data: progress }] = await Promise.all([
    admin
      .from("words")
      .select(
        "id, english, turkish, phonetic, example_sentence, example_sentence_tr, memory_tip, audio_url, difficulty, unit_id, units(title)"
      )
      .eq("school_id", session.schoolId)
      .eq("status", "approved")
      .order("created_at", { ascending: false }),
    admin
      .from("student_word_progress")
      .select(
        "word_id, mastery_level, correct_count, wrong_count, is_favorite, needs_review, first_learned_at, last_practiced_at, next_review_at"
      )
      .eq("student_id", session.studentId),
  ]);

  const progressMap = new Map(
    (progress ?? []).map((p) => [p.word_id, p])
  );

  const items = (words ?? []).map((w) => ({
    ...w,
    progress: progressMap.get(w.id) ?? null,
  }));

  return NextResponse.json({ items });
}

export async function PATCH(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  let body: {
    wordId?: string;
    isFavorite?: boolean;
    needsReview?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  if (!body.wordId) {
    return NextResponse.json({ error: "wordId gerekli." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const updates: Record<string, unknown> = {
    student_id: session.studentId,
    word_id: body.wordId,
  };
  if (typeof body.isFavorite === "boolean") updates.is_favorite = body.isFavorite;
  if (typeof body.needsReview === "boolean")
    updates.needs_review = body.needsReview;

  const { error } = await admin
    .from("student_word_progress")
    .upsert(updates, { onConflict: "student_id,word_id" });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
