import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import DictionaryClient, {
  type SharedPoolSubsection,
  type SharedPoolWord,
} from "@/components/DictionaryClient";

export const dynamic = "force-dynamic";

export default async function DictionaryPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; yeni?: string; ids?: string }>;
}) {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  const params = await searchParams;
  const admin = createSupabaseAdminClient();

  const [wordsRes, subsRes] = await Promise.all([
    admin
      .from("words")
      .select(
        "id, unit_id, subsection_id, english, turkish, phonetic, example_sentence, example_sentence_tr, memory_tip, audio_url, difficulty, created_at, units(title)"
      )
      .eq("school_id", session.schoolId)
      .eq("status", "approved")
      .order("created_at", { ascending: false }),
    admin
      .from("unit_subsections")
      .select("id, unit_id, code, title, order_index, units(title)")
      .eq("school_id", session.schoolId)
      .eq("is_published", true)
      .order("order_index", { ascending: true }),
  ]);

  // Fallback gracefully if subsection_id / unit_subsections migration isn't applied yet
  let poolLoadError: string | null = null;
  let rawWords = wordsRes.data ?? [];
  if (wordsRes.error) {
    const fallbackRes = await admin
      .from("words")
      .select(
        "id, unit_id, english, turkish, phonetic, example_sentence, example_sentence_tr, memory_tip, audio_url, difficulty, created_at, units(title)"
      )
      .eq("school_id", session.schoolId)
      .eq("status", "approved")
      .order("created_at", { ascending: false });
    rawWords = (fallbackRes.data ?? []).map((row) => ({
      ...row,
      subsection_id: null,
    }));
    poolLoadError = fallbackRes.error?.message ?? null;
  }

  const subCodeById = new Map<string, string>();
  const publishedSubsections: SharedPoolSubsection[] = [];
  if (!subsRes.error && Array.isArray(subsRes.data)) {
    for (const s of subsRes.data) {
      subCodeById.set(s.id, s.code);
      const uRel = s.units as { title?: string } | { title?: string }[] | null;
      const uTitle = Array.isArray(uRel) ? uRel[0]?.title ?? null : uRel?.title ?? null;
      publishedSubsections.push({
        id: s.id,
        unit_id: s.unit_id,
        unit_title: uTitle,
        code: s.code,
        title: s.title ?? null,
        order_index: s.order_index,
      });
    }
  }

  const poolWords: SharedPoolWord[] = rawWords.map((row) => {
    const unitRel = row.units as
      | { title?: string }
      | { title?: string }[]
      | null;
    const unitTitle = Array.isArray(unitRel)
      ? unitRel[0]?.title ?? null
      : unitRel?.title ?? null;
    const subId =
      "subsection_id" in row && typeof row.subsection_id === "string"
        ? row.subsection_id
        : null;

    return {
      id: row.id,
      unit_id: row.unit_id,
      unit_title: unitTitle,
      subsection_id: subId,
      subsection_code: subId ? subCodeById.get(subId) ?? null : null,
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

  const initialTab =
    params.tab === "mufredat"
      ? "curriculum"
      : params.tab === "havuz" || params.yeni === "1" || poolWords.length > 0
      ? "pool"
      : "curriculum";

  const focusNewOnly = params.yeni === "1";
  const focusIds = params.ids
    ? params.ids
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean)
    : [];

  return (
    <DictionaryClient
      initialPoolWords={poolWords}
      initialSubsections={publishedSubsections}
      poolLoadError={poolLoadError}
      initialTab={initialTab}
      initialNewOnly={focusNewOnly}
      initialFocusIds={focusIds}
    />
  );
}
