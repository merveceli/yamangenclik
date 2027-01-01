import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createActivityNotification } from "@/lib/notifications";
import {
  buildIsolatedQuizQuestions,
  isKarmaQuizDescription,
  parseKarmaQuizDescription,
  selectBalancedMixedWords,
  serializeKarmaQuizDescription,
  type QuizDirection,
  type StudyWordRow,
} from "@/lib/unit-study";

export async function GET() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const [classesRes, unitsRes, subsRes, wordsRes, actsRes] = await Promise.all([
    supabase
      .from("classes")
      .select("id, name, label")
      .eq("school_id", teacher.school_id)
      .order("name", { ascending: true }),
    supabase
      .from("units")
      .select("id, title, order_index")
      .eq("school_id", teacher.school_id)
      .order("order_index", { ascending: true }),
    supabase
      .from("unit_subsections")
      .select("id, unit_id, code, title, order_index, is_published")
      .eq("school_id", teacher.school_id)
      .order("order_index", { ascending: true }),
    supabase
      .from("words")
      .select("id, unit_id, subsection_id, english, turkish, status")
      .eq("school_id", teacher.school_id)
      .eq("status", "approved"),
    supabase
      .from("activities")
      .select(
        "id, title, description, type, target_class_ids, question_count, due_date, time_limit_sec, is_published, created_at, activity_submissions(id)"
      )
      .eq("school_id", teacher.school_id)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  const approvedWords = (wordsRes.data ?? []).filter(
    (w) => w.english?.trim() && w.turkish?.trim()
  );

  const countByUnit = new Map<string, number>();
  const countBySub = new Map<string, number>();
  const unassignedCountByUnit = new Map<string, number>();

  for (const w of approvedWords) {
    if (w.unit_id) {
      countByUnit.set(w.unit_id, (countByUnit.get(w.unit_id) ?? 0) + 1);
      if (!w.subsection_id) {
        unassignedCountByUnit.set(
          w.unit_id,
          (unassignedCountByUnit.get(w.unit_id) ?? 0) + 1
        );
      }
    }
    if (w.subsection_id) {
      countBySub.set(w.subsection_id, (countBySub.get(w.subsection_id) ?? 0) + 1);
    }
  }

  const subsections = subsRes.error
    ? []
    : (subsRes.data ?? []).map((s) => ({
        ...s,
        wordCount: countBySub.get(s.id) ?? 0,
      }));

  const units = (unitsRes.data ?? []).map((u) => ({
    ...u,
    totalWordCount: countByUnit.get(u.id) ?? 0,
    unassignedWordCount: unassignedCountByUnit.get(u.id) ?? 0,
    subsections: subsections.filter((s) => s.unit_id === u.id),
  }));

  const mixedQuizzes = (actsRes.data ?? [])
    .filter((a) => isKarmaQuizDescription(a.description))
    .map((a) => {
      const meta = parseKarmaQuizDescription(a.description);
      const subs = Array.isArray(a.activity_submissions)
        ? a.activity_submissions
        : [];
      return {
        id: a.id,
        title: a.title,
        type: a.type,
        questionCount: a.question_count,
        targetClassIds: a.target_class_ids ?? [],
        dueDate: a.due_date,
        timeLimitSec: a.time_limit_sec,
        isPublished: a.is_published,
        createdAt: a.created_at,
        submissionCount: subs.length,
        sourceSummary: meta?.sourceSummary ?? "",
        direction: meta?.direction ?? "both",
      };
    });

  return NextResponse.json({
    classes: classesRes.data ?? [],
    units,
    mixedQuizzes,
  });
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    title?: string;
    selectedUnitIds?: string[]; // full units selected (all words in unit)
    selectedSubsectionIds?: string[]; // specific subsections selected
    questionCount?: number;
    direction?: QuizDirection;
    targetClassIds?: string[];
    dueDate?: string | null;
    timeLimitSec?: number | null;
    isPublished?: boolean;
    notes?: string;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const title = body.title?.trim();
  const fullUnitIds = Array.from(
    new Set((body.selectedUnitIds ?? []).map((x) => String(x).trim()).filter(Boolean))
  );
  const subIds = Array.from(
    new Set((body.selectedSubsectionIds ?? []).map((x) => String(x).trim()).filter(Boolean))
  );

  if (!title) {
    return NextResponse.json({ error: "Çalışma başlığı zorunludur." }, { status: 400 });
  }
  if (fullUnitIds.length === 0 && subIds.length === 0) {
    return NextResponse.json(
      { error: "En az 1 ünite veya alt bölüm seçmelisiniz." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const [unitsRes, subsRes, wordsRes] = await Promise.all([
    supabase
      .from("units")
      .select("id, title")
      .eq("school_id", teacher.school_id),
    supabase
      .from("unit_subsections")
      .select("id, unit_id, code, is_published")
      .eq("school_id", teacher.school_id),
    supabase
      .from("words")
      .select("id, unit_id, subsection_id, english, turkish, status")
      .eq("school_id", teacher.school_id)
      .eq("status", "approved"),
  ]);

  const unitMap = new Map((unitsRes.data ?? []).map((u) => [u.id, u.title]));
  const subMap = new Map((subsRes.data ?? []).map((s) => [s.id, s]));
  const fullUnitSet = new Set(fullUnitIds);
  const subSet = new Set(subIds);
  const publishedSubIds = new Set(
    (subsRes.data ?? [])
      .filter((sub) => sub.is_published)
      .map((sub) => sub.id)
  );

  // Filter STRICTLY words belonging to selected full units OR selected subsections
  const pool: StudyWordRow[] = (wordsRes.data ?? []).filter((w) => {
    if (!w.english?.trim() || !w.turkish?.trim()) return false;
    if (w.unit_id && fullUnitSet.has(w.unit_id)) {
      return !w.subsection_id || publishedSubIds.has(w.subsection_id);
    }
    if (
      w.subsection_id &&
      subSet.has(w.subsection_id) &&
      publishedSubIds.has(w.subsection_id)
    ) {
      return true;
    }
    return false;
  });

  if (pool.length < 2) {
    return NextResponse.json(
      {
        error:
          pool.length === 0
            ? "Seçilen kaynaklarda onaylı/yayınlanmış kelime bulunamadı."
            : "Karma quiz oluşturmak için seçilen kaynaklarda en az 2 kelime olmalıdır.",
      },
      { status: 400 }
    );
  }

  const requestedCount = Math.max(
    2,
    Math.min(50, Math.round(Number(body.questionCount ?? 10)))
  );
  const balancedWords = selectBalancedMixedWords(pool, requestedCount);
  const direction: QuizDirection =
    body.direction === "en_to_tr" || body.direction === "tr_to_en"
      ? body.direction
      : "both";

  const generated = buildIsolatedQuizQuestions({
    words: balancedWords,
    direction,
    questionCount: balancedWords.length,
  });

  // Build readable source summary (e.g. "Unit 1 (1A, 1B) • Unit 2 (Tümü)")
  const summaryParts: string[] = [];
  for (const uid of fullUnitIds) {
    summaryParts.push(`${unitMap.get(uid) ?? "Ünite"} (Tümü)`);
  }
  const subsByUnit = new Map<string, string[]>();
  for (const sid of subIds) {
    const sub = subMap.get(sid);
    if (!sub || fullUnitSet.has(sub.unit_id)) continue;
    const list = subsByUnit.get(sub.unit_id) ?? [];
    list.push(sub.code);
    subsByUnit.set(sub.unit_id, list);
  }
  for (const [uid, codes] of subsByUnit.entries()) {
    summaryParts.push(`${unitMap.get(uid) ?? "Ünite"} (${codes.join(", ")})`);
  }
  const sourceSummary = summaryParts.join(" • ");

  const isPublished = body.isPublished !== false;
  const description = serializeKarmaQuizDescription(
    {
      unitIds: fullUnitIds,
      subsectionIds: subIds,
      direction,
      sourceSummary,
    },
    body.notes
  );

  const { data: activity, error: actErr } = await supabase
    .from("activities")
    .insert({
      school_id: teacher.school_id,
      teacher_id: teacher.id,
      title,
      description,
      type: "exam",
      target_class_ids: Array.isArray(body.targetClassIds)
        ? body.targetClassIds
        : [],
      question_count: generated.length,
      time_limit_sec:
        body.timeLimitSec && Number(body.timeLimitSec) > 0
          ? Math.round(Number(body.timeLimitSec))
          : null,
      due_date: body.dueDate || null,
      is_published: isPublished,
    })
    .select("id, title, question_count, is_published, created_at")
    .single();

  if (actErr || !activity) {
    return NextResponse.json(
      { error: actErr?.message ?? "Karma quiz kaydedilemedi." },
      { status: 500 }
    );
  }

  const questionRows = generated.map((q, idx) => ({
    activity_id: activity.id,
    word_id: q.wordId,
    question_type: "mcq" as const,
    prompt:
      q.direction === "en_to_tr"
        ? `"${q.prompt}" kelimesinin Türkçe anlamı nedir?`
        : `"${q.prompt}" anlamındaki İngilizce kelime hangisidir?`,
    options_json: q.options,
    correct_answer: q.correctAnswer,
    order_index: idx,
  }));

  const { error: qErr } = await supabase
    .from("activity_questions")
    .insert(questionRows);

  if (qErr) {
    return NextResponse.json({ error: qErr.message }, { status: 500 });
  }

  if (isPublished) {
    await createActivityNotification({
      schoolId: teacher.school_id,
      teacherId: teacher.id,
      teacherName: teacher.full_name,
      activityId: activity.id,
      activityTitle: title,
      activityType: "exam",
      targetClassIds: Array.isArray(body.targetClassIds)
        ? body.targetClassIds
        : [],
    });
  }

  return NextResponse.json({
    ok: true,
    activity,
    sourceSummary,
    questionCount: generated.length,
    availableWordCount: pool.length,
  });
}
