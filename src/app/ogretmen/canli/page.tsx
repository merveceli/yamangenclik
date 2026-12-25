import { redirect } from "next/navigation";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { UNIT_LESSONS } from "@/data/unitLessons";
import LiveCompetitionClient, {
  type CompetitionUnit,
  type CompetitionWord,
} from "@/components/LiveCompetitionClient";

export const dynamic = "force-dynamic";

export default async function TeacherLiveCompetitionPage() {
  const teacher = await getTeacherSession();
  if (!teacher) {
    redirect("/ogretmen/giris");
  }

  const admin = createSupabaseAdminClient();
  const [{ data: classes }, { data: dbUnits }, { data: dbWords }] =
    await Promise.all([
      admin
        .from("classes")
        .select("id, name, label")
        .eq("school_id", teacher.school_id)
        .eq("is_active", true)
        .order("name", { ascending: true }),
      admin
        .from("units")
        .select("id, title, order_index")
        .eq("school_id", teacher.school_id)
        .order("order_index", { ascending: true }),
      admin
        .from("words")
        .select("id, english, turkish, unit_id, phonetic, status")
        .eq("school_id", teacher.school_id)
        .eq("status", "approved")
        .order("created_at", { ascending: false })
        .limit(400),
    ]);

  const initialTeams = (classes ?? [])
    .map((c) => (c.label || c.name || "").trim())
    .filter(Boolean)
    .slice(0, 4);

  const unitTitleMap = new Map<string, string>(
    (dbUnits ?? []).map((u) => [u.id, u.title])
  );

  let words: CompetitionWord[] = (dbWords ?? [])
    .filter((w) => w.english?.trim() && w.turkish?.trim())
    .map((w) => ({
      id: w.id,
      english: w.english.trim(),
      turkish: w.turkish.trim(),
      unitId: w.unit_id ?? "general",
      unitTitle:
        (w.unit_id ? unitTitleMap.get(w.unit_id) : null) || "Genel Havuz",
      phonetic: w.phonetic ?? null,
    }));

  let units: CompetitionUnit[] = [];
  let usingFallback = false;

  if (words.length < 4) {
    usingFallback = true;
    words = UNIT_LESSONS.flatMap((lesson) =>
      lesson.vocabulary.map((item) => ({
        id: item.id,
        english: item.en,
        turkish: item.tr,
        unitId: lesson.slug,
        unitTitle: `${lesson.number}. Ünite: ${lesson.titleTr}`,
        phonetic: item.phonetic ?? null,
      }))
    );
  }

  const countByUnit = new Map<string, { title: string; count: number }>();
  for (const w of words) {
    const existing = countByUnit.get(w.unitId);
    if (existing) {
      existing.count += 1;
    } else {
      countByUnit.set(w.unitId, { title: w.unitTitle, count: 1 });
    }
  }

  units = Array.from(countByUnit.entries()).map(([id, meta]) => ({
    id,
    title: meta.title,
    wordCount: meta.count,
  }));

  return (
    <LiveCompetitionClient
      initialTeams={initialTeams.length >= 2 ? initialTeams : ["5A", "5B"]}
      units={units}
      words={words}
      usingFallback={usingFallback}
    />
  );
}
