import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { curriculumData } from "@/data/curriculum";
import WordNotebookClient, {
  type NotebookWord,
} from "@/components/WordNotebookClient";

export default async function WordNotebookPage() {
  const session = await getStudentSession();
  if (!session) {
    const demoItems: NotebookWord[] = curriculumData.map((w) => ({
      id: w.id,
      english: w.word,
      turkish: w.turkishMeaning,
      phonetic: `${w.turkishPronunciation} (${w.phonetic})`,
      example_sentence: w.contextSentence.replace(/_{3,}/g, w.word),
      example_sentence_tr: w.grammarNote,
      memory_tip: `Okunuşu: ${w.turkishPronunciation} · ${w.grammarNote}`,
      audio_url: null,
      progress: null,
    }));
    return <WordNotebookClient initialItems={demoItems} />;
  }

  const admin = createSupabaseAdminClient();
  const [{ data: words }, { data: progress }] = await Promise.all([
    admin
      .from("words")
      .select(
        "id, english, turkish, phonetic, example_sentence, example_sentence_tr, memory_tip, audio_url"
      )
      .eq("school_id", session.schoolId)
      .eq("status", "approved")
      .order("created_at", { ascending: false }),
    admin
      .from("student_word_progress")
      .select(
        "word_id, mastery_level, correct_count, wrong_count, is_favorite, needs_review"
      )
      .eq("student_id", session.studentId),
  ]);

  const progMap = new Map((progress ?? []).map((p) => [p.word_id, p]));
  const items: NotebookWord[] = (words ?? []).map((w) => ({
    ...w,
    progress: progMap.get(w.id) ?? null,
  }));

  return <WordNotebookClient initialItems={items} />;
}
