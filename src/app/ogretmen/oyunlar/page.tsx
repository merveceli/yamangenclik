import { redirect } from "next/navigation";
import { getTeacherSession } from "@/lib/auth/teacher-session";
import {
  createSupabaseAdminClient,
  createSupabaseServerClient,
} from "@/lib/supabase/server";
import { parseArcadePackRow } from "@/lib/games/arcade-packs";
import type {
  BuilderClassItem,
  BuilderDbUnit,
  BuilderDbWord,
} from "@/components/TeacherArcadeBuilder";
import TeacherGameStudio from "@/components/TeacherGameStudio";

export const dynamic = "force-dynamic";

export default async function TeacherArcadeGamesPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; class?: string }>;
}) {
  const teacher = await getTeacherSession();
  if (!teacher) {
    redirect("/ogretmen/giris");
  }
  const params = await searchParams;
  const initialTopic =
    typeof params?.topic === "string" ? params.topic.trim().slice(0, 120) : "";
  const rawClass = typeof params?.class === "string" ? params.class.trim() : "";
  const initialClassMode: "all" | "5A" | "5B" =
    rawClass === "5A" || rawClass === "5B" ? rawClass : "all";

  const supabase = await createSupabaseServerClient();
  const admin = createSupabaseAdminClient();
  const [classesRes, unitsRes, wordsRes, packsRes] = await Promise.all([
    supabase
      .from("classes")
      .select("id, name, label")
      .eq("school_id", teacher.school_id)
      .order("name", { ascending: true }),
    supabase
      .from("units")
      .select("id, title, order_index")
      .eq("school_id", teacher.school_id)
      .order("order_index", { ascending: true }),
    supabase
      .from("words")
      .select("id, english, turkish, unit_id")
      .eq("school_id", teacher.school_id)
      .eq("status", "approved")
      .order("created_at", { ascending: false })
      .limit(300),
    supabase
      .from("activities")
      .select(
        "id, title, description, type, target_class_ids, question_count, is_published, created_at, due_date, time_limit_sec"
      )
      .eq("school_id", teacher.school_id)
      .eq("type", "game")
      .order("created_at", { ascending: false }),
  ]);

  const classes: BuilderClassItem[] = (classesRes.data ?? []).map((c) => ({
    id: c.id,
    name: c.name,
    label: c.label ?? null,
  }));

  const dbWordsRaw = wordsRes.data ?? [];
  const wordCountByUnit = new Map<string, number>();
  for (const w of dbWordsRaw) {
    if (w.unit_id) {
      wordCountByUnit.set(w.unit_id, (wordCountByUnit.get(w.unit_id) ?? 0) + 1);
    }
  }

  const units: BuilderDbUnit[] = (unitsRes.data ?? []).map((u) => ({
    id: u.id,
    title: u.title,
    order_index: u.order_index,
    wordCount: wordCountByUnit.get(u.id) ?? 0,
  }));

  const unitTitleMap = new Map(units.map((u) => [u.id, u.title]));
  const dbWords: BuilderDbWord[] = dbWordsRaw
    .filter((w) => w.english?.trim() && w.turkish?.trim())
    .map((w) => ({
      id: w.id,
      en: w.english.trim(),
      tr: w.turkish.trim(),
      unitId: w.unit_id ?? null,
      unitTitle: (w.unit_id && unitTitleMap.get(w.unit_id)) || "Ortak Havuz",
    }));

  const packs = (packsRes.data ?? [])
    .map(parseArcadePackRow)
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const submissionCounts: Record<string, number> = {};
  if (packs.length > 0) {
    const packIds = packs.map((p) => p.id);
    const { data: subs } = await admin
      .from("activity_submissions")
      .select("activity_id")
      .in("activity_id", packIds);
    for (const row of subs ?? []) {
      submissionCounts[row.activity_id] =
        (submissionCounts[row.activity_id] ?? 0) + 1;
    }
  }

  return (
    <TeacherGameStudio
      initialClasses={classes}
      initialUnits={units}
      initialDbWords={dbWords}
      initialPacks={packs}
      initialSubmissionCounts={submissionCounts}
      initialTopic={initialTopic}
      initialClassMode={initialClassMode}
    />
  );
}
