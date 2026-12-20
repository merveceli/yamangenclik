import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { enrichWordsWithGemini } from "@/lib/ai/gemini-words";

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: { wordIds?: string[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const wordIds = Array.isArray(body.wordIds) ? body.wordIds.slice(0, 20) : [];
  if (wordIds.length === 0) {
    return NextResponse.json(
      { error: "Zenginleştirilecek kelime seçilmedi." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data: words, error } = await supabase
    .from("words")
    .select("id, english, turkish")
    .eq("school_id", teacher.school_id)
    .in("id", wordIds);

  if (error || !words || words.length === 0) {
    return NextResponse.json(
      { error: "Seçilen kelimeler bulunamadı." },
      { status: 404 }
    );
  }

  try {
    const enrichedList = await enrichWordsWithGemini(
      words.map((w) => ({
        english: w.english,
        turkish:
          w.turkish && w.turkish !== "(AI ile doldurulacak)" ? w.turkish : "",
      }))
    );

    let updatedCount = 0;
    for (let i = 0; i < words.length; i++) {
      const orig = words[i];
      const enriched =
        enrichedList.find(
          (e) => e.english.toLowerCase() === orig.english.toLowerCase()
        ) ?? enrichedList[i];

      if (!enriched) continue;

      const { error: upErr } = await supabase
        .from("words")
        .update({
          turkish: enriched.turkish || orig.turkish,
          phonetic: enriched.phonetic || null,
          example_sentence: enriched.example_sentence || null,
          example_sentence_tr: enriched.example_sentence_tr || null,
          memory_tip: enriched.memory_tip || null,
          difficulty: enriched.difficulty,
          status: "pending_approval",
        })
        .eq("id", orig.id)
        .eq("school_id", teacher.school_id);

      if (!upErr) updatedCount++;
    }

    return NextResponse.json({ ok: true, count: updatedCount });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gemini AI zenginleştirme sırasında hata oluştu.",
      },
      { status: 500 }
    );
  }
}
