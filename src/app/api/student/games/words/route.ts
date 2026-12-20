import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const limitParam = Number(request.nextUrl.searchParams.get("limit") ?? "8");
  const limit = Math.min(Math.max(limitParam, 4), 20);

  const admin = createSupabaseAdminClient();

  const [{ data: words }, { data: progress }] = await Promise.all([
    admin
      .from("words")
      .select(
        "id, english, turkish, phonetic, example_sentence, memory_tip, audio_url, difficulty"
      )
      .eq("school_id", session.schoolId)
      .eq("status", "approved"),
    admin
      .from("student_word_progress")
      .select("word_id, next_review_at, mastery_level, needs_review")
      .eq("student_id", session.studentId),
  ]);

  const allWords = words ?? [];
  if (allWords.length === 0) {
    return NextResponse.json({ words: [], distractors: [] });
  }

  const now = Date.now();
  const progMap = new Map((progress ?? []).map((p) => [p.word_id, p]));

  // Prioritize: 1) needs_review or due for review, 2) unseen words, 3) others
  const sorted = [...allWords].sort((a, b) => {
    const pa = progMap.get(a.id);
    const pb = progMap.get(b.id);
    const aDue = pa
      ? pa.needs_review || new Date(pa.next_review_at).getTime() <= now
        ? 0
        : 2
      : 1;
    const bDue = pb
      ? pb.needs_review || new Date(pb.next_review_at).getTime() <= now
        ? 0
        : 2
      : 1;
    if (aDue !== bDue) return aDue - bDue;
    return Math.random() - 0.5;
  });

  return NextResponse.json({
    words: sorted.slice(0, limit),
    distractors: allWords.map((w) => ({
      id: w.id,
      english: w.english,
      turkish: w.turkish,
    })),
  });
}
