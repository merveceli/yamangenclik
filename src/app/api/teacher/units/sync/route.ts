import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { UNIT_LESSONS } from "@/data/unitLessons";
import { createVocabularyNotification } from "@/lib/notifications";

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let seedWords = false;
  try {
    const body = (await request.json()) as { seedWords?: boolean };
    seedWords = Boolean(body?.seedWords);
  } catch {
    seedWords = false;
  }

  const supabase = await createSupabaseServerClient();

  const { data: existingUnits, error: unitsErr } = await supabase
    .from("units")
    .select("id, title, order_index")
    .eq("school_id", teacher.school_id)
    .order("order_index", { ascending: true });

  if (unitsErr) {
    return NextResponse.json({ error: unitsErr.message }, { status: 500 });
  }

  const unitIdByNumber = new Map<number, string>();
  let createdUnitsCount = 0;

  for (const lesson of UNIT_LESSONS) {
    const match = (existingUnits ?? []).find(
      (u) =>
        u.order_index === lesson.number ||
        u.title.toLowerCase().includes(lesson.titleEn.toLowerCase()) ||
        u.title.toLowerCase().includes(lesson.titleTr.toLowerCase())
    );

    if (match) {
      unitIdByNumber.set(lesson.number, match.id);
    } else {
      const { data: inserted, error: insErr } = await supabase
        .from("units")
        .insert({
          school_id: teacher.school_id,
          grade_level: 5,
          title: `${lesson.number}. Ünite: ${lesson.titleEn} (${lesson.titleTr})`,
          description: `${lesson.vocabTopics.join(", ")} · Grammar: ${lesson.grammarTopicLabels.join(", ")}`,
          order_index: lesson.number,
        })
        .select("id")
        .single();

      if (insErr) {
        return NextResponse.json({ error: insErr.message }, { status: 500 });
      }
      if (inserted) {
        unitIdByNumber.set(lesson.number, inserted.id);
        createdUnitsCount += 1;
      }
    }
  }

  let addedWordsCount = 0;
  const insertedWordIds: string[] = [];

  if (seedWords) {
    const { data: existingWords } = await supabase
      .from("words")
      .select("english, unit_id")
      .eq("school_id", teacher.school_id);

    const existingKeys = new Set(
      (existingWords ?? []).map(
        (w) => `${w.unit_id ?? "none"}::${w.english.trim().toLowerCase()}`
      )
    );

    const rowsToInsert: Array<Record<string, unknown>> = [];

    for (const lesson of UNIT_LESSONS) {
      const unitId = unitIdByNumber.get(lesson.number);
      if (!unitId) continue;

      for (const vocab of lesson.vocabulary) {
        const key = `${unitId}::${vocab.en.trim().toLowerCase()}`;
        if (existingKeys.has(key)) continue;
        existingKeys.add(key);

        rowsToInsert.push({
          school_id: teacher.school_id,
          unit_id: unitId,
          english: vocab.en,
          turkish: vocab.tr,
          phonetic: vocab.phonetic ?? null,
          example_sentence: vocab.example ?? null,
          example_sentence_tr: vocab.exampleTr ?? null,
          memory_tip: `Konu: ${vocab.topic}`,
          difficulty: 1,
          status: "approved",
          created_by: teacher.id,
          approved_by: teacher.id,
        });
      }
    }

    if (rowsToInsert.length > 0) {
      // Insert in safe chunks of 60
      for (let i = 0; i < rowsToInsert.length; i += 60) {
        const chunk = rowsToInsert.slice(i, i + 60);
        const { data: insertedRows, error: wordErr } = await supabase
          .from("words")
          .insert(chunk)
          .select("id");
        if (wordErr) {
          return NextResponse.json({ error: wordErr.message }, { status: 500 });
        }
        addedWordsCount += insertedRows?.length ?? 0;
        for (const row of insertedRows ?? []) {
          insertedWordIds.push(row.id);
        }
      }

      if (addedWordsCount > 0) {
        void createVocabularyNotification({
          schoolId: teacher.school_id,
          teacherId: teacher.id,
          teacherName: teacher.full_name,
          wordIds: insertedWordIds.slice(0, 50),
          wordCount: addedWordsCount,
        });
      }
    }
  }

  const { data: allUnits } = await supabase
    .from("units")
    .select("id, title, description, grade_level, order_index")
    .eq("school_id", teacher.school_id)
    .order("order_index", { ascending: true });

  return NextResponse.json({
    ok: true,
    createdUnitsCount,
    addedWordsCount,
    units: allUnits ?? [],
  });
}
