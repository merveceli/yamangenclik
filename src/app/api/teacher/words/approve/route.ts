import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { generateAndStoreWordAudio } from "@/lib/audio/tts";
import { createVocabularyNotification } from "@/lib/notifications";

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: { wordIds?: string[]; generateAudio?: boolean };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const wordIds = Array.isArray(body.wordIds) ? body.wordIds : [];
  if (wordIds.length === 0) {
    return NextResponse.json(
      { error: "Onaylanacak kelime seçilmedi." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: words, error } = await supabase
    .from("words")
    .select("id, english, audio_url")
    .eq("school_id", teacher.school_id)
    .in("id", wordIds);

  if (error || !words || words.length === 0) {
    return NextResponse.json(
      { error: "Kelimeler bulunamadı." },
      { status: 404 }
    );
  }

  const shouldGenerateAudio = body.generateAudio !== false;
  const approvedIds: string[] = [];

  for (const w of words) {
    let audioUrl = w.audio_url;
    if (shouldGenerateAudio && !audioUrl) {
      audioUrl = await generateAndStoreWordAudio(w.id, w.english);
    }

    const { error: upErr } = await supabase
      .from("words")
      .update({
        status: "approved",
        approved_by: teacher.id,
        audio_url: audioUrl,
      })
      .eq("id", w.id)
      .eq("school_id", teacher.school_id);

    if (!upErr) {
      approvedIds.push(w.id);
    }
  }

  if (approvedIds.length > 0) {
    await createVocabularyNotification({
      schoolId: teacher.school_id,
      teacherId: teacher.id,
      teacherName: teacher.full_name,
      wordIds: approvedIds,
      wordCount: approvedIds.length,
    });
  }

  return NextResponse.json({ ok: true, count: approvedIds.length });
}
