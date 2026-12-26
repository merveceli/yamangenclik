import { redirect } from "next/navigation";
import { getStudentSession } from "@/lib/auth/student-session";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { resolveWordsForArcadeGame } from "@/lib/games/arcade-packs";
import PronunciationTestClient, {
  type PronunciationWord,
} from "@/components/PronunciationTestClient";

export const dynamic = "force-dynamic";

export default async function PronunciationPage() {
  const session = await getStudentSession();
  if (!session) {
    redirect("/");
  }

  const admin = createSupabaseAdminClient();
  const { data: schoolWords } = await admin
    .from("words")
    .select(
      "id, english, turkish, phonetic, example_sentence, image_url"
    )
    .eq("school_id", session.schoolId)
    .eq("status", "approved")
    .limit(40);

  let words: PronunciationWord[] = [];
  let sourceLabel = "Okul Kelime Listesi";

  if (schoolWords && schoolWords.length >= 4) {
    words = schoolWords.map((w) => ({
      id: w.id,
      english: w.english,
      turkish: w.turkish,
      phonetic: w.phonetic,
      exampleSentence: w.example_sentence,
      imageUrl: w.image_url,
    }));
  } else {
    const resolved = await resolveWordsForArcadeGame({
      schoolId: session.schoolId,
      classId: session.classId,
    });
    sourceLabel = resolved.sourceLabel;
    words = resolved.words.map((w) => ({
      id: w.id,
      english: w.en,
      turkish: w.tr,
      phonetic: null,
      exampleSentence: null,
      imageUrl: w.imageUrl ?? null,
    }));
  }

  const selectedWords = words.slice(0, 12);

  return (
    <PronunciationTestClient
      initialWords={selectedWords}
      sourceLabel={sourceLabel}
    />
  );
}
