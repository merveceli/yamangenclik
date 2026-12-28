import { NextResponse } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export interface SourceWordItem {
  id: string;
  en: string;
  tr: string;
  unitId: string | null;
  unitTitle: string;
  exampleSentence?: string | null;
  imageUrl?: string | null;
  source: "pool" | "notebook";
  frequency?: number;
}

export async function GET() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const supabase = await createSupabaseServerClient();
  const [unitsRes, poolRes, notebookRes] = await Promise.all([
    supabase
      .from("units")
      .select("id, title, order_index")
      .eq("school_id", teacher.school_id)
      .order("order_index", { ascending: true }),
    supabase
      .from("words")
      .select("id, english, turkish, unit_id, example_sentence, image_url")
      .eq("school_id", teacher.school_id)
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(400),
    // Uses existing RLS policy: "Teachers read school student notebooks"
    supabase
      .from("student_vocabulary_notebook")
      .select("id, word, meaning, unit, example, created_at")
      .order("created_at", { ascending: false })
      .limit(300),
  ]);

  const unitMap = new Map((unitsRes.data ?? []).map((u) => [u.id, u.title]));

  const poolWords: SourceWordItem[] = (poolRes.data ?? [])
    .filter((w) => w.english?.trim() && w.turkish?.trim())
    .map((w) => ({
      id: `pool_${w.id}`,
      en: w.english.trim(),
      tr: w.turkish.trim(),
      unitId: w.unit_id ?? null,
      unitTitle: (w.unit_id && unitMap.get(w.unit_id)) || "Ortak Havuz",
      exampleSentence: w.example_sentence ?? null,
      imageUrl: w.image_url ?? null,
      source: "pool",
    }));

  // Deduplicate student notebook entries while counting how many students added each word
  const nbMap = new Map<string, SourceWordItem & { frequency: number }>();
  for (const row of notebookRes.data ?? []) {
    const en = (row.word ?? "").trim();
    const tr = (row.meaning ?? "").trim();
    if (!en) continue;
    const key = en.toLowerCase();
    const existing = nbMap.get(key);
    if (existing) {
      existing.frequency += 1;
      if (!existing.tr && tr) existing.tr = tr;
      if (!existing.exampleSentence && row.example) {
        existing.exampleSentence = row.example;
      }
      continue;
    }
    nbMap.set(key, {
      id: `nb_${row.id}`,
      en,
      tr: tr || "—",
      unitId: null,
      unitTitle: row.unit?.trim() || "Kelime Defteri",
      exampleSentence: row.example ?? null,
      imageUrl: null,
      source: "notebook",
      frequency: 1,
    });
  }

  const notebookWords = Array.from(nbMap.values()).sort(
    (a, b) => (b.frequency ?? 1) - (a.frequency ?? 1)
  );

  return NextResponse.json({
    units: (unitsRes.data ?? []).map((u) => ({
      id: u.id,
      title: u.title,
      orderIndex: u.order_index,
    })),
    poolWords,
    notebookWords,
    notebookError: notebookRes.error ? notebookRes.error.message : null,
  });
}
