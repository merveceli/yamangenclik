import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activities")
    .select(
      "id, title, description, type, target_class_ids, time_limit_sec, question_count, due_date, is_published, created_at, activity_submissions(id, score, student_id)"
    )
    .eq("school_id", teacher.school_id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ activities: data ?? [] });
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    title?: string;
    description?: string;
    type?: "study" | "game" | "homework" | "exam";
    targetClassIds?: string[];
    timeLimitSec?: number | null;
    questionCount?: number;
    unitId?: string | null;
    questionType?: "mcq" | "listening" | "fill_blank";
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const title = body.title?.trim();
  if (!title) {
    return NextResponse.json(
      { error: "Etkinlik başlığı zorunludur." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const qCount = Math.min(Math.max(Number(body.questionCount ?? 10), 3), 30);

  // Fetch approved words to auto-generate questions
  let wordsQuery = supabase
    .from("words")
    .select("id, english, turkish")
    .eq("school_id", teacher.school_id)
    .eq("status", "approved");

  if (body.unitId) {
    wordsQuery = wordsQuery.eq("unit_id", body.unitId);
  }

  const { data: words } = await wordsQuery;
  const pool = words ?? [];

  if (pool.length < 4) {
    return NextResponse.json(
      { error: "Soru oluşturmak için havuzda en az 4 onaylı kelime olmalıdır." },
      { status: 400 }
    );
  }

  const { data: activity, error: actErr } = await supabase
    .from("activities")
    .insert({
      school_id: teacher.school_id,
      teacher_id: teacher.id,
      title,
      description: body.description?.trim() || null,
      type: body.type ?? "exam",
      target_class_ids: body.targetClassIds ?? [],
      time_limit_sec: body.timeLimitSec ? Number(body.timeLimitSec) : null,
      question_count: Math.min(qCount, pool.length),
      is_published: true,
    })
    .select("*")
    .single();

  if (actErr || !activity) {
    return NextResponse.json(
      { error: actErr?.message ?? "Etkinlik oluşturulamadı." },
      { status: 500 }
    );
  }

  const selectedWords = [...pool]
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(qCount, pool.length));

  const qType = body.questionType ?? "mcq";
  const questions = selectedWords.map((w, idx) => {
    const distractors = pool
      .filter((p) => p.id !== w.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3)
      .map((d) => d.turkish);

    const options = [w.turkish, ...distractors].sort(() => Math.random() - 0.5);

    return {
      activity_id: activity.id,
      word_id: w.id,
      question_type: qType,
      prompt:
        qType === "fill_blank"
          ? `"${w.turkish}" kelimesinin İngilizcesini yazınız:`
          : w.english,
      options_json: qType === "fill_blank" ? null : options,
      correct_answer: qType === "fill_blank" ? w.english : w.turkish,
      order_index: idx,
    };
  });

  await supabase.from("activity_questions").insert(questions);

  return NextResponse.json({ ok: true, activity });
}
