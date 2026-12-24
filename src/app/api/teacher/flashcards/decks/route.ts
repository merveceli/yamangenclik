import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  extractUnitTitle,
  type TeacherAssignmentSummary,
  type TeacherDeckCardInput,
  type TeacherDeckSummary,
} from "@/lib/flashcards/types";

export async function GET() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const [{ data: decks, error }, { data: classes }, { data: students }] =
    await Promise.all([
      supabase
        .from("flashcard_decks")
        .select(
          "id, teacher_id, unit_id, title, description, topic_label, is_archived, created_at, updated_at, units(title), teachers(full_name), flashcards(id), flashcard_assignments(id, deck_id, target_type, target_class_ids, target_student_ids, instructions, starts_at, due_date, is_active, created_at)"
        )
        .eq("school_id", teacher.school_id)
        .order("updated_at", { ascending: false }),
      supabase
        .from("classes")
        .select("id, name, label")
        .eq("school_id", teacher.school_id),
      supabase
        .from("students")
        .select("id, first_name, last_name, class_name")
        .eq("school_id", teacher.school_id),
    ]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const classMap = new Map(
    (classes ?? []).map((c) => [c.id, c.label ? `${c.name} (${c.label})` : c.name])
  );
  const studentMap = new Map(
    (students ?? []).map((s) => [
      s.id,
      `${s.first_name} ${s.last_name}${s.class_name ? ` (${s.class_name})` : ""}`,
    ])
  );

  const items: TeacherDeckSummary[] = (decks ?? []).map((deck) => {
    const teacherRel = Array.isArray(deck.teachers)
      ? deck.teachers[0]
      : deck.teachers;
    const cardsArr = Array.isArray(deck.flashcards) ? deck.flashcards : [];
    const assignArr = Array.isArray(deck.flashcard_assignments)
      ? deck.flashcard_assignments
      : [];

    const assignments: TeacherAssignmentSummary[] = assignArr.map((a) => {
      const targetLabels: string[] = [];
      if (a.target_type === "both_classes") {
        targetLabels.push("5A ve 5B (Her İki Sınıf)");
      } else {
        for (const cid of a.target_class_ids ?? []) {
          targetLabels.push(classMap.get(cid) ?? "Sınıf");
        }
        for (const sid of a.target_student_ids ?? []) {
          targetLabels.push(studentMap.get(sid) ?? "Öğrenci");
        }
      }

      return {
        id: a.id,
        deckId: a.deck_id,
        targetType: a.target_type,
        targetClassIds: a.target_class_ids ?? [],
        targetStudentIds: a.target_student_ids ?? [],
        targetLabels,
        instructions: a.instructions,
        startsAt: a.starts_at,
        dueDate: a.due_date,
        isActive: a.is_active,
        createdAt: a.created_at,
      };
    });

    return {
      id: deck.id,
      teacherId: deck.teacher_id,
      isOwner: deck.teacher_id === teacher.id,
      teacherName: teacherRel?.full_name ?? teacher.full_name,
      title: deck.title,
      description: deck.description,
      unitId: deck.unit_id,
      unitTitle: extractUnitTitle(deck.units) ?? deck.topic_label ?? null,
      topicLabel: deck.topic_label,
      isArchived: deck.is_archived,
      cardCount: cardsArr.length,
      assignmentCount: assignments.length,
      activeAssignmentCount: assignments.filter((a) => a.isActive).length,
      createdAt: deck.created_at,
      updatedAt: deck.updated_at,
      assignments,
    };
  });

  return NextResponse.json({ decks: items });
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    title?: string;
    description?: string | null;
    unitId?: string | null;
    topicLabel?: string | null;
    cards?: TeacherDeckCardInput[];
    addNewWordsToPool?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const title = body.title?.trim();
  if (!title) {
    return NextResponse.json(
      { error: "Deste adı zorunludur." },
      { status: 400 }
    );
  }

  const rawCards = Array.isArray(body.cards) ? body.cards : [];
  const validCards = rawCards.filter(
    (c) => c.english?.trim() && c.turkish?.trim()
  );

  if (validCards.length === 0) {
    return NextResponse.json(
      { error: "En az bir geçerli flash kart (İngilizce ve Türkçe) eklemelisiniz." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();

  const { data: deck, error: deckErr } = await supabase
    .from("flashcard_decks")
    .insert({
      school_id: teacher.school_id,
      teacher_id: teacher.id,
      unit_id: body.unitId || null,
      title,
      description: body.description?.trim() || null,
      topic_label: body.topicLabel?.trim() || null,
      is_archived: false,
    })
    .select("*")
    .single();

  if (deckErr || !deck) {
    return NextResponse.json(
      { error: deckErr?.message ?? "Deste oluşturulamadı." },
      { status: 500 }
    );
  }

  // Optionally add brand-new cards (without wordId) to the shared vocabulary pool
  const resolvedWordIds = new Map<number, string | null>();
  for (let i = 0; i < validCards.length; i++) {
    const c = validCards[i];
    if (c.wordId) {
      resolvedWordIds.set(i, c.wordId);
      continue;
    }

    if (body.addNewWordsToPool) {
      const { data: existingWord } = await supabase
        .from("words")
        .select("id")
        .eq("school_id", teacher.school_id)
        .ilike("english", c.english.trim())
        .maybeSingle();

      if (existingWord) {
        resolvedWordIds.set(i, existingWord.id);
      } else {
        const { data: newWord } = await supabase
          .from("words")
          .insert({
            school_id: teacher.school_id,
            unit_id: body.unitId || null,
            english: c.english.trim(),
            turkish: c.turkish.trim(),
            phonetic: c.phonetic?.trim() || null,
            example_sentence: c.exampleSentence?.trim() || null,
            example_sentence_tr: c.exampleSentenceTr?.trim() || null,
            image_url: c.imageUrl?.trim() || null,
            status: "approved",
            created_by: teacher.id,
            approved_by: teacher.id,
          })
          .select("id")
          .single();
        resolvedWordIds.set(i, newWord?.id ?? null);
      }
    } else {
      resolvedWordIds.set(i, null);
    }
  }

  const cardRows = validCards.map((c, idx) => ({
    deck_id: deck.id,
    word_id: resolvedWordIds.get(idx) ?? null,
    english: c.english.trim(),
    turkish: c.turkish.trim(),
    phonetic: c.phonetic?.trim() || null,
    example_sentence: c.exampleSentence?.trim() || null,
    example_sentence_tr: c.exampleSentenceTr?.trim() || null,
    image_url: c.imageUrl?.trim() || null,
    audio_url: c.audioUrl?.trim() || null,
    order_index: idx,
  }));

  const { data: insertedCards, error: cardsErr } = await supabase
    .from("flashcards")
    .insert(cardRows)
    .select("*");

  if (cardsErr) {
    // Cleanup deck if cards insert failed
    await supabase.from("flashcard_decks").delete().eq("id", deck.id);
    return NextResponse.json({ error: cardsErr.message }, { status: 500 });
  }

  return NextResponse.json(
    { ok: true, deck, cards: insertedCards ?? [] },
    { status: 201 }
  );
}
