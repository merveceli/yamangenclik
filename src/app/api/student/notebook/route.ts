import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("student_vocabulary_notebook")
    .select("id, student_id, word, meaning, unit, example, created_at")
    .eq("student_id", session.studentId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ items: data ?? [] });
}

export async function POST(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  let body: {
    word?: string;
    meaning?: string;
    unit?: string | null;
    example?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const word = String(body.word ?? "").trim();
  const meaning = String(body.meaning ?? "").trim();
  const unit = body.unit ? String(body.unit).trim() : null;
  const example = body.example ? String(body.example).trim() : null;

  if (!word) {
    return NextResponse.json(
      { error: "Eklenecek kelime boş olamaz." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();

  // Check if this student already saved the same word (case-insensitive)
  const { data: existing, error: existingErr } = await admin
    .from("student_vocabulary_notebook")
    .select("id, word")
    .eq("student_id", session.studentId)
    .ilike("word", word)
    .maybeSingle();

  if (existingErr) {
    return NextResponse.json({ error: existingErr.message }, { status: 500 });
  }

  if (existing) {
    return NextResponse.json(
      {
        error: "Bu kelime zaten defterinde kayıtlı.",
        duplicate: true,
        item: existing,
      },
      { status: 409 }
    );
  }

  const { data: inserted, error: insertError } = await admin
    .from("student_vocabulary_notebook")
    .insert({
      student_id: session.studentId,
      word,
      meaning,
      unit,
      example,
    })
    .select("id, student_id, word, meaning, unit, example, created_at")
    .single();

  if (insertError) {
    // Handle race condition hitting the DB unique index (PostgreSQL 23505)
    if (insertError.code === "23505") {
      return NextResponse.json(
        {
          error: "Bu kelime zaten defterinde kayıtlı.",
          duplicate: true,
        },
        { status: 409 }
      );
    }
    return NextResponse.json({ error: insertError.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, item: inserted }, { status: 201 });
}

export async function DELETE(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  let id = request.nextUrl.searchParams.get("id")?.trim() ?? "";
  if (!id) {
    try {
      const body = (await request.json()) as { id?: string };
      id = String(body.id ?? "").trim();
    } catch {
      // ignore empty body
    }
  }

  if (!id) {
    return NextResponse.json({ error: "id gerekli." }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("student_vocabulary_notebook")
    .delete()
    .eq("id", id)
    .eq("student_id", session.studentId);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
