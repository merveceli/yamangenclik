import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  extractUnitTitle,
  type TeacherDeckCardInput,
} from "@/lib/flashcards/types";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = await createSupabaseServerClient();

  const { data: deck, error } = await supabase
    .from("flashcard_decks")
    .select(
      "id, school_id, teacher_id, unit_id, title, description, topic_label, is_archived, created_at, updated_at, units(title), teachers(full_name), flashcards(id, word_id, english, turkish, phonetic, example_sentence, example_sentence_tr, image_url, audio_url, order_index), flashcard_assignments(id, target_type, target_class_ids, target_student_ids, instructions, starts_at, due_date, is_active, created_at)"
    )
    .eq("id", id)
    .eq("school_id", teacher.school_id)
    .maybeSingle();

  if (error || !deck) {
    return NextResponse.json({ error: "Deste bulunamadı." }, { status: 404 });
  }

  const cards = (Array.isArray(deck.flashcards) ? deck.flashcards : [])
    .slice()
    .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
    .map((c) => ({
      id: c.id,
      wordId: c.word_id,
      english: c.english,
      turkish: c.turkish,
      phonetic: c.phonetic,
      exampleSentence: c.example_sentence,
      exampleSentenceTr: c.example_sentence_tr,
      imageUrl: c.image_url,
      audioUrl: c.audio_url,
      orderIndex: c.order_index,
    }));

  return NextResponse.json({
    deck: {
      id: deck.id,
      teacherId: deck.teacher_id,
      isOwner: deck.teacher_id === teacher.id,
      title: deck.title,
      description: deck.description,
      unitId: deck.unit_id,
      unitTitle: extractUnitTitle(deck.units) ?? deck.topic_label ?? null,
      topicLabel: deck.topic_label,
      isArchived: deck.is_archived,
      createdAt: deck.created_at,
      updatedAt: deck.updated_at,
    },
    cards,
    assignments: Array.isArray(deck.flashcard_assignments)
      ? deck.flashcard_assignments
      : [],
  });
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = await createSupabaseServerClient();

  const { data: existing } = await supabase
    .from("flashcard_decks")
    .select("id, teacher_id, school_id")
    .eq("id", id)
    .eq("school_id", teacher.school_id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Deste bulunamadı." }, { status: 404 });
  }

  if (existing.teacher_id !== teacher.id) {
    return NextResponse.json(
      { error: "Yalnızca kendi oluşturduğunuz desteleri düzenleyebilirsiniz." },
      { status: 403 }
    );
  }

  let body: {
    title?: string;
    description?: string | null;
    unitId?: string | null;
    topicLabel?: string | null;
    isArchived?: boolean;
    cards?: TeacherDeckCardInput[];
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (body.title !== undefined) {
    const trimmed = body.title.trim();
    if (!trimmed) {
      return NextResponse.json(
        { error: "Deste adı boş olamaz." },
        { status: 400 }
      );
    }
    updates.title = trimmed;
  }
  if (body.description !== undefined) {
    updates.description = body.description?.trim() || null;
  }
  if (body.unitId !== undefined) {
    updates.unit_id = body.unitId || null;
  }
  if (body.topicLabel !== undefined) {
    updates.topic_label = body.topicLabel?.trim() || null;
  }
  if (body.isArchived !== undefined) {
    updates.is_archived = Boolean(body.isArchived);
  }

  if (Object.keys(updates).length > 0) {
    const { error: updateErr } = await supabase
      .from("flashcard_decks")
      .update(updates)
      .eq("id", id)
      .eq("teacher_id", teacher.id);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }
  }

  // Replace cards if provided
  if (Array.isArray(body.cards)) {
    const validCards = body.cards.filter(
      (c) => c.english?.trim() && c.turkish?.trim()
    );
    if (validCards.length === 0) {
      return NextResponse.json(
        { error: "Deste en az bir geçerli kart içermelidir." },
        { status: 400 }
      );
    }

    await supabase.from("flashcards").delete().eq("deck_id", id);

    const cardRows = validCards.map((c, idx) => ({
      deck_id: id,
      word_id: c.wordId || null,
      english: c.english.trim(),
      turkish: c.turkish.trim(),
      phonetic: c.phonetic?.trim() || null,
      example_sentence: c.exampleSentence?.trim() || null,
      example_sentence_tr: c.exampleSentenceTr?.trim() || null,
      image_url: c.imageUrl?.trim() || null,
      audio_url: c.audioUrl?.trim() || null,
      order_index: idx,
    }));

    const { error: cardsErr } = await supabase
      .from("flashcards")
      .insert(cardRows);

    if (cardsErr) {
      return NextResponse.json({ error: cardsErr.message }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const { id } = await context.params;
  const forceDelete = request.nextUrl.searchParams.get("force") === "true";
  const supabase = await createSupabaseServerClient();

  const { data: existing } = await supabase
    .from("flashcard_decks")
    .select("id, teacher_id, school_id")
    .eq("id", id)
    .eq("school_id", teacher.school_id)
    .maybeSingle();

  if (!existing) {
    return NextResponse.json({ error: "Deste bulunamadı." }, { status: 404 });
  }

  if (existing.teacher_id !== teacher.id) {
    return NextResponse.json(
      { error: "Yalnızca kendi oluşturduğunuz desteleri silebilirsiniz." },
      { status: 403 }
    );
  }

  // Prefer archiving if students have already studied this deck
  const { count: sessionCount } = await supabase
    .from("flashcard_sessions")
    .select("id", { count: "exact", head: true })
    .eq("deck_id", id);

  if ((sessionCount ?? 0) > 0 && !forceDelete) {
    const { error: archiveErr } = await supabase
      .from("flashcard_decks")
      .update({ is_archived: true })
      .eq("id", id)
      .eq("teacher_id", teacher.id);

    if (archiveErr) {
      return NextResponse.json({ error: archiveErr.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      archivedInstead: true,
      message:
        "Bu destede öğrenci çalışma kayıtları bulunduğu için geçmiş veriler korunarak arşivlendi.",
    });
  }

  // Hard delete (ON DELETE SET NULL keeps student sessions & progress intact)
  const { error: delErr } = await supabase
    .from("flashcard_decks")
    .delete()
    .eq("id", id)
    .eq("teacher_id", teacher.id);

  if (delErr) {
    return NextResponse.json({ error: delErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, archivedInstead: false });
}
