import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createFlashcardAssignmentNotification } from "@/lib/notifications";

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

  const { data, error } = await supabase
    .from("flashcard_assignments")
    .select("*")
    .eq("deck_id", id)
    .eq("school_id", teacher.school_id)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ assignments: data ?? [] });
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = await createSupabaseServerClient();

  const { data: deck } = await supabase
    .from("flashcard_decks")
    .select("id, teacher_id, school_id, title")
    .eq("id", id)
    .eq("school_id", teacher.school_id)
    .maybeSingle();

  if (!deck) {
    return NextResponse.json({ error: "Deste bulunamadı." }, { status: 404 });
  }

  if (deck.teacher_id !== teacher.id) {
    return NextResponse.json(
      { error: "Yalnızca kendi destelerinize atama yapabilirsiniz." },
      { status: 403 }
    );
  }

  let body: {
    targetType?: "class" | "student" | "both_classes";
    targetClassIds?: string[];
    targetStudentIds?: string[];
    instructions?: string | null;
    startsAt?: string | null;
    dueDate?: string | null;
    isActive?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const targetType = body.targetType ?? "class";
  const targetClassIds = Array.isArray(body.targetClassIds)
    ? body.targetClassIds
    : [];
  const targetStudentIds = Array.isArray(body.targetStudentIds)
    ? body.targetStudentIds
    : [];

  if (targetType === "class" && targetClassIds.length === 0) {
    return NextResponse.json(
      { error: "En az bir sınıf seçmelisiniz." },
      { status: 400 }
    );
  }

  if (targetType === "student" && targetStudentIds.length === 0) {
    return NextResponse.json(
      { error: "En az bir öğrenci seçmelisiniz." },
      { status: 400 }
    );
  }

  const { data: inserted, error: insertErr } = await supabase
    .from("flashcard_assignments")
    .insert({
      school_id: teacher.school_id,
      deck_id: deck.id,
      teacher_id: teacher.id,
      target_type: targetType,
      target_class_ids: targetType === "both_classes" ? [] : targetClassIds,
      target_student_ids: targetType === "student" ? targetStudentIds : [],
      instructions: body.instructions?.trim() || null,
      starts_at: body.startsAt || new Date().toISOString(),
      due_date: body.dueDate || null,
      is_active: body.isActive !== undefined ? Boolean(body.isActive) : true,
    })
    .select("*")
    .single();

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  if (inserted.is_active) {
    void createFlashcardAssignmentNotification({
      schoolId: teacher.school_id,
      teacherId: teacher.id,
      teacherName: teacher.full_name,
      deckTitle: deck.title,
    });
  }

  return NextResponse.json({ ok: true, assignment: inserted }, { status: 201 });
}
