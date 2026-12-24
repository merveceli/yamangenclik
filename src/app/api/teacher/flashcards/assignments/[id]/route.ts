import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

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

  let body: {
    isActive?: boolean;
    instructions?: string | null;
    startsAt?: string | null;
    dueDate?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const updates: Record<string, unknown> = {};
  if (body.isActive !== undefined) updates.is_active = Boolean(body.isActive);
  if (body.instructions !== undefined)
    updates.instructions = body.instructions?.trim() || null;
  if (body.startsAt !== undefined && body.startsAt)
    updates.starts_at = body.startsAt;
  if (body.dueDate !== undefined) updates.due_date = body.dueDate || null;

  const { data, error } = await supabase
    .from("flashcard_assignments")
    .update(updates)
    .eq("id", id)
    .eq("school_id", teacher.school_id)
    .eq("teacher_id", teacher.id)
    .select("*")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json(
      { error: "Atama bulunamadı veya düzenleme yetkiniz yok." },
      { status: 404 }
    );
  }

  return NextResponse.json({ ok: true, assignment: data });
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = await createSupabaseServerClient();

  const { error } = await supabase
    .from("flashcard_assignments")
    .delete()
    .eq("id", id)
    .eq("school_id", teacher.school_id)
    .eq("teacher_id", teacher.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
