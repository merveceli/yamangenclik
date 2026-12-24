import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createVocabularyNotification } from "@/lib/notifications";

export async function GET(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const unitId = request.nextUrl.searchParams.get("unitId");
  const status = request.nextUrl.searchParams.get("status");
  const supabase = await createSupabaseServerClient();

  let query = supabase
    .from("words")
    .select(
      "id, unit_id, english, turkish, phonetic, example_sentence, example_sentence_tr, memory_tip, audio_url, difficulty, status, created_at, units(title)"
    )
    .eq("school_id", teacher.school_id)
    .order("created_at", { ascending: false });

  if (unitId) query = query.eq("unit_id", unitId);
  if (status) query = query.eq("status", status);

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ words: data ?? [] });
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    unitId?: string | null;
    english?: string;
    turkish?: string;
    phonetic?: string;
    exampleSentence?: string;
    exampleSentenceTr?: string;
    memoryTip?: string;
    difficulty?: number;
    status?: "draft" | "pending_approval" | "approved";
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const english = body.english?.trim();
  const turkish = body.turkish?.trim() ?? "";

  if (!english) {
    return NextResponse.json(
      { error: "İngilizce kelime zorunludur." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const status = body.status ?? (turkish ? "approved" : "pending_approval");

  const { data, error } = await supabase
    .from("words")
    .insert({
      school_id: teacher.school_id,
      unit_id: body.unitId || null,
      english,
      turkish: turkish || "(AI ile doldurulacak)",
      phonetic: body.phonetic?.trim() || null,
      example_sentence: body.exampleSentence?.trim() || null,
      example_sentence_tr: body.exampleSentenceTr?.trim() || null,
      memory_tip: body.memoryTip?.trim() || null,
      difficulty:
        body.difficulty === 2 || body.difficulty === 3 ? body.difficulty : 1,
      status,
      created_by: teacher.id,
      approved_by: status === "approved" ? teacher.id : null,
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (data && status === "approved") {
    await createVocabularyNotification({
      schoolId: teacher.school_id,
      teacherId: teacher.id,
      teacherName: teacher.full_name,
      wordIds: [data.id],
      wordCount: 1,
    });
  }

  return NextResponse.json({ ok: true, word: data });
}

export async function PATCH(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    id?: string;
    unitId?: string | null;
    english?: string;
    turkish?: string;
    phonetic?: string | null;
    exampleSentence?: string | null;
    exampleSentenceTr?: string | null;
    memoryTip?: string | null;
    difficulty?: number;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  if (!body.id) {
    return NextResponse.json({ error: "Kelime ID eksik." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const updates: Record<string, unknown> = {};
  if (body.unitId !== undefined) updates.unit_id = body.unitId || null;
  if (body.english !== undefined) updates.english = body.english.trim();
  if (body.turkish !== undefined) updates.turkish = body.turkish.trim();
  if (body.phonetic !== undefined) updates.phonetic = body.phonetic?.trim() || null;
  if (body.exampleSentence !== undefined)
    updates.example_sentence = body.exampleSentence?.trim() || null;
  if (body.exampleSentenceTr !== undefined)
    updates.example_sentence_tr = body.exampleSentenceTr?.trim() || null;
  if (body.memoryTip !== undefined)
    updates.memory_tip = body.memoryTip?.trim() || null;
  if (body.difficulty !== undefined)
    updates.difficulty =
      body.difficulty === 2 || body.difficulty === 3 ? body.difficulty : 1;

  const { data, error } = await supabase
    .from("words")
    .update(updates)
    .eq("id", body.id)
    .eq("school_id", teacher.school_id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  if (data && status === "approved") {
    await createVocabularyNotification({
      schoolId: teacher.school_id,
      teacherId: teacher.id,
      teacherName: teacher.full_name,
      wordIds: [data.id],
      wordCount: 1,
    });
  }

  return NextResponse.json({ ok: true, word: data });
}

export async function DELETE(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const id = request.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Kelime ID eksik." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase
    .from("words")
    .delete()
    .eq("id", id)
    .eq("school_id", teacher.school_id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
