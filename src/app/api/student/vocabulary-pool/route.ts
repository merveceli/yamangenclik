import { NextResponse } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const admin = createSupabaseAdminClient();

  const { data, error } = await admin
    .from("words")
    .select(
      "id, unit_id, english, turkish, phonetic, example_sentence, example_sentence_tr, memory_tip, audio_url, difficulty, created_at, units(title)"
    )
    .eq("school_id", session.schoolId)
    .eq("status", "approved")
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const words = (data ?? []).map((row) => {
    const unitRel = row.units as
      | { title?: string }
      | { title?: string }[]
      | null;
    const unitTitle = Array.isArray(unitRel)
      ? unitRel[0]?.title ?? null
      : unitRel?.title ?? null;

    return {
      id: row.id,
      unit_id: row.unit_id,
      unit_title: unitTitle,
      english: row.english,
      turkish: row.turkish,
      phonetic: row.phonetic,
      example_sentence: row.example_sentence,
      example_sentence_tr: row.example_sentence_tr,
      memory_tip: row.memory_tip,
      audio_url: row.audio_url,
      difficulty: row.difficulty,
      created_at: row.created_at,
    };
  });

  return NextResponse.json({ words });
}
