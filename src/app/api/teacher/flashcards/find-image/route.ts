import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { findWordImageWithAI } from "@/lib/ai/find-word-image";

export async function POST(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  let body: {
    english?: string;
    turkish?: string | null;
    exampleSentence?: string | null;
    wordId?: string | null;
    flashcardId?: string | null;
    refresh?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const english = body.english?.trim() ?? "";
  if (!english || english.length > 120) {
    return NextResponse.json(
      { error: "Lütfen önce geçerli bir İngilizce kelime girin." },
      { status: 400 }
    );
  }

  const result = await findWordImageWithAI({
    english,
    turkish: body.turkish ?? null,
    exampleSentence: body.exampleSentence ?? null,
    refresh: Boolean(body.refresh),
  });

  if (result.imageUrl && (body.wordId || body.flashcardId)) {
    const supabase = await createSupabaseServerClient();
    if (body.wordId) {
      await supabase
        .from("words")
        .update({ image_url: result.imageUrl })
        .eq("id", body.wordId)
        .eq("school_id", teacher.school_id);
    }
    if (body.flashcardId) {
      await supabase
        .from("flashcards")
        .update({ image_url: result.imageUrl })
        .eq("id", body.flashcardId);
    }
  }

  if (!result.imageUrl && result.aiError) {
    return NextResponse.json(
      {
        error: `AI görsel araması tamamlanamadı: ${result.aiError}`,
        imageUrl: null,
        source: "none",
      },
      { status: 500 }
    );
  }

  return NextResponse.json(result);
}
