import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import WordNotebookClient, {
  type NotebookWord,
} from "@/components/WordNotebookClient";

export const dynamic = "force-dynamic";

export default async function WordNotebookPage() {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("student_vocabulary_notebook")
    .select("id, student_id, word, meaning, unit, example, created_at")
    .eq("student_id", session.studentId)
    .order("created_at", { ascending: false });

  const items: NotebookWord[] = (data ?? []).map((row) => ({
    id: row.id,
    student_id: row.student_id,
    word: row.word,
    meaning: row.meaning,
    unit: row.unit,
    example: row.example,
    created_at: row.created_at,
  }));

  return (
    <div style={{ padding: "24px 20px", maxWidth: "1120px", margin: "0 auto" }}>
      <WordNotebookClient
        initialItems={items}
        loadError={error?.message ?? null}
      />
    </div>
  );
}
