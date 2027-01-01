import { NextResponse, type NextRequest } from "next/server";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { createVocabularyNotification } from "@/lib/notifications";
import { normalizeWordKey } from "@/lib/files/vocab-file-parser";

interface QuickPublishWordInput {
  id?: string;
  english: string;
  turkish: string;
}

export async function GET(request: NextRequest) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
  }

  const subsectionId = request.nextUrl.searchParams.get("subsectionId");
  if (!subsectionId) {
    return NextResponse.json({ error: "Alt bölüm ID gerekli." }, { status: 400 });
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from("words")
    .select("id, unit_id, subsection_id, english, turkish, status, created_at")
    .eq("school_id", teacher.school_id)
    .eq("subsection_id", subsectionId)
    .order("created_at", { ascending: true });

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
    unitId?: string;
    subsectionId?: string;
    words?: QuickPublishWordInput[];
    publish?: boolean;
    skipDuplicates?: boolean;
  };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Geçersiz veri." }, { status: 400 });
  }

  const unitId = body.unitId?.trim();
  const subsectionId = body.subsectionId?.trim();
  if (!unitId || !subsectionId) {
    return NextResponse.json(
      { error: "Ünite ve alt bölüm seçimi zorunludur." },
      { status: 400 }
    );
  }

  const rawWords = Array.isArray(body.words) ? body.words : [];
  const validRows = rawWords
    .map((w) => ({
      english: String(w.english ?? "").trim(),
      turkish: String(w.turkish ?? "").trim(),
    }))
    .filter((w) => w.english.length > 0 && w.turkish.length > 0);

  if (validRows.length === 0) {
    return NextResponse.json(
      { error: "Kaydedilecek en az 1 geçerli İngilizce–Türkçe kelime olmalıdır." },
      { status: 400 }
    );
  }

  const supabase = await createSupabaseServerClient();

  // Verify subsection belongs to this unit & school
  const { data: sub } = await supabase
    .from("unit_subsections")
    .select("id, unit_id, code, is_published")
    .eq("id", subsectionId)
    .eq("unit_id", unitId)
    .eq("school_id", teacher.school_id)
    .maybeSingle();

  if (!sub) {
    return NextResponse.json(
      { error: "Seçilen alt bölüm bulunamadı." },
      { status: 404 }
    );
  }

  // Deduplicate within payload + against DB for this subsection
  const skipDuplicates = body.skipDuplicates !== false;
  const { data: existingRows } = await supabase
    .from("words")
    .select("id, english")
    .eq("school_id", teacher.school_id)
    .eq("subsection_id", subsectionId);

  const existingKeys = new Set(
    (existingRows ?? []).map((r) => normalizeWordKey(r.english))
  );
  const seenPayload = new Set<string>();
  const targetStatus = body.publish ? "approved" : "draft";

  let skippedCount = 0;
  const toInsert: Array<{
    school_id: string;
    unit_id: string;
    subsection_id: string;
    english: string;
    turkish: string;
    difficulty: number;
    status: "approved" | "draft";
    created_by: string;
    approved_by: string | null;
  }> = [];

  for (const row of validRows) {
    const key = normalizeWordKey(row.english);
    if (seenPayload.has(key)) {
      skippedCount += 1;
      continue;
    }
    seenPayload.add(key);

    if (skipDuplicates && existingKeys.has(key)) {
      skippedCount += 1;
      continue;
    }

    toInsert.push({
      school_id: teacher.school_id,
      unit_id: unitId,
      subsection_id: subsectionId,
      english: row.english,
      turkish: row.turkish,
      difficulty: 1,
      status: targetStatus,
      created_by: teacher.id,
      approved_by: body.publish ? teacher.id : null,
    });
  }

  let inserted: Array<{ id: string; english: string; turkish: string; status: string }> = [];
  if (toInsert.length > 0) {
    const { data, error } = await supabase
      .from("words")
      .insert(toInsert)
      .select("id, english, turkish, status");

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    inserted = data ?? [];
  }

  // Update subsection publish state (and existing words in this subsection when publishing)
  if (body.publish) {
    await Promise.all([
      supabase
        .from("unit_subsections")
        .update({ is_published: true, updated_at: new Date().toISOString() })
        .eq("id", subsectionId)
        .eq("school_id", teacher.school_id),
      supabase
        .from("words")
        .update({ status: "approved", approved_by: teacher.id })
        .eq("school_id", teacher.school_id)
        .eq("subsection_id", subsectionId),
    ]);

    if (inserted.length > 0) {
      await createVocabularyNotification({
        schoolId: teacher.school_id,
        teacherId: teacher.id,
        teacherName: teacher.full_name,
        wordIds: inserted.map((w) => w.id),
        wordCount: inserted.length,
      });
    }
  }

  return NextResponse.json({
    ok: true,
    insertedCount: inserted.length,
    skippedCount,
    published: Boolean(body.publish),
    words: inserted,
  });
}
