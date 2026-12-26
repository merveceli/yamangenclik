import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createActivityNotification } from "@/lib/notifications";
import { isPronunciationPackDescription } from "@/lib/pronunciation-pack";

interface CustomWordInput {
  english: string;
  turkish: string;
}

const ASSIGNMENT_TYPE_MAP: Record<
  string,
  { dbType: "study" | "game" | "homework" | "exam"; qType: "mcq" | "listening" | "fill_blank" | "matching" }
> = {
  "Kelime ezberleme": { dbType: "study", qType: "mcq" },
  "Çoktan seçmeli test": { dbType: "exam", qType: "mcq" },
  "Kelime eşleştirme": { dbType: "homework", qType: "matching" },
  "Boşluk doldurma": { dbType: "homework", qType: "fill_blank" },
  "İngilizce-Türkçe çeviri": { dbType: "homework", qType: "fill_blank" },
  "Kelime tekrar çalışması": { dbType: "study", qType: "mcq" },
};

export async function GET() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activities")
    .select(
      "id, title, description, type, target_class_ids, time_limit_sec, question_count, due_date, is_published, created_at, activity_submissions(id, score, correct_count, wrong_count, student_id, completed_at, students(first_name, last_name, class_id, school_number))"
    )
    .eq("school_id", teacher.school_id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const visible = (data ?? []).filter(
    (a) => !isPronunciationPackDescription(a.description)
  );
  return NextResponse.json({ activities: visible });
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
    assignmentType?: string;
    targetClassIds?: string[];
    timeLimitSec?: number | null;
    questionCount?: number;
    unitId?: string | null;
    dueDate?: string | null;
    isPublished?: boolean;
    questionType?: "mcq" | "listening" | "fill_blank" | "matching";
    customWords?: CustomWordInput[];
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const title = body.title?.trim();
  if (!title) {
    return NextResponse.json(
      { error: "Ödev başlığı zorunludur." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const mapped = body.assignmentType
    ? ASSIGNMENT_TYPE_MAP[body.assignmentType]
    : undefined;
  const dbType = mapped?.dbType ?? body.type ?? "homework";
  const qType = mapped?.qType ?? body.questionType ?? "mcq";
  const isPublished = body.isPublished !== false;

  // Store optional assignmentType label prefix in description if not already present
  const rawDesc = body.description?.trim() || "";
  const description =
    body.assignmentType && !rawDesc.includes(`[${body.assignmentType}]`)
      ? `[${body.assignmentType}]${rawDesc ? ` ${rawDesc}` : ""}`
      : rawDesc || null;

  // Handle custom bulk words if provided
  const validCustomWords = (Array.isArray(body.customWords) ? body.customWords : [])
    .map((w) => ({
      english: String(w.english ?? "").trim(),
      turkish: String(w.turkish ?? "").trim(),
    }))
    .filter((w) => w.english.length > 0 && w.turkish.length > 0);

  let pool: Array<{ id: string; english: string; turkish: string }> = [];

  if (validCustomWords.length > 0) {
    const insertRows = validCustomWords.map((w) => ({
      school_id: teacher.school_id,
      unit_id: body.unitId || null,
      english: w.english,
      turkish: w.turkish,
      difficulty: 1,
      status: "approved",
      created_by: teacher.id,
      approved_by: teacher.id,
    }));

    const { data: insertedWords, error: wordErr } = await supabase
      .from("words")
      .insert(insertRows)
      .select("id, english, turkish");

    if (wordErr) {
      return NextResponse.json(
        { error: `Kelimeler kaydedilemedi: ${wordErr.message}` },
        { status: 500 }
      );
    }
    pool = insertedWords ?? [];
  } else {
    let wordsQuery = supabase
      .from("words")
      .select("id, english, turkish")
      .eq("school_id", teacher.school_id)
      .eq("status", "approved");

    if (body.unitId) {
      wordsQuery = wordsQuery.eq("unit_id", body.unitId);
    }

    const { data: words } = await wordsQuery;
    pool = words ?? [];
  }

  if (pool.length < 1 && isPublished) {
    return NextResponse.json(
      { error: "Yayınlamak için en az 1 kelime ekleyin veya onaylı kelime havuzundan ünite seçin." },
      { status: 400 }
    );
  }

  const qCount =
    validCustomWords.length > 0
      ? pool.length
      : Math.min(Math.max(Number(body.questionCount ?? 10), 1), Math.max(pool.length, 1));

  // Normalize YYYY-MM-DD due date to end of day in Turkey timezone (+03:00)
  const normalizedDueDate =
    body.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate.trim())
      ? `${body.dueDate.trim()}T23:59:59+03:00`
      : body.dueDate || null;

  const { data: activity, error: actErr } = await supabase
    .from("activities")
    .insert({
      school_id: teacher.school_id,
      teacher_id: teacher.id,
      title,
      description,
      type: dbType,
      target_class_ids: body.targetClassIds ?? [],
      time_limit_sec: body.timeLimitSec ? Number(body.timeLimitSec) : null,
      question_count: qCount,
      due_date: normalizedDueDate,
      is_published: isPublished,
    })
    .select("*")
    .single();

  if (actErr || !activity) {
    return NextResponse.json(
      { error: actErr?.message ?? "Ödev oluşturulamadı." },
      { status: 500 }
    );
  }

  if (pool.length > 0) {
    const selectedWords =
      validCustomWords.length > 0
        ? pool
        : [...pool].sort(() => Math.random() - 0.5).slice(0, qCount);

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
  }

  if (isPublished) {
    void createActivityNotification({
      schoolId: teacher.school_id,
      teacherId: teacher.id,
      teacherName: teacher.full_name,
      activityId: activity.id,
      title: activity.title,
      activityType: dbType,
    });
  }

  return NextResponse.json({
    ok: true,
    activity,
    addedWordCount: validCustomWords.length,
  });
}

export async function PATCH(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    id?: string;
    title?: string;
    description?: string | null;
    dueDate?: string | null;
    targetClassIds?: string[];
    isPublished?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  if (!body.id) {
    return NextResponse.json({ error: "Ödev ID gerekli." }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (typeof body.title === "string") updates.title = body.title.trim();
  if (body.description !== undefined)
    updates.description = body.description ? body.description.trim() : null;
  if (body.dueDate !== undefined) {
    updates.due_date =
      body.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(body.dueDate.trim())
        ? `${body.dueDate.trim()}T23:59:59+03:00`
        : body.dueDate || null;
  }
  if (Array.isArray(body.targetClassIds))
    updates.target_class_ids = body.targetClassIds;
  if (typeof body.isPublished === "boolean")
    updates.is_published = body.isPublished;

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("activities")
    .update(updates)
    .eq("id", body.id)
    .eq("school_id", teacher.school_id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, activity: data });
}

export async function DELETE(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Ödev ID gerekli." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("activities")
    .delete()
    .eq("id", id)
    .eq("school_id", teacher.school_id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
