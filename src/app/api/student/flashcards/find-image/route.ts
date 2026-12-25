import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { findWordImageWithAI } from "@/lib/ai/find-word-image";

export async function POST(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  let body: {
    english?: string;
    turkish?: string | null;
    exampleSentence?: string | null;
    flashcardId?: string | null;
    wordId?: string | null;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const english = body.english?.trim() ?? "";
  if (!english || english.length > 120) {
    return NextResponse.json(
      { error: "Geçerli bir İngilizce kelime gerekli." },
      { status: 400 }
    );
  }

  const admin = createSupabaseAdminClient();

  // Check if DB already has a saved image for this flashcard/word
  if (body.flashcardId) {
    const { data: fcRow } = await admin
      .from("flashcards")
      .select("image_url")
      .eq("id", body.flashcardId)
      .maybeSingle();
    if (fcRow?.image_url) {
      return NextResponse.json({
        imageUrl: fcRow.image_url,
        source: "cached_db",
        alt: `${english} görseli`,
      });
    }
  }

  if (body.wordId) {
    const { data: wordRow } = await admin
      .from("words")
      .select("image_url")
      .eq("id", body.wordId)
      .eq("school_id", session.schoolId)
      .maybeSingle();
    if (wordRow?.image_url) {
      return NextResponse.json({
        imageUrl: wordRow.image_url,
        source: "cached_db",
        alt: `${english} görseli`,
      });
    }
  }

  const result = await findWordImageWithAI({
    english,
    turkish: body.turkish ?? null,
    exampleSentence: body.exampleSentence ?? null,
  });

  // Persist found image in Supabase so the class gets instant loads next time
  if (result.imageUrl) {
    if (body.flashcardId) {
      await admin
        .from("flashcards")
        .update({ image_url: result.imageUrl })
        .eq("id", body.flashcardId)
        .is("image_url", null);
    }
    if (body.wordId) {
      await admin
        .from("words")
        .update({ image_url: result.imageUrl })
        .eq("id", body.wordId)
        .eq("school_id", session.schoolId)
        .is("image_url", null);
    }
  }

  return NextResponse.json(result);
}
