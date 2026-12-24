import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import DictionaryClient, {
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

  const { data, error } = await admin
    .from("words")
    .select(
      "id, unit_id, english, turkish, phonetic, example_sentence, example_sentence_tr, memory_tip, audio_url, difficulty, created_at, units(title)"
    )
    .eq("school_id", session.schoolId)
    .eq("status", "approved")
    .order("created_at", { ascending: false });

  const poolWords: SharedPoolWord[] = (data ?? []).map((row) => {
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
      poolLoadError={error?.message ?? null}
      initialTab={initialTab}
      initialNewOnly={focusNewOnly}
      initialFocusIds={focusIds}
    />
  );
}
