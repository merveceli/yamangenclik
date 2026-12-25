import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createVocabularyNotification } from "@/lib/notifications";

interface BulkWordItem {
  english: string;
  turkish?: string;
  phonetic?: string;
  exampleSentence?: string;
  exampleSentenceTr?: string;
  memoryTip?: string;
  difficulty?: number;
}

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    unitId?: string | null;
    words?: BulkWordItem[];
    autoApprove?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const rawWords = Array.isArray(body.words) ? body.words : [];
  const cleaned = rawWords
    .map((w) => {
      const english = String(w.english ?? "").trim();
      const turkish = String(w.turkish ?? "").trim();
      const canApprove = Boolean(body.autoApprove && turkish);
      const diff = Number(w.difficulty);
      return {
        school_id: teacher.school_id,
        unit_id: body.unitId || null,
        english,
        turkish: turkish || "(AI ile doldurulacak)",
        phonetic: w.phonetic?.trim() || null,
        example_sentence: w.exampleSentence?.trim() || null,
        example_sentence_tr: w.exampleSentenceTr?.trim() || null,
        memory_tip: w.memoryTip?.trim() || null,
        difficulty: diff === 2 || diff === 3 ? diff : 1,
        status: canApprove ? "approved" : "pending_approval",
        created_by: teacher.id,
        approved_by: canApprove ? teacher.id : null,
      };
    })
    .filter((w) => w.english.length > 0);

  if (cleaned.length === 0) {
    return NextResponse.json(
      { error: "En az 1 geçerli İngilizce kelime gönderilmelidir." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("words")
    .insert(cleaned)
    .select("id, english, turkish, status");

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const inserted = data ?? [];
  const approvedIds = inserted
    .filter((w) => w.status === "approved")
    .map((w) => w.id);

  if (approvedIds.length > 0) {
    await createVocabularyNotification({
      schoolId: teacher.school_id,
      teacherId: teacher.id,
      teacherName: teacher.full_name,
      wordIds: approvedIds,
      wordCount: approvedIds.length,
    });
  }

  return NextResponse.json({
    ok: true,
    count: inserted.length || cleaned.length,
    approvedCount: approvedIds.length,
    words: inserted,
  });
}
