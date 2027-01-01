import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import {
  buildIsolatedQuizQuestions,
  type QuizDirection,
  type StudyWordRow,
} from "@/lib/unit-study";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ subsectionId: string }> }
) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const { subsectionId } = await context.params;
  const rawDir = request.nextUrl.searchParams.get("direction");
  const direction: QuizDirection =
    rawDir === "en_to_tr" || rawDir === "tr_to_en" ? rawDir : "both";

  const admin = createSupabaseAdminClient();
  const { data: sub, error: subErr } = await admin
    .from("unit_subsections")
    .select("id, unit_id, code, title, order_index, is_published, units(id, title, order_index)")
    .eq("id", subsectionId)
    .eq("school_id", session.schoolId)
    .eq("is_published", true)
    .maybeSingle();

  if (subErr || !sub) {
    return NextResponse.json(
      { error: "Bu alt bölüm henüz yayınlanmamış veya bulunamadı." },
      { status: 404 }
    );
  }

  // Strictly ONLY approved words from THIS exact subsection
  const { data: words, error: wordsErr } = await admin
    .from("words")
    .select(
      "id, unit_id, subsection_id, english, turkish, phonetic, example_sentence, example_sentence_tr, difficulty"
    )
    .eq("school_id", session.schoolId)
    .eq("subsection_id", subsectionId)
    .eq("status", "approved")
    .order("created_at", { ascending: true });

  if (wordsErr) {
    return NextResponse.json({ error: wordsErr.message }, { status: 500 });
  }

  const wordList: StudyWordRow[] = (words ?? []).filter(
    (w) => w.english?.trim() && w.turkish?.trim()
  );

  // Build quiz questions STRICTLY isolated to this subsection
  const quizQuestions = buildIsolatedQuizQuestions({
    words: wordList,
    direction,
    questionCount: wordList.length,
  });

  const unitRel = sub.units as
    | { id: string; title: string; order_index: number }
    | { id: string; title: string; order_index: number }[]
    | null;
  const unitInfo = Array.isArray(unitRel) ? unitRel[0] : unitRel;

  return NextResponse.json({
    subsection: {
      id: sub.id,
      unitId: sub.unit_id,
      code: sub.code,
      title: sub.title,
      orderIndex: sub.order_index,
      unitTitle: unitInfo?.title ?? "Ünite",
      unitOrderIndex: unitInfo?.order_index ?? 0,
    },
    words: wordList,
    quizQuestions,
  });
}
