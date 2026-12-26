import { NextResponse, type NextRequest } from "next/server";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { resolveWordsForArcadeGame } from "@/lib/games/arcade-packs";

export async function GET(request: NextRequest) {
  const session = await getStudentSession();
  if (!session) {
    return NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
  }

  const searchParams = request.nextUrl.searchParams;
  const limitParam = Number(searchParams.get("limit") ?? "12");
  const limit = Math.min(Math.max(Number.isFinite(limitParam) ? limitParam : 12, 4), 40);
  const packId = searchParams.get("packId");
  const unitSlug = searchParams.get("unit");
  const gameSlug = searchParams.get("slug") ?? undefined;

  // If arcade pack/unit/slug requested, use unified Arcade Planet resolver
  if (packId || unitSlug || gameSlug) {
    const resolved = await resolveWordsForArcadeGame({
      schoolId: session.schoolId,
      classId: session.classId,
      gameSlug,
      packId,
      unitSlug,
    });

    const sliced = resolved.words.slice(0, limit);
    return NextResponse.json({
      sourceLabel: resolved.sourceLabel,
      sourceType: resolved.sourceType,
      targetCategory: resolved.targetCategory ?? null,
      difficulty: resolved.difficulty ?? null,
      words: sliced.map((w) => ({
        ...w,
        english: w.en,
        turkish: w.tr,
      })),
      distractors: resolved.distractors.map((w) => ({
        ...w,
        id: w.id,
        english: w.en,
        turkish: w.tr,
        en: w.en,
        tr: w.tr,
      })),
    });
  }

  const admin = createSupabaseAdminClient();

  const [{ data: words }, { data: units }, { data: progress }] = await Promise.all([
    admin
      .from("words")
      .select(
        "id, english, turkish, unit_id, phonetic, example_sentence, memory_tip, audio_url, image_url, difficulty"
      )
      .eq("school_id", session.schoolId)
      .eq("status", "approved"),
    admin
      .from("units")
      .select("id, title")
      .eq("school_id", session.schoolId),
    admin
      .from("student_word_progress")
      .select("word_id, next_review_at, mastery_level, needs_review")
      .eq("student_id", session.studentId),
  ]);

  const unitMap = new Map((units ?? []).map((u) => [u.id, u.title]));
  const allWords = words ?? [];
  if (allWords.length === 0) {
    const resolved = await resolveWordsForArcadeGame({
      schoolId: session.schoolId,
      classId: session.classId,
    });
    return NextResponse.json({
      sourceLabel: resolved.sourceLabel,
      sourceType: resolved.sourceType,
      targetCategory: resolved.targetCategory ?? null,
      words: resolved.words.slice(0, limit).map((w) => ({
        ...w,
        english: w.en,
        turkish: w.tr,
      })),
      distractors: resolved.distractors.map((w) => ({
        ...w,
        id: w.id,
        english: w.en,
        turkish: w.tr,
        en: w.en,
        tr: w.tr,
      })),
    });
  }

  const now = Date.now();
  const progMap = new Map((progress ?? []).map((p) => [p.word_id, p]));

  const sorted = [...allWords].sort((a, b) => {
    const pa = progMap.get(a.id);
    const pb = progMap.get(b.id);
    const aDue = pa
      ? pa.needs_review || new Date(pa.next_review_at).getTime() <= now
        ? 0
        : 2
      : 1;
    const bDue = pb
      ? pb.needs_review || new Date(pb.next_review_at).getTime() <= now
        ? 0
        : 2
      : 1;
    if (aDue !== bDue) return aDue - bDue;
    return Math.random() - 0.5;
  });

  const selected = sorted.slice(0, limit);
  const selectedIds = new Set(selected.map((w) => w.id));
  const selectedTrs = new Set(
    selected.map((w) => (w.turkish ?? "").trim().toLowerCase()).filter(Boolean)
  );
  const selectedUnitIds = new Set(
    selected.map((w) => w.unit_id).filter((id): id is string => Boolean(id))
  );

  // Prefer words from OTHER units; fallback to distinct-meaning words if DB has 1 unit.
  const otherUnitWords = allWords.filter(
    (w) => !selectedIds.has(w.id) && (!w.unit_id || !selectedUnitIds.has(w.unit_id))
  );
  const distractorSource =
    otherUnitWords.length >= 4
      ? otherUnitWords
      : allWords.filter(
          (w) =>
            !selectedIds.has(w.id) &&
            !selectedTrs.has((w.turkish ?? "").trim().toLowerCase())
        );

  return NextResponse.json({
    words: selected.map((w) => ({
      ...w,
      en: w.english,
      tr: w.turkish,
      category: (w.unit_id && unitMap.get(w.unit_id)) || "Ortak Havuz",
      imageUrl: w.image_url ?? null,
    })),
    distractors: (distractorSource.length > 0 ? distractorSource : allWords).map((w) => ({
      id: w.id,
      english: w.english,
      turkish: w.turkish,
      en: w.english,
      tr: w.turkish,
      category: (w.unit_id && unitMap.get(w.unit_id)) || "Ortak Havuz",
      imageUrl: w.image_url ?? null,
    })),
  });
}
