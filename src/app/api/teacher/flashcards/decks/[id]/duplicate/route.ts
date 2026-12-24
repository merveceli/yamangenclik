import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function POST(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const { id } = await context.params;
  const supabase = await createSupabaseServerClient();

  const { data: source, error: srcErr } = await supabase
    .from("flashcard_decks")
    .select(
      "id, school_id, unit_id, title, description, topic_label, flashcards(word_id, english, turkish, phonetic, example_sentence, example_sentence_tr, image_url, audio_url, order_index)"
    )
    .eq("id", id)
    .eq("school_id", teacher.school_id)
    .maybeSingle();

  if (srcErr || !source) {
    return NextResponse.json({ error: "Deste bulunamadı." }, { status: 404 });
  }

  const { data: copyDeck, error: copyErr } = await supabase
    .from("flashcard_decks")
    .insert({
      school_id: teacher.school_id,
      teacher_id: teacher.id,
      unit_id: source.unit_id,
      title: `${source.title} (Kopya)`,
      description: source.description,
      topic_label: source.topic_label,
      is_archived: false,
    })
    .select("*")
    .single();

  if (copyErr || !copyDeck) {
    return NextResponse.json(
      { error: copyErr?.message ?? "Deste kopyalanamadı." },
      { status: 500 }
    );
  }

  const sourceCards = Array.isArray(source.flashcards) ? source.flashcards : [];
  if (sourceCards.length > 0) {
    const { error: cardsErr } = await supabase.from("flashcards").insert(
      sourceCards
        .slice()
        .sort((a, b) => (a.order_index ?? 0) - (b.order_index ?? 0))
        .map((c, idx) => ({
          deck_id: copyDeck.id,
          word_id: c.word_id,
          english: c.english,
          turkish: c.turkish,
          phonetic: c.phonetic,
          example_sentence: c.example_sentence,
          example_sentence_tr: c.example_sentence_tr,
          image_url: c.image_url,
          audio_url: c.audio_url,
          order_index: idx,
        }))
    );

    if (cardsErr) {
      await supabase.from("flashcard_decks").delete().eq("id", copyDeck.id);
      return NextResponse.json({ error: cardsErr.message }, { status: 500 });
    }
  }

  return NextResponse.json({ ok: true, deck: copyDeck }, { status: 201 });
}
